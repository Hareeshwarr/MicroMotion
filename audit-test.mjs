import {strict as assert} from 'node:assert'
import {parameters,query,protocol,analyseSheet,auditCSV,runSpec} from './src/loop-audit.js'
import {optimise,tournament} from './src/loop-core.js'
import {robots} from './src/library.js'
import {projectURL} from './src/projects.js'
for (const r of robots){
 const s=parameters(new URLSearchParams({robot:r.id}))
 const setup=new URLSearchParams(query(s))
 assert.deepEqual(parameters(setup),s)
 assert.equal(projectURL('/loop?'+setup),'/loop?'+setup)
 const pilots=[0,1,2].map(i=>[...optimise(runSpec(s,i))].at(-1))
 const a=tournament(s,pilots.map(x=>x.best))
 assert.equal(auditCSV(s,a).split('\n').length,4097)
 if(r.id==='capsule'){
  assert.equal(a.best.hits,3903)
  assert.equal(a.baseline.hits,2267)
 }
 const template=protocol(s,a)
 assert.throws(()=>analyseSheet(template,s,a))
 const full=template.split('\n').map((line,i)=>{
  if(!i)return line
  return line.slice(0,-1)+(line.includes('proposal')?s.target:s.target+2*s.band)+','
 }).join('\n')
 const summary=analyseSheet(full,s,a)
 assert.equal(summary.wins,30)
 assert.equal(summary.losses,0)
 assert.throws(()=>analyseSheet(full.replace('baseline','proposal'),s,a))
 assert.throws(()=>analyseSheet(full.replace(s.robot+',','bad,'),s,a))
 assert.throws(()=>analyseSheet(full.split('\n').slice(0,60).join('\n'),s,a))
 assert.equal(protocol(s,a),template)
}
console.log('12 robots · 36 adaptive searches, audit CSV, randomised bench protocol, numeric and ordering checks passed')
