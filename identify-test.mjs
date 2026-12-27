import assert from 'node:assert/strict'
import {example,parseCSV,inputCSV,identify,replay,resultCSV} from './src/identify-core.js'
import {simulate,tune,config} from './src/servo-core.js'
const close=(a,b,eps=1e-5)=>assert.ok(Math.abs(a-b)<=eps, a+' ≠ '+b)
const input=example(),fit=identify(input)
const csv=inputCSV(input)
assert.deepEqual(parseCSV(csv).position,input.position)
assert.deepEqual(parseCSV(csv).force,input.force)
assert.deepEqual(identify(parseCSV(csv)),fit)
assert.equal(resultCSV(input,fit).split('\n').length,1201)
assert.deepEqual(fit.warnings,[])
assert.ok(fit.kappa>1&&fit.kappa<100)
assert.ok(fit.errors[1]<.0022)
assert.ok(fit.initial[1]>20*fit.errors[1])
fit.fit.forEach((x,i)=>close(x,input.truth[i],.004*x))
const shifted=identify(example('shift'))
assert.deepEqual(shifted.fit,fit.fit)
assert.ok(shifted.warnings.length>0&&shifted.errors[1]>10*fit.errors[1])
assert.throws(()=>identify(example('flat')),/No drive/)
for(const text of [csv.replace('0,0,','1,0,'),csv.replace('0,0,','0,NaN,'),csv.replace('position_mm','position_um'),csv.slice(0,1300),csv.replace('0,0,','0,=3,'),csv.replace('0,0,','0,1001,')])assert.throws(()=>parseCSV(text))
for(const fault of ['freeze','bias','drop','load','none']){
 const s=config(new URLSearchParams({fault}))
 const r=simulate(s,tune(s))
 const virtual={force:r.rows.map(t=>t.applied+t.load),position:r.rows.map(t=>t.x)}
 const fitted=identify(virtual)
 fitted.fit.forEach((v,i)=>close(v,s['input'+i]))
}
for(const v of [[.5,100,.02],[2.5,48,1],[5,10,.72],[4.3,79.3,.032],[1.2,26,.18]]){
 const position=replay(input.force,v)
 const a=identify({force:input.force,position})
 a.fit.forEach((x,i)=>close(x,v[i],.0002*v[i]))
}
const critical=replay(Array(401).fill(10),[2,50,1])
for(const i of [0,1,10,30,50,200,400]){
 const a=Math.sqrt(50/.002)*i*.001
 close(critical[i],.2*(1-(1+a)*Math.exp(-a)),1e-12)
}
console.log('Identification · synthetic, held-out shift, five servo faults, critical damping, CSV and bounds passed.',fit.fit,fit.errors)
