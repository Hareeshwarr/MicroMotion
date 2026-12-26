/**
 * Small-scale mechanics lab, illustrative models. No control outputs.
 * Integrate exactly n ticks per step request. Rendering never changes the solver.
 * World units are mm, kg, s (force in mN, work in µJ); microphysics uses SI.
 * Each output sample in series is [seconds,x mm,v mm/s,a mm/s²,stroke mm,F mN].
 */
import RAPIER from '@dimforge/rapier3d-compat'
import {coefficients} from '../model.js'

const Hz=5000,h=1/Hz,tau=2*Math.PI
const clamp=(x,m,M)=>Math.max(m,Math.min(M,x))
const vec=(x=0,y=0,z=0)=>({x,y,z})
const families=['capsule','magnetic','soft','acoustic','light','biohybrid','janus','electric','gripper']
const faults=['freeze','glare','brownout','spasm','friction','bubble']
const controls={
 seed:[8388,1,2147483647],frequency:[22,0,100],amplitude:[1,0,2],
 friction:[.23,0,1],stiffness:[24,1,100],damping:[.45,0,1],
 wave:[.65,0,3],phase:[60,0,180],duty:[.55,0,1],pressure:[10,0,20],
 viscosity:[2.5,.5,20],field:[6,0,20],flow:[12,-100,150],
 pitch:[13,9,20],radius:[3,1.5,5],turns:[4,2,6]
}
function normalize(config={}){
 const p={family:families.includes(config.family)?config.family:'capsule',mode:config.mode}
 for(const [name,[v,a,b]] of Object.entries(controls))p[name]=Number.isFinite(config[name])?clamp(config[name],a,b):v
 return p
}
function seeded(seed){
 let state=seed>>>0,spare=null
 const uniform=()=>((state=(Math.imul(1664525,state)+1013904223)>>>0)+.5)/4294967296
 return ()=>{
  if(spare!==null){const n=spare;spare=null;return n}
  const r=Math.sqrt(-2*Math.log(uniform())),t=tau*uniform()
  spare=r*Math.cos(t);return r*Math.sin(t)
 }
}
function rk4(y,t,dt,f){
 const a=f(y,t),b=f(y+a*dt/2,t+dt/2),c=f(y+b*dt/2,t+dt/2),d=f(y+c*dt,t+dt)
 return y+dt*(a+2*b+2*c+d)/6
}
function world(){
 const w=new RAPIER.World(vec())
 w.timestep=h;w.numSolverIterations=3
 // Match the contact correction rate to the microstep. The default is tuned
 // to a coarser timestep and yields appreciable creep in the miniature jaws.
 w.integrationParameters.contact_natural_frequency=1700
 w.integrationParameters.normalizedAllowedLinearError=.00001
 return w
}
// Eight independently driven radial breathing modes. Each has one XPBD spring
// constraint plus a unilateral normal constraint against the swept-sphere axial
// section of the shell. We project translation using inverse masses, then apply
// the reaction at a lever arm (orientation updated by Rapier on the next tick).
class Lumen {
 constructor(){
  this.r=new Float64Array(8).fill(6.4);this.v=new Float64Array(8)
  this.lambda=new Float64Array(8);this.normal=new Float64Array(8);this.target=new Float64Array(8)
  this.before=new Float64Array(8)
 }
 tick(s,t,driveForce,spasm){
  const {p,body}=s, k=6*p.stiffness, wallMass=.0025,iw=1/wallMass,ib=100,alpha=1/(k*h*h)
  const decay=1/(1+2*p.damping*Math.sqrt(k*iw)*h)
  const {r,v,lambda,normal,target,before}=this
  before.set(r);lambda.fill(0);normal.fill(0)
  const q=s.q,uy=2*(q[0]*q[1]+q[2]*q[3]),uz=2*(q[0]*q[2]-q[1]*q[3])
  const ux=1-2*(q[1]**2+q[2]**2)
  const phaseLag=p.phase/360
  // Illustrative static pressure-to-contraction curve. 0, 10 and 20 kPa
  // correspond to gains of 0, 1 and 1.3. No actuator control or calibration.
  const gain=p.pressure<=10?p.pressure*.1:1+.03*(p.pressure-10)
  for(let i=0;i<8;i++){
   const phase=t*p.wave-i*phaseLag
   const cycle=phase-Math.floor(phase)
   const fill=p.duty>0&&cycle<p.duty?Math.sin(Math.PI*cycle/p.duty)**2:0
   target[i]=6.4-(p.wave>0?1.51*fill*gain:0)-(spasm?1.12:0)
   r[i]+=v[i]*h*decay
  }
  const x0=s.x+(s.v+driveForce*ib*h)*h,y0=s.y+s.vy*h,z0=s.z+s.vz*h
  let x=x0,y=y0,z=z0,total=0,ty=0,tz=0,residual=0
  // End chambers repeat as a periodically tiled channel when the shell exits.
  for(let iter=0;iter<3;iter++){
   for(let i=0;i<8;i++){
    const d=(-r[i]+target[i]-alpha*lambda[i])/(iw+alpha)
    lambda[i]+=d;r[i]+=d*iw
    let dx=i*10-35-x
    dx-=Math.round(dx/80)*80
    if(Math.abs(dx)>13)continue
    const arm=clamp(dx/Math.max(.25,ux),-7.5,7.5),tip=dx-arm*ux
    const section=Math.sqrt(Math.max(.0001,5.5**2-tip**2))
    const cy=y+uy*arm,cz=z+uz*arm,rad=Math.sqrt(cy*cy+cz*cz+.01)
    const gap=r[i]-section-(rad-.1)
    if(gap>=0&&normal[i]<=0)continue
    const nx=-clamp(tip/section,-3,3),ny=-cy/rad,nz=-cz/rad
    const weight=iw+ib*(nx*nx+ny*ny+nz*nz)
    const correction=Math.max(-normal[i],-gap/weight)
    normal[i]+=correction
    r[i]+=iw*correction;x+=ib*correction*nx;y+=ib*correction*ny;z+=ib*correction*nz
    ty-=arm*correction*nz;tz+=arm*correction*ny
   }
  }
  for(let i=0;i<8;i++){
   total+=normal[i]/(h*h)
   // Positive-radius geometric stop for an undamped, impulsive contraction.
   r[i]=clamp(r[i],.35,12.8)
   const vel=(r[i]-before[i])/h
   v[i]=clamp(vel,-300,300)
  }
  // Regularised Stribeck friction with a static clamp, plus linear drag.
  const vx=s.v+driveForce*ib*h+(x-x0)/h
  const mu=p.friction*(s.has('friction')?2:1)*(.76+.24*Math.exp(-((vx/3)**2)))
  const bound=(126+total)*mu
  const friction=clamp(-vx/(ib*h),-bound,bound)
  const impulse=vec((driveForce+friction-.11*vx)*h+(x-x0)/(ib*h),
      (y-y0)/(ib*h)-h*(18*s.y+.32*s.vy),(z-z0)/(ib*h)-h*(18*s.z+.32*s.vz))
  s.normal=total;s.contact=total>.01
  if(body){
   body.applyImpulse(impulse,true)
   // A small eccentric load excites the free shell's transverse degrees of freedom.
   body.applyTorqueImpulse(vec(0,ty/h+driveForce*.008*h-16*q[1]*h,tz/h-driveForce*.015*h-16*q[2]*h),true)
   s.world.step()
   const vel=body.linvel(),pos=body.translation(),rot=body.rotation()
   s.x=pos.x;s.y=pos.y;s.z=pos.z;s.v=vel.x;s.vy=vel.y;s.vz=vel.z
   s.q=[rot.x,rot.y,rot.z,rot.w]
  }else{
   s.v+=impulse.x*ib;s.vy+=impulse.y*ib;s.vz+=impulse.z*ib
   s.x+=s.v*h;s.y+=s.vy*h;s.z+=s.vz*h
  }
  // Report the post-integration gap after callbacks, friction and rotation.
  const [a,b,c,d]=s.q,u=1-2*(b*b+c*c),w=2*(a*b+d*c),zAxis=2*(a*c-d*b)
  for(let i=0;i<8;i++){
   let dx=i*10-35-s.x;dx-=Math.round(dx/80)*80
   if(Math.abs(dx)>13)continue
   const arm=clamp(dx/Math.max(.25,u),-7.5,7.5)
   const section=Math.sqrt(Math.max(0,5.5**2-(dx-arm*u)**2))
   residual=Math.max(residual,section+Math.hypot(s.y+w*arm,s.z+zAxis*arm,.1)-.1-r[i])
  }
  s.residual=residual
 }
}
class State {
 constructor(cfg,wasm){
  const p=this.p=normalize(cfg)
  this.tick=0;this.ends={};this.random=seeded(p.seed)
  this.q=[0,0,0,1];this.wall=new Lumen()
  this.contact=false;this.re=this.pe=this.mason=null
  this.x=this.y=this.z=this.v=this.vy=this.vz=this.acc=this.angle=this.stroke=0
  this.residual=this.energy=this.force=this.normal=this.omega=this.slugV=this.drive=0
  this.engine='RK4 + Euler–Maruyama'
  if(p.family==='capsule'||p.family==='gripper'){
   this.engine=wasm?'Rapier3D':'CPU fallback'
   if(wasm)this.world=world()
   if(p.family==='capsule'){
    if(wasm){
     const b=this.body=this.world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setCanSleep(false).setAngularDamping(12))
     this.world.createCollider(RAPIER.ColliderDesc.capsule(7.5,5.5).setMass(.01).setRotation({x:0,y:0,z:-Math.SQRT1_2,w:Math.SQRT1_2}),b)
    }
   }else{
    this.stroke=3.2
    if(wasm){
     this.world.createCollider(RAPIER.ColliderDesc.ball(.3).setRestitution(.04))
     this.jaws=[-1,1].map(sign=>{
      const b=this.world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setCanSleep(false)
       .setTranslation(sign*1.7,0,0).enabledTranslations(true,false,false).lockRotations())
      this.world.createCollider(RAPIER.ColliderDesc.cuboid(.1,.5,.15).setMass(.0006).setRestitution(.04),b)
      return b
     })
    }
   }
  }else if(p.family==='soft')this.engine='Reduced bending mode'
  else{
   const r=this.r=({magnetic:4.8,acoustic:4,light:2,biohybrid:2.5,janus:1,electric:3})[p.family]*1e-6
   const mu=this.mu=p.viscosity*1e-3
   const kbT=1.380649e-23*298.15
   this.zeta=6*Math.PI*mu*r;this.D=kbT/this.zeta
   this.Dr=kbT/(8*Math.PI*mu*r**3)
   this.rft=coefficients(p)
   this.heading=0
  }
 }
 has(key){return this.ends[key]>this.tick}
 capsule(t,brown){
  const {p}=this,rel=this.slugV-this.v
  const drive=this.drive=125*p.amplitude*brown*Math.sin(tau*p.frequency*t)
  const impact=this.stroke>1.5?Math.max(0,720*(this.stroke-1.5)+.55*rel):0
  const force=drive-48*this.stroke-.22*rel-impact
  this.energy+=Math.max(0,drive*rel)*h
  this.slugV+=force/.003*h
  this.wall.tick(this,t,-force,this.has('spasm'))
  this.stroke+=(this.slugV-this.v)*h
  this.force=impact;this.contact||=impact>0
 }
 gripper(t,brown){
  const {p}=this
  const set=Math.max(.06,1.6-1.54*brown*p.amplitude*.5*(1-Math.cos(tau*p.frequency*t)))
  const load=(1.6-set-this.x)*85-.32*this.v
  this.drive=load;this.energy+=Math.max(0,2*load*this.v)*h
  const friction=this.has('friction')?2:1
  const input=load-clamp(load+this.v*.0006/h,-p.friction*friction,p.friction*friction)
  const old=this.v
  if(this.world){
   const [left,right]=this.jaws
   left.applyImpulse(vec(input*h),true);right.applyImpulse(vec(-input*h),true)
   this.world.step()
   this.x=1.7-(right.translation().x-left.translation().x)*.5
   this.v=(left.linvel().x-right.linvel().x)*.5
  }else{
   this.v+=input/.0006*h;this.x+=this.v*h
   if(this.x>1.3){this.x=1.3;this.v=Math.min(0,this.v)}
  }
  this.stroke=3.2-2*this.x;this.contact=this.stroke<=.602
  this.residual=Math.max(0,.6-this.stroke)
  this.force=this.contact?Math.max(0,input-.0006*(this.v-old)/h):0
 }
 soft(t,brown){
  const {p}=this,k=30*p.stiffness/24,drag=2*p.damping*Math.sqrt(k*.08)+.1*p.viscosity
  const drive=this.drive=17*p.amplitude*brown*Math.sin(tau*p.frequency*t)
  const gap=this.has('spasm')?2:4
  const penetration=Math.max(0,Math.abs(12*Math.sin(this.angle))-gap)
  const response=penetration*3,torque=drive-k*this.angle-drag*this.omega-12*response*Math.sign(this.angle)
  this.omega+=h*torque/.08;this.angle+=h*this.omega
  this.contact=penetration>0;this.residual=penetration;this.force=response
  this.energy+=Math.max(0,drive*this.omega)*h
  const old=this.x
  this.stroke=this.y=12*Math.sin(this.angle)
  if(p.mode==='free')this.x+=h*(.06*this.omega**2-.001*p.flow)
  else this.x=12*(Math.cos(this.angle)-1)
  this.v=(this.x-old)/h
  this.q=[0,0,Math.sin(this.angle/2),Math.cos(this.angle/2)]
 }
 micro(t,brown){
  const {p,r,zeta,D,Dr,rft,random}=this
  const load=p.amplitude*brown,flow=p.flow*1e-6
  const env=tt=>load*(.85+.15*Math.cos(tau*p.frequency*tt))
  let speed=0,power=0
  const x=this.x*.001
  if(p.family==='magnetic'){
   // m=(0,m cos φ,m sin φ), B=(0,B cos Ωt,B sin Ωt). The axial
   // component of m × B is m B sin(Ωt−φ); Helmholtz field uniform at centre.
   const max=tau*rft.stepout*load
   const torqueRate=(angle,time)=>max*Math.sin(tau*p.frequency*time-angle)
   const smooth=rk4(this.angle,t,h,torqueRate)
   this.omega=(smooth-this.angle)/h
   this.angle=smooth+Math.sqrt(2*Dr*h)*random()
   this.mason=max>0?tau*p.frequency/max:null
   speed=p.mode==='rolling'?.65*r*this.omega:rft.advance*1e-6*this.omega/tau
   power=rft.drag*this.omega**2
  }else if(p.family==='acoustic'){
   // A 1 MHz standing wave in water; drive control modulates its envelope.
   const k=tau*1e6/1500
   const drift=(xx,tt)=>4*Math.PI*r**3*k*20*.13*env(tt)**2*Math.sin(2*k*xx+Math.PI/3)/zeta-flow
   speed=(rk4(x,t,h,drift)-x)/h+flow
  }else if(p.family==='light'){
   // Phenomenological thermophoretic mobility and a translating heat gradient.
   const drift=(xx,tt)=>3e-10*1.8e5*env(tt)*Math.exp(-(((xx-90e-6)/150e-6)**2))-flow
   speed=(rk4(x,t,h,drift)-x)/h+flow
  }else if(p.family==='electric'){
   // Electrophoresis plus induced dipole force on a dielectric sphere.
   const drift=(xx,tt)=>{
    const E=2000*env(tt),gradient=E*E/50e-6*Math.cos(xx/50e-6)
    return 2.5e-8*E+2*Math.PI*r**3*7.08e-10*.45*gradient/zeta-flow
   }
   speed=(rk4(x,t,h,drift)-x)/h+flow
  }else{
   const janus=p.family==='janus'
   this.heading+=Math.sqrt(2*Dr*h)*random()
   this.angle=this.heading
   speed=(janus?29e-6:54e-6)*env(t)*Math.exp(-t/(janus?7:16))*2.5/p.viscosity
  }
  const dx=speed*Math.cos(this.heading)-flow
  const noise=Math.sqrt(2*D*h)
  this.x+=1000*(dx*h+noise*random())
  this.y+=1000*(speed*Math.sin(this.heading)*h+noise*random())
  this.z+=1000*noise*random()
  this.v=dx*1000 // deterministic drift; Brownian sample paths have no finite velocity
  this.force=this.drive=zeta*speed*1e3
  this.energy+=(power||zeta*speed**2)*1e6*h
  this.re=1000*2*r*Math.abs(speed)/this.mu;this.pe=2*r*Math.abs(speed)/D
  if(p.family==='magnetic')this.q=[Math.sin(this.angle/2),0,0,Math.cos(this.angle/2)]
  else this.q=[0,0,Math.sin(this.angle/2),Math.cos(this.angle/2)]
 }
 step(n){
  const samples=new Float64Array(6*(Math.floor((this.tick+n)/10)-Math.floor(this.tick/10)))
  let j=0
  for(let i=0;i<n;i++){
   const old=this.v,t=this.tick/Hz,brown=this.has('brownout')?.22:1
   switch(this.p.family){
    case 'capsule':this.capsule(t,brown);break
    case 'gripper':this.gripper(t,brown);break
    case 'soft':this.soft(t,brown);break
    default:this.micro(t,brown)
   }
   this.acc=(this.v-old)*Hz;this.tick++
   if(this.tick%10===0){
    samples[j++]=this.tick/Hz;samples[j++]=this.x;samples[j++]=this.v
    samples[j++]=this.acc;samples[j++]=this.stroke;samples[j++]=this.force
   }
  }
  return this.out(samples)
 }
 out(series=new Float64Array()){
  const {x,y,z,v,acc,stroke,angle,q,re,pe,mason,residual,energy,contact,force,drive,normal,engine}=this
  return {x,y,z,v,acc,stroke,radii:Array.from(this.wall.r),angle,q,re,pe,mason,residual,energy,hz:Hz,
   faults:faults.filter(f=>this.has(f)),contact,force,drive,normal,series,engine}
 }
 free(){this.world?.free()}
}
export class Engine {
 constructor(wasm=true){this.wasm=wasm}
 handle(m){
  if(m.type==='reset'){
   this.a?.free();this.b?.free()
   this.a=new State(m.a||{},this.wasm);this.b=m.b?new State(m.b,this.wasm):null
  }
  if(!this.a)throw Error('Reset the experiment before stepping.')
  if(m.type==='fault'){
   if(!faults.includes(m.key))throw Error('Unknown fault.')
   const duration=Number.isFinite(m.duration)?clamp(m.duration,0,60):1.5
   for(const k of ['a','b'])if(this[k]&&(!m.side||m.side==='both'||m.side===k))
    this[k].ends[m.key]=this[k].tick+Math.round(Hz*duration)
   return
  }
  const n=m.type==='step'?(Number.isFinite(m.n)?clamp(Math.floor(m.n),1,500):100):0
  const a=this.a.step(n),b=this.b?.step(n)||null
  return {type:'frame',t:this.a.tick/Hz,a,b}
 }
 free(){this.a?.free();this.b?.free()}
}
export async function initialize(){
 try{
  await RAPIER.init()
  // Confirm the runtime clock and a complete WASM step are available. A
  // restricted browser may permit downloading the code but block execution.
  const probe=world()
  try{probe.createRigidBody(RAPIER.RigidBodyDesc.dynamic());probe.step()}
  finally{probe.free()}
  return new Engine(true)
 }
 catch{return new Engine(false)}
}
if(typeof self!=='undefined'&&typeof self.postMessage==='function'&&typeof document==='undefined'){
 const startup=initialize()
 let mj
 startup.then(engine=>self.postMessage({type:'ready',engine:engine.wasm?'Rapier3D':'CPU fallback'}))
 self.onmessage=async({data})=>{
  try{
   const engine=await startup
   if(data.type==='benchmark'){
    if(!engine.wasm)throw Error('Rapier WASM unavailable in this browser.')
    const {benchmark}=await import('./benchmark.js')
    const lib=await import('/mujoco.js')
    mj??=lib.default()
    self.postMessage({type:'comparison',result:benchmark(await mj,RAPIER,data.values,data.hz)})
    return
   }
   const frame=engine.handle(data)
   if(frame)self.postMessage(frame,frame.b?[frame.a.series.buffer,frame.b.series.buffer]:[frame.a.series.buffer])
  }catch(e){self.postMessage({type:'error',message:e.message})}
 }
}
