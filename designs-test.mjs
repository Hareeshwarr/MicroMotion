import assert from 'node:assert/strict'
import {robots,initialValues} from './src/library.js'
import {buildAssembly,exportGeometry} from './src/assembly.js'
import {stock,parts,change,snapshot,parseDesign,designLink,baselineFrom,normalise,reviewDesign,decodeSlots} from './src/designs.js'
let count=0
for(const robot of robots){
 const {id}=robot
 for(const [i,spec] of parts[id].entries()){
  const v=initialValues(robot),s=stock(id)
  change(robot,v,s,i,'variant',0)
  const original=snapshot(robot,v,s)
  const a=buildAssembly(robot,v,s)
  assert.equal(a.children[i]?.name,spec.name)
  change(robot,v,s,i,'variant',1)
  const b=buildAssembly(robot,v,s)
  const geometry=async g=>Buffer.from(await exportGeometry(g,'stl',i))
  assert(!(await geometry(a)).equals(await geometry(b)),id+': '+spec.name)
  for(const finish of spec.materials){
   change(robot,v,s,i,'material',finish)
   const data=snapshot(robot,v,s)
   const url=new URL(designLink(data,original),'https://local.invalid')
   const q=url.searchParams
   assert.deepEqual(baselineFrom(robot,q.get('against')),original)
   assert.deepEqual(parseDesign(snapshot(robot,v.map((_,i)=>Number(q.get('input'+i))),decodeSlots(id,q.get('kit')))),data)
   const review=reviewDesign(robot,v,s)
   assert(review.results.every(Number.isFinite)&&review.metrics.every(m=>Number.isFinite(m.n)))
  }
  count++
 }
}
const cap=robots.find(r=>r.id==='capsule'),v=initialValues(cap),s=stock(cap.id)
const standard=reviewDesign(cap,v,s)
assert.equal(standard.alerts.length,0)
change(cap,v,s,2,'material','Brass')
const brass=reviewDesign(cap,v,s)
assert(brass.metrics[0].n>standard.metrics[0].n*2)
assert(brass.alerts.length)
assert.deepEqual(brass.results,standard.results)
change(cap,v,s,2,'variant',1)
v[0]=2.5
assert.equal(normalise(cap,v,s)[2].variant,1)
assert.throws(()=>parseDesign({...snapshot(cap,v,s),inputs:[NaN]}))
assert.throws(()=>parseDesign({...snapshot(cap,v,s),slots:s.map(x=>({...x,material:'invalid'}))}))
assert.equal(baselineFrom(cap,'0,7'),null)
const grip=robots.find(r=>r.id==='gripper'),g=initialValues(grip),gs=stock(grip.id)
const before=grip.solve(g)[0]
change(grip,g,gs,1,'material','Titanium')
assert(Math.abs(grip.solve(g)[0]/before-110/70)<1e-9)
console.log('Verified geometry swaps, material options and design links across',count,'components.')
