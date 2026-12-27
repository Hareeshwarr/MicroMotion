import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {robots,initialValues} from './src/library.js'
import {search,specification,audit,auditN} from './src/batch-core.js'
import {notebook} from './src/notebook23.js'
const source=readFileSync('src/batch.py','utf8')
const example=JSON.parse(readFileSync('src/reference23.json'))
const checks=[]
for(const r of robots)for(const output of [0,1]){
 const v=initialValues(r),target=+r.solve(v)[output].toPrecision(6)
 const job={robot:r.id,output,v,locked:v.map(()=>false),radius:12,spread:5,seed:8388,size:0,target,band:+(Math.abs(target)*.1).toPrecision(4)}
 const result=search(job),x=audit(result)
 assert.equal(x.replay,result.hits)
 assert.equal(x.selected.hits-x.start.hits,x.gain-x.loss)
 assert.equal(x.a.length,auditN)
 const change=(x.gain-x.loss)/auditN
 assert(change>=x.interval[0]&&change<=x.interval[1])
 assert.deepEqual(search({...job,locked:v.map(()=>true)}).index,0)
 checks.push([specification(job),result,r.solve(v)])
}
const data=audit(example)
assert.equal(data.start.hits,9093)
assert.equal(data.selected.hits,15526)
assert.equal(data.replay,1941)
assert.deepEqual(data.selected.v,[2,37,.2,21,14])
for(const obj of [{index:1e12},{index:-1},{hits:5000},{backend:'<x>'},{version:'0'}]){
 assert.throws(()=>audit({...example,...obj}))
}
for(const change of [{size:-1},{spread:-5},{v:[]},{robot:'other'},{seed:NaN},{locked:[]},{target:Infinity},{band:0}]){
 assert.throws(()=>specification({...example.job,...change}))
}
const nb=notebook(example.job,source)
assert.equal(nb.nbformat,4)
if(process.argv[2]){
 writeFileSync(process.argv[2]+'/MicroMotion-Capsule.ipynb',JSON.stringify(nb,null,1))
 writeFileSync(process.argv[2]+'/batch-fixtures.json',JSON.stringify(checks))
}
console.log('24 batch scenarios, locks, matched sampling, reference replay, notebook and invalid inputs passed.')
