import {fitTrack,readXY,allowedLags} from './src/track-fit.js'
import assert from 'node:assert/strict'
import fs from 'node:fs'
const data=JSON.parse(fs.readFileSync('instruments/motion.json'))
let wins=0,correlated=0,count=0
const sample=Array.from({length:201},(_,i)=>[i*.1,i*.4,-i*.3])
const t=fitTrack(sample,5)
assert(Math.abs(t.speed-5)<1e-11&&t.D<1e-19&&t.residual<1e-10)
for(const track of data){
 const p=track.samples
 const csv=['time_s,x_um,y_um',...p.map(a=>a.join(','))].join('\n')
 assert.deepEqual(readXY(csv),p)
 for(const lag of allowedLags(p)){
  const a=fitTrack(p,lag)
  ++count
  for(const x of [a.speed,a.D,a.expected,a.baseline,a.residual])assert(Number.isFinite(x)&&x>=0)
  const altered=p.map(([t,x,y],i)=>[t,x+(i>a.cut?25:0),y])
  const b=fitTrack(altered,lag)
  assert.equal(a.speed,b.speed);assert.equal(a.D,b.D);assert.notEqual(a.residual,b.residual)
  if(lag===5){wins+=+(a.residual<a.baseline);correlated+=+(Math.abs(a.rho)>.3)}
 }
}
assert.throws(()=>readXY('time_s,x_um,y_um\n0,0,0'))
assert.throws(()=>fitTrack(sample.filter((_,i)=>i!==12),2))
assert.equal(wins,19);assert.equal(correlated,19)
console.log(count,'trajectory fits on 20 files. At 200 ms:',wins,'improve RMSE and',correlated,'show lag-one correlation above 0.3 in magnitude.')
