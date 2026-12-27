import assert from 'node:assert/strict'
import {matchRobots,matchLinks,matchTable,auditTable,readMatch,vary} from './src/match.js'
import {profiles} from './src/arena-config.js'
import {initialValues} from './src/library.js'
const base=readMatch(new URLSearchParams())
assert.deepEqual(base,{target:32,band:3,spread:5,viscosity:2.5,seed:8388})
assert.deepEqual(base,readMatch(new URLSearchParams('target=-1&band=&spread=51&seed=1.25&viscosity=NaN')))
assert.throws(()=>matchRobots({...base,viscosity:12}))
const rows=matchRobots(base)
assert.deepEqual(rows,matchRobots(base))
assert.equal(rows.length,8)
assert.equal(rows.reduce((s,x)=>s+x.count,0),29634)
assert.ok(rows.every((x,i)=>!i||rows[i-1].hits>=x.hits))
assert.deepEqual(rows.map(x=>x.r.id).sort(),Object.keys(profiles).filter(k=>profiles[k]>=0).sort())
for(const x of rows){
 const {r,values,nominal,output,held,free}=x
 assert.equal(output,profiles[r.id])
 assert.equal(r.parts[output].unit,'µm/s')
 assert.equal(nominal,r.solve(values)[output])
 assert.equal(held.samples.length,1024)
 const [header,...draws]=auditTable(x,base)
 assert.equal(draws.length,1024)
 assert.equal(draws.reduce((n,row)=>n+row.at(-1),0),held.hits)
 assert.deepEqual(draws.map(row=>row.at(-4)).sort((a,b)=>a-b),held.samples)
 assert.ok(draws.every(row=>row.length===header.length&&r.solve(row.slice(2,-4))[output]===row.at(-4)))
 assert.equal(held.hits,held.samples.filter(y=>Math.abs(y-base.target)<=base.band).length)
 assert.ok(Math.abs(held.rmse-Math.sqrt(held.samples.reduce((s,y)=>s+(y-base.target)**2,0)/1024))<1e-9)
 assert.ok(held.samples.every((y,i)=>Number.isFinite(y)&&(!i||held.samples[i-1]<=y)))
 assert.ok(x.lo<=x.median&&x.median<=x.hi)
 assert.equal(free.length,2)
 assert.equal(values[r.inputs.findIndex(a=>a[0]==='Viscosity')],base.viscosity)
 const links=matchLinks(x,base)
 for(const href of [links.builder,links.tolerances,links.arena]){
  const q=new URL(href,'https://example.org').searchParams
  assert.equal(q.get('robot'),r.id)
  values.forEach((v,i)=>assert.equal(+q.get('input'+i),v))
 }
 for(const u of [0,.75,1]){
  const input=vary(r,values,50,Array(values.length).fill(u))
  r.inputs.forEach(([,unit,a,b],i)=>assert.ok(input[i]>=a&&input[i]<=b,unit))
  if(r.id==='chain')assert.ok(Number.isInteger(input[2]))
 }
 assert.deepEqual(initialValues(r),r.inputs.map(a=>a[5]))
}
const table=matchTable(rows,base)
assert.ok(table.every(row=>row.join(',').split(',').length===table[0].length))
assert.equal(table.length,9)
const chain=rows.find(x=>x.r.id==='chain')
assert.equal(vary(chain.r,chain.values,10,[.5,.5,.5,.5,.5])[0],76)
assert.equal(chain.held.hits,0)
assert.equal(rows.find(x=>x.r.id==='roller').held.hits,358)
assert.equal(rows.find(x=>x.r.id==='helix').held.hits,1005)
for(const x of matchRobots({...base,spread:0})){
 assert.equal(x.lo,x.hi)
 assert.equal(x.median,x.nominal)
 assert.equal(x.held.hits,Math.abs(x.nominal-base.target)<=base.band?1024:0)
}
for(const x of matchRobots({...base,target:1e8,spread:50,viscosity:.5,seed:4294967295})){
 assert.equal(x.held.hits,0)
 if(x.nominal>180)assert.equal(matchLinks(x,base).arena,null)
}
console.log('Speed matching passed. 8 models, 29,634 nominal points, 8,192 fresh evaluations per comparison.')
