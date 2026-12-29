import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {demo,stats,seriesCSV} from './src/witness.js'
const r=JSON.parse(readFileSync('src/optical-example.json')).rows
const sets=[0,1,2,3].map(i=>demo(r,i))
for(const pair of sets)assert.deepEqual(pair.a,sets[0].a)
assert.deepEqual(sets[0].b,sets[3].b)
assert(stats(sets[1].b).span>2.39&&Math.abs(stats(sets[1].b).net)<1e-9)
assert(stats(sets[2].b).gap>.3)
assert.equal(seriesCSV(sets[0]).split('\n').length,103)
import {alignPair,fixture,parse,decimate} from './src/witness-clock.js'
const d=fixture(),aligned=alignPair(d)
assert(aligned.ok&&Math.abs(aligned.rate-1/1.001)<1e-10)
assert(!alignPair({...d,pulses:d.pulses.filter((_,i)=>i%3===0)}).ok)
assert(!alignPair({...d,pulses:[[0,.18],[3,3.2],[9,9.189]]}).ok)
assert.throws(()=>parse('time_s,position_mm\n0,\n1,1\n2,3'))
assert.throws(()=>parse('1,3\n2,1',true))
assert.deepEqual(parse('time_s,position_mm\n'+d.a.join('\n')),d.a)
assert(decimate([...d.b,...d.b]).length<=1200)
import {phases,exposure} from './src/witness-phase.js'
assert.equal(exposure(5,10,10,2),1)
assert.equal(exposure(0,0,10,2),0)
for(const hz of [1,15,30,60,120,2000])for(const duty of [0,20,100]){
 const p=phases(hz,duty,18,.8,.15)
 for(const [i,peak] of p.peaks.entries())assert(Math.abs(peak-Math.max(...p.samples(i).map(a=>a[1])))<1e-9)
}
const counts=[30,60,120].map(x=>phases(x,20,18,.8,.15).hits)
console.log('256 phase detections',counts)
assert(counts[0]>0&&counts[0]<256&&counts[2]===256)
import {scan,settingsFor} from './src/witness-audit.js'
const settings=settingsFor(d),audit=scan(d,settings)
assert.deepEqual(audit.events.map(e=>e.verdict),['Both quiet','Disagreement','Probe gap'])
assert.equal(audit.events[2].gap,500)
assert.equal(scan(d,{...settings,independent:false}).events[1].verdict,'Check recorder')
assert.equal(scan({...d,pulses:[[0,.18],[9,9.189]]},settings).events[0].verdict,'Timing unverified')
assert.equal(scan(d,{...settings,cameraGap:30}).events.length,0)
assert.throws(()=>scan(d,{...settings,dwell:NaN}))
for(let s=1;s<=100;s++){
 const a=d.a.map(([t],i)=>[t,Math.floor((i+s)/30)+Math.sin(i*s)/20])
 const got=scan({...d,a},settings).events.map(e=>e.indices.slice(0,2))
 const want=[]
 for(let i=0;i<a.length;){
  let j=i
  while(j<a.length&&stats(a.slice(i,j+1)).span<=settings.camera)j++
  if(j-i>=16){want.push([i,j]);i=j}else i++
 }
 assert.deepEqual(got,want)
}
console.log('Interval finder matches brute force on 100 signals')
import {reopen,study,printable} from './src/witness-report.js'
const doc=study(d,settings,'<script>alert(1)</script>','</section> & "')
assert(reopen(JSON.stringify(doc)).matches)
doc.results.events=[]
assert(!reopen(JSON.stringify(doc)).matches)
assert.equal(reopen(JSON.stringify(doc)).fresh.results.events.length,3)
const h=printable(doc)
assert(!h.includes('<script>')&&h.includes('&lt;script&gt;')&&h.includes('Disagreement'))
assert.throws(()=>reopen(JSON.stringify({...doc,source:{...d,a:[[0,2],[1,null],[2,2]]}})))
console.log('Study import, recalculation and printable escaping passed')
// Identical observations may receive different classifications when thresholds differ.
const same=Array.from({length:101},(_,i)=>[i*.01,i*.001])
const mixed={a:same,b:same,pulses:[[0,0],[.5,.5],[1,1]],limit:5,origin:'Synthetic video + CSV'}
const mismatched={...settings,camera:.2,probe:.05}
assert.equal(scan(mixed,mismatched).events[0].verdict,'Threshold mismatch')
assert.equal(scan(mixed,{...mismatched,probe:.2}).events[0].verdict,'Both quiet')
assert.equal(scan(mixed,{...mismatched,independent:false}).events[0].verdict,'Check recorder')
const round=doc=>reopen(JSON.stringify(doc)).fresh
for(const origin of ['Synthetic','Synthetic video + CSV','Local video + CSV','Imported CSV']){
 const study1=study({...mixed,origin},mismatched,'Recheck','')
 const once=round(study1),twice=round(once)
 assert.equal(once.source.origin,'Reopened · '+origin)
 assert.equal(twice.source.origin,once.source.origin)
 assert(printable(twice).includes('Threshold mismatch'))
}
const pulseError=x=>alignPair({...mixed,pulses:[[0,0],[.5,x],[1,1]]})
assert(pulseError(.505).ok) // 5 ms exactly, stored with a small roundoff.
assert(!pulseError(.5050001).ok)
const offset=same.map(([t,x])=>[t,10+x])
assert.equal(scan({...mixed,a:offset,b:offset},{...settings,camera:.1,probe:.1}).events[0].end,1)
assert.equal(exposure(9,1e-20,18,.8),.8)
console.log('Threshold mismatch, decimal limits, short exposure and mixed provenance passed')
