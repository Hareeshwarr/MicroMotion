import assert from 'node:assert/strict'
import {robots,initialValues} from './src/library.js'
import {recipe,encodeRecipe,search,evaluate} from './src/optimizer.js'

for(const r of robots){
 const base=initialValues(r)
 for(const mode of ['min','max','target'])for(const output of [0,1]){
  const s={...recipe(r,base),budget:128,mode,output}
  const result=search(r,s),{rows,baseline}=result
  const q=new URLSearchParams(encodeRecipe(s,1))
  const restored=recipe(r,rows[0].v,q)
  assert.deepEqual(s,restored)
  assert.deepEqual(search(r,restored),result)
  assert.ok(rows[0].loss<=baseline.loss)
  assert.ok(rows.length<=128)
  assert.ok(rows.some(v=>v.cost===0))
  assert.ok(rows.some(v=>v.front))
  assert.equal(new Set(rows.map(v=>v.v.join())).size,rows.length)
  rows.forEach((v,i)=>{
   assert.equal(v.rank,i+1)
   const y=r.solve(v.v)[output]
   assert.ok(Math.abs(y-v.nominal)<1e-8)
   assert.ok(Number.isFinite(v.score))
   assert.ok(v.low<=v.high)
   if(i>0)assert.ok(rows[i-1].loss<=v.loss)
   if(v.front)assert.ok(!rows.some(other=>other.loss<=v.loss&&other.cost<=v.cost&&(other.loss<v.loss||other.cost<v.cost)))
   for(let j=0;j<base.length;j++){
    const [,,a,b]=r.inputs[j]
    assert.ok(v.v[j]>=a&&v.v[j]<=b)
    if(!(s.mask&(1<<j)))assert.equal(v.v[j],base[j])
    if(r.id==='chain'&&j===2)assert.ok(Number.isInteger(v.v[j]))
   }
  })
 }
}
const r=robots[0],v=initialValues(r)
for(let k=0;k<=80;k++)for(const f of [0,5.2,16.7]){
 const x=[k,f,...v.slice(2)]
 assert.deepEqual([evaluate(r,x,0),evaluate(r,x,1)],r.solve(x))
}
const s=recipe(r,v,new URLSearchParams('optBudget=9999999&optMode=foo&optSeed=-42&optMask=1&optLo0=20&optHi0=25&optSpread=0&optBase1=Infinity'))
assert.equal(s.budget,512)
assert.equal(s.mode,'max')
assert.equal(s.seed,8388)
const {rows}=search(r,s)
assert.equal(rows.length,6)
assert.ok(rows.every(x=>x.low===x.nominal&&x.high===x.nominal&&x.v[0]>=20&&x.v[0]<=25&&x.v[1]===v[1]))
const study=search(r,{...s,mode:'target',target:r.solve([21,...v.slice(1)])[0]})
assert.equal(study.rows[0].score,0)
assert.equal(study.rows[0].v[0],21)
console.log('Robust design search passed · 12 robots × 2 outputs × 3 modes, full solver parity, bounded search and reproducible restoration')
