const db=new(require('node:sqlite').DatabaseSync)('centros.sqlite',{readOnly:true})
const versions=db.prepare("select * from versions where id='NCT05843643' and v!='Actual' order by cast(v as integer)").all()
const sites=new Set(),contacts=new Set(),emails=new Set(),phones=new Set(),rows=new Map()
let count=0
for(let [i,v] of versions.entries()){
 if(+v.v!==i)throw Error('Missing '+i)
 for(let s of JSON.parse(v.sites)){
 count++
 const facility=s.facility.replace(/&#x2f;/gi,'/').replaceAll('&amp;','&')
 const key=facility.match(/ID#\s*(\d+)/i)?.[1]||[facility,s.city,s.state,s.country,s.zip].join('|')
 sites.add(key)
 for(let c of s.contacts||[]){
 if(!c.email&&!c.phone&&!c.name)continue
 contacts.add(key)
 if(c.email)emails.add(key)
 if(c.phone)phones.add(key)
 const sig=JSON.stringify([key,c.name,c.role,c.phone,c.phoneExt,c.email])
 if(!rows.has(sig))rows.set(sig,[v.id,facility,s.country,s.city,s.state,s.zip,c.name,c.role,c.phone,c.phoneExt,c.email,v.v,v.d])
 rows.get(sig).splice(13,2,v.v,v.d)
 }
 }
}
console.log(versions.length,versions.at(-1).d,count,sites.size,contacts.size,emails.size,phones.size,rows.size)
if(versions.length===213){
const csv=[['NCT','Centro','Pais','Ciudad','Estado','CP','Contacto','Rol','Telefono','Extension','Email','Primera version','Primera fecha','Ultima version','Ultima fecha'],...rows.values()].map(row=>row.map(x=>'"'+String(x??'').replace(/^[=+@-]/,"'$&").replaceAll('"','""')+'"').join(';')).join('\r\n')
require('fs').writeFileSync('NCT05843643-contactos.csv','\ufeff'+csv)
}
