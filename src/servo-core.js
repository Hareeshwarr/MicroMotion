import {robots} from './library.js'
import {clean,pack} from './engineering.js'

const capsule=robots.find(r=>r.id==='capsule')
export const faults={none:'No fault',load:'External load',freeze:'Sensor freeze',bias:'Sensor offset',drop:'Drive brownout'}
export const limits={target:[.01,1],lag:[0,25],kp:[0,600],ki:[0,24000],kd:[0,4]}
export function config(q=new URLSearchParams()){
 const v=clean(capsule,capsule.inputs.map((_,i)=>q.get('input'+i)))
 const defaults={target:.18,lag:2,kp:28,ki:650,kd:.12}
 for(const [k,[lo,hi]] of Object.entries(limits)){
  const x=q.get(k)
  if(x?.trim()&&+x>=lo&&+x<=hi)defaults[k]=+x
 }
 return {...defaults,...pack(v),fault:Object.hasOwn(faults,q.get('fault'))?q.get('fault'):'load'}
}
export const duration=1000, start=420, end=580
const dt=.001
// Exact zero-order-hold state transition for the capsule's free moving mass.
// Coordinates are mm, mm/s and mN. A gram is 0.001 kg.
function matrix(s,massRatio){
 const w=Math.sqrt(s.input1/(s.input0*.001*massRatio)),a=s.input2*w
 const b=w*Math.sqrt(1-s.input2**2),e=Math.exp(-a*dt)
 const c=Math.cos(b*dt)*e,h=b===0?dt*e:Math.sin(b*dt)*e/b
 return [c+a*h,h,-w*w*h,c-a*h]
}
export function simulate(s,g=s,massRatio=1,record=true,event=null,predict=false){
 const first=event?.start??start,last=event?.end??end
 const loadRatio=event?.load??-.3,dropRatio=event?.drop??.35,bias=event?.bias??.05
 const resolution=event?.resolution??0
 const observer=predict?matrix(event?.model??s,1):null
 const kHat=event?.model?.input1??s.input1
 const guarded=resolution>0&&event?.guard
 const lagHat=event?.model?.lag??s.lag,observe=lagHat>0?1-Math.exp(-1/lagHat):1
 let sensedHat=0,anchor=0,consecutive=0
 let flat=0,prev=0,xhat=0,vhat=0,recovering=false,predicted=0,alarm=-1,inside=0,outside=0
 const [A,B,C,D]=matrix(s,massRatio)
 const {kp,ki,kd}=g,cap=s.input4
 const alpha=s.lag===0?1:1-Math.exp(-1/s.lag)
 let x=0,v=0,measured=0,old=0,integral=0,derivative=0
 let square=0,clipped=0,effort=0,peak=0,worst=0
 const rows=[]
 for(let i=0;i<duration;i++){
  const ref=i<80?0:i<450?s.target:i<800?-s.target*.5:0
  const fault=i>=first&&i<last?s.fault:'none'
  if(fault!=='freeze'&&fault!=='combined')measured+=alpha*(x-measured)
  const reading=measured+(fault==='bias'?bias:0)
  const sensor=resolution?Math.round(reading/resolution)*resolution:reading
  // Only samples and our own past command are available to the fallback.
  // Neither the plant state nor the simulated event flag enters its decision.
  if(predict){
   flat=sensor===prev?flat+1:0
   sensedHat+=observe*(xhat-sensedHat)
   if(!flat){recovering=false;anchor=sensedHat}
   // A coarse sensor can legitimately stay in one bin under a small excursion.
   // Require predicted travel during the plateau before rejecting the sample.
   const responsive=!guarded||Math.abs(sensedHat-anchor)>Math.max(.005,2*resolution)
   consecutive=flat>=6&&Math.abs(sensor-xhat)>.005&&responsive?consecutive+1:0
   if(consecutive>=(guarded?Math.ceil(6+3*lagHat):1))recovering=true
   if(recovering){
    predicted++;if(alarm<0)alarm=i
    // Only the evaluator sees the event. These counters never enter feedback.
    if(fault==='freeze'||fault==='combined')inside++
    else outside++
   }
   prev=sensor
  }
  const y=recovering?xhat:sensor
  // Filter the measured derivative to avoid setpoint kick.
  derivative+=.35*((y-old)/dt-derivative)
  old=y
  const err=ref-y,raw=kp*err+integral-kd*derivative
  const force=Math.min(cap,Math.max(-cap,raw))
  if(Math.abs(raw)>cap)clipped++
  if(Math.abs(raw)<=cap||raw*err<0)integral+=ki*err*dt
  const applied=fault==='drop'?force*dropRatio:force
  const load=fault==='load'||fault==='combined'?cap*loadRatio:0
  const steady=(applied+load)/s.input1
  const e=ref-x
  square+=e*e
  peak=Math.max(peak,Math.abs(x))
  worst=Math.max(worst,Math.abs(e))
  effort+=applied*applied
  if(record)rows.push({i,ref,x,y,applied,raw,load,fault,sensor,xhat,recovering})
  if(predict){
   const center=force/kHat,dx=xhat-center
   xhat=center+observer[0]*dx+observer[1]*vhat
   vhat=observer[2]*dx+observer[3]*vhat
  }
  const next=steady+A*(x-steady)+B*v
  v=C*(x-steady)+D*v
  x=next
 }
 const rms=Math.sqrt(square/duration),drive=Math.sqrt(effort/duration),saturation=clipped/duration
 const score=rms/s.target+.025*drive/cap+.05*saturation
 return {rows,rms,peak,worst,drive,saturation,score,predicted,alarm,inside,outside}
}
export function* gainGrid(s){
 const k=s.input1,w=Math.sqrt(k/(s.input0*.001))
 // Candidate gains scale with plant stiffness
 // and natural frequency so the same grid works across capsule configurations.
 for(const p of [.15,.4,.8,1.5,2.5,4])
 for(const i of [0,.05,.15,.35,.7,1.2])
 for(const d of [.1,.4,.8,1.2,1.8,2.5]){
  const gains={kp:+(k*p).toFixed(5),ki:+(k*w*i).toFixed(5),kd:+(k*d/w).toFixed(6)}
  if(Object.entries(gains).some(([key,x])=>x>limits[key][1]))continue
  yield gains
 }
}
export function tune(s){
 const train={...s,fault:'none'}
 let best=null,tested=0
 for(const gains of gainGrid(s)){
  const score=(simulate(train,gains,.9,false).score+simulate(train,gains,1.1,false).score)*.5
  tested++
  if(!best||score<best.score)best={...gains,score}
 }
 return {...best,tested}
}
export function csv(a,b){
 const fields=['x','y','applied','raw']
 const labels=['position_mm','sensor_mm','drive_mN','request_mN']
 const header=['time_ms','reference_mm','external_mN','fault',...['manual','tuned'].flatMap(k=>labels.map(name=>k+'_'+name))]
 return [header,...a.rows.map((r,i)=>[i,r.ref,r.load,r.fault,...[r,b.rows[i]].flatMap(t=>fields.map(key=>t[key]))])].map(row=>row.join(',')).join('\n')
}
