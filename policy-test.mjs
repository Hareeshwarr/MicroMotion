import {policyTrainer,trainPolicy} from './src/policy.js'
import assert from 'node:assert/strict'
const cfg={seed:8388,count:72,flow:12,speed:45,diffusion:0.6,cohesion:0.35,noise:0.25,obs:[[185,111,65],[337,196,51],[435,72,48]],target:[554,135,26]}
const tr=policyTrainer(cfg)
const base=tr.evaluate(false)
assert.equal(tr.episode,0)
assert.deepEqual(tr.table(),trainPolicy({...cfg,rlEpisodes:0}))
assert.deepEqual(tr.evaluate(true),base)
tr.advance(350)
assert.deepEqual(tr.table(),trainPolicy({...cfg,rlEpisodes:350}))
const evalBefore=tr.evaluate(true)
assert.deepEqual(tr.evaluate(true),evalBefore)
tr.advance(1450)
const trained=tr.evaluate(true)
assert.deepEqual(tr.evaluate(false),base)
assert.equal(tr.episode,1800);assert.equal(tr.curve.length,36)
assert.equal(trained.count,128)
assert(trained.hits>base.hits)
assert.deepEqual(tr.table(),trainPolicy(cfg))
assert.notDeepEqual(tr.table(),trainPolicy({...cfg,seed:9894}))
for(const v of tr.q)assert(Number.isFinite(v))
for(const overrides of [
 {obs:[],speed:0,noise:0,flow:0,diffusion:0},
 {target:[110,15,10],flow:-35,speed:20,diffusion:35},
 {speed:180,noise:1,diffusion:20,rlRisk:20,rlRate:.8,rlGamma:.999},
 {speed:30,flow:20,rlEpisodes:400}
]){
 const m=policyTrainer({...cfg,...overrides});m.advance(300)
 const report=m.evaluate(true)
 assert(report.hits>=0&&report.hits<=128)
 if(overrides.speed===0)assert.equal(report.hits,0)
 for(const x of m.table().angles)assert(Number.isFinite(x)&&x>=0&&x<Math.PI*2)
 for(const s of report.example)assert(m.clear[s]>0)
}
console.log('Seeded surrogate training, pause/resume, paired evaluation and extremes passed.',trained.hits,'vs',base.hits,'arrivals on default grid.')
