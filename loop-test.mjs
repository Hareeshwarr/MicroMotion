import assert from 'node:assert/strict'
import {robots, initialValues} from './src/library.js'
import {optimise,tournament} from './src/loop-core.js'
import {spec,study,pass} from './src/tolerance-core.js'

function input(r,output=0){
 const v=initialValues(r),target=r.solve(v)[output]
 return {robot:r.id,v,output,target,band:Math.abs(target)*.10||1,spread:5,radius:25,locked:v.map(()=>false),seed:8388,rounds:4}
}
function run(s){
 const g=optimise(s)
 let p=g.next(),round=0,best=null,count=0
 while(!p.done){
  const a=p.value
  assert.equal(a.round,++round)
  assert.equal(a.history.length,round)
  assert.equal(a.history.at(-1).round,round)
  assert.equal(a.history.at(-1).found,a.best.round)
  assert.deepEqual(a.history.at(-1).v,a.best.v)
  assert.ok(a.candidates>=count)
  assert.ok(!best||best.hits<a.best.hits||best.hits===a.best.hits&&best.rms>=a.best.rms)
  assert.ok(!a.best.samples)
  count=a.candidates;best=a.best
  p=g.next()
 }
 const result=p.value
 assert.equal(round,s.rounds)
 assert.deepEqual(best.v,result.best.v)
 assert.equal(result.candidates,count)
 return result
}
for(const robot of robots)for(const output of [0,1]){
 const s=input(robot,output)
 s.locked[2]=true
 const saved=structuredClone(s)
 const {best,baseline,history,gain,loss,low,high,delta,testN,trainN}=run(s)
 assert.deepEqual(s,saved)
 for(const c of [...history,best,baseline]){
  assert.equal(c.v[2],s.v[2])
  c.v.forEach((x,i)=>{
   const [,,a,b,step]=robot.inputs[i]
   assert.ok(a<=x&&x<=b)
   assert.ok(Math.abs(x-s.v[i])<=(b-a)*s.radius/100+1e-9)
   if(x!==s.v[i])assert.ok(Math.abs((x-a)/step-Math.round((x-a)/step))<1e-8)
  })
  assert.equal(c.nominal,robot.solve(c.v)[output])
  assert.equal(c.hits+c.above+c.below,c.samples?testN:trainN)
  assert.ok(Number.isFinite(c.rms))
 }
 for(const c of [best,baseline]){
  assert.equal(c.samples.length,testN)
  assert.equal(c.samples.filter(x=>pass(x,s)).length,c.hits)
  assert.equal(c.rate,c.hits/testN)
  assert.ok(c.p05<=c.p50&&c.p50<=c.p95)
  assert.equal(c.worst.value,robot.solve(c.worst.v)[output])
  assert.equal(Math.abs(c.worst.value-s.target),Math.max(...c.samples.map(y=>Math.abs(y-s.target))))
 }
 assert.equal(delta,best.rate-baseline.rate)
 assert.equal(delta,(gain-loss)/testN)
 assert.ok(-1<=low&&low<=delta&&delta<=high&&high<=1)
}
const s={...input(robots[1]),...spec(new URLSearchParams('robot=capsule')),rounds:12}
const example=run(s)
assert.deepEqual(example,run(s))
assert.notDeepEqual(example.best.samples,run({...s,seed:8389}).best.samples)
assert.ok(example.best.rate>example.baseline.rate)
assert.deepEqual(example.baseline.samples,study(s).y)
assert.deepEqual(example.best.samples,study({...s,v:example.best.v}).y)
for(const noSearch of [{locked:s.locked.map(()=>true)},{radius:0}]){
 const a=run({...s,...noSearch})
 assert.equal(a.candidates,1)
 assert.equal(a.delta,0)
 assert.deepEqual(a.baseline,a.best)
 assert.ok(a.low<0&&a.high>0)
 assert.ok(a.best.samples.some(y=>y!==a.best.nominal))
}
const flat=run({...s,spread:0,target:-100})
assert.equal(flat.best.above,flat.testN)
assert.ok(flat.best.samples.every(y=>y===flat.best.nominal))
for(const invalid of [{robot:'unknown'},{locked:[]},{v:[NaN]},{rounds:0},{rounds:101},{output:2},{spread:51},{seed:-1},{radius:101},{target:Infinity},{band:0}]){
 assert.throws(()=>optimise({...s,...invalid}).next())
}
const finalists=[0,1,2,3].map(i=>run({...s,seed:s.seed+i}).history.at(-1))
const result=tournament(s,finalists)
assert.deepEqual(result,tournament(s,finalists.map(c=>({v:c.v,round:c.round}))))
assert.equal(result.screen.length,4)
assert.equal(result.screenN,1024)
assert.deepEqual(result.baseline,example.baseline)
assert.ok(result.index>=0)
assert.equal(result.screen[result.index].rate,Math.max(...result.screen.map(x=>x.rate),result.original.rate))
assert.deepEqual(result.best.v,finalists[result.index].v)
assert.deepEqual(result.best.samples,study({...s,v:result.best.v}).y)
result.screen.forEach((c,i)=>{
 assert.deepEqual(c.v,finalists[i].v)
 assert.equal(c.hits+c.below+c.above,result.screenN)
 assert.ok(!c.samples)
})
assert.equal(tournament(s,[example.baseline]).index,-1)
assert.equal(tournament(s,[example.best,example.best]).index,0)
assert.throws(()=>tournament(s,[]))
assert.throws(()=>tournament(s,[...finalists,example.best]))
assert.throws(()=>tournament({...s,radius:0},[example.best]))
assert.throws(()=>tournament(s,[{v:[],round:1}]))
console.log('Design loop verified on 24 outputs, including locked inputs, bounds, tournament selection, independent audit, failure cases and deterministic replay.')
