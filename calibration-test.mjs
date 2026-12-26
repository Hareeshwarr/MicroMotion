import assert from 'node:assert/strict'
import {estimate,syntheticSweep,fitDefaults,parseSweep} from './src/calibration.js'
import {robots,initialValues} from './src/library.js'

let runs=0
for(const robot of robots){
  const v=initialValues(robot)
  const axis=robot.parts[0].input,fit=fitDefaults[robot.id]
  const s=syntheticSweep(robot,v,axis,fit,0)
  assert.deepEqual(s,syntheticSweep(robot,v,axis,fit,0))
  const got=estimate(robot,v,{axis,fit,out:0},s.rows)
  assert.equal(got.ambiguous,false)
  assert.ok(Math.abs(got.p-s.truth)<=robot.inputs[fit][4])
  assert.ok(got.test.rmse<got.test.baseline)
  for(const split of ['interleave','upper']){
    const rows=s.rows.flatMap(a=>[a,a])
    const result=estimate(robot,v,{axis,fit,out:0},rows,split)
    const changed=rows.map(([x,y],i)=>[x,result.points[i].held?y+200:y])
    const after=estimate(robot,v,{axis,fit,out:0},changed,split)
    assert.equal(after.p,result.p)
    assert.notEqual(after.test.rmse,result.test.rmse)
    assert.deepEqual(after.train,result.train)
    for(const p of result.points)assert(!result.points.some(q=>p.x===q.x&&p.held!==q.held))
    assert.equal(result.test.n+result.train.n,rows.length)
  }
  for(let axis=0;axis<v.length;axis++)for(let fit=0;fit<v.length;fit++)if(fit!==axis){
    for(let out=0;out<2;out++){
      const {rows}=syntheticSweep(robot,v,axis,fit,out)
      const r=estimate(robot,v,{axis,fit,out},rows)
      assert.ok(Number.isFinite(r.test.rmse))
      assert.ok(r.train.rmse<=r.train.baseline+1e-8)
      for(const p of r.points){
        const sample=r.fitValues.slice()
        sample[axis]=p.x
        assert.equal(p.pred,robot.solve(sample)[out])
      }
      runs++
    }
  }
  assert.deepEqual(v,initialValues(robot))
}
const r=robots.find(r=>r.id==='janus'),v=initialValues(r)
const data=syntheticSweep(r,v,0,3,0)
const flat=estimate(r,v,{axis:0,fit:3,out:0},data.rows)
assert.equal(flat.ambiguous,true)
assert.deepEqual(flat.fitValues,v)
const csv='\uFEFFRun,X,y\r\n1,1,1.2\n2,2,3\n3,3,3\n4,4,6\n5,5,\n6,6,7e-2\n7,7,-1.2'
assert.deepEqual(parseSweep(csv,r.inputs[0]),{rows:[[1,1.2],[2,3],[3,3],[4,6],[6,.07],[7,-1.2]],missing:1})
for(const bad of [csv.replace('X','x,y'),csv.replace('3,3,3','3,3,NaN'),csv.replace('1,1,1','1,99,1'),csv.replace('6,6,','6,1,'),csv.replace('5,5,','5,5,=A1'),csv.replace('X','u')])assert.throws(()=>parseSweep(bad,r.inputs[0]))
console.log('Calibration passed for '+runs+' axis / parameter / output combinations, training isolation, ties and CSV checks.')
