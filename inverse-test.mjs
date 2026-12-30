import assert from 'node:assert/strict'
import {robots} from './src/library.js'
import {search,defaults,dimensions,validate,route,recipe,original,family} from './src/inverse-core.js'
import {parseDesign,designLink,readDesignLink,reviewDesign,change} from './src/designs.js'

for(const r of robots){
 for(const output of [0,1]){
  const initial=original(r),s=defaults(initial,output)
  const parsed=recipe(route(initial,s).split('?')[1])
  assert.deepEqual(parsed,s)
  const a=search(s)
  assert.deepEqual(initial,original(r))
  assert.equal(a.history.length,96)
  assert(a.history.some(t=>t.phase==='Bayesian'))
  assert.equal(new Set(a.history.map(t=>designLink(t.data))).size,a.history.length)
  assert.equal(a.rejected,a.history.filter(t=>t.train.alerts.length).length)
  for(const row of a.history){
   assert(Number.isFinite(row.loss))
   assert.deepEqual(parseDesign(row.data),row.data)
   assert.equal(row.train.nominal,r.solve(row.data.inputs)[output])
   assert.deepEqual(reviewDesign(r,row.data.inputs,row.data.slots).alerts,row.train.alerts)
  }
  for(const row of a.shortlist){
   assert.equal(row.audit.n,256)
   assert(row.audit.hits+row.audit.warnings<=256)
   assert.equal(row.train.alerts.length,0)
   assert(row.audit.low<=row.audit.high)
   assert.deepEqual(readDesignLink(designLink(row.data,a.baseline.data)),{data:row.data,baseline:initial})
  }
 }
}
const r=family('capsule'),s=defaults(original(r))
const a=search(s)
assert.deepEqual(a,search(s))
assert(a.shortlist[0].audit.hits>a.baseline.audit.hits)
assert(a.shortlist[0].train.match)
const limited=search({...s,mask:16,spread:0})
assert.equal(limited.method,'Exhaustive')
assert.equal(limited.history.length,3)
for(const row of limited.history){
 assert.deepEqual(row.data.inputs,s.base.inputs)
 assert.equal(row.train.low,row.train.high)
 assert.equal(row.train.hits,row.train.match?32:0)
}
const brass=original(r)
change(r,brass.inputs,brass.slots,2,'material','Brass')
const noFits=search({...s,base:brass,mask:1<<8})
assert.equal(noFits.shortlist.length,0)
assert.equal(noFits.rejected,2)
assert.equal(search({...s,target:1e9}).matched,0)
assert.throws(()=>recipe('robot=capsule&kit=bad'))
for(const invalid of [{target:NaN},{band:0},{mask:0},{mask:1<<dimensions(s.base).length},{spread:-1},{seed:2.3}]){
 assert.throws(()=>validate({...s,...invalid}))
}
console.log('Both responses for 12 families, deterministic replay, lock isolation, baseline links, model warnings and extreme inputs passed.')
