// Fixed designs, separate validation seeds. The offset is a hypothetical
// systematic error in B. No physical response is measured by this experiment.
import {readFileSync} from 'node:fs'
import {audit} from './src/batch-core.js'
import {robots} from './src/library.js'
const result=JSON.parse(readFileSync('src/reference23.json'))
const {start,selected}=audit(result),{target,band}=result.job
const r=robots.find(x=>x.id==='capsule')
const n=16384,offsets=[-1,-.75,-.5,-.25,0,.25,.5,.75,1]
function experiment(seed,variation){
 let state=seed
 const random=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return (state+.5)/4294967296}
 const hits=offsets.map(()=>0)
 let base=0
 for(let i=0;i<n;i++){
  const m=start.v.map(()=>1+variation*(random()*2-1)/100)
  const y=v=>r.solve(v.map((x,k)=>x*m[k]))[0]
  const a=y(start.v),b=y(selected.v)
  if(Math.abs(a-target)<=band)base++
  offsets.forEach((o,k)=>{if(Math.abs(b+o*band-target)<=band)hits[k]++})
 }
 return offsets.map((o,k)=>[variation,seed,n,+(o*band).toFixed(8),base,hits[k],base/n,hits[k]/n,(hits[k]-base)/n])
}
console.log('variation_pct,seed,pairs,offset_B_mm,A_pass,B_pass,A_rate,B_rate,difference')
for(const variation of [3,5,7,10])for(let i=0;i<10;i++){
 for(const row of experiment(127027+7937*i,variation))console.log(row.join(','))
}
