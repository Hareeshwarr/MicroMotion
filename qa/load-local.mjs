// In-process model and database benchmark. No server, network destinations or production credentials.
import worker from '../dist/server/index.js'
import {database} from '../dev.mjs'
import {defaults} from '../model.js'
import {performance} from 'node:perf_hooks'
import assert from 'node:assert/strict'
import fs from 'node:fs'
const db=database(':memory:')
const origin='https://benchmark.invalid/api/'
const call=async (id,path,body,method)=>{
 const r=await worker.fetch(new Request(origin+path,{method:method||(body?'POST':'GET'),headers:{'X-Motion':'1','Content-Type':'application/json','oai-authenticated-user-id':'simulated-'+id},body:body?JSON.stringify(body):undefined}),{DB:db})
 assert(r.ok,path+' '+r.status)
 return r.json()
}
const report=[]
for(const n of [1,8,32]){
 let operations=0
 const elapsed=[],start=performance.now()
 await Promise.all(Array.from({length:n},async(_,id)=>{
  for(let i=0;i<Math.ceil(128/n);i++){
   const now=performance.now()
   const result=await call(id,'solve',{...defaults,frequency:10+i%20})
   assert(Number.isFinite(result.metrics.speed))
   const title='Run '+id+' / '+i
   const r=await call(id,'records',{kind:'note',title,notes:'synthetic',payload:{speed:result.metrics.speed}})
   const list=await call(id,'records')
   assert.equal(list.length,1)
   assert.equal(list[0].title,title)
   assert.equal((await call(id,'records/'+r.id)).payload.speed,result.metrics.speed)
   assert((await call(id,'records/'+r.id,{},'DELETE')).ok)
   operations+=5
   elapsed.push(performance.now()-now)
  }
 }))
 const duration=performance.now()-start
 elapsed.sort((a,b)=>a-b)
 assert.equal((await db.prepare('SELECT count(*) AS n FROM records').bind().first()).n,0)
 report.push({virtual_clients:n,cycles:elapsed.length,operations,elapsed_ms:+duration.toFixed(1),p95_cycle_ms:+elapsed[Math.ceil(.95*elapsed.length)-1].toFixed(2)})
}
db.close()
console.table(report)
fs.mkdirSync('outputs/review',{recursive:true})
fs.writeFileSync('outputs/review/local-load.json',JSON.stringify({scope:'In-process worker with temporary SQLite and synthetic accounts. Five operations per cycle, no network.',report},null,2))
