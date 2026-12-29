import {plan,gain} from './acquisition.js'
export function readTrace(csv){
 if(typeof csv!=='string'||csv.length>2400000)throw Error('Choose one CSV under 2.4 MB.')
 const lines=csv.trim().split(/\r?\n/)
 const head=lines.shift().toLowerCase().replace(/\s/g,'').split(',')
 const t=head.findIndex(k=>['time_s','second','time_ms','t_s'].includes(k))
 const v=head.findIndex(k=>['position_mm','x_um','signal','value','voltage_v','position_um'].includes(k))
 if(t<0||v<0)throw Error('Use time_s,signal or a Tracker Bench CSV. Check the column names.')
 const scale=head[t]==='time_ms'?1e-3:1
 const tracker=head.indexOf('setting'),trial=head.indexOf('trial')
 let tag,practice=false
 const points=lines.map((s,i)=>{
  const row=s.split(',').map(x=>x.trim())
  if(row.length!==head.length||!row[t]||!row[v])throw Error('Missing value on line '+(i+2)+'.')
  if(trial>=0||tracker>=0){
   const id=JSON.stringify([row[tracker],row[trial]])
   if(tag&&tag!==id)throw Error('Use one trial per file.')
   tag=id
   if(/synthetic|lab3d|demo|simulated/i.test(row[tracker]))practice=true
  }
  return [Number(row[t])*scale,Number(row[v])]
 })
 return {points,practice,channel:head[v]}
}
export function mock(p,type='clean',seed=8388){
 let state=seed>>>0
 const rand=()=>((state=(1664525*state+1013904223)>>>0)/4294967296)
 const n=plan(p).frames,hz=p.hz*(type==='drift'?1.08:1),amp=gain(hz,p.us),points=[]
 const phi=rand()*6.283
 for(let i=0;i<n;i++){
  if(type==='gap'&&i>n*.35&&i<n*.5)continue
  const t=(i+(rand()-.5)*.008)/p.fps
  const y=amp*Math.cos(2*Math.PI*hz*t+phi)+.09*(rand()+rand()+rand()-1.5)
  points.push([t+1/p.fps,type==='flat'?1:y])
 }
 return {points,practice:true,channel:'signal'}
}
// Floating-offset least squares at actual timestamps. The two centered columns
// avoid assuming quadrature or equally spaced frames.
function fit(points,f,n){
 let c=0,s=0,cs=0,cc=0,ss=0,cy=0,sy=0,y=0,yy=0
 const w=2*Math.PI*f,t0=points[0][0],y0=points[0][1]
 for(let i=0;i<n;i++){
  const a=w*(points[i][0]-t0),u=Math.cos(a),v=Math.sin(a),z=points[i][1]-y0
  c+=u;s+=v;y+=z;cc+=u*u;ss+=v*v;cs+=u*v;cy+=u*z;sy+=v*z;yy+=z*z
 }
 cc-=c*c/n;ss-=s*s/n;cs-=s*c/n;cy-=c*y/n;sy-=s*y/n;yy-=y*y/n
 const det=cc*ss-cs*cs
 if(det<1e-9*n*n||yy<=0)return {f,r2:0,amp:0,offset:y0+y/n,a:0,b:0}
 const a=(cy*ss-sy*cs)/det,b=(sy*cc-cy*cs)/det
 return {f,r2:Math.min(1,Math.max(0,(a*cy+b*sy)/yy)),amp:Math.hypot(a,b),a,b,offset:y0+(y-a*c-b*s)/n}
}
export function analyse(p,points){
 const expected=plan(p)
 if(!Array.isArray(points)||points.length<24||points.length>20000)throw Error('Use 24 to 20,000 samples.')
 const dt=[],n=points.length
 for(let i=0;i<n;i++){
  const pair=points[i]
  if(!Array.isArray(pair)||pair.length!==2||!pair.every(x=>Number.isFinite(x)&&Math.abs(x)<=1e10))throw Error('Invalid sample '+(i+1)+'.')
  if(i){
   const d=pair[0]-points[i-1][0]
   if(d<1e-6||d>100)throw Error('Timestamps must increase by 1 µs to 100 s. Check sample '+(i+1)+'.')
   dt.push(d)
  }
 }
 const sorted=[...dt].sort((a,b)=>a-b)
 const median=(sorted[Math.floor(n/2)-1]+sorted[Math.floor((n-1)/2)])/2
 const rate=1/median,missing=dt.reduce((a,d)=>a+Math.max(0,Math.round(d*rate)-1),0)
 const lost=100*missing/(n+missing),duration=points.at(-1)[0]-points[0][0]+median
 const jitter=100*Math.sqrt(dt.reduce((a,d)=>a+(d*rate-Math.max(1,Math.round(d*rate)))**2,0)/dt.length)
 const cap=rate/2,count=Math.min(1536,n)
 let step=cap/(count+1),best={r2:-1},spectrum=[]
 for(let j=1;j<=count;j++){
  const candidate=fit(points,j*step,count)
  spectrum.push([candidate.f,candidate.r2])
  if(candidate.r2>best.r2)best=candidate
 }
 // Refine the winning lobe on the complete recording, including dropped-frame gaps.
 for(let k=0;k<4;k++){
  const centre=best.f
  best=fit(points,centre,n)
  for(let j=-20;j<=20;j++){
   const f=centre+step*j/20
   if(f<=0||f>=cap)continue
   const cand=fit(points,f,n)
   if(cand.r2>best.r2)best=cand
  }
  step/=20
 }
 const flags=[...expected.warnings]
 const add=(b,msg)=>{if(b)flags.push(msg)}
 add(Math.abs(rate/p.fps-1)>.02,'Frame rate differs by over 2%')
 add(Math.abs(duration/p.seconds-1)>.05,'Duration differs by over 5%')
 add(lost>p.loss,'Frame loss above plan')
 add(jitter>5,'Timing jitter above 5%')
 add(rate<=2*p.hz,'Measured cadence cannot resolve drive')
 add(best.r2<.8,'Weak single-tone fit')
 const peak=best.r2<1e-8?null:best.f
 const error=peak===null?null:100*(peak-p.hz)/p.hz
 add(error===null||Math.abs(error)>p.tolerance,'Frequency outside plan')
 const trace=points.slice(0,Math.min(240,Math.max(24,Math.ceil(6*rate/p.hz)))).map(([t,z])=>{
  const s=t-points[0][0],phi=2*Math.PI*best.f*s
  return [s*1000,z,best.offset+best.a*Math.cos(phi)+best.b*Math.sin(phi)]
 })
 return {rate,duration,n,missing,lost,jitter,peak,error,r2:best.r2,amplitude:best.amp,flags,spectrum,trace}
}
export function summary({spectrum,trace,...metrics}){return metrics}
