const {DatabaseSync}=require('node:sqlite')
const db=new DatabaseSync('centros.sqlite')
db.exec('CREATE TABLE IF NOT EXISTS versions(id TEXT,v TEXT,d TEXT,title TEXT,sites TEXT,central TEXT,total INTEGER,PRIMARY KEY(id,v))')
const insert=db.prepare('INSERT OR REPLACE INTO versions VALUES(?,?,?,?,?,?,?)')
function save(id,j,v,date){
 const p=(j.study||j).protocolSection
 if(!p||p.identificationModule?.nctId!==id)throw Error('The file does not match '+id)
 const m=p.contactsLocationsModule||{},sites=m.locations||[]
 const d=date||p.statusModule?.lastUpdateSubmitDate||p.statusModule?.studyFirstSubmitDate
 if(!d)throw Error('Missing version date')
 insert.run(id,String(v??('Fecha '+d)),d,p.identificationModule.briefTitle||'',JSON.stringify(sites.filter(x=>x.status==='RECRUITING')),JSON.stringify(m.centralContacts||[]),sites.length)
}
const url=id=>'https://clinicaltrials.gov/api/int/studies/'+id
let job=null
async function sync(id){
 const state=job={id,running:true,message:'Loading current record…'}
 let b
 try{
 const r=await fetch('https://clinicaltrials.gov/api/v2/studies/'+id,{signal:AbortSignal.timeout(20000)})
 if(!r.ok)throw Error(r.status===404?'Study ID not found':'Request failed with status '+r.status)
 save(id,await r.json(),'Actual')
 state.message='Loading Record History…'
 async function get(u){
 if(!b){
 const r=await fetch(u,{signal:AbortSignal.timeout(15000)})
 if(r.ok)return r.json()
 if(r.status!==403)throw Error('Record History returned '+r.status)
 state.message='Complete verification in Edge within two minutes…'
 b=await require('playwright-core').chromium.launchPersistentContext('./perfil-centros',{channel:'msedge',headless:false})
 const page=b.pages()[0]
 await page.goto('https://clinicaltrials.gov/study/'+id+'?tab=history',{waitUntil:'domcontentloaded'})
 await page.waitForFunction(()=>document.body.innerText.includes('Record History')&&document.body.innerText.includes('Version'),null,{timeout:120000})
 }
 return b.pages()[0].evaluate(async u=>{let r=await fetch(u);if(!r.ok)throw Error(String(r.status));return r.json()},u)
 }
 const j=await get(url(id)+'?history=true')
 const changes=j.history?.changes||j.changes||Object.values(j).find(x=>Array.isArray(x?.changes))?.changes
 if(!changes?.length)throw Error('Could not read the version list')
 let n=0
 for(const x of changes){
 if(!Number.isInteger(+x.version)||+x.version<0)throw Error('Unknown version')
 state.message='Version '+(++n)+' of '+changes.length
 if(db.prepare('SELECT 1 FROM versions WHERE id=? AND v=? AND d=?').get(id,String(x.version),x.date))continue
 await new Promise(resolve=>setTimeout(resolve,2000))
 save(id,await get(url(id)+'/history/'+Number(x.version)),x.version,x.date)
 }
 state.message='History updated · '+n+' versions checked'
 }catch(e){require('fs').appendFileSync('consulta.log',state.message+' '+e.message+'\n');state.message='Incomplete search. '+(b||state.message.includes('Edge')?'Could not access Record History in Edge. Previously saved versions are still available.':e.message)}
 finally{await b?.close().catch(()=>{});state.running=false}
}
require('node:http').createServer(async(req,res)=>{
 if(req.headers.host!=='127.0.0.1:3081')return res.writeHead(403).end()
 const {pathname,searchParams}=new URL(req.url,'http://localhost'),id=searchParams.get('id')
 if(pathname==='/')return res.writeHead(200,{'Content-Type':'text/html;charset=utf-8'}).end(require('fs').readFileSync('centros.html'))
 if(req.headers['x-local']!=='1'||(id&&!/^NCT\d{8}$/.test(id)))return res.writeHead(400).end()
 res.setHeader('Content-Type','application/json')
 try{
 if(pathname==='/sync'&&id&&req.method==='POST'){
 if(job?.running)throw Error('Search in progress for '+job.id)
 sync(id)
 }
 if(pathname==='/import'&&id&&req.method==='POST'){
 let raw=''
 req.setEncoding('utf8')
 for await(const part of req){raw+=part;if(raw.length>30000000)throw Error('File too large')}
 const j=JSON.parse(raw)
 for(const x of [].concat(j))save(id,x,x.version??x.history?.version)
 }
 const versions=db.prepare('SELECT * FROM versions WHERE id=? ORDER BY d DESC,v ASC').all(id||'').map(x=>({...x,sites:JSON.parse(x.sites),central:JSON.parse(x.central)}))
 res.end(JSON.stringify({versions,job,ids:db.prepare('SELECT DISTINCT id FROM versions ORDER BY id').all()}))
 }catch(e){res.writeHead(400).end(JSON.stringify({error:e.message}))}
}).listen(3081,'127.0.0.1')


