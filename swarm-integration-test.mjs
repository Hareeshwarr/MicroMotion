import assert from 'node:assert/strict'
import fs from 'node:fs'
import {trial,runGrid,summary} from './src/swarm-run.js'
import {config,link,flat,defaultConfig,layouts,fromDesign,profiles,sourceRobot} from './src/arena-config.js'
import {robots,initialValues} from './src/library.js'
import {parseResults,groupMetrics} from './src/swarm-study.js'
const read=url=>config(new URL(url,'https://example.org').searchParams)
const c=defaultConfig()
const f=trial(c)
assert.equal(f.frames.length,401)
assert.deepEqual(f.frames[0].direct.x,f.frames[0].guided.x)
const event={...c,events:[[60,-2],[75,0,155,123,65],[180,-1,552,162,18]]}
const a=trial(event)
assert.deepEqual(a.frames.slice(0,60),f.frames.slice(0,60))
assert.equal(a.fields.length,3)
assert.equal(a.frames.filter(z=>z.loss).length,40)
assert.equal(a.frames[75].field,1)
assert.equal(a.frames[180].field,2)
assert.deepEqual(a.frames,trial(read(link('arena',event))).frames)
for(const r of robots.filter(r=>Object.hasOwn(profiles,r.id))){
 const v=initialValues(r),b=read(fromDesign(r,v))
 assert.deepEqual(sourceRobot(b).v,v)
 assert(Number.isFinite(b.speed))
}
for(const [k,v] of [['flow','NaN'],['seed','1e60'],['walls','0,20,90'],['event0','50000000,-2'],['goal','12,23,45']])assert.deepEqual(config(new URLSearchParams({[k]:v})),c)
const rows=parseResults(fs.readFileSync('public/swarm-results.csv','utf8'))
assert.equal(rows.length,480)
assert.throws(()=>parseResults('invalid'))
for(const [i,[name,obs]] of layouts.entries()){
 const g=groupMetrics(rows.filter(d=>d.layout===i&&d.flow===12))
 assert(g.every(a=>a[0]===100))
 for(const controller of ['learned','guided']){
  const job=runGrid({...c,obs,controller},'noise',4)[1]
  const replay=read(link('arena',{...job,noise:.25}))
  const {direct,guided,timeA,timeB}=trial(replay,false).result
  for(const [label,score,time] of [['Direct',direct,timeA],[controller==='learned'?'Learned':'Guided',guided,timeB]]){
   const r=rows.find(e=>e.label===label&&e.layout===i&&e.seed===job.seed&&e.flow===12)
   assert.deepEqual([r.hits,r.contacts],[score.hit,score.contacts]);assert(Math.abs(r.time-time)<1e-8)
  }
 }
}
assert.deepEqual(summary([], 'noise',72),[])
console.log('Event replay, 9 robot imports, malformed parameters, 480-row benchmark and eight policy handoffs passed.')
