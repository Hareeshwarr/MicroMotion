// Finite volumes on the lumen. Pressures in kPa gauge, times s, volume µL.
// Wall law: τ da/dt + a = 1 + C(p − pext), a = area / unloaded area.
// Storage is implicit in pressure. Face resistance uses the previous geometry
// and two half-cell hydraulic resistances in series (first order in time).
export const radius=125e-6, length=.024, duration=4, cells=48, frames=400
const volume=Math.PI*radius**2*length*1e9
export const knobs={
 pressure:['Peak inlet',0,2,.05,1,'kPa'],
 drive:['External load',0,2,.05,1.8,'kPa'],
 coupling:['Area compliance',0,.25,.01,.2,'/kPa'],
 damping:['Wall time constant',0,300,5,60,'ms'],
 viscosity:['Viscosity',3,20,.5,8,'mPa·s']
}
export const modes=['travelling','stationary','steady']
export const options=q=>({
 mode:modes.includes(q.get('mode'))?q.get('mode'):modes[0],
 ...Object.fromEntries(Object.entries(knobs).map(([key,[,min,max,step,d]])=>{
   const a=q.get(key),v=a?.trim()!==''&&a!=null&&+a>=min&&+a<=max?+a:d
   return [key,Number((min+Math.round((v-min)/step)*step).toFixed(8))]
 }))
})
// Fully settled solution with zero external load. Integrate Q along x,
// using a=1+Cp so the conductance relative to the unloaded tube is a².
const G=eta=>Math.PI*radius**4*1e12/(8*eta*.001*length)
export function analytic({pressure:p,viscosity:eta,coupling:c}){
 return G(eta)*p*(1+c*p+(c*p)**2/3)
}
function pulse(t,start,end){
 return t>start&&t<end?Math.sin(Math.PI*(t-start)/(end-start))**2:0
}
export function solveTube(s,N=cells,T=frames,flowOnly=false){
 const dt=duration/T, g=G(s.viscosity)*N, unit=volume/N, C=s.coupling, tau=s.damping*.001
 const h=dt/(dt+tau), k=unit/dt, results=[]
 const vec=()=>new Float64Array(N)
 const a=vec().fill(1),f=new Float64Array(N+1),p=vec(),diag=vec(),b=vec(),ext=vec()
 const series=flowOnly?new Float64Array(T+1):null
 const faceFlux=new Float64Array(N+1)
 let worst=0,net=0,worstCell=0,maxRe=0
 for(let j=0;j<=T;j++){
   const t=j*dt, load=s.mode==='steady'?0:s.drive*pulse(t,.45,2.95)
   const center=s.mode==='stationary'?.5:.2+.6*Math.min(1,Math.max(0,(t-.45)/2.5))
   // Start unloaded at zero pressure. The steady check steps to a constant head.
   const inlet=j===0?0:s.mode==='steady'?s.pressure:s.pressure*pulse(t,0,2.55)
   const q=flowOnly?faceFlux:new Float64Array(N+1)
   f[0]=2*g*a[0]**2; f[N]=2*g*a[N-1]**2
   for(let i=1;i<N;i++) f[i]=2*g/(1/a[i-1]**2+1/a[i]**2)
   for(let i=0;i<N;i++){
     ext[i]=load*Math.exp(-.5*(((i+.5)/N-center)/.091)**2)
     const rhs=k*h*(a[i]-1+C*ext[i])+(i===0?inlet*f[0]:0)
     const m=i?f[i]/diag[i-1]:0
     diag[i]=k*h*C+f[i]+f[i+1]-m*f[i]
     b[i]=rhs+(i?m*b[i-1]:0)
   }
   for(let i=N-1;i>=0;i--)p[i]=(b[i]+(i<N-1?f[i+1]*p[i+1]:0))/diag[i]
   for(let i=0;i<=N;i++) q[i]=f[i]*((i?p[i-1]:inlet)-(i<N?p[i]:0))
   let stored=0
   for(let i=0;i<N;i++){
     const da=h*(1+C*(p[i]-ext[i])-a[i])
     worstCell=Math.max(worstCell,Math.abs(q[i]-q[i+1]-k*da))
     a[i]+=da
     if(!(a[i]>.01&&a[i]<10))throw Error('Geometry outside the wall law.')
     stored+=unit*(a[i]-1)
     if(!flowOnly)maxRe=Math.max(maxRe,2*1000*Math.max(Math.abs(q[i]),Math.abs(q[i+1]))*1e-9/(Math.PI*radius*Math.sqrt(a[i])*s.viscosity*.001))
   }
   net+=(q[0]-q[N])*dt
   worst=Math.max(worst,Math.abs(net-stored))
   if(flowOnly){series[j]=q[N];continue}
   results.push({t,inlet,load,center,p:p.slice(),q,a:a.slice(),ext:ext.slice(),stored,imbalance:net-stored})
 }
 if(flowOnly)return series
 return {results,worst,worstCell,maxRe,dt,N,throughput:results.reduce((z,r)=>z+r.q[N]*dt,0)}
}
export function pair(s){
 const soft=solveTube(s),rigid=solveTube({...s,coupling:0})
 const check={...s,mode:'steady',pressure:s.pressure||1,drive:0,damping:0}
 const coarse=solveTube(check),exact=analytic(check),computed=coarse.results.at(-1).q[cells]
 return {soft,rigid,exact,computed,check,relative:Math.abs(exact-computed)/exact}
}
export function section(frame,i){
 return [frame.p[i],(frame.q[i]+frame.q[i+1])/2,2*radius*1e6*Math.sqrt(frame.a[i]),frame.ext[i]]
}

