import assert from 'node:assert/strict'
import {alias,gain,settings,defaults,plan,recommend,lock,validate} from './src/acquisition.js'
assert.equal(alias(300,240),60)
assert.equal(alias(300,1200),300)
assert(Math.abs(gain(300,1e6/300))<1e-10)
for(const hz of [2,10,50,100,300,1000,4000]){
 const best=recommend({...defaults,hz})
 assert.deepEqual(plan(best).warnings,[])
 assert.deepEqual(validate(lock(best)).config,best)
}
assert.throws(()=>settings({...defaults,us:3000}))
assert.throws(()=>validate({}))
console.log('Camera model, aliases, exposure and capture plans passed')
import {analyse,mock,readTrace} from './src/signal-core.js'
for(const kind of ['clean','gap','drift','flat']){
 const a=analyse(defaults,mock(defaults,kind).points)
 assert.equal(!a.flags.length,kind==='clean')
 if(kind==='clean'){assert(a.r2>.98);assert(Math.abs(a.peak-300)<.1)}
 if(kind==='gap')assert(a.lost>10)
 if(kind==='drift')assert(Math.abs(a.peak-324)<.2)
 if(kind==='flat')assert.equal(a.peak,null)
}
const low={...defaults,fps:240}
assert(Math.abs(analyse(low,mock(low).points).peak-60)<.1)
assert.throws(()=>analyse(defaults,Array(32).fill([0,1])))
assert.equal(readTrace('time_ms,signal\n10,2').points[0][0],.01)
assert(readTrace('setting,trial,second,position_mm\nSyntheticVideo,1,0,1').practice)
console.log('Acquisition faults, timestamp fit, synthetic provenance and CSV checks passed')
import {review,recheck} from './src/repeat-core.js'
const fixed=lock(defaults)
const sample=(seed,kind='clean')=>({plan:fixed,schema:'mm.signal.1',id:crypto.randomUUID(),created:fixed.created,seed,...mock(defaults,kind,seed)})
const verified=s=>recheck(recheck(s))
const clean=[1,2,3,4].map(i=>verified(sample(i)))
assert.equal(review(clean).verdict,'Within screening limits')
assert.equal(review(clean.slice(0,2)).verdict,'Collect more repeats')
assert.equal(review([...clean,clean[1]]).duplicates.length,1)
assert.equal(review([...clean,verified(sample(7,'flat'))]).flagged,1)
assert.equal(review([...clean,verified(sample(4,'drift'))]).verdict,'Inspect flagged runs')
assert.throws(()=>review([...clean,{...clean[1],practice:false}]))
assert.throws(()=>review([...clean,{...clean[1],plan:lock(defaults)}]))
assert(recheck({...clean[0],metrics:{...clean[0].metrics,peak:10}}).changed)
assert.throws(()=>recheck({...clean[0],points:[[0,7]]}))
console.log('Repeat groups, altered summaries, duplicates and flag propagation passed')
