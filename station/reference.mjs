// Recreate the instant default panels with the exact integrated algorithms.
// On-demand worker reruns remain available in the studio.
import fs from 'node:fs'
import {simulateCapsule,analyseFrequency,SOLVER_VERSION} from './pass6/capsule-nonsmooth.mjs'
import {runConfoundingSandbox} from './pass6/confounding-sandbox.mjs'
const rows=[]
for(let f=5;f<=60;f+=.5){
 const {vMean,direction,regime,periodicity,period,impactsPerPeriod,stickDuty}=analyseFrequency({},f,{})
 rows.push({f,vMean,direction,regime,periodicity,period,impactsPerPeriod,stickDuty})
}
const sandbox=runConfoundingSandbox()
const traces={}
for(const hz of [200,250])traces[hz]=simulateCapsule({f:20},5,hz).samples.map(({t,xs,vs,q,Fb})=>[t,xs,vs,q,Fb])
if(sandbox.summary.r2Clean.toFixed(4)!=='0.9975'||rows.length!==111)throw Error('Reference checks failed')
fs.writeFileSync(new URL('reference.json',import.meta.url),JSON.stringify({solver:SOLVER_VERSION,rows,sandbox,traces}))
console.log('Reference computed',rows.length,sandbox.summary)
