import {robots} from './library.js'
import {clean,pack} from './engineering.js'
export const sizes=[1024,4096,16384]
export const robotFor=id=>robots.find(x=>x.id===id)||robots[1]
export function spec(q){
 const r=robotFor(q.get('robot')),v=clean(r,r.inputs.map((_,i)=>q.get('input'+i)))
 function number(k,d,lo=0,hi=1e10,int=false){
  const t=q.get(k),x=Number(t)
  return t?.trim()&&x>=lo&&x<=hi&&(!int||Number.isInteger(x))?x:d
 }
 const output=number('output',0,0,1,true),nominal=r.solve(v)[output]
 const target=number('target',+nominal.toPrecision(6),-1e10)
 const band=number('band',+(Math.abs(target||nominal||1)*.1).toPrecision(4),1e-14)
 const spread=number('spread',5,0,50)
 return {robot:r.id,v,output,target,band,seed:number('seed',8388,0,2**32-1,true),n:sizes.includes(+q.get('n'))?+q.get('n'):4096,
   tolerances:v.map((_,i)=>number('tol'+i,spread,0,50)),budget:number('budget',1,0,v.length,true)}
}
export function encode(s){
 const {v,tolerances,...rest}=s
 return {...rest,...pack(v),...pack(tolerances,'tol')}
}
function generator(a){
 return ()=>{a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t^=t+Math.imul(t^t>>>7,61|t);return ((t^t>>>14)>>>0)/4294967296}
}
export function bounds(r,s,j,mask=0){
 const v=s.v[j],w=Math.abs(v)*s.tolerances[j]/((mask>>j)&1?200:100)
 const [,,lo,hi]=r.inputs[j]
 return [Math.max(lo,v-w),Math.min(hi,v+w)]
}
function sample(s,r,mask){
 const ranges=s.v.map((_,j)=>bounds(r,s,j,mask))
 return noise=>ranges.map(([lo,hi],j)=>{
  const x=lo+noise[j]*(hi-lo)
  return r.id==='chain'&&j===2?Math.round(x):x
 })
}
const count=x=>x?1+count(x&(x-1)):0
export const pass=(y,s)=>y>=s.target-s.band&&y<=s.target+s.band
function summary(s,y){
 const sorted=y.slice().sort((a,b)=>a-b)
 const q=p=>sorted[Math.floor((y.length-1)*p)]
 return {rate:y.filter(x=>pass(x,s)).length/y.length,rms:Math.sqrt(y.reduce((sum,x)=>sum+(x-s.target)**2,0)/y.length),p05:q(.05),p50:q(.5),p95:q(.95)}
}
// Search on one set of pseudo-random numbers, then audit the winner on a fresh set.
// Pairing the two designs makes changes visible even for nearly identical outputs.
export function study(s){
 const r=robotFor(s.robot),n=s.n,d=s.v.length
 const out=x=>r.solve(x)[s.output]
 const train=generator(s.seed^0x2f25a014),rand=generator(s.seed)
 const draw=fn=>s.v.map(fn)
 const dev=Array.from({length:512},()=>draw(train))
 const screen=[]
 for(let mask=0;mask<1<<d;mask++){
  if(count(mask)>s.budget)continue
  const build=sample(s,r,mask)
  screen.push({mask,...summary(s,dev.map(a=>out(build(a))))})
 }
 screen.sort((a,b)=>b.rate-a.rate||a.rms-b.rms||count(a.mask)-count(b.mask)||a.mask-b.mask)
 const mask=screen[0].mask,base=sample(s,r,0),alt=sample(s,r,mask)
 const inputs=[],changed=[],y=[],z=[],effect=s.v.map(()=>0)
 let mean=0,m2=0,gain=0,loss=0
 for(let i=0;i<n;i++){
  const a=draw(rand),x=base(a),u=alt(a),b=base(draw(rand)),f=out(x),g=out(u)
  inputs.push(x);changed.push(u);y.push(f);z.push(g)
  if(!pass(f,s)&&pass(g,s))gain++
  if(pass(f,s)&&!pass(g,s))loss++
  const dx=f-mean;mean+=dx/(i+1);m2+=dx*(f-mean)
  // Jansen total effect. Replace one coordinate independently including interactions.
  for(let j=0;j<d;j++){
   const mixed=x.slice();mixed[j]=b[j]
   effect[j]+=(out(mixed)-f)**2
  }
 }
 const indices=effect.map(v=>m2>0?v*(n-1)/(2*n*m2):null)
 const delta=(gain-loss)/n,se=Math.sqrt(Math.max(0,(gain+loss)/n-delta*delta)/(n-1))
 return {nominal:out(s.v),mask,indices,before:summary(s,y),after:summary(s,z),screen,gain,loss,delta,se,y,z,inputs,changed}
}
