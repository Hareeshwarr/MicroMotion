import {robots} from './library.js'
export const sizes=[[512,256],[8192,1024],[65536,2048]]
export const auditN=16384
const version='micromotion-batch-1'
const inside=(x,a,b)=>Number.isFinite(x)&&x>=a&&x<=b
const requireOk=x=>{if(!x)throw Error('Invalid experiment. Check input bounds, the model version and the sample budget.')}
export function config(data){
 const {robot,output,v,locked,spread,radius,target,band,seed,size}=data
 const r=robots.find(x=>x.id===robot)
 requireOk(r&&[0,1].includes(output)&&[0,1,2].includes(size))
 requireOk([v,locked].every(a=>Array.isArray(a)&&a.length===r.inputs.length))
 requireOk(r.inputs.every(([,,a,b],i)=>inside(v[i],a,b)&&typeof locked[i]==='boolean'))
 requireOk(robot!=='chain'||Number.isInteger(v[2]))
 requireOk(inside(spread,0,50)&&inside(radius,.01,100)&&inside(target,-1e10,1e10)&&inside(band,1e-14,1e10))
 requireOk(Number.isInteger(seed)&&inside(seed,0,4294967295))
 return {robot,output,v,locked,spread,radius,target,band,seed,size}
}
export function specification(data){
 const job=config(data),r=robots.find(x=>x.id===job.robot)
 const limits=r.inputs.map(([,unit,min,max,step])=>[min,max,step])
 const [count,draws]=sizes[job.size]
 return {version,job,limits,count,draws}
}
// The proposal and training streams use different keys. The audit is withheld
// from both search engines. Uniform realisations share a quantile across designs.
function uniforms(seed,n){
 const result=new Float64Array(n)
 for(let i=0;i<n;i++){
  seed=(seed+0x6d2b79f5)|0
  let t=Math.imul(seed^seed>>>15,1|seed)
  t=t+Math.imul(t^t>>>7,61|t)
  result[i]=((t^t>>>14)>>>0)/4294967296
 }
 return result
}
function candidate(s,index){
 const {job:j,limits}=s
 if(!index)return [...j.v]
 const u=uniforms((j.seed^0x652ac37)+Math.imul((index-1)*j.v.length,0x6d2b79f5),j.v.length)
 return limits.map(([lo,hi,step],k)=>{
  if(j.locked[k])return j.v[k]
  const rad=(hi-lo)*j.radius/100
  const first=Math.ceil((Math.max(lo,j.v[k]-rad)-lo)/step-1e-9)
  const last=Math.floor((Math.min(hi,j.v[k]+rad)-lo)/step+1e-9)
  return first>last?j.v[k]:+(lo+step*(first+Math.floor(u[k]*(last-first+1)))).toFixed(9)
 })
}
function scorer(s,seed,n){
 const {job:j,limits}=s,r=robots.find(a=>a.id===j.robot),d=limits.length
 const noise=uniforms(seed,d*n),chain=j.robot==='chain'
 return (index,y)=>{
  const v=candidate(s,index),x=v.slice(),low=[],width=[]
  for(let k=0;k<d;k++){
   const w=Math.abs(v[k])*j.spread/100
   low[k]=Math.max(limits[k][0],v[k]-w)
   width[k]=Math.min(limits[k][1],v[k]+w)-low[k]
  }
  let hits=0,sum=0
  for(let i=0,p=0;i<n;i++){
   for(let k=0;k<d;k++)x[k]=low[k]+width[k]*noise[p++]
   if(chain)x[2]=Math.round(x[2])
   const value=r.solve(x)[j.output],e=value-j.target
   if(y)y[i]=value
   if(Math.abs(e)<=j.band)hits++
   sum+=e*e
  }
  const rms=Math.sqrt(sum/n)
  const cost=Math.round(v.reduce((sum,x,k)=>sum+Math.abs(x-j.v[k])/limits[k][2],0)*1000)
  return {index,v,hits,rms,cost,bin:Math.round(1e4*rms/j.band)}
 }
}
export function search(data,notify=()=>{}){
 const s=specification(data),score=scorer(s,s.job.seed^0x2f25a014,s.draws)
 let best=score(0)
 for(let i=1;i<s.count;i++){
  const row=score(i)
  if(row.hits>best.hits||row.hits===best.hits&&(row.bin<best.bin||row.bin===best.bin&&row.cost<best.cost))best=row
  if((i+1)%(s.count/128)===0)notify((i+1)/s.count)
 }
 return {version,job:s.job,index:best.index,hits:best.hits,backend:'browser'}
}
function wilson(k){
 const z=2.241402727604947,a=z*z,b=z*Math.sqrt(k*(1-k/auditN)+a/4)
 return [k===0?0:(k+a/2-b)/(auditN+a),k===auditN?1:(k+a/2+b)/(auditN+a)]
}
export function audit(result){
 const {version:tag,job,index,hits,backend}=result,s=specification(job)
 requireOk(tag===version&&Number.isInteger(index)&&inside(index,0,s.count-1)&&Number.isInteger(hits)&&inside(hits,0,s.draws))
 requireOk(['browser','cpu','gpu','tpu'].includes(backend))
 const replay=scorer(s,s.job.seed^0x2f25a014,s.draws)(index)
 const a=new Float64Array(auditN),b=new Float64Array(auditN)
 const holdout=scorer(s,s.job.seed,auditN)
 const start=holdout(0,a),selected=holdout(index,b)
 let gain=0,loss=0
 const good=x=>Math.abs(x-job.target)<=job.band
 for(let i=0;i<auditN;i++){
  if(good(a[i])&&!good(b[i]))loss++
  if(!good(a[i])&&good(b[i]))gain++
 }
 const g=wilson(gain),l=wilson(loss)
 return {result:{version,job:s.job,index,hits,backend},start,selected,replay:replay.hits,a,b,gain,loss,interval:[g[0]-l[1],g[1]-l[0]]}
}
