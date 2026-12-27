import {CAPSULE_DEFAULTS,simulateCapsule} from '../station/pass6/capsule-nonsmooth.mjs'
export const knobs={
 hz:['Drive frequency',10,40,1,20,'Hz'],drive:['Drive force',10,120,5,85,'mN'],
 stiffness:['Stop stiffness',500,4000,50,1500,'N/m'],gain:['Cubic gain',0,8,.25,3,'×'],
 damping:['Stop damping',0,2,.05,.55,'N·s/m'],friction:['Dry friction',0,.6,.01,.28,'']
}
export function inputs(q){
 return Object.fromEntries(Object.entries(knobs).map(([key,[,a,b,d,v]])=>{
  const raw=q.get(key),x=raw?.trim()&&+raw>=a&&+raw<=b?+raw:v
  return [key,Number((a+d*Math.round((x-a)/d)).toFixed(8))]
 }))
}
const {mi,M,g,k,c,gravity}=CAPSULE_DEFAULTS
export const dt=.00001,duration=.4,frames=800
export function force(p,x,u){
 return x<=0?0:Math.max(0,p.stiffness*x*(1+p.gain*(x/.00025)**2)+p.damping*u)
}
// Velocity-first update in the inertial frame. Apply the maximum dry friction
// impulse opposing shell slip without changing its sign. A stationary shell
// remains at rest if friction can cancel the internal reaction.
export function run(p,h=dt){
 const step=Math.round(duration/h),seq=[],fr=p.friction*(mi+M)*gravity*h/M
 let xm=0,vm=0,xs=0,vs=0,peak=0,count=0,penetration=0,first=0,loaded=false,stick=0
 for(let i=0;i<=step;i++){
  const t=i*h,q=xm-xs,u=vm-vs,x=q-g,F=force(p,x,u)
  if(F>0&&!loaded)count++
  loaded=F>0
  if(F>peak){peak=F;first=i*frames/step}
  penetration=Math.max(penetration,x)
  if(i%(step/frames)===0)seq.push([t,q*1000,xs*1000,vs*1000,F*1000,Math.max(0,x)*1e6])
  if(i===step)break
  const internal=p.drive*.001*Math.sin(2*Math.PI*p.hz*t)-k*q-c*u-F
  vm+=h*internal/mi
  const trial=vs-h*internal/M
  vs=Math.sign(trial)*Math.max(0,Math.abs(trial)-fr)
  if(vs===0)stick++
  xm+=h*vm;xs+=h*vs
 }
 return {seq,peak:1000*peak,displacement:xs*1000,penetration:1e6*penetration,count,stick:stick/step,index:Math.round(first)}
}
// Isolated collision at a fixed approach speed, with no suspension, drive or shell friction.
export function bounce(p){
 const h=1e-6,approach=.1
 let u=approach,x=0
 for(let i=0;i<50000;i++){
  u-=h*(1/mi+1/M)*force(p,x,u)
  x+=u*h
  if(x<=0)return -u/approach
 }
 return null
}
const maxDiff=(a,b)=>a.reduce((m,row,i)=>Math.max(m,Math.abs(row[2]-b[i][2])),0)*1000
export function experiment(p){
 const base={...p,gain:0},linear=run(base),progressive=run(p),fine=run(p,dt/2)
 const ref=simulateCapsule({f:p.hz,F0:p.drive*.001,bumper:{kb:p.stiffness,cb:p.damping},friction:{muF:p.friction,muB:p.friction}},duration,frames/duration,{dtMax:50e-6})
 const reference=ref.samples.map(z=>[z.t,z.q*1000,z.xs*1000,z.vs*1000,z.Fb*1000,Math.max(0,z.q-g)*1e6])
 return {linear,progressive,fine,reference,stepError:maxDiff(progressive.seq,fine.seq),linearError:maxDiff(linear.seq,reference),rebound:bounce(p)}
}
