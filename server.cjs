const http=require('node:http'), fs=require('node:fs'), {chromium}=require('playwright-core')
let busy=false
async function history(id){
 if(busy)throw Error('Ya hay una consulta en curso.')
 busy=true
 let browser
 try{
 browser=await chromium.launchPersistentContext('./perfil',{channel:'msedge',headless:false})
 const page=browser.pages()[0]
 await page.goto('https://clinicaltrials.gov/study/'+id+'?tab=history',{waitUntil:'domcontentloaded'})
 await page.waitForFunction(()=>Array.from(document.querySelectorAll('table')).some(t=>/version/i.test(t.innerText)&&t.querySelector('tbody tr')),null,{timeout:120000})
 const rows=[]
 for(let i=0;i<200;i++){
 const table=page.locator('table').filter({hasText:/version/i}).first()
 const batch=await table.locator('tbody tr').evaluateAll(rs=>rs.map(r=>Array.from(r.cells,c=>c.innerText.trim())))
 if(!batch.length||rows.some(r=>r[0]===batch[0][0]&&r[1]===batch[0][1]))throw Error('No se pudo completar la paginación.')
 rows.push(...batch)
 const next=page.locator('button[aria-label*="next" i],a[aria-label*="next" i],.pagination .page-item:last-child a').first()
 if(!await next.isVisible()||await next.isDisabled()||await next.evaluate(e=>!!e.closest('.disabled,[aria-disabled=true]')))return {rows,headers:await table.locator('thead th').allInnerTexts()}
 const before=await table.innerText()
 await next.click()
 await page.waitForFunction(old=>Array.from(document.querySelectorAll('table')).some(t=>/version/i.test(t.innerText)&&t.innerText!==old),before)
 }
 throw Error('Demasiadas páginas.')
 }finally{await browser?.close().catch(()=>{});busy=false}
}
http.createServer(async(req,res)=>{
 if(req.headers.host!=='127.0.0.1:3080'||req.method!=='GET'){res.writeHead(403).end();return}
 const {pathname,searchParams:s}=new URL(req.url,'http://localhost')
 if(pathname==='/'){res.writeHead(200,{'Content-Type':'text/html;charset=utf-8'}).end(fs.readFileSync('index.html'));return}
 res.setHeader('Content-Type','application/json')
 try{
 if(pathname==='/history'&&/^NCT\d{8}$/.test(s.get('id'))&&req.headers['x-local']==='1')return res.end(JSON.stringify(await history(s.get('id'))))
 if(pathname!=='/search')return res.writeHead(404).end()
 const params=new URLSearchParams({'query.term':s.get('q')||'',fields:'NCTId,BriefTitle,OverallStatus,LeadSponsorName',countTotal:true,pageSize:10})
 if(s.get('page'))params.set('pageToken',s.get('page'))
 const r=await fetch('https://clinicaltrials.gov/api/v2/studies?'+params)
 if(!r.ok)throw Error('ClinicalTrials.gov respondió con error '+r.status)
 res.end(JSON.stringify(await r.json()))
 }catch(e){console.error(e.message);res.writeHead(502).end(JSON.stringify({error:pathname==='/history'?'No se pudo leer la tabla en Edge. Puedes importar las filas manualmente.':e.message}))}
}).listen(3080,'127.0.0.1')
