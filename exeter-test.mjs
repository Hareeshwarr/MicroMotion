import {run,search,compare} from './src/exeter-core.js'
import assert from 'node:assert/strict'
const p={f:20,k:48,mu:.28,load:12,rate:1}
const {rows,speed}=run(p)
assert.equal(rows.length,1001)
assert.notEqual(speed,run({...p,load:0}).speed)
assert.equal(speed,run(p).speed)
const t=search(p)
assert.equal(new Set(t.map(r=>r.f)).size,10)
const csv='time_s,position_mm\n'+rows.map(r=>r.slice(0,2).join(',')).join('\n')
assert(compare(rows,csv).rmse<1e-9)
assert.throws(()=>compare(rows,csv+'\n0,1'))
assert.equal(compare(rows,'setting,trial,second,position_mm\nTest,A,1,0\nTest,A,2,0\nTest,A,3,0').flat,0)
const partial=compare(rows,'time_s,position_mm\n0,1\n0.05,1\n0.1,1\n2,1\n20,1')
assert.equal(partial.flat,.1)
assert.equal(partial.gap,1.9)
assert.equal(partial.aligned.length,4)
assert.equal(compare(rows,'time_s,position_mm\n0,1\n0.1,1\n0.2,1\n0.3,1').flat,.3)
assert.throws(()=>compare(rows,'time_s,position_mm\n0,1\n0.1,1\n0.2,1\n3,1\n2.9,1'),/increase/)
console.log(speed,t)
assert.equal(compare(rows,'second,pressure_kpa,imu_m_s2,position_mm,current_ma,source\n0,1,1,1,1,Test\n1,2,1,2,2,Test\n2,3,2,3,3,Test').source,'Logger · Test')
import {sources} from './src/capsule-sources.js'
const feed=await sources(async url=>url.includes('datacite')?Response.error():Response.json({resultList:{result:[{doi:'10.1234/test',title:'Test'},{doi:'javascript:abc',title:'Unsafe'}]}}))
assert.equal(feed.records.length,1)
assert.match(feed.status[1],/unavailable/)
import docs from './site/pages.mjs'
const ids=[...docs['/research/exeter'].matchAll(/ id="([^"]+)"/g)].map(r=>r[1])
assert.equal(ids.length,new Set(ids).size)
