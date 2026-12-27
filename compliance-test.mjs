import assert from 'node:assert/strict'
import {solveTube,pair,analytic,options,section,readOutlet,errors} from './src/compliant-tube.js'
const s=options(new URLSearchParams())
const {soft,rigid,relative}=pair(s)
assert(relative<5e-6)
for(const line of rigid.results){
 const exact=analytic({...s,pressure:line.inlet,coupling:0})
 assert(Math.abs(line.q[0]-exact)<1e-11)
 assert(Math.abs(line.q[48]-exact)<1e-11)
 assert.equal(line.stored,0)
 assert.equal(section(line,3)[2],250)
}
assert(soft.results[260].q[48]<-.05)
assert(soft.throughput>rigid.throughput)
const flat=solveTube({...s,drive:0,pressure:0})
assert(flat.results.every(f=>f.q.every(x=>x===0)&&f.a.every(x=>x===1)))
const pump=solveTube({...s,pressure:0,mode:'stationary'})
assert(pump.results.every(f=>Math.abs(f.q[0]+f.q[48])<1e-10))
for(const mode of ['travelling','stationary','steady']){
 for(const viscosity of [3,20])for(const damping of [0,300]){
  const r=pair({...s,mode,viscosity,damping,coupling:.25,drive:2,pressure:2})
  assert(r.relative<1e-5)
  assert(r.soft.worst<5e-10&&r.soft.worstCell<1e-9)
  assert(r.soft.results.every(line=>line.a.every(a=>a>.1)))
 }
}
const a=solveTube(s,24,200),b=soft,c=solveTube(s,96,800)
assert(Math.abs(c.throughput-b.throughput)<Math.abs(b.throughput-a.throughput))
const sample=[[0,0],...soft.results.filter((_,i)=>i&&i%40===0).map(f=>[f.t,f.q[48]])]
assert.deepEqual(readOutlet('time_s,outlet_ul_s\n'+sample.join('\n')),sample)
assert(errors(soft,sample).every(a=>Math.abs(a)<1e-10))
for(const bad of ['4.2,1','3.9,0','4,NaN','4,','4,2,1'])assert.throws(()=>readOutlet('time_s,outlet_ul_s\n'+sample.join('\n')+'\n'+bad))
assert.deepEqual(options(new URLSearchParams('mode=toString&pressure=3&coupling=-1&viscosity=NaN&drive=&damping=1e9')),s)
console.log('Tube tests passed', {volumes:[a,b,c].map(r=>r.throughput),rigid:rigid.throughput,maxImbalance:soft.worst,steadyError:relative})
const {identifyWall,demoOutlet}=await import('./src/compliant-tube.js')
const obs=demoOutlet(s),fitted=await identifyWall(s,obs)
assert.equal(fitted.coupling,.16)
assert.equal(fitted.damping,120)
assert(fitted.test<fitted.before)
const swapped=await identifyWall(s,obs.map(([t,y],i)=>[t,i<fitted.cut?y:y+10]))
assert.equal(swapped.coupling,fitted.coupling)
assert.equal(swapped.damping,fitted.damping)
assert.equal(swapped.train,fitted.train)
assert(swapped.test>9)
assert.equal(await identifyWall(s,obs,()=>false),null)
await assert.rejects(()=>identifyWall(s,obs.slice(0,10)))
console.log('Recovered synthetic wall properties with no leakage from the held-out readings',fitted)
