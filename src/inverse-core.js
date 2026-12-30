// Discrete Bayesian optimisation over the Studio's input lattice and part library.
import {robots,initialValues} from './library.js'
import {stock,snapshot,normalise,parseDesign,reviewDesign,parts,designLink,readDesignLink} from './designs.js'

export const family=id=>robots.find(r=>r.id===id)
export function original(r){
 const v=initialValues(r)
 return snapshot(r,v,normalise(r,v,stock(r.id)))
}
// Exclude ambient variables and cosmetic finishes. Material-dependent beams
// are searched as specific moduli. A custom starting modulus stays available.
const axes={
 capsule:[0,1,3,4],gripper:[1,2,3],helix:[0,1,3,4],janus:[1,2,3],
 catheter:[0,1,2,3],tracer:[0,1],roller:[0,1,4],acoustic:[0,1,2],
 chain:[0,1,2,3],light:[0,1,2],biohybrid:[1,2],electric:[0,1,2]
}
export function dimensions(d){
 const r=family(d.robot)
 const fields=axes[r.id].map(i=>{
  const [name,unit,lo,hi,step]=r.inputs[i]
  const material=r.id==='gripper'&&i===3
  const grid=material?[70,110,160]:Array.from({length:1+Math.round((hi-lo)/step)},(_,k)=>+(lo+k*step).toFixed(8))
  const values=[...new Set([...grid,d.inputs[i]])].sort((a,b)=>a-b)
  return {name:material?'Flexure modulus':name,unit,i,values,start:values.indexOf(d.inputs[i]),categorical:material}
 })
 if(r.id==='capsule'){
  for(const [name,slot,key] of [['Shuttle material',2,'material'],['Shuttle diameter',2,'variant'],['Spring alloy',1,'material'],['Active coils',1,'variant'],['Bumper',3,'variant']]){
   const p=parts.capsule[slot],labels=key==='variant'?p.options:p.materials
   const values=key==='variant'?[0,1]:labels
   fields.push({name,slot,key,values,labels,unit:'',start:values.indexOf(d.slots[slot][key]),categorical:true})
  }
 }
 return fields
}
export const display=(field,k)=>field.labels?field.labels[k]:[field.values[k],field.unit].filter(Boolean).join(' ')
export function defaults(base,output=0){
 const r=family(base.robot)
 const nominal=r.solve(base.inputs)[output]
 const target=r.id==='capsule'&&!output?1.2:+((nominal||1)*1.25).toPrecision(3)
 return {base,output,target,band:+(Math.abs(target)*.1).toPrecision(3),spread:3,seed:8388,mask:(1<<dimensions(base).length)-1}
}
export function validate(x){
 const base=parseDesign(x.base)
 const {output,target,band,spread,seed,mask}=x
 if(![0,1].includes(output)||!Number.isFinite(target)||Math.abs(target)>1e10||!Number.isFinite(band)||band<1e-10||band>1e10||
  !Number.isFinite(spread)||spread<0||spread>25||!Number.isInteger(seed)||seed<0||seed>4294967295||
  !Number.isInteger(mask)||mask<1||mask>=(1<<dimensions(base).length))throw Error('Check the target, band, variation, seed and unlocked inputs.')
 return {base,output,target,band,spread,seed,mask}
}
export function route(base,settings){
 const url=new URL(designLink(base),'https://lab.invalid')
 url.pathname='/robots/inverse'
 if(settings)for(const [key,v] of Object.entries(validate(settings)))if(key!=='base')url.searchParams.set(key,v)
 return url.pathname+url.search
}
export function recipe(search){
 const p=new URLSearchParams(search)
 p.delete('theme')
 if(!p.size)return defaults(original(family('capsule')))
 const keys=['output','target','band','spread','seed','mask']
 const controls={}
 for(const k of keys)if(p.has(k)){
  if(p.getAll(k).length!==1||!p.get(k).trim())throw Error('Incomplete search settings.')
  controls[k]=Number(p.get(k));p.delete(k)
 }
 const parsed=readDesignLink('/robots/explorer?'+p)
 if(!parsed||parsed.baseline)throw Error('Invalid starting assembly.')
 return Object.keys(controls).length?validate({base:parsed.data,...controls}):defaults(parsed.data)
}

