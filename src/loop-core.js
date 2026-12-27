// Robust inverse design for the reduced-order models in the robot library.
// Proposal generation never sees the independent audit draws.
import {robots} from './library.js'
import {clean, digits} from './engineering.js'
import {bounds, pass} from './tolerance-core.js'

const trainN=256, testN=4096
const between=(x,a,b)=>Number.isFinite(x)&&x>=a&&x<=b
function validate(s){
 const r=robots.find(r=>r.id===s?.robot)
 if(!r||![0,1].includes(s.output))throw Error('Choose a robot and output.')
 const vector=(a,f)=>Array.isArray(a)&&a.length===r.inputs.length&&r.inputs.every((_,j)=>f(a[j],j))
 if(!vector(s.v,Number.isFinite)||clean(r,s.v).some((x,j)=>x!==s.v[j]))throw Error('Check the starting design against the model limits.')
 if(!vector(s.locked,x=>typeof x==='boolean'))throw Error('Check the parameter locks.')
 if(!between(s.target,-1e10,1e10)||!between(s.band,1e-14,1e10))throw Error('Choose a finite target and a positive tolerance.')
 if(!between(s.spread,0,50)||!between(s.radius,0,100))throw Error('Use 0–50% variation and 0–100% search radius.')
 if(!Number.isInteger(s.rounds)||!between(s.rounds,1,100)||!Number.isInteger(s.seed)||!between(s.seed,0,4294967295))throw Error('Use 1–100 rounds and an integer seed from 0 to 4294967295.')
 return r
}
// Mulberry32. Keep the training and test streams distinct from the proposals.
// Seed for the audit matches the same seed in the tolerance analysis workspace.
function generator(seed){
 return ()=>{
  seed=seed+0x6D2B79F5|0
  let t=Math.imul(seed^seed>>>15,1|seed)
  t=t+Math.imul(t^t>>>7,61|t)^t
  return ((t^t>>>14)>>>0)/4294967296
 }
}
function ordered(a,b){
 return b.hits-a.hits||a.rms-b.rms||a.travel-b.travel
}
// Bound the difference of gain and loss probabilities with simultaneous
// two-sided 97.5% Wilson intervals (Bonferroni). This stays nondegenerate
// when the holdout contains zero discordant pairs.
function score(k,n){
 const z=2.241402727604947,Z=z*z
 const a=k+Z/2,b=z*Math.sqrt(k*(1-k/n)+Z/4)
 return [k===0?0:(a-b)/(n+Z),k===n?1:(a+b)/(n+Z)]
}
function paired(s,a,b){
 let gain=0,loss=0
 for(let i=0;i<testN;i++){
  const x=pass(a.samples[i],s),y=pass(b.samples[i],s)
  if(!x&&y)gain++
  if(x&&!y)loss++
 }
 const [gl,gh]=score(gain,testN),[ll,lh]=score(loss,testN)
 return {gain,loss,delta:(gain-loss)/testN,low:gl-lh,high:gh-ll}
}
function assess(r,s,v,round,draws,audit=false){
 const settings={v,tolerances:v.map(()=>s.spread)}
 const ranges=v.map((_,j)=>bounds(r,settings,j)),input=v.slice(),samples=[]
 const nominal=r.solve(v)[s.output]
 let below=0,above=0,sum=0,max=-1,worst
 for(const draw of draws){
  for(let j=0;j<input.length;j++){
   const [lo,hi]=ranges[j]
   input[j]=lo+draw[j]*(hi-lo)
  }
  if(r.id==='chain')input[2]=Math.round(input[2])
  const value=r.solve(input)[s.output],err=Math.abs(value-s.target)
  if(!Number.isFinite(value))throw Error('This candidate produced a non-finite response.')
  if(value<s.target-s.band)below++
  if(value>s.target+s.band)above++
  sum+=err**2
  if(audit){
   samples.push(value)
   if(err>max){max=err;worst={v:input.slice(),value}}
  }
 }
 const n=draws.length,hits=n-above-below
 const travel=v.reduce((sum,x,j)=>sum+Math.abs(x-s.v[j])/(r.inputs[j][3]-r.inputs[j][2]),0)
 const result={v,round,travel,nominal,below,above,hits,rate:hits/n,rms:Math.sqrt(sum/n)}
 if(audit){
  const sorted=samples.slice().sort((a,b)=>a-b)
  const q=p=>sorted[Math.floor((n-1)*p)]
  Object.assign(result,{samples,worst,p05:q(.05),p50:q(.5),p95:q(.95)})
 }
 return result
}
// Locking freezes the nominal design only. An input may still be uncertain.
// Retain an off-grid baseline (e.g. 298.15 K) as a legal unchanged value.
function limits(s,r){
 return r.inputs.map(([,,min,max,step],j)=>{
  const x=s.v[j],d=(max-min)*s.radius/100
  const lo=Math.max(min,x-d),hi=Math.min(max,x+d)
  function snap(y){
   if(s.locked[j]||!d||y===x)return x
   const a=Math.ceil((lo-min)/step-1e-9),b=Math.floor((hi-min)/step+1e-9)
   if(a>b)return x
   const z=digits(min+step*Math.min(b,Math.max(a,Math.round((y-min)/step))))
   if(z<lo-1e-10||z>hi+1e-10||Math.abs(y-x)<Math.abs(y-z))return x
   return z
  }
  return {lo,hi,step,snap,free:snap(lo)!==snap(hi)}
 })
}
function stratified(count,rnd){
 const strata=Array.from({length:count},(_,i)=>(i+rnd())/count)
 for(let i=count-1;i>0;i--){
  const k=Math.floor(rnd()*(i+1))
  ;[strata[i],strata[k]]=[strata[k],strata[i]]
 }
 return strata
}
export function* optimise(s){
 const r=validate(s)
 const rnd=generator(s.seed^0x5fbaf329),space=limits(s,r)
 const active=space.map((p,j)=>p.free?j:-1).filter(j=>j>=0)
 const draws=(n,fn)=>Array.from({length:n},()=>s.v.map(fn))
 const train=draws(trainN,generator(s.seed^0x8e390b7a))
 const initial=assess(r,s,s.v.slice(),0,train),seen=new Set([initial.v.join()])
 const history=[]
 let pool=[initial],stale=0
 for(let round=1;round<=s.rounds;round++){
  const before=pool[0],added=[]
  function add(raw){
   const v=raw.map((x,j)=>space[j].snap(x)),key=v.join()
   if(seen.has(key))return
   seen.add(key)
   added.push(assess(r,s,v,round,train))
  }
  if(active.length){
   // Stratify the full box every round. Restart more widely on a plateau.
   const count=round===1?64:stale>=3?32:12
   const axes=space.map(p=>stratified(count,rnd).map(t=>p.lo+t*(p.hi-p.lo)))
   for(let i=0;i<count;i++)add(axes.map(col=>col[i]))
   // Search one tick and a shrinking step on both sides of the incumbent.
   for(const j of active){
    const {lo,hi,step}=space[j]
    const span=(hi-lo)*.25*.65**((round-1)%10)
    for(const dx of [span,-span,step,-step]){
     const v=before.v.slice()
     v[j]+=dx
     add(v)
    }
   }
   if(pool.length>=4){
    // Differential mutation and binomial crossover from the previous elites.
    const pick=n=>Math.floor(rnd()*n)
    for(let i=0;i<32;i++){
     const base=pool[pick(Math.min(6,pool.length))],force=active[pick(active.length)]
     const rest=pool.filter(p=>p!==base)
     const a=rest.splice(pick(rest.length),1)[0],b=rest[pick(rest.length)]
     const F=.4+.6*rnd()
     add(base.v.map((x,j)=>j===force||rnd()<.65?x+F*(a.v[j]-b.v[j]):x))
    }
   }
  }
  pool=pool.concat(added).sort(ordered).slice(0,24)
  stale=pool[0]===before?stale+1:0
  history.push({...pool[0],round,found:pool[0].round,candidates:seen.size})
  yield {round,best:pool[0],baseline:initial,history:history.slice(),candidates:seen.size,trainN,testN}
 }
 // Audit exactly one training-selected candidate, including negative results.
 const winner=pool[0]
 return {round:s.rounds,history,candidates:seen.size,trainN,testN,...audit(s,r,winner)}
}

