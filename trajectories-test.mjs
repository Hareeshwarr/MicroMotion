import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {msd,profile,cohort,table} from './src/trajectories-core.js'
import {readXY} from './src/track-fit.js'
const positions=Array.from({length:160},(_,i)=>[i/25,i*3,i*4])
assert.deepEqual(msd(positions,4),{n:156,value:400})
assert.deepEqual(msd(positions,4,4),{n:39,value:400})
assert.throws(()=>msd(positions,3,4))
assert.throws(()=>readXY('time_s,x_um,y_um\n0,1,2'))
assert.throws(()=>profile(positions.map(([t,x,y],i)=>[t+(i===6?.04:0),x,y]),4))
assert(profile(positions.map(([t])=>[t,1,1]),4).rows.every(r=>r.alpha===null))
assert(profile(positions,4).rows.every(r=>Math.abs(r.alpha-2)<1e-10))
const tracks=JSON.parse(readFileSync('instruments/motion.json'))
assert.equal(cohort(tracks,16).length,20)
for(const t of tracks){
 for(const stride of [2,4,8]){
  const d=profile(t.samples,stride)
  assert.equal(table(d).split('\n').length,d.max+1)
  assert.equal(d.max%stride,0)
  assert(d.rows.every(r=>Number.isFinite(r.full.value)&&r.full.value>0))
  assert.equal(d.rows.filter(r=>r.thin).length,d.max/stride)
  const reduced=t.samples.filter((_,i)=>i%stride===0)
  for(const r of d.rows.filter(r=>r.thin))assert.deepEqual(msd(reduced,r.lag/stride),r.thin)
 }
}
console.log('20 tracks × 3 strides checked against direct decimation. Constant, linear and invalid input tests passed.')