// Optional independently timed outlet observation. No alignment or gain fitting.
export function readOutlet(csv){
 if(csv.length>200000)throw Error('Use a CSV smaller than 200 kB.')
 const lines=csv.trim().split(/\r?\n/)
 if(lines.shift().replace(/\s/g,'')!=='time_s,outlet_ul_s')throw Error('Expected time_s,outlet_ul_s.')
 if(lines.length<5||lines.length>4001)throw Error('Supply 5 to 4,001 measurements.')
 let last=-1
 return lines.map((row,i)=>{
  const fields=row.split(',').map(a=>a.trim()?Number(a):NaN)
  const [t,q]=fields
  if(fields.length!==2||!(t>=0&&t<=duration&&t>last&&Math.abs(q)<=1e6))
   throw Error('Check row '+(i+2)+'. Use increasing times from 0 to 4 s and finite flows up to ±10⁶ µL/s.')
  last=t
  return [t,q]
 })
}
export function errors(run,points){
 return points.map(([t,y])=>{
   const z=t/run.dt,i=Math.min(Math.floor(z),run.results.length-2)
   return run.results[i].q[run.N]*(1-(z-i))+run.results[i+1].q[run.N]*(z-i)-y
 })
}

export function demoOutlet(s){
 let seed=8388
 const flow=solveTube({...s,coupling:.16,damping:120},cells,frames,true)
 return Array.from({length:81},(_,i)=>{
  seed=(Math.imul(seed,1664525)+1013904223)>>>0
  return [i/20,flow[i*5]+.003*(seed/2**32-.5)]
 })
}
// Screen every 0.01 /kPa and 20 ms, then refine the leading time constant
// on a 5 ms grid. No measurements after the split enter the search.
export async function identifyWall(s,points,progress=()=>true){
 const cut=Math.floor(points.length*.7)
 if(points.length<20||points[0][0]>.5||points[cut-1][0]<1.5||points.at(-1)[0]<3)
  throw Error('Fitting needs at least 20 rows covering the pulse and recovery. Start by 0.5 s, extend to 3 s and include 1.5 s in the training span.')
 if(!s.pressure&&(!s.drive||s.mode==='steady'))throw Error('Set a nonzero load before fitting.')
 const windows=points.map(([t,y])=>{
   const ix=t*frames/duration,L=Math.min(Math.floor(ix),frames-1)
   return [L,ix-L,y]
 })
 const score=(trace,start,end)=>{
  let sum=0
  for(let j=start;j<end;j++){
   const [i,w,y]=windows[j]
   sum+=((1-w)*trace[i]+w*trace[i+1]-y)**2
  }
  return Math.sqrt(sum/(end-start))
 }
 let winner=null,count=0
 function candidate(coupling,damping){
  count++
  const trace=solveTube({...s,coupling,damping},cells,frames,true)
  const train=score(trace,0,cut)
  if(!winner||train<winner.train)winner={coupling,damping,trace,train}
 }
 for(let j=0;j<=25;j++){
  if(!progress(j,26))return null
  for(let t=0;t<=300;t+=20)candidate(j/100,t)
  if(j<25)await new Promise(done=>setTimeout(done,0))
 }
 const {coupling,damping}=winner
 for(let t=Math.max(0,damping-15);t<=Math.min(300,damping+15);t+=5)if(t%20)candidate(coupling,t)
 if(!progress(26,26))return null
 const {trace,...fit}=winner
 const old=solveTube(s,cells,frames,true)
 return {...fit,count,cut,test:score(trace,cut,points.length),before:score(old,cut,points.length)}
}
