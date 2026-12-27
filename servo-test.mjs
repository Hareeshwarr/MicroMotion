import assert from 'node:assert/strict'
import {simulate,tune,config,csv,faults} from './src/servo-core.js'
const s=config(),g=tune(s)
assert.equal(g.tested,216)
assert.deepEqual(g,tune({...s,fault:'freeze'}))
const a=simulate(s),b=simulate(s,g)
assert.ok(b.rms<a.rms)
assert.equal(csv(a,b).split('\n').length,1001)
assert.ok(a.rows.every(r=>Math.abs(r.applied)<=s.input4))
assert.equal(a.rows[420].load,-.3*s.input4)
assert.equal(a.rows[580].load,0)
const frozen=simulate({...s,fault:'freeze'},g)
assert.ok(frozen.rows.slice(420,580).every(t=>t.y===frozen.rows[419].y))
assert.ok(frozen.rms>simulate({...s,fault:'freeze'}).rms)
assert.equal(simulate({...s,kp:0,ki:0,kd:0,fault:'none'}).peak,0)
// Analytic step response of a critically damped system under sustained saturation.
const fixed=simulate({...s,input2:1,kp:600,kd:0,ki:0,target:1,fault:'none'})
const w=Math.sqrt(46/.002)
for(let i=0;i<80;i++){
 const t=i/1000,x=12/46*(1-(1+w*t)*Math.exp(-w*t))
 assert.ok(Math.abs(x-fixed.rows[80+i].x)<1e-13)
}
assert.deepEqual(config(new URLSearchParams({...s,kp:-1,fault:'unknown'})),s)
for(const fault in faults){
 const q={...s,fault,input0:.5,input1:100,input2:.02,lag:25,input4:25,kp:600,ki:24000,kd:4}
 assert.ok(Number.isFinite(simulate(q).score))
}
console.log('Servo checks passed',a.rms,b.rms)
