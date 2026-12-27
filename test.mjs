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
for(let [kind,payload] of Object.entries({project:{schema:'micromotion.project/1',project:{name:'test',notes:'',items:[]}},run:{settings:defaults},sweep:{settings:defaults},study:{settings},note:{},snapshot:{},paper:{url:'https://europepmc.org/article/MED/1111'},dataset:{samples:[[0,0,1],[.2,1,2]]}})){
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
import {initial,design} from './design.js'
import {coefficients} from './model.js'
const proposal=await call('design',{settings:defaults,options:initial})
assert.deepEqual(proposal,design(defaults,initial))
const chosen=proposal.suggested
assert(chosen.lower>=initial.target)
assert(chosen.settings.frequency<=chosen.worstStepout*.9)
assert.equal(proposal.count,253440)
for(const point of proposal.frontier){
 for(const b of [.85,1,1.15])for(const mu of [.7,1,1.3])for(const flow of [-8,0,8]){
  const s=point.settings,m=solve({...s,field:s.field*b,viscosity:s.viscosity*mu,flow:s.flow+flow}).metrics
  assert(m.speed>=point.lower-1e-9)
  assert(m.stepout*.9>=s.frequency-1e-9)
 }
}
const small={...initial,length:50,cap:7,target:1}
let total=0,passing=0
for(let field=1;field<=small.cap;field++)for(let pitch=9;pitch<=20;pitch++)for(let radius=1.5;radius<=5;radius+=.5)for(let turns=2;turns<=6;turns++){
 if(pitch*turns+22>small.length)continue
 const c=coefficients({...defaults,field:field*.85,viscosity:defaults.viscosity*1.3,pitch,radius,turns})
 for(let freq=1;freq<=80;freq++){
  total++
  if(freq<=.9*c.stepout&&freq*c.advance-20>=small.target)passing++
 }
}
const test=design(defaults,small)
assert.equal(test.count,total);assert.equal(test.feasible,passing)
assert.equal(design(defaults,{...small,target:200}).feasible,0)
console.log('Search matched exhaustive count on restricted grid',passing,total)
console.log(proposal.feasible,chosen)
