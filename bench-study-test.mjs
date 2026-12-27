import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {makeStudy,blank,readSheet,sheet,simulate,report,analyse,amplitude} from './src/bench-study-core.js'
import {robots,initialValues} from './src/library.js'
import {search} from './src/batch-core.js'
const reference=JSON.parse(readFileSync('src/reference23.json'))
const s=makeStudy(reference)
assert.deepEqual(s.inputs[1],[2,37,.2,21,14])
assert.equal(s.order.filter(k=>k==='A').length,12)
assert.deepEqual(s.order,makeStudy(reference).order)
assert.notDeepEqual(s.order,makeStudy(reference,24,8390).order)
for(const n of [0,5,257,23.5])assert.throws(()=>makeStudy(reference,n))
const empty=blank(s)
empty[0][1]=.933
assert.equal(analyse(s,empty).n,0)
assert.equal(analyse(s,empty).p,null)
assert.deepEqual(readSheet(s,sheet(s,empty)).rows,empty)
const win=s.order.map(()=>[1.9,.94])
const result=analyse(s,win)
assert.deepEqual(result.hit,[0,24])
assert.equal(result.gain,24)
assert.equal(result.p,2**-23)
assert.equal(result.intervals[1][1],1)
assert.equal(result.intervals[0][0],0)
win[0][1]=null
assert.equal(analyse(s,win).p,null)
const demo=simulate(s,1)
const text=sheet(s,demo,true)
assert.deepEqual(readSheet(s,text),{rows:demo,demo:true})
assert(report(s,demo,true).includes('Synthetic stress test'))
const wrong=makeStudy({...reference,job:{...reference.job,band:.1}})
assert.throws(()=>readSheet(wrong,text))
for(const t of [text.replace(',mm,',',cm,'),text.replace('synthetic','bench'),text.replace(',2,',',1,'),text.replace('pair','abc'),text.replace(String(demo[0][0]),'Infinity'),text.replace(/,1,\w,/,',1,X,')])assert.throws(()=>readSheet(s,t))
function trace(f,a){
 return ['time_s,position_mm',...Array.from({length:1001},(_,i)=>{
  const t=i/500
  return [t,8+.09*t+a*Math.sin(2*Math.PI*f*t+.73)].join(',')
 })].join('\n')
}
const signal=trace(21,.935)
const fit=amplitude(signal,21)
assert(Math.abs(fit.stroke-.935)<1e-10)
assert(Math.abs(fit.drift-.09)<1e-10)
assert(fit.residual<1e-10)
assert(amplitude(signal,22).residual>.6)
for(const t of [signal.replace('mm','cm'),signal.replace('0.002,','0,'),signal.replace('0.002,','0.4,'),signal.split('\n').slice(0,30).join('\n')])assert.throws(()=>amplitude(t,21))
for(const r of robots)for(const output of [0,1]){
 const v=initialValues(r),target=r.solve(v)[output]
 const study=makeStudy(search({robot:r.id,v,output,target,band:Math.abs(target||1)/10,locked:v.map(()=>false),radius:12,spread:5,seed:8388,size:0}))
 assert.deepEqual(readSheet(study,sheet(study)).rows,blank(study))
}
if(process.argv[2]){
 const dir=process.argv[2]
 writeFileSync(dir+'/Capsule-run-sheet.csv','\ufeff'+sheet(s))
 writeFileSync(dir+'/Capsule-synthetic-pairs.csv','\ufeff'+text)
 writeFileSync(dir+'/Capsule-synthetic-trace-B.csv',signal)
 writeFileSync(dir+'/Capsule-synthetic-report.md',report(s,demo,true))
}
console.log('24 model outputs, balanced order, partial imports, corruption, exact paired inference and calibrated signal fits passed.')
