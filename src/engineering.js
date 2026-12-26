import {initialValues} from './library.js'
export const range=(n)=>Array.from({length:n},(_,i)=>i)
export const digits=x=>Number(x.toPrecision(10))
export function clean(robot,raw){
 return initialValues(robot).map((v,i)=>{
  const [,,a,b]=robot.inputs[i],x=raw[i]
  return x!==''&&x!=null&&Number.isFinite(+x)&&+x>=a&&+x<=b?(robot.id==='chain'&&i===2?Math.round(x):+x):v
 })
}
export const pack=(v,prefix='input')=>Object.fromEntries(v.map((x,i)=>[prefix+i,x]))
export function levels(input,max=60){
 const [,,a,b,s]=input,N=Math.round((b-a)/s),m=Math.min(max,N)
 return range(m+1).map(i=>digits(a+Math.round(i*N/m)*s))
}
export function surface(r,v,x,y,out){
 if(x===y)throw Error('Choose two distinct controls.')
 const xs=levels(r.inputs[x]),ys=levels(r.inputs[y]),rows=[]
 let lo=Infinity,hi=-Infinity,best,low
 ys.forEach((u,j)=>xs.forEach((t,i)=>{
  const p=v.slice();p[x]=t;p[y]=u
  const z=r.solve(p),row={i,j,p,z}
  if(z[out]<lo){lo=z[out];low=row}
  if(z[out]>hi){hi=z[out];best=row}
  rows.push(row)
 }))
 return {xs,ys,lo,hi,best,low,rows}
}
export function schedule(input,seed,reps){
 let s=seed>>>0
 const rows=range(reps).flatMap(k=>levels(input,10).map(x=>[x,'',k+1]))
 for(let i=rows.length-1;i>0;i--){
  s=(Math.imul(s,1664525)+1013904223)>>>0
  const j=Math.floor(s/4294967296*(i+1))
  ;[rows[i],rows[j]]=[rows[j],rows[i]]
 }
 return rows
}
// Exact order-averaged contributions for a small design, including interactions.
export function attribution(robot,a,b){
 const n=a.length,counts=[1]
 for(let j=1;j<=n;j++)counts.push(counts[j-1]*j)
 const responses=range(1<<n).map(mask=>robot.solve(a.map((x,i)=>mask&(1<<i)?b[i]:x)))
 return a.map((_,i)=>robot.parts.map((p,t)=>{
  let change=0
  responses.forEach((values,mask)=>{
   if(mask&(1<<i))return
   const k=mask.toString(2).split('1').length-1
   change+=(responses[mask|(1<<i)][t]-values[t])*counts[k]*counts[n-k-1]/counts[n]
  })
  return change
 }))
}
export function fileSpec(r,v){
 return {schema:'micromotion.design/1',robot:r.id,units:r.inputs.map(x=>x[1]),inputs:r.inputs.map(x=>x[0]),values:v.slice(),assumptions:r.model,predictions:r.parts.map((p,i)=>({output:p.out,value:r.solve(v)[i],unit:p.unit}))}
}
export function importSpec(robots,obj){
 const r=robots.find(x=>x.id===obj?.robot)
 if(!r||obj.schema!=='micromotion.design/1'||!Array.isArray(obj.values)||obj.values.length!==r.inputs.length||!obj.values.every(Number.isFinite))throw Error('Choose a MicroMotion design JSON file.')
 const v=clean(r,obj.values),ref=fileSpec(r,v)
 if(v.some((x,i)=>x!==obj.values[i])||['units','inputs'].some(k=>JSON.stringify(ref[k])!==JSON.stringify(obj[k])))throw Error('Check the parameter names, units and ranges in this design.')
 return ref
}
