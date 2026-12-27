// Free one-axis shuttle. Inputs are grams, N/m, damping ratio, mN and mm.
// Relative to each step's static equilibrium, propagate position and velocity
// exactly for 1 ms under zero-order-held force. The state is [k*x, k*v/w].
const dt=.001, low=Math.sqrt(10/.005), high=Math.sqrt(100/.0005)
const header='time_ms,force_mN,position_mm'
const split=n=>Math.floor(.7*n)
const bound=(x,a,b)=>Math.min(b,Math.max(a,x))
export const nominal=[2,46,.12]
export const examples={clean:'Multisine drive',shift:'Late stiffness change',flat:'Insufficient drive'}
function transition(w,z){
 const b=w*Math.sqrt(Math.abs(1-z*z)),d=Math.exp(-dt*w*z)
 const c=d*(z>1?Math.cosh(b*dt):Math.cos(b*dt)),u=d*w*(b===0?dt:(z>1?Math.sinh(b*dt):Math.sin(b*dt))/b)
 return [c+z*u,u,c-z*u]
}
export function replay(force,[m,k,z],n=force.length){
 const [a,b,d]=transition(Math.sqrt(k/(m*.001)),z)
 const out=new Float64Array(n)
 let x=0,v=0
 for(let i=0;i<n;i++){
  out[i]=x/k
  const f=force[i],dx=x-f
  x=f+a*dx+b*v
  v=d*v-b*dx
 }
 return out
}
export function example(mode='clean'){
 const N=1200,force=new Float64Array(N),position=new Float64Array(N)
 const truth=[2.35,54,.165]
 let random=8388
 const rand=()=>((random=Math.imul(1664525,random)+1013904223>>>0)+.5)/4294967296
 let x=0,v=0
 for(let i=0;i<N;i++){
  const t=2*Math.PI*i*dt,[m,k,z]=truth
  const spring=mode==='shift'&&i>=split(N)?70:k
  const w=Math.sqrt(spring/(m*.001)),[a,b,d]=transition(w,z)
  const f=mode==='flat'||i<40?0:3*Math.sin(t*13)+2*Math.cos(t*23)+1.8*Math.sin(t*34)+2.5*Math.sin(t*57)
  force[i]=f
  position[i]=x+.002*Math.sqrt(-2*Math.log(rand()))*Math.sin(2*Math.PI*rand())
  const dx=x-f/spring
  x=f/spring+a*dx+b*v/w
  v=d*v-w*b*dx
 }
 return {force,position,truth}
}
export function inputCSV({force,position}){
 return [header,...Array.from(force,(f,i)=>[i,f,position[i]].join(','))].join('\n')
}
export function parseCSV(text){
 if(typeof text!=='string'||text.length>1e6)throw Error('Choose a CSV under 1 MB.')
 const lines=text.trim().split(/\r?\n/)
 if(lines.shift().split(',').map(s=>s.trim()).join(',')!==header)throw Error('Use the header '+header+'.')
 if(lines.length<300||lines.length>10000)throw Error('Use 300 to 10,000 samples at 1 kHz.')
 const force=new Float64Array(lines.length),position=new Float64Array(lines.length)
 lines.forEach((line,i)=>{
  const fields=line.split(',').map(x=>x.trim())
  if(fields.length!==3||!fields.every(x=>/^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(x)&&Number.isFinite(+x)))throw Error('Row '+(i+2)+' must contain three finite numbers.')
  if(+fields[0]!==i)throw Error('Check row '+(i+2)+'. Time must start at zero and advance by 1 ms.')
  if(Math.abs(+fields[1])>1000||Math.abs(+fields[2])>100)throw Error('Check force in mN and position in mm on row '+(i+2)+'.')
  force[i]=+fields[1];position[i]=+fields[2]
 })
 return {force,position}
}
function rms(y,a,start,end){
 let sum=0
 for(let i=start;i<end;i++)sum+=(y[i]-(a?a[i]:0))**2
 return Math.sqrt(sum/(end-start))
}
// Profile out the static gain. At a fixed frequency and damping ratio
// the computed position is linear in 1/k. The mass bounds also constrain k.
function cost(f,y,n,w,z,scratch){
 w=bound(w,low,high);z=bound(z,.02,1)
 const [a,b,d]=transition(w,z)
 let x=0,v=0,xy=0,xx=0
 for(let i=0;i<n;i++){
  scratch[i]=x;xy+=x*y[i];xx+=x*x
  const dx=x-f[i]
  x=f[i]+a*dx+b*v
  v=d*v-b*dx
 }
 const kmin=Math.max(10,.0005*w*w),kmax=Math.min(100,.005*w*w)
 const gain=bound(xx?xy/xx:0,1/kmax,1/kmin)
 let error=0
 for(let i=0;i<n;i++)error+=(scratch[i]*gain-y[i])**2
 return {w,z,error,v:[bound(1000/(gain*w*w),.5,5),bound(1/gain,10,100),z]}
}
function solve(f,y,n){
 const scratch=new Float64Array(n)
 const evaluate=(w,z)=>cost(f,y,n,w,z,scratch)
 const grid=[],dw=Math.log(high/low)/56,dz=Math.log(50)/12
 for(let i=0;i<=56;i++){
  const w=low*Math.exp(dw*i)
  let best=null
  for(let j=0;j<=12;j++){
   const c=evaluate(w,.02*Math.exp(dz*j))
   if(!best||c.error<best.error)best=c
  }
  grid.push(best)
 }
 const minima=grid.filter((c,i)=>!(grid[i-1]?.error<c.error||grid[i+1]?.error<c.error)).sort((a,b)=>a.error-b.error)
 return minima.slice(0,4).map(c=>{
  let scale=1
  for(let iter=0;iter<75&&scale>1e-8;iter++){
   const old=c
   for(const i of [-1,0,1])for(const j of [-1,0,1])if(i||j){
    const point=evaluate(old.w*Math.exp(scale*dw*i),old.z*Math.exp(scale*dz*j))
    if(point.error<c.error)c=point
   }
   if(old===c)scale*=.5
  }
  return c
 }).sort((a,b)=>a.error-b.error)[0].v
}
// Spectral condition of the local displacement Jacobian in log coordinates.
// Diagonalise the 3 x 3 Gram matrix by symmetric Jacobi rotations.
function condition(f,v,n){
 const cols=v.map((x,j)=>{
  const path=sign=>replay(f,v.map((z,h)=>h===j?z*Math.exp(sign*1e-5):z),n)
  const a=path(-1),b=path(1)
  return b.map((x,i)=>(x-a[i])/2e-5)
 })
 const G=cols.map(a=>cols.map(b=>a.reduce((s,x,i)=>s+x*b[i],0)))
 for(let l=0;l<10;l++)for(const [i,j] of [[0,1],[1,2],[0,2]]){
  const k=3-i-j,A=G[i][i],B=G[j][j],u=G[i][j]
  const t=.5*Math.atan2(2*u,A-B),c=Math.cos(t),s=Math.sin(t)
  const x=G[k][i],y=G[k][j]
  G[i][i]=c*c*A+2*c*s*u+s*s*B
  G[j][j]=s*s*A-2*c*s*u+c*c*B
  G[i][j]=G[j][i]=0
  G[i][k]=G[k][i]=c*x+s*y
  G[j][k]=G[k][j]=c*y-s*x
 }
 const d=G.map((r,i)=>r[i]).sort((a,b)=>a-b)
 return d[0]>1e-14*d[2]?Math.sqrt(d[2]/d[0]):null
}
export function identify({force:f,position:y}){
 const N=f.length,n=split(N)
 if(rms(f,null,0,n-1)<1e-8)throw Error('No drive in the fitting interval. Use a trace with measurable changes in applied force.')
 if(rms(y,null,0,n)<1e-8)throw Error('No measured response in the fitting interval. Check the position channel.')
 const fit=solve(f,y,n)
 const kappa=condition(f,fit,n),baseline=replay(f,nominal),pred=replay(f,fit)
 const scores=path=>[rms(y,path,0,n),rms(y,path,n,N)]
 const initial=scores(baseline),errors=scores(pred)
 const warnings=[]
 if(kappa===null||kappa>100)warnings.push('Weak parameter separation. Include more drive frequencies.')
 if(fit.some((x,i)=>x<=[.5,10,.02][i]*(1+1e-6)||x>=[5,100,1][i]*(1-1e-6)))warnings.push('At least one estimate reached its search bound. Check units and mechanical limits.')
 if(errors[0]>.25*rms(y,null,0,n))warnings.push('Large training residuals. Check time alignment, sensor scale and the initial rest condition.')
 if(rms(y,null,n,N)<1e-8)warnings.push('No withheld response. Extend the drive into the final interval.')
 if(errors[1]>Math.max(.2*rms(y,null,n,N),3*errors[0],1e-8))warnings.push('Withheld error increased sharply. Check for changes in loading, sensing or stiffness.')
 if(errors[1]>initial[1]+1e-8)warnings.push('The starting model predicts the withheld interval more accurately.')
 return {n,N,fit,pred,baseline,kappa,errors,initial,warnings}
}
export function resultCSV({force,position},a){
 return ['time_ms,force_mN,position_mm,phase,baseline_mm,fit_mm,residual_mm,mass_g,spring_N_m,damping_ratio',
 ...Array.from(force,(f,i)=>[i,f,position[i],i<a.n?'fit':'withheld',a.baseline[i],a.pred[i],position[i]-a.pred[i],...a.fit].join(','))].join('\n')
}
