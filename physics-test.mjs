/** Determinism and limit checks. No laboratory hardware or browser required. */
import assert from 'node:assert/strict'
import {performance} from 'node:perf_hooks'
import vm from 'node:vm'
import {build} from 'esbuild'
import {initialize, Engine} from './src/physics-worker.js'
import {solve} from './model.js'
const e=await initialize()
assert(e.wasm,'Expected Rapier3D in Node')
const reset=(a,b)=>e.handle({type:'reset',a,b})
const step=n=>e.handle({type:'step',n})
function run(n,size=500){
 let frame
 while(n>0){const len=Math.min(n,size);frame=step(len);n-=len}
 return frame
}
const close=(x,y,err)=>assert.ok(Math.abs(x-y)<=err,`${x} not within ${err} of ${y}`)
function finite(s){
 for(const [k,v] of Object.entries(s))if(typeof v==='number')assert(Number.isFinite(v),k)
 assert(s.radii.every(r=>Number.isFinite(r)&&r>0))
 assert(s.series instanceof Float64Array&&s.series.every(Number.isFinite))
 close(Math.hypot(...s.q),1,.0001)
}
// Frame boundaries must not change evolution, paired perturbations, or samples.
for(const family of ['capsule','magnetic','soft','acoustic','light','biohybrid','janus','electric','gripper']){
 const params={family,frequency:['gripper','soft'].includes(family)?1.5:22}
 const zero=reset(params,params);assert.equal(zero.t,0)
 const start=performance.now()
 let energy=0,contact=0,maxForce=0,points=0,history=[]
 for(let j=1;j<=100;j++){
  const {a,b,t}=step(100)
  assert.equal(t,j/50);finite(a);assert.deepEqual(a,b)
  assert(a.energy>=energy);energy=a.energy
  contact+=+a.contact;maxForce=Math.max(maxForce,a.force)
  for(let i=0;i<a.series.length;i+=6){
   assert.equal(a.series[i],++points/500)
   history.push(a.series[i+1])
  }
  if(family==='gripper')assert(a.stroke>=.597)
  if(family==='capsule')assert(a.residual<.01)
 }
 assert.equal(points,1000)
 assert(energy>0)
 if(['capsule','gripper'].includes(family))assert(contact>0&&maxForce>0)
 const ms=performance.now()-start
 reset(params)
 const repeat=[]
 for(const n of [...Array(72).fill(137),136]){
  const {series}=step(n).a
  for(let i=0;i<series.length;i+=6)repeat.push(series[i+1])
 }
 assert.deepEqual(repeat,history)
 console.log(family,'· 2 simulated seconds, twin lanes + checks in',Math.round(ms),'ms')
}
reset({family:'capsule',amplitude:0,wave:0})
let fixed=run(5000).a
close(fixed.x,0,1e-8);assert.equal(fixed.energy,0);assert(!fixed.contact)
reset({family:'capsule',amplitude:0,pressure:0},{family:'capsule',amplitude:0,pressure:20})
const pressure=run(2000)
assert(pressure.a.radii.every(v=>Math.abs(v-6.4)<1e-7))
assert(Math.min(...pressure.b.radii)<5.4)
const p={family:'capsule',frequency:22,seed:5}
reset(p,p)
run(1000)
e.handle({type:'fault',key:'friction',duration:.2,side:'b'})
let {a,b}=run(999)
assert.equal(a.faults.length,0);assert.deepEqual(b.faults,['friction'])
assert.notEqual(a.x,b.x)
assert.equal(step(1).b.faults.length,0)
reset(p,p)
e.handle({type:'fault',key:'spasm',duration:.5,side:'b'})
;({a,b}=run(750))
assert(b.normal>a.normal)
assert(b.radii.some((r,i)=>r<a.radii[i]-.1))
reset(p,p)
for(const key of ['bubble','freeze','glare'])e.handle({type:'fault',key,duration:.3,side:'a'})
;({a,b}=run(1200))
assert.deepEqual(a.faults,['freeze','glare','bubble'])
assert.equal(a.x,b.x,'Optical faults must not change the mechanical state.')
reset({family:'magnetic',frequency:18},{family:'magnetic',frequency:18})
e.handle({type:'fault',key:'brownout',side:'b',duration:3})
;({a,b}=run(10000))
const expected=solve({frequency:18,field:6,viscosity:2.5,flow:12,pitch:13,radius:3,turns:4}).metrics
close(a.angle/(2*Math.PI*2),18,.1)
close(a.x*1000/2,expected.speed,1.2)
assert(a.mason<1&&b.mason>1&&b.x<a.x)
reset({family:'magnetic',frequency:60})
const slipping=run(15000).a
const slipExpected=solve({frequency:60,field:6,viscosity:2.5,flow:12,pitch:13,radius:3,turns:4}).metrics
close(slipping.angle/(2*Math.PI*3),slipExpected.rate,.4)
assert(slipping.mason>1)
// Brownian diffusion along a single axis should give E[x²] = 2 D t.
let m2=0
const N=600
for(let i=1;i<=N;i++){
 reset({family:'janus',amplitude:0,flow:0,seed:i})
 const f=run(500).a
 assert(f.pe===0&&f.re===0);m2+=(f.x*.001)**2
}
const D=1.380649e-23*298.15/(6*Math.PI*.0025*1e-6)
close(m2/(N*2*D*.1),1,.2)
console.log('Brownian sample/predicted mean-square displacement',m2/(N*2*D*.1))
e.free()
const fallback=new Engine(false)
for(const family of ['gripper','capsule']){
 fallback.handle({type:'reset',a:{family}})
 const f=fallback.handle({type:'step',n:500}).a
 finite(f);assert.equal(f.engine,'CPU fallback')
}
fallback.free()
// Run the same bundled Worker entrypoint against a message port substitute.
const script=await build({entryPoints:['src/physics-worker.js'],write:false,platform:'browser',format:'iife',bundle:true,minify:true})
const output=[]
const self={performance,crypto,postMessage:(frame,transfer=[])=>output.push(structuredClone(frame,{transfer}))}
vm.runInNewContext(script.outputFiles[0].text,{self,console,performance,setTimeout,clearTimeout,TextDecoder,TextEncoder,WebAssembly,Response,URL,Request,atob,btoa,crypto})
await self.onmessage({data:{type:'reset',a:{family:'capsule'},b:{family:'magnetic'}}})
await self.onmessage({data:{type:'step',n:100}})

assert.equal(output[0].engine,'Rapier3D')
assert.equal(output[1].type,'frame');assert.equal(output[2].a.series.length,60)
assert.equal(output[2].b.series.length,60)
console.log('Bundled worker, transfers, fallback, joint mechanics and regression tests passed.')
const {ensemble}=await import('./src/ensemble.js')
const phases=ensemble(8388,4),free=ensemble(8388,0)
const prior=phases.sample(1.22),ordered=phases.sample(12),uncoupled=free.sample(12)
assert(ordered>.95&&uncoupled<.05)
assert.equal(phases.sample(1.22),prior)
assert.equal(phases.sample(12),ordered)
console.log('10,000 oscillators, replay exact. R at 12 for K=4 and K=0',ordered,uncoupled)
