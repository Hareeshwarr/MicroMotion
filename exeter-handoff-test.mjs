import assert from 'node:assert/strict'
import {compare,residualCSV} from './src/exeter-core.js'
import {labs,guides} from './site/directory.mjs'

const ref=Array.from({length:1001},(_,i)=>[i/500,i/500])
const header='source,second,position_mm,offset_mm,area_px,status\n'
const sample=header+[
 'LocalVideo,1,,,,Marker missing',
 'LocalVideo,1.05,100,0,20,Accepted',
 'LocalVideo,1.1,100,0,20,Accepted',
 'LocalVideo,1.15,325,1,21,Large jump',
 'LocalVideo,1.2,100,0,20,Accepted',
 'LocalVideo,1.25,100,0,20,Accepted',
 'LocalVideo,3.2,200,0,20,Accepted'
].join('\n')
const a=compare(ref,sample)
const near=(x,y)=>assert(Math.abs(x-y)<1e-8)
assert.equal(a.missing,2)
assert.equal(a.beyond,1)
assert.deepEqual(a.breaks,[2])
assert.deepEqual(a.sourceRows,[3,4,6,7])
assert.equal(a.origin,1.05)
assert.equal(a.offset,100)
near(a.flat,.05)
near(a.mae,.1)
near(a.bias,-.1)
near(a.rmse,Math.sqrt(.065/4))
const exported=residualCSV(a).split('\r\n')
assert.equal(exported.length,5)
assert.equal(exported[3].split(',').at(-1),'1')
near(+exported[3].split(',')[4],-.15)
assert.throws(()=>compare(ref,sample.replace('Large jump','unknown')),/status/)
assert.throws(()=>compare(ref,sample.replace('1.15','1.08')),/increase/)
assert.throws(()=>compare(ref,sample.replace('LocalVideo','Lab3D')),/single trial/)
const logger='second,pressure_kpa,imu_m_s2,position_mm,current_ma,source\n0,2,,0,,Simulated\n0.01,3,,,,Simulated\n0.02,4,,0.02,,Simulated\n0.03,5,,0.03,,Simulated'
const b=compare(ref,logger)
assert.equal(b.missing,1)
assert.deepEqual(b.breaks,[1])
near(b.rmse,0)
assert.throws(()=>compare(ref,logger.replace('0.02,,Simulated','invalid,,Simulated')),/numeric/)
assert(labs.find(([slug])=>slug==='design')[3].some(([url,label])=>url==='robots/inverse'&&label==='Inverse design'))
assert(guides.find(([slug])=>slug==='track')[4].some(([, ,url])=>url==='research/exeter/analysis#bench'))
console.log('Tracker audit exclusions, missing channel gaps, aligned residuals and guide links passed.')
