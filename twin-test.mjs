import assert from 'node:assert/strict'
import {robots} from './src/library.js'
import {twinConfig,twinCSV,twinLine,twinScale,twinStats,twinTransfer,serialPump,syntheticTwin} from './src/twin.js'

const c=twinConfig(new URLSearchParams()),demo=syntheticTwin(c)
const raw=twinStats(c,demo.rows),fixed=twinStats(c,demo.rows,demo.points)
assert.equal(c.r.id,'helix')
assert.equal(fixed.lag.steps,2)
assert.ok(Math.abs(fixed.lag.seconds-.2)<1e-12)
assert.ok(fixed.lag.improvement>.95)
assert.ok(Math.abs(fixed.bias)<Math.abs(raw.bias))
assert.equal(twinScale([10,100,20,0])(15),50)
assert.throws(()=>twinScale([1,0,1,1]))
assert.throws(()=>twinScale([0,0,1,0]))
assert.throws(()=>twinScale([NaN,0,1,0]))
assert.equal(twinStats(c,[]).count,0)
assert.equal(twinStats(c,[[0,1,2]]).lag,null)
assert.equal(twinStats(c,demo.rows.map(([t,x,y],i)=>[t+(i>50?1:0),x,y])).lag,null)
const testPoints=twinStats(c,Array.from({length:300},(_,i)=>[i,12,i]))
assert.equal(testPoints.count,256)
assert.equal(testPoints.lag,null)
const pass=twinTransfer(c,testPoints.rows,'csv')
assert.equal(pass.rows.length,256)
assert.deepEqual(pass.rows[0],[12,44])
assert.deepEqual(pass.rows.at(-1),[12,299])
assert.equal(pass.source,'csv')
assert.equal(pass.robot,'helix')
assert.equal(twinConfig(new URLSearchParams('robot=constructor&axis=NaN')).r.id,'helix')
for(const raw of ['1,2,3,4','2e,1,1','4,,7','0,1,0x3','1,1,1e99','5,-1,0','2,81,0','0,1,NaN','-1,1,1','0,1,Infinity'])assert.throws(()=>twinLine(c,raw))
assert.throws(()=>twinCSV(c,'t,x,y\n0,1,2\n3,4,5'))
assert.throws(()=>twinCSV(c,'time_s,x,raw\n0,1,1\n0,1,2'))
assert.throws(()=>twinLine(twinConfig(new URLSearchParams('robot=chain&axis=2')),'0,5.1,3'))
let cases=0
for(const r of robots)for(let axis=0;axis<r.inputs.length;axis++)for(const output of [0,1]){
 const z=twinConfig(new URLSearchParams({robot:r.id,axis,output}))
 const {rows,points}=syntheticTwin(z)
 const parsed=twinCSV(z,['time_s,x,raw',...rows].join('\r\n'))
 assert.deepEqual(parsed,rows)
 const sample=twinStats(z,parsed,points)
 assert.ok(Number.isFinite(sample.rmse)&&Number.isFinite(sample.bias))
 assert.ok(sample.rows.every(([t,x,raw,pred,y,err])=>pred===r.solve(z.v.map((v,i)=>i===axis?x:v))[output]&&err===y-pred))
 cases++
}
const collect=async pieces=>{
 const result=[]
 const reader={async read(){return pieces.length?{done:false,value:new TextEncoder().encode(pieces.shift())}:{done:true}}}
 await serialPump(reader,line=>result.push(twinLine(c,line,result.at(-1)?.[0])),()=>true)
 return result
}
assert.deepEqual(await collect(['time_s,','x,raw\r\n0,2','0,2\n1,22,3\n2,18,','4']),[[0,20,2],[1,22,3],[2,18,4]])
await assert.rejects(()=>collect(['5'.repeat(257)]))
await assert.rejects(()=>collect(['1,20,3\n0,10,2\n']))
let alive=true
await serialPump({async read(){alive=false;return {value:new TextEncoder().encode('1,2,3\n')}}},()=>assert.fail(),()=>alive)
console.log('Sensor twin tests passed. '+cases+' robot/input/output combinations, timestamps, calibration, rolling transfers, serial framing, cancellation and lag recovery.')
