import assert from 'node:assert/strict'
import {robots,initialValues} from './src/library.js'
import {clean,surface,schedule,attribution,fileSpec,importSpec} from './src/engineering.js'
import {parseSweep} from './src/calibration.js'
import {solve,defaults} from './model.js'
let n=0
for(const r of robots){
 const v=initialValues(r),b=r.inputs.map(f=>f[3])
 assert.deepEqual(clean(r,[]),v)
 assert.deepEqual(importSpec(robots,fileSpec(r,v)).values,v)
 assert.throws(()=>importSpec(robots,{...fileSpec(r,v),values:v.map(()=>1e30)}))
 for(const end of [b,r.inputs.map(f=>f[2])]){
  const diff=attribution(r,v,end)
  for(let i=0;i<2;i++){
   const sum=diff.reduce((s,a)=>s+a[i],0)
   const expect=r.solve(end)[i]-r.solve(v)[i]
   assert(Math.abs(sum-expect)<1e-8*Math.max(Math.abs(expect),1))
  }
 }
 for(let x=0;x<v.length;x++){
  const sheet=schedule(r.inputs[x],8388,3)
  assert.deepEqual(sheet,schedule(r.inputs[x],8388,3))
  const csv=['x,y,repeat',...sheet.map(([k,_,rep])=>[k,2,rep].join(','))].join('\n')
  assert.equal(parseSweep(csv,r.inputs[x]).rows.length,sheet.length)
  for(let y=0;y<v.length;y++)if(x!==y)for(const o of [0,1]){
   const g=surface(r,v,x,y,o)
   assert(g.rows.every(c=>c.z.every(Number.isFinite)&&c.z[o]>=g.lo&&c.z[o]<=g.hi))
   assert.equal(g.best.z[o],g.hi);assert.equal(g.low.z[o],g.lo)
   n++
  }
 }
}
for(let frequency=0;frequency<=80;frequency++){
 const [v,f]=robots[0].solve([frequency,6,2.5,13,3])
 const m=solve({...defaults,frequency,flow:0}).metrics
 assert.equal(v,m.speed);assert.equal(f,m.stepout)
}
console.log(n,'response maps passed. Design interchange, contribution sums, helix parity and run sheets passed.')
import {forecast,meanScores} from './src/forecast.js'
import fs from 'node:fs'
const motion=JSON.parse(fs.readFileSync('instruments/motion.json'))
for(const h of [1,5,10,25]){
 const f=forecast(motion,h)
 const changed=structuredClone(motion)
 changed[0].samples.forEach((p,i)=>{if(i>8)p[1]+=500*Math.sin(i)})
 const [test]=forecast(changed,h)
 assert.deepEqual(f[0].weights,test.weights)
 assert.deepEqual(f[0].windows[0].points,test.windows[0].points)
 assert.equal(f.length,20)
 for(const [i,row] of f.entries()){
  assert.equal(row.windows.length,motion[i].samples.length-8-h)
  assert(row.rmse.every(Number.isFinite))
 }
 console.log(h*40,'ms',meanScores(f))
}
