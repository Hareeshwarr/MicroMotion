import {robots,components,sweepPart,initialValues} from './src/library.js'
import {benchmark,rigs} from './src/benchmark.js'
import R from '@dimforge/rapier3d-compat'
import load from '@mujoco/mujoco'
import assert from 'node:assert/strict'
import worker from './dist/server/index.js'
assert.equal(new Set(components.map(p=>p.key)).size,24)
for(const p of components){
 const values=initialValues(p.robot)
 for(let i=0;i<values.length;i++)assert(sweepPart(p,values,i).flat().every(Number.isFinite))
 const rows=sweepPart(p,values)
 assert.notEqual(rows[0][p.index+1],rows.at(-1)[p.index+1],p.name)
}
for(const r of robots)if(r.id!=='capsule')assert.equal((await worker.fetch(new Request('https://lab.example/models/'+r.id+'.webp'),{})).status,200)
const file=await worker.fetch(new Request('https://lab.example/mujoco.wasm'),{})
assert.equal(file.headers.get('content-type'),'application/wasm')
const wasmBinary=await file.arrayBuffer()
assert(WebAssembly.validate(wasmBinary))
const mj=await load({wasmBinary})
await R.init()
for(const [id,rig] of Object.entries(rigs)){
 let last=Infinity
 for(const hz of [5000,10000,20000]){
  const {rows,rmse,peak}=benchmark(mj,R,rig.slice(1),hz)
  assert.equal(rows.length,1001)
  assert(peak>0&&rmse[1]<last&&rmse[0]<.0005*peak&&rmse[1]<.1*peak)
  last=rmse[1]
  console.log(id,hz,rmse)
 }
}
console.log('All 24 parameter sweeps, models, WASM binary and nine solver checks passed')
import {transport} from './src/transport.js'
for(const r of robots.filter(r=>r.scale==='Nano')){
 const {rows}=transport(r,initialValues(r))
 assert.deepEqual(rows,transport(r,initialValues(r)).rows)
 assert(Math.abs(rows.at(-1)[3]/rows.at(-1)[4]-1)<.12)
 console.log(r.id,'RMS sample and theory',rows.at(-1).slice(3))
}
