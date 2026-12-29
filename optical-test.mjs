import assert from 'node:assert/strict'
import {locate,checkClip} from './src/optical-core.js'
const im={width:100,height:100,data:new Uint8Array(40000)},start={x:50,y:50,rgb:[255,0,0]}
assert.equal(locate(im,start),null)
for(let i=48;i<53;i++)for(let j=38;j<43;j++)im.data[(j*100+i)*4]=255
assert.equal(locate(im,start).y,40)
assert.throws(()=>checkClip({rows:[]}))
console.log('Marker checks passed')
import {calibrate,marks} from './src/optical-core.js'
const strip={width:100,height:1,data:new Uint8Array(400).fill(255)}
for(let i=10;i<100;i+=20)strip.data.fill(0,(i-2)*4,(i+3)*4)
assert.equal(calibrate(marks(strip,0),5).scale,.25)
assert.throws(()=>calibrate([5,25,45,85],1))
assert.equal(calibrate([2,42],1).se,null)
console.log('Scale and missing fiducial checks passed')
import {propagate} from './src/optical-core.js'
const c={rows:[[0,0,0],[1,12,0],[2,20,0]]},k=calibrate([0,20,40,60],2)
const p={marker:1,reference:0,pitchSD:0,seed:32}
const r=propagate(c,k,p)
assert.equal(r.base,2);assert(Math.abs(r.sd-Math.SQRT2*.1)<1e-10)
assert.deepEqual(r,propagate(c,k,p));assert.equal(r.hist.reduce((v,x)=>v+x[1],0),8192)
assert.deepEqual(propagate(c,k,{...p,marker:0}).interval,[2,2])
assert.throws(()=>propagate(c,k,{...p,pitchSD:1}))
console.log('Propagation agrees with analytical endpoint variance')
import {align,modelCSV} from './src/sync-core.js'
const wave=t=>3*t+Math.sin(2*Math.PI*1.2*t)
const signal=Array.from({length:120},(_,i)=>[i/30,wave(i/30+.08)+4])
const config={speed:3,amp:1,hz:1.2,lag:.2}
const sync=align(signal,config)
assert.equal(sync.dt,.08);assert(sync.test<1e-10)
assert.equal(align(signal.map(([x,y],i)=>[x,y+(i>80?2:0)]),config).dt,sync.dt)
assert.equal(align(signal,{...config,amp:0}).dt,0)
assert.throws(()=>modelCSV('time_s,position_mm\n0,0\n1,1\n1,1'))
assert.throws(()=>align(signal,{...config,model:[[0,0],[.1,1],[.2,2]]}))
console.log('Known offset and lag, future-data independence and overlap checks passed')
