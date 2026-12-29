import assert from 'node:assert/strict'
import {applyMotion,transform} from './src/optical-motion.js'
import {snapshot} from './src/optical-project.js'
const base=[[100,60],[500,60],[300,250]]
const times=Array.from({length:120},(_,i)=>i/30)
const camera=(p,i)=>{
 const a=i/900,k=1+.001*i
 return [p[0]*k*Math.cos(a)-p[1]*k*Math.sin(a)+i/4,p[1]*k*Math.cos(a)+p[0]*k*Math.sin(a)+10]
}
const samples=times.map((_,i)=>[[200+i,160],...base].map(p=>camera(p,i)))
const c={schema:'mm.optics.1',id:crypto.randomUUID(),synthetic:true,w:800,h:500,rows:times.map((t,i)=>[t,...samples[i][0]])}
const m={base,samples,method:'pair',limit:3}
const {clip}=applyMotion(c,m)
for(let i=0;i<120;i++)assert(Math.abs(clip.rows[i][1]-200-i)<1e-9)
assert.deepEqual(snapshot({clip}).clip.motion,m)
assert.equal(transform(base,[null,...base],'pair').reason,'target')
assert.equal(transform(base,[[14,5],null,...base.slice(1)],'pair').reason,'reference')
assert.equal(transform(base,[[14,5],...base.slice(0,2),[301,265]],'pair').reason,'check failed')
assert.equal(transform(base,[[14,5],base[0],base[0],base[2]],'pair').reason,'geometry')
assert.throws(()=>applyMotion(c,{...m,samples:[]}))
assert.throws(()=>applyMotion(c,{...m,base:[base[0],base[0]]}))
console.log('Known motion, rigid references, validation gates and preserved raw detections passed')
import {compareMotion} from './src/optical-motion.js'
assert(Math.abs(compareMotion(clip,3).net[2]-119)<1e-9)
assert.equal(compareMotion(clip,3).matched,120)
import {stress,nominal} from './src/optical-stress.js'
const study=stress(nominal)
assert.deepEqual(study,stress(nominal))
assert.equal(study.grid.length,36)
assert.equal(study.grid[study.index].design.loss,Math.min(...study.grid.map(r=>r.design.loss)))
assert.notDeepEqual(study.grid[0].design,study.grid[0].held)
for(const r of study.grid){
 assert(r.held.caught<=r.held.slipped)
 assert(r.design.bad<=r.design.kept)
}
assert(stress({...nominal,noise:0,slip:0}).grid.every(r=>r.held.rmse<1e-8&&r.held.kept===512))
assert.throws(()=>stress({...nominal,seed:0}))
console.log('Design search, holdout separation and noiseless recovery passed')
import {events} from './src/optical-events.js'
const fixed={...c,rows:times.map(t=>[t,200,160])}
assert.equal(events(fixed).issues.length,1)
fixed.rows[30]=[1,null,null]
assert.deepEqual(events(fixed).issues.map(a=>a.kind),['stop','target','stop'])
const bounce={...c,rows:times.map((t,i)=>[t,200+(i%2)*10,160])}
assert.equal(events(bounce).issues.length,0)
const gap={...c,rows:times.map((t,i)=>[t+(i>=60?.5:0),200,160])}
assert.deepEqual(events(gap).issues.map(e=>e.kind),['stop','gap','stop'])
console.log('Gaps split pauses. Rise and return is motion.')
import {reportHTML} from './src/optical-report.js'
const report=reportHTML({snapshot:{clip},title:'<script>oops</script>',notes:[{frame:8,text:'<img onerror=bad>',closed:false}]})
assert(!report.includes('<script>')&&!report.includes('<img'))
assert(report.includes('&lt;script&gt;')&&report.includes('Two references'))