function audit(s,r,winner){
 const sample=generator(s.seed)
 // Consume the companion sensitivity vector used by tolerance-core.study.
 const test=Array.from({length:testN},()=>{
  const shared=s.v.map(sample)
  for(let j=0;j<shared.length;j++)sample()
  return shared
 })
 const baseline=assess(r,s,s.v.slice(),0,test,true),best=assess(r,s,winner.v,winner.round,test,true)
 return {best,baseline,...paired(s,baseline,best)}
}

// Accept only finalist settings from each search. No pilot scores or audit
// outcomes enter the selection. Resolve a tie in favour of the starting design.
export function tournament(s,finalists){
 const r=validate(s),space=limits(s,r)
 if(!Array.isArray(finalists)||!between(finalists.length,1,4))throw Error('Provide one to four finalists.')
 const screenN=1024,random=generator(s.seed^0x7c36a90d)
 const draws=Array.from({length:screenN},()=>s.v.map(random))
 const original=assess(r,s,s.v.slice(),0,draws)
 const screen=Array.from(finalists,c=>{
  if(!c||!Number.isInteger(c.round)||!between(c.round,0,s.rounds))throw Error('Check the proposal round.')
  validate({...s,v:c.v})
  if(c.v.some((x,i)=>space[i].snap(x)!==x))throw Error('Finalist violates the search constraints.')
  return assess(r,s,c.v.slice(),c.round,draws)
 })
 let winner=original,index=-1
 screen.forEach((candidate,i)=>{
  if(ordered(candidate,winner)<0){winner=candidate;index=i}
 })
 return {index,screen,original,screenN,testN,...audit(s,r,winner)}
}
