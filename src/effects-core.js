import {spec,robotFor,bounds} from './tolerance-core.js'
export function config(query){
 const {robot,v,output,tolerances,seed,n}=spec(query)
 return {robot,v,output,tolerances,seed,n}
}
function rng(s){
 return ()=>{s=(s+0x6D2B79F5)|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return ((t^t>>>14)>>>0)/4294967296}
}
export function analyse(s){
 const r=robotFor(s.robot),ranges=s.v.map((_,j)=>bounds(r,s,j)),random=rng(s.seed)
 const draw=()=>ranges.map(([lo,hi],j)=>{
 const value=lo+random()*(hi-lo)
 return r.id==='chain'&&j===2?Math.round(value):value
 })
 return {...s,ranges,...estimate(draw,x=>r.solve(x)[s.output],s.v.length,s.n)}
}
// Jansen squared-difference estimators. Hybrid C contains all A inputs except B[j].
export function estimate(draw,f,d,n){
 const sums=()=>Array.from({length:d},()=>[0,0])
 const blocks=Array.from({length:8},()=>({d:sums(),count:0,mean:0,m2:0}))
 const all={d:sums(),count:0,mean:0,m2:0},values=[]
 for(let k=0;k<n;k++){
 const a=draw(),b=draw(),x=f(a),y=f(b),block=blocks[k%8]
 values.push(x,y)
 for(const u of [block,all])for(const v of [x,y]){
 const delta=v-u.mean;u.mean+=delta/++u.count;u.m2+=delta*(v-u.mean)
 }
 for(let j=0;j<d;j++){
 const h=a.slice();h[j]=b[j]
 const z=f(h)
 if(![x,y,z].every(Number.isFinite))throw Error('Nonfinite model response.')
 for(const u of [block,all]){
 u.d[j][0]+=(y-z)**2
 u.d[j][1]+=(x-z)**2
 }
 }
 }
 values.sort((a,b)=>a-b)
 const stats=(u,j)=>u.m2>0?[1-u.d[j][0]/u.m2,u.d[j][1]/u.m2]:null
 const ranks=all.m2>0?all.d.map((_,i)=>{
 const [first,total]=stats(all,i),batch=blocks.map(u=>stats(u,i)?.[1]).filter(Number.isFinite)
 const mean=batch.reduce((a,b)=>a+b,0)/batch.length
 return {i,first,total,se:batch.length===8?Math.sqrt(batch.reduce((a,x)=>a+(x-mean)**2,0)/56):null}
 }).sort((a,b)=>b.total-a.total):[]
 return {ranks,mean:all.mean,sd:Math.sqrt(all.m2/all.count),quantiles:[.05,.5,.95].map(p=>values[Math.floor(values.length*p)]),evaluations:n*(2+d)}
}
