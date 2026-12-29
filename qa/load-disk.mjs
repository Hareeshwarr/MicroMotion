// Local-only contention test. Workers share a temporary WAL database, no listener
// or network access. No timing threshold is portable across development machines.
import {Worker,isMainThread,parentPort,workerData} from 'node:worker_threads'
import {mkdtempSync,rmSync,mkdirSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {database} from '../dev.mjs'
const stages=[1,4,8]
const perStage=96
const operations=7
if(isMainThread){
 mkdirSync('outputs/review',{recursive:true})
 const dir=mkdtempSync('outputs/disk-test-'),path=dir+'/sessions.sqlite'
 const db=database(path),results=[]
 try{
  await db.prepare('PRAGMA journal_mode=WAL').first()
  for(const n of stages){
   const workers=[]
   try{
    const tasks=Array.from({length:n},(_,id)=>new Promise((resolve,reject)=>{
     const w=new Worker(new URL(import.meta.url),{workerData:{path,id,count:perStage/n}})
     workers.push(w)
     w.once('error',reject)
     w.once('exit',code=>{if(code)reject(Error('Worker stopped '+code))})
     w.once('message',v=>v==='ready'?resolve():reject(Error('Start failed')))
    }))
    await Promise.all(tasks)
    const start=performance.now()
    const all=await Promise.all(workers.map(w=>new Promise((resolve,reject)=>{
     w.once('error',reject)
     w.once('exit',code=>reject(Error('Incomplete worker '+code)))
     w.once('message',resolve)
     w.postMessage('start')
    })))
    const elapsed=performance.now()-start
    const times=all.flat().sort((a,b)=>a-b)
    assert.equal(times.length,perStage)
    assert.equal((await db.prepare('SELECT count(*) AS n FROM records').first()).n,0)
    results.push({workers:n,cycles:times.length,operations:times.length*operations,elapsed_ms:+elapsed.toFixed(2),
     median_cycle_ms:+((times[47]+times[48])/2).toFixed(2),p95_cycle_ms:+times[Math.ceil(.95*times.length)-1].toFixed(2)})
   }finally{await Promise.all(workers.map(w=>w.terminate()))}
  }
  console.table(results)
  writeFileSync('outputs/review/disk-load.json',JSON.stringify({scope:'Local worker threads, shared temporary SQLite WAL. Synthetic data only. No network or hosted database. Startup excluded.',results},null,2))
 }finally{db.close();rmSync(dir,{recursive:true,force:true})}
}else{
 const {id,path,count}=workerData
 const {default:app}=await import('../dist/server/index.js')
 const {defaults}=await import('../model.js')
 const db=database(path)
 await db.prepare('PRAGMA busy_timeout=5000').first()
 const api=async(route,payload,method=payload?'POST':'GET')=>{
  const headers={'Content-Type':'application/json','X-Motion':'1','oai-authenticated-user-id':'fixture-'+id}
  const res=await app.fetch(new Request('https://local.invalid/api/'+route,{headers,method,body:JSON.stringify(payload)}),{DB:db})
  assert(res.ok,route+' '+res.status)
  return res.json()
 }
 const samples=Array.from({length:512},(_,i)=>[i/50,id+i/100,Math.sin(i/30)])
 parentPort.once('message',async()=>{
  const times=[]
  try{
   for(let i=0;i<count;i++){
    const start=performance.now(),title='Run '+id+' / '+i
    const {metrics}=await api('solve',{...defaults,frequency:10+i%20})
    assert(Number.isFinite(metrics.speed))
    const {id:key}=await api('records',{kind:'dataset',title,notes:'Synthetic input',payload:{samples}})
    const list=await api('records')
    assert.equal(list.length,1)
    assert.equal(list[0].id,key)
    const route='records/'+key
    assert.deepEqual((await api(route)).payload.samples,samples)
    await api(route,{title,notes:'Reviewed '+id},'PATCH')
    assert.equal((await api(route)).notes,'Reviewed '+id)
    await api(route,{},'DELETE')
    times.push(performance.now()-start)
   }
  }finally{db.close()}
  parentPort.postMessage(times)
 })
 parentPort.postMessage('ready')
}