const random=seed=>()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296}
const clip=(x,min,max)=>Math.max(min,Math.min(max,x))
function draws(r,s,count,salt){
 const next=random(s.seed^salt)
 return Array.from({length:count},()=>r.inputs.map(()=>1+(2*next()-1)*s.spread/100))
}
// Compare against the closed interval drawn by the plot. Subtracting a
// decimal target first can reject its endpoint (e.g. 50 in 50.1 ± 0.1).
function inBand(y,{target,band}){
 const tolerance=2*Number.EPSILON*Math.max(Math.abs(y),Math.abs(target),band)
 return y>=target-band-tolerance&&y<=target+band+tolerance
}
export function evaluate(s,d,noise){
 const r=family(d.robot)
 const {results,alerts,metrics}=reviewDesign(r,d.inputs,d.slots)
 let hits=0,warnings=0,clipped=0
 const ys=noise.map(factors=>{
  let limited=false
  const inputs=d.inputs.map((x,i)=>{
   const a=r.inputs[i]
   // Keep discrete counts exact. Perturb even fixed continuous settings.
   if(r.id==='chain'&&i===2)return x
   const raw=x*factors[i],value=clip(raw,a[2],a[3])
   if(value!==raw)limited=true
   return value
  })
  if(limited)clipped++
  const check=reviewDesign(r,inputs,d.slots)
  const y=check.results[s.output]
  if(check.alerts.length)warnings++
  else if(inBand(y,s))hits++
  return y
 }).sort((a,b)=>a-b)
 // Nearest-rank percentiles use the same convention as 90th-percentile loss.
 const q=p=>ys[Math.ceil(p*ys.length)-1]
 const errors=ys.map(y=>Math.abs(y-s.target)).sort((a,b)=>a-b)
 const nominal=results[s.output],error=Math.abs(nominal-s.target)
 return {nominal,results,alerts,metrics,hits,warnings,clipped,n:ys.length,low:q(.05),high:q(.95),error,
  risk:errors[Math.ceil(.9*ys.length)-1],match:!alerts.length&&inBand(nominal,s)}
}

