import {run} from './exeter-core.js'
import {factorial,initial,limits,settings} from './atlas-lab-core.js'

export const standard={p:initial,seed:8388,count:12,surface:20,wave:15,mechanical:10}
export const metrics=[
 ['wallEffect','Adding wall motion','Both − drive only'],
 ['driveEffect','Adding the drive','Both − wall only'],
 ['interaction','Interaction','Both − drive only − wall only + idle'],
 ['combined','Combined travel','Both active']
]
export function validate({p,seed,count,surface,wave,mechanical}){
 const pars=settings(p)
 if(!p||Object.keys(pars).some(k=>p[k]!==pars[k]))throw Error('Choose a valid testbed configuration.')
 if(![6,12,24,48].includes(count)||!Number.isInteger(seed)||seed<1||seed>2147483647||
    ![surface,wave,mechanical].every(v=>Number.isInteger(v)&&v>=0&&v<=40))
   throw Error('Use a whole-number seed from 1 to 2147483647 and tolerances up to 40%.')
 return {p:pars,seed,count,surface,wave,mechanical}
}
// Each column has an independently shuffled, jittered stratum per row.
// Quantise to the testbed control increments for exact replay from URLs.
export function design(config){
 const {p,seed,count,surface,wave,mechanical}=validate(config)
 let z=seed
 const rand=()=>{z=(Math.imul(1664525,z)+1013904223)>>>0;return z/4294967296}
 const rows=Array.from({length:count},()=>({...p}))
 for(const [key,pct] of Object.entries({mu:surface,load:wave,rate:wave,k:mechanical,drive:mechanical})){
  const points=Array.from({length:count},(_,i)=>(i+rand())/count)
  for(let i=count-1;i>0;i--){const j=Math.floor(rand()*(i+1));[points[i],points[j]]=[points[j],points[i]]}
  const [lo,hi,step]=limits[key],base=Math.abs(p[key])
  const min=Math.ceil((Math.max(lo,base*(1-pct/100))-1e-9)/step)
  const max=Math.floor((Math.min(hi,base*(1+pct/100))+1e-9)/step)
  rows.forEach((q,i)=>q[key]=Number((Math.sign(p[key])*step*(min+Math.floor(points[i]*(max-min+1)))).toFixed(2)))
 }
 return rows
}
export function trial(p){
 const cache=new Map()
 const [combined,drive,wall,idle]=factorial(p).map(q=>{
  const key=q.drive+'/'+q.load
  if(!cache.has(key))cache.set(key,run(q).speed)
  return cache.get(key)
 })
 return {p,combined,drive,wall,idle,wallEffect:combined-drive,driveEffect:combined-wall,interaction:combined-drive-wall+idle}
}
export function summary(rows,key){
 if(!rows.length||!metrics.some(m=>m[0]===key))throw Error('No valid samples.')
 const a=rows.map(r=>r[key]).sort((x,y)=>x-y)
 function quantile(q){
  const x=(a.length-1)*q,i=Math.floor(x)
  return a[i]+(x-i)*(a[Math.ceil(x)]-a[i])
 }
 return {q10:quantile(.1),median:quantile(.5),q90:quantile(.9),positive:a.filter(x=>x>1e-6).length,negative:a.filter(x=>x< -1e-6).length}
}
export function csv(config,rows){
 const {count,seed,surface,wave,mechanical}=validate(config)
 return ['sample,requested,seed,friction_pct,wave_pct,mechanical_pct,frequency_hz,stiffness_N_m,mu,traction_mN,wave_hz,force_mN,both_mm_s,drive_only_mm_s,wall_only_mm_s,idle_mm_s,added_wall_mm_s,added_drive_mm_s,interaction_mm_s',
 ...rows.map(({p,combined,drive,wall,idle,wallEffect,driveEffect,interaction},i)=>
 [i+1,count,seed,surface,wave,mechanical,p.f,p.k,p.mu,p.load,p.rate,p.drive,combined,drive,wall,idle,wallEffect,driveEffect,interaction].join(','))].join('\n')
}
