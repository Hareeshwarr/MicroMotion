// One matched pair is one experimental unit. Time samples never enter as independent runs.
export const replicates=4096
export const header='pair,condition,first,nominal_rmse_mm,robust_rmse_mm'
const check=(v,m)=>{if(!v)throw Error(m)}
const valid=x=>Number.isFinite(x)&&x>=0&&x<=1e6
const label=x=>typeof x==='string'&&/^[\p{L}\p{N}][\p{L}\p{N} _().+/-]{0,47}$/u.test(x)
const mean=a=>a.reduce((sum,x)=>sum+x,0)/a.length
const diff=r=>r.nominal-r.robust
function rng(seed){
 let a=seed|0
 return ()=>{
  a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a)
  t^=t+Math.imul(t^t>>>7,61|t)
  return ((t^t>>>14)>>>0)/4294967296
 }
}
function permute(a,random){
 for(let i=a.length-1;i>0;i--){
  const j=Math.floor(random()*(i+1))
  ;[a[i],a[j]]=[a[j],a[i]]
 }
 return a
}
export function plan(n,seed,labels=null){
 check(Number.isInteger(n)&&n>1&&n<=1024,'Choose 2 to 1,024 pairs.')
 check(Number.isInteger(seed)&&seed>=0&&seed<=4294967295,'Use an integer seed from 0 to 4294967295.')
 const random=rng(seed),counts=new Map()
 const names=labels??Array(n).fill('Standard')
 check(names.length===n&&names.every(label),'Check the condition names.')
 for(const name of names)counts.set(name,(counts.get(name)||0)+1)
 const trials=[]
 for(const [condition,count] of counts){
  const offset=+(random()<.5)
  for(let i=0;i<count;i++)trials.push({condition,first:(i+offset)%2?'Nominal':'Robust'})
 }
 return permute(trials,random).map((row,i)=>({...row,id:i+1}))
}
export function sheet(rows){
 return [header,...rows.map(r=>[r.id,r.condition,r.first,'',''].join(','))].join('\n')
}
export function readSheet(txt){
 check(typeof txt==='string'&&txt.length<=250000,'Choose a CSV under 250 kB.')
 const lines=txt.trim().split(/\r?\n/)
 check(lines.shift().split(',').map(x=>x.trim().toLowerCase()).join(',')===header,'Use the header from the blank run sheet.')
 check(lines.length>=2&&lines.length<=1024,'Use a sheet with 2 to 1,024 pairs.')
 const parse=(s,i)=>{
  check(s,'Pair '+i+' is incomplete. Enter both RMSE values.')
  check(/^[+]?([0-9]+\.?[0-9]*|\.[0-9]+)(e[+-]?\d+)?$/i.test(s)&&valid(+s),'Check the RMSE values in pair '+i+'. Use nonnegative numbers in mm.')
  return +s
 }
 return lines.map((line,i)=>{
  const cols=line.split(',').map(x=>x.trim()),[id,condition,first,a,b]=cols
  check(cols.length===5&&id===String(i+1),'Row '+(i+2)+' must have five columns and pair number '+(i+1)+'.')
  check(label(condition),'Pair '+id+' needs a short condition beginning with a letter or number.')
  check(first==='Nominal'||first==='Robust','Pair '+id+' needs Nominal or Robust in the first column after condition.')
  return {id:i+1,condition,first,nominal:parse(a,id),robust:parse(b,id)}
 })
}
export function transfer(data){
 check(Array.isArray(data?.rows)&&data.rows.length>=2&&data.rows.length<=1024,'No valid simulated batch in this tab. Start again in controller testing.')
 return data.rows.map((r,i)=>{
  check(label(r?.condition)&&valid(r.nominal)&&valid(r.robust),'Invalid simulated pair '+(i+1)+'.')
  return {id:i+1,condition:r.condition,nominal:r.nominal,robust:r.robust,first:null}
 })
}
export function example(seed=8388){
 const random=rng(seed)
 return plan(36,seed,Array.from({length:36},(_,i)=>['Load','Freeze','Clean'][i%3])).map(row=>{
  const gain={Load:.002,Freeze:.011,Clean:-.002}[row.condition]
  const nominal=.03+.016*random()+Math.max(gain,0)
  return {...row,nominal,robust:nominal-gain+.012*(random()-.5)+(row.first==='Nominal'?.001:-.001)}
 })
}
// Exact two-sided sign test for a fair win/loss process. The recurrence starts at 2^-n.
export function signTest(wins,losses){
 const n=wins+losses
 check(Number.isInteger(wins)&&Number.isInteger(losses)&&wins>=0&&losses>=0&&n<=1024,'Invalid sign counts.')
 if(!n)return null
 let term=2**-n,cdf=term
 for(let k=1;k<=Math.min(wins,losses);k++){term*=(n-k+1)/k;cdf+=term}
 return Math.min(1,2*cdf)
}
export function groups(rows){
 const map=new Map()
 for(const r of rows){
  if(!map.has(r.condition))map.set(r.condition,[])
  map.get(r.condition).push(r)
 }
 return Array.from(map,([label,rows])=>({label,rows,effect:mean(rows.map(diff))}))
}
export function analyse(rows,seed=8388){
 check(rows.length>0&&rows.length<=1024&&rows.every(r=>valid(r.nominal)&&valid(r.robust)),'Invalid paired values.')
 const random=rng(seed^0x37a19),strata=groups(rows).map(g=>g.rows.map(diff))
 const differences=rows.map(diff),wins=differences.filter(d=>d>0).length,losses=differences.filter(d=>d<0).length
 const n=rows.length,effect=mean(differences)
 // Keep the count per condition fixed and preserve the two values of every sampled pair.
 const boot=strata.some(a=>a.length===1)?[]:Array.from({length:replicates},()=>{
  let sum=0
  for(const a of strata)for(let i=0;i<a.length;i++)sum+=a[Math.floor(random()*a.length)]
  return sum/n
 }).sort((a,b)=>a-b)
 const order=key=>{
  const x=rows.filter(r=>r.first===key).map(diff)
  return {n:x.length,effect:x.length?mean(x):null}
 }
 const ab=order('Nominal'),ba=order('Robust')
 return {n,effect,wins,losses,ties:n-wins-losses,p:signTest(wins,losses),
 nominal:mean(rows.map(r=>r.nominal)),robust:mean(rows.map(r=>r.robust)),differences,boot,
 small:strata.some(a=>a.length<8),interval:boot.length?[boot[Math.floor(.025*boot.length)],boot[Math.ceil(.975*boot.length)-1]]:null,
 ab,ba,orderGap:ab.n&&ba.n?ab.effect-ba.effect:null}
}
