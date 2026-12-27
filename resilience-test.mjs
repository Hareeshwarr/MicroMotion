import assert from 'node:assert/strict'
import {settings,run,scenarios,kinds,reference,compare,pairedData,identifyCSV,auditCSV,traceCSV} from './src/resilience-core.js'
import {transfer,analyse} from './src/paired-core.js'
import {parseCSV,identify} from './src/identify-core.js'
import {projectURL} from './src/projects.js'
import {simulate,tune} from './src/servo-core.js'
const s=settings(new URLSearchParams()),r=run(s)
assert.deepEqual(settings(new URLSearchParams('seed=<x>&fault=x&risk=101&fallback=-1')),s)
const dest='/resilience?'+new URLSearchParams({...s,trial:131,cursor:502})
assert.equal(projectURL(dest),dest)
assert.deepEqual(r,run(s))
assert.equal(r.tested,216)
assert.equal(r.rows.length,192)
assert.equal(scenarios(s,true).length,20)
assert(!scenarios(s,true).some(d=>d.fault==='combined'))
assert.notDeepEqual(scenarios({...s,seed:s.seed+1}),scenarios(s))
assert.equal(r.total.wins,122)
assert.equal(r.total.losses,70)
assert.equal(auditCSV(r).trim().split('\n').length,193)
const stats=analyse(transfer(pairedData(s,r)))
assert.equal(stats.n,192)
assert.equal(stats.wins,122)
assert(Math.abs(stats.effect-(r.total.nominal-r.total.robust))<1e-12)
const freeze=compare(s,r,reference('freeze'))
assert.equal(freeze.b.alarm,452)
assert(freeze.b.rms<freeze.a.rms)
assert.equal(traceCSV(freeze).trim().split('\n').length,1001)
assert.equal(freeze.a.rms,simulate(s,tune(s)).rms)
assert.equal(freeze.b.rows[451].recovering,false)
assert.equal(freeze.b.rows[580].recovering,false)
for(const key of Object.keys(kinds)){
 assert.equal(r.groups[key].n,32)
 const t=compare(s,r,reference(key))
 if(!['freeze','combined'].includes(key))assert.equal(t.b.alarm,-1)
}
for(const d of r.rows){
 const t=compare(s,r,d)
 assert.equal(t.a.rms,d.nominal)
 assert.equal(t.b.rms,d.robust)
 const values=identify(parseCSV(identifyCSV(t.b))).fit
 const truth=[s.input0*d.mass,s.input1*d.stiffness,s.input2*d.damping]
 values.forEach((v,i)=>assert(Math.abs(v/truth[i]-1)<1e-6))
}
const noModel=run({...s,fallback:0})
assert(noModel.rows.every(r=>r.predicted===0&&r.unprotected===r.robust))
console.log('Passed 192 controller replays, paired transfers, mechanical fits and detector checks.',stats.effect,stats.interval)
import {sensorSweep,sweepCSV} from './src/resilience-core.js'
const sweep=sensorSweep(s,r.best)
assert.equal(sweepCSV(sweep).split('\n').length,13)
assert.deepEqual(sweep[0].repeat,sweep[0].guarded)
assert.equal(sweep[0].repeat.falseAlarms,0)
assert.equal(sweep[0].repeat.misses,3)
for(const guard of [0,1]){
 const a=run({...s,resolution:5,guard})
 assert.deepEqual(a.best,r.best)
 const v=sweep.find(x=>x.resolution===5)[guard?'guarded':'repeat']
 assert.equal(a.total.robust,v.mean)
 assert.equal(a.total.falseAlarms,v.falseAlarms)
 assert.equal(a.total.missed,v.misses)
}
console.log('Resolution sweep matches independent fresh runs',sweep[2])
