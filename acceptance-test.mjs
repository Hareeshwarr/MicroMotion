import assert from 'node:assert/strict'
import {robots,initialValues} from './src/library.js'
import {assess,designPlan,example,readMeasurements,sheet,report,wilson,acceptanceRule} from './src/acceptance.js'
const plan=s=>designPlan(new URLSearchParams(s))
const near=(a,b)=>assert(Math.abs(a-b)<1e-8)
near(wilson(5,10)[0],0.2365930905)
near(wilson(5,10)[1],0.7634069095)
near(wilson(0,10)[0],0)
near(wilson(10,10)[1],1)
assert.throws(()=>wilson(0,0))
assert.throws(()=>wilson(42,40))
for(const required of [1,30,50,75,90,95,99,99.9]){
 for(const planned of [5,20,35,36,60,120,400,5000]){
  const {k,min}=acceptanceRule({required,planned})
  assert(wilson(min,min)[0]>=required/100)
  if(min>1)assert(wilson(min-1,min-1)[0]<required/100)
  if(k<=planned)assert(wilson(k,planned)[0]>=required/100)
  if(k>0)assert(wilson(Math.min(planned,k-1),planned)[0]<required/100)
 }
}
const ref=plan('target=10&band=1&planned=60&required=90')
assert.equal(acceptanceRule(ref).k,59)
assert.equal(acceptanceRule(ref).min,35)
assert.equal(assess(ref,[9,10,11]).k,3)
assert.equal(assess(ref,[9,10,11]).sd,1)
assert.equal(assess(ref,Array(59).fill(10)).status,'Collection in progress')
assert.equal(assess(ref,Array(60).fill(10)).status,'Meets the planned threshold')
assert.equal(assess(ref,[...Array(58).fill(10),8,12]).status,'Inconclusive at this sample size')
assert.equal(assess(ref,Array(60).fill(0)).status,'Below the planned threshold')
assert.deepEqual(readMeasurements('run,value\n1,1\n2,-.4\n3,1e3\n4,',ref),[1,-.4,1e3])
assert.deepEqual(readMeasurements('value\r\n3\r\n0',ref),[3,0])
for(const bad of ['run,value\n2,8','run,value\n1,8\n1,8','value\n8\n\n9','value\nNaN','value\nInfinity','value\n=1+1','value\n1e15','value\n1,2','value\n','run,value,unit\n1,30,mm/s','value\n'+'1\n'.repeat(61)])assert.throws(()=>readMeasurements(bad,ref))
assert.deepEqual(plan('robot=unknown&input1=xyz&target=nan&planned=-3&required=100&band=0'),plan(''))
for(const r of robots)for(const output of [0,1]){
 const p=plan('robot='+r.id+'&output='+output)
 assert.equal(p.r.id,r.id)
 assert.deepEqual(p.v,initialValues(r))
 assert.equal(r.solve(p.v)[output],p.nominal)
 const values=example(p)
 assert.deepEqual(values,example(p))
 assert.deepEqual(values,readMeasurements(sheet(p,values),p))
 assert.deepEqual(values.slice(0,3),readMeasurements(sheet(p,values.slice(0,3)),p))
 assert(report(p,values,'demo').includes('Synthetic data only'))
 assert.equal(assess(p,values).n,p.planned)
}
console.log('Bench verification · 24 robot outputs, Wilson boundaries, series provenance, fixed plans, CSV round trips and invalid inputs passed.')
