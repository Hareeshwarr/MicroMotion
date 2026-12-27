import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {robots,initialValues} from './src/library.js'
import {spec,encode,study,bounds} from './src/tolerance-core.js'
import {plan,setup,improvement,readSheet,seedDemo,demoPoint} from './src/adaptive-core.js'
import {buildAssembly} from './src/assembly.js'
import {section,vectorSlice} from './src/sections.js'
import {kits} from './src/kits.js'
import {inputs,experiment,bounce,force,frames} from './src/impact-core.js'
import {benchmarkHorizon,benchmarkTable,horizons} from './src/track-benchmark.js'
import {newProject,projectBundle,readProject} from './src/projects.js'
const tracks=JSON.parse(readFileSync('instruments/motion.json'))
const close=(x,y,eps=1e-8)=>assert(Math.abs(x-y)<eps,x+' != '+y)
for(const r of robots){
 for(const [,preset] of kits[r.id]){
  const v=Object.assign(initialValues(r),preset)
  assert(v.every((x,i)=>x>=r.inputs[i][2]&&x<=r.inputs[i][3]))
  assert(r.solve(v).every(Number.isFinite))
 }
 const g=buildAssembly(r,initialValues(r))
 for(let axis=0;axis<3;axis++){
  const cut=section(g,axis,50)
  const svg=vectorSlice(cut,g.userData.unit,axis)
  assert(!/NaN|Infinity/.test(svg))
  assert(cut.segments.flat(2).every(Number.isFinite))
 }
 for(const output of [0,1]){
  const q=new URLSearchParams({robot:r.id,n:1024,output,budget:2}),s=spec(q)
  assert.deepEqual(spec(new URLSearchParams(encode(s))),s)
  const a=study(s)
  assert(a.y.every(Number.isFinite)&&a.z.every(Number.isFinite))
  assert(a.indices.every(i=>i===null||i>=0))
  close(a.delta,a.after.rate-a.before.rate)
  for(const row of a.inputs)for(let j=0;j<row.length;j++){
   const [lo,hi]=bounds(r,s,j),d=r.id==='chain'&&j===2?.5:0
   assert(row[j]>=lo-d&&row[j]<=hi+d)
  }
  const gp=setup(q),demo=seedDemo(gp)
  for(let i=0;i<5;i++){
   const {next}=plan(gp,demo)
   assert(next&&!next.used&&Number.isFinite(next.mean)&&next.sd>=0&&next.score>=0)
   demo.push(demoPoint(gp,next.x))
  }
  assert.deepEqual(readSheet(gp,['x,y',...demo.map(row=>row.join(','))].join('\n')),demo)
  assert.throws(()=>readSheet(gp,'x,y\n,2'))
 }
}
const plain=spec(new URLSearchParams()),a=study(plain)
assert.equal(a.mask,8)
assert.equal(a.before.rate,2267/4096)
assert.equal(a.after.rate,2703/4096)
assert.deepEqual(a.indices,study(plain).indices)
const fixed=study({...plain,tolerances:plain.v.map(()=>0)})
assert(fixed.indices.every(z=>z===null)&&fixed.delta===0)
close(improvement(0,1,0,1),.36874638,1e-6)
const p=inputs(new URLSearchParams()),z=experiment(p)
assert.equal(z.reference.length,frames+1)
assert(z.linearError<16&&z.stepError<10)
assert(z.progressive.peak>z.linear.peak&&z.progressive.penetration<z.linear.penetration)
assert.equal(force(p,-1,.01),0)
assert.equal(force(p,.00001,-10),0)
close(bounce({...p,damping:0}),1,1e-5)
const linear=experiment({...p,gain:0})
assert.deepEqual(linear.linear.seq,linear.progressive.seq)
for(const v of [0,1,2,3,4,5,6,7])assert.equal(readProject(projectBundle(newProject('Example',v))).name,'Example')
const groups=horizons.map(h=>benchmarkHorizon(tracks,h,true))
assert.equal(benchmarkTable(groups).length,81)
const injected=structuredClone(tracks)
injected[1].samples[32][1]+=400
const other=benchmarkHorizon(injected,5,true)
assert.equal(injected[1].group,injected[0].group)
assert.deepEqual(other.scores[0].weights,groups[1].scores[0].weights)
assert.notDeepEqual(other.scores.at(-1).weights,groups[1].scores.at(-1).weights)
assert.equal(groups[1].both,19)
console.log('12 assemblies, 24 response studies and adaptive plans, 8 project templates, contact convergence, analytic EI and group isolation passed.')
