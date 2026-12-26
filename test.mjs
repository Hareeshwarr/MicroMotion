import assert from 'node:assert/strict'
import {database} from './dev.mjs'
import worker from './dist/server/index.js'
import {solve,defaults} from './model.js'
import fs from 'node:fs'
const env={DB:database(':memory:')}
async function call(path,data,method='POST',code=200,user='local-A'){
 const result=await worker.fetch(new Request('https://app.invalid/api/'+path,{method:data?method:'GET',headers:{'Content-Type':'application/json','X-Motion':'1','oai-authenticated-user-id':user},body:data?JSON.stringify(data):undefined}),env)
 const r=await result.json()
 assert.equal(result.status,code,JSON.stringify(r).slice(0,180))
 return r
}
for(let path of ['/','/datasets','/tools/Tracker','/app.js','/style.css','/inter.woff2','/bridge.js',...JSON.parse(fs.readFileSync('instruments/index.json')).map(([n])=>'/instruments/'+n+'.html')]){
 const response=await worker.fetch(new Request('https://app.invalid'+path),env)
 assert.equal(response.status,200);assert.ok((await response.arrayBuffer()).byteLength>800)
}
const sim=await call('solve',defaults)
assert(Math.abs(sim.metrics.speed-32.846779)<1e-5)
assert.equal(solve({...defaults,field:0}).metrics.speed,-12)
assert.equal(solve({...defaults,frequency:0}).metrics.speed,-12)
const r=await call('sweep',defaults)
assert.equal(r.cells.flat().length,1620)
assert.equal(r.cells[5][18],sim.metrics.speed)
assert.equal(r.best.speed,Math.max(...r.cells.flat()))
const settings={rho:.8,frames:13,drift:0,sigma:2}
const study=await call('study',settings)
console.log(study.rates)
assert(Math.abs(study.rates[0].alerts-.25)<.015)
assert(Math.abs(study.rates[1].alerts-.05)<.015)
assert.equal(study.byfile.reduce((s,r)=>s+r.n,0),13440)
assert.equal((await call('tracks')).flatMap(t=>t.samples).length,10800)
assert.ok((await call('library')).topics)
for(let [kind,payload] of Object.entries({run:{settings:defaults},sweep:{settings:defaults},study:{settings},note:{},snapshot:{},paper:{url:'https://europepmc.org/article/MED/1111'},dataset:{samples:[[0,0,1],[.2,1,2]]}})){
 const {id}=await call('records',{kind,title:'test',notes:'',payload},'POST',201)
 assert.equal((await call('records')).length,1)
 assert.equal((await call('records',null,'GET',200,'local-B')).length,0)
 await call('records/'+id,null,'GET',404,'local-B')
 await call('records/'+id,{title:'unrelated',notes:''},'PATCH',404,'local-B')
 await call('records/'+id,{},'DELETE',404,'local-B')
 await call('records',null,'GET',401,'')
 await call('records',{kind,title:'guest',notes:'',payload},'POST',401,'')
 const record=await call('records/'+id);assert.equal(record.kind,kind)
 if(kind==='run')assert.equal(record.payload.metrics.speed,sim.metrics.speed)
 await call('records/'+id,{title:'changed',notes:'updated'},'PATCH')
 assert.equal((await call('records/'+id)).notes,'updated')
 await call('records/'+id,{},'DELETE')
 assert.equal((await call('records')).length,0)
}
await call('solve',{...defaults,frequency:-2},'POST',400)
await call('records',{kind:'dataset',title:'bad',notes:'',payload:{samples:[[1,0,0],[0,0,0]]}},'POST',400)
await call('records/none',null,'GET',404)
console.log('Verified endpoints, assets, model checks, numerical study, all record types and invalid inputs.')
