import assert from 'node:assert/strict'
import {robots,initialValues} from './src/library.js'
import {responseCurve} from './src/response-curve.js'
let count=0
for(const r of robots){
 const v=initialValues(r),original=[...v]
 r.inputs.forEach(([,unit,lo,hi,step],i)=>r.parts.forEach((part,j)=>{
  const {samples,min,max}=responseCurve(r,v,i,j)
  assert.equal(samples.find(p=>p.x===v[i]).y,r.solve(v)[j])
  assert.deepEqual(v,original)
  assert.equal(samples[0].x,lo)
  assert(samples.every((p,k)=>p.x>=lo&&p.x<=hi&&p.y>=min&&p.y<=max&&(!k||p.x>samples[k-1].x)))
  if(r.id==='chain'&&i===2)assert(samples.every(p=>Number.isInteger(p.x)))
  count++
 }))
}
console.log(count+' input/output curves checked for '+robots.length+' robot models.')
