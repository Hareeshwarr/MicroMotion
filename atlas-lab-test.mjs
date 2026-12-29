import assert from 'node:assert/strict'
import docs from './site/pages.mjs'
import {run} from './src/exeter-core.js'
import {initial,settings,contacts,factorial,interaction,inference,domains,mystery,mapGrid} from './src/atlas-lab-core.js'
import {dual} from './src/atlas-mj.js'
import {pair,parse,script} from './src/exeter-kit.js'
import load from '@mujoco/mujoco'
for(const [path,h] of Object.entries(docs).filter(([k])=>k.startsWith('/research/exeter'))){
 const ids=[...h.matchAll(/ id="([^"]+)"/g)].map(r=>r[1])
 assert.equal(ids.length,new Set(ids).size,path)
}
assert.deepEqual(settings({rate:-10,f:1e12,mu:Infinity,k:-3,load:1.5,drive:NaN}),initial)
assert.equal(settings({rate:-1.5}).rate,-1.5)
const trials=factorial(initial).map(run)
assert.equal(trials[3].speed,0)
assert.equal(trials[2].speed,0)
assert(contacts(trials[0].rows).length>10)
assert(Math.abs(interaction(trials)-6.0970121384)<1e-6)
assert.equal(interaction(factorial({...initial,load:0}).map(run)),0)
for(const rate of [-1,1]){
 const trial=run({...initial,rate,load:60,drive:0})
 assert(trial.speed*rate>0)
}
for(const i of [0,1,2,3]){
 const a=mystery(trials[1],trials[3],i)
 assert.equal(a.disagreement>0,i===0||i===2)
 assert.equal(a.rows.at(-1)[1]===0,i===1)
}
for(const test of Object.keys(domains))for(const train of [...Object.keys(domains),'mixed'])for(const extend of [true,false]){
 const fit=inference(train,test,extend)
 assert.equal(fit.rows.length,8)
 assert(Number.isFinite(fit.rmse)&&Number.isFinite(fit.r2))
}
assert(inference('reference','impact',false).r2<0)
assert(inference('impact','impact',false).r2>.9)
const mj=await load(),a=dual(mj,initial)
assert.equal(a.obs.length,1001)
assert(Math.abs(a.obs.at(-1)[1]-8.338067657)<1e-5)
assert(script(initial).includes('0.065*math.sin'))
assert(Math.abs(pair(a.ref,a.obs).rmse-2.396626)<1e-5)
assert.equal(pair([[0,0],[2,2]],[[0,0],[1,1],[2,2]]).rmse,0)
assert.throws(()=>parse('time_s,position_mm\n1,1\n1,2\n3,3'))
for(const point of mapGrid())assert(Number.isFinite(run({...initial,...point}).speed))
console.log('Five stations passed. 30 frequency/friction runs, 40 inference cases, four blinded faults, paired solver check.')