// Gaussian process with a unit prior kernel, a small nugget and incremental
// Cholesky updates. Categorical mismatches carry no arbitrary ordinal distance.
function gaussian(fields){
 const rows=[],L=[],z=[]
 function kernel(a,b){
  let sum=0
  for(let i=0;i<a.length;i++){
   if(a[i]===b[i])continue
   const f=fields[i]
   sum+=f.categorical?1:((a[i]-b[i])/(f.values.length-1)/.23)**2
  }
  return Math.exp(-.5*sum)
 }
 function predict(x){
  const w=new Float64Array(rows.length+1)
  let mean=0,variance=1
  for(let i=0;i<rows.length;i++){
   let a=kernel(rows[i],x)
   for(let j=0;j<i;j++)a-=w[j]*L[i][j]
   w[i]=a/L[i][i]
   mean+=w[i]*z[i];variance-=w[i]*w[i]
  }
  return {w,mean,variance:Math.max(0,variance)}
 }
 return {add(x,y){
  const {w,mean,variance}=predict(x)
  const diag=Math.sqrt(variance+.0025)
  w[rows.length]=diag
  rows.push(x);L.push(w);z.push((y-mean)/diag)
 },score(x){
  const {mean,variance}=predict(x)
  return mean-1.15*Math.sqrt(variance)
 }}
}
export function search(raw){
 const s=validate(raw),r=family(s.base.robot),fields=dimensions(s.base)
 const free=fields.flatMap((f,i)=>s.mask&(1<<i)?[i]:[])
 const start=fields.map(f=>f.start),rng=random(s.seed),gp=gaussian(fields)
 const space=free.reduce((n,i)=>n*fields[i].values.length,1)
 const budget=Math.min(96,space)
 const train=draws(r,s,32,0x9727c143),test=draws(r,s,256,0x7c1fb59d)
 const seen=new Set(),history=[],best=[]
 function design(x){
  const d=snapshot(r,s.base.inputs,s.base.slots)
  fields.forEach((f,i)=>{
   if(f.i!==undefined)d.inputs[f.i]=f.values[x[i]]
   else d.slots[f.slot][f.key]=f.values[x[i]]
  })
  normalise(r,d.inputs,d.slots)
  return d
 }
 function add(x,phase){
  const key=x.join(',')
  if(seen.has(key)||seen.size>=budget)return
  seen.add(key)
  const data=design(x),a=evaluate(s,data,train)
  const changes=fields.flatMap((f,i)=>x[i]===start[i]?[]:[{name:f.name,from:display(f,start[i]),to:display(f,x[i])}])
  const loss=Math.log1p((a.error+.55*a.risk)/s.band)+2*(1-a.hits/a.n)+2*a.warnings/a.n+(a.alerts.length?4:0)+changes.length*.035
  const row={index:history.length,x,data,phase,changes,loss,train:a}
  history.push(row)
  // Centre the GP on the initial loss, keeping the acquisition scale bounded.
  gp.add(x,Math.log1p(loss)-Math.log1p(history[0].loss))
  if(!a.alerts.length){
   best.push(row)
   best.sort((a,b)=>Number(b.train.match)-Number(a.train.match)||a.loss-b.loss||a.index-b.index)
  }
 }
 add(start,'baseline')
 const atIndex=n=>{
  const x=start.slice()
  for(const i of free){
   const size=fields[i].values.length
   x[i]=n%size;n=Math.floor(n/size)
  }
  return x
 }
 if(space<=budget){
  for(let i=0;i<space;i++)add(atIndex(i),'enumeration')
 }else{
  for(const i of free){
   const f=fields[i]
   const choices=f.categorical?f.values.map((_,j)=>j):[start[i]-1,start[i]+1,Math.round(.85*start[i]),Math.round(1.15*start[i])]
   for(const j of choices)if(j>=0&&j<f.values.length){const x=start.slice();x[i]=j;add(x,'single change')}
  }
  while(seen.size<budget){
   const pool=new Map()
   const warmup=seen.size<24
   for(let k=0;k<160&&pool.size<(warmup?1:64);k++){
    let x
    if(warmup||k%4===0)x=atIndex(Math.floor(rng()*space))
    else{
     x=(best.length?best[Math.floor(rng()*Math.min(6,best.length))].x:start).slice()
     const mutations=rng()<.7?1:2
     for(let j=0;j<mutations;j++){
      const i=free[Math.floor(rng()*free.length)],f=fields[i],n=f.values.length
      x[i]=f.categorical||rng()<.22?Math.floor(rng()*n):clip(x[i]+(rng()<.5?-1:1)*Math.ceil(rng()*n*.18),0,n-1)
     }
    }
    if(!seen.has(x.join(',')))pool.set(x.join(','),x)
   }
   if(!pool.size){
    for(let k=0;k<space;k++)if(!seen.has(atIndex(k).join(','))){add(atIndex(k),'enumeration');break}
    continue
   }
   let chosen,minimum=Infinity
   for(const x of pool.values()){
    const score=warmup?0:gp.score(x)
    if(score<minimum){chosen=x;minimum=score}
   }
   add(chosen,warmup?'random':'Bayesian')
  }
 }
 // Show the highest ranked member of an equivalent simulated response group.
 // Keep every design, including alternate assemblies, in the search history.
 const baseline=history[0],shortlist=[],groups=new Set()
 for(const row of best){
  if(row===baseline)continue
  const {nominal,low,high}=row.train
  const key=[nominal,low,high].join(',')
  if(groups.has(key))continue
  groups.add(key)
  shortlist.push(row)
  if(shortlist.length===5)break
 }
 for(const row of [baseline,...shortlist])row.audit=evaluate(s,row.data,test)
 return {schema:'micromotion.inverse/1',settings:s,space,baseline,shortlist,history,
  // Preserve the actual training order, including a qualifying baseline.
  // Held-out cases never participate in the selection.
  rankedFirst:best[0]?.index??null,
  rejected:history.filter(a=>a.train.alerts.length).length,
  matched:best.filter(a=>a.train.match).length,
  method:space<=budget?'Exhaustive':'Bayesian',limit:r.model}
}
