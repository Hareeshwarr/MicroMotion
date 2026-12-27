import {audit,auditN} from './batch-core.js'
import {plan,signTest} from './paired-core.js'
import {wilson} from './acceptance.js'
import {robots} from './library.js'
const check=(ok,reason)=>{if(!ok)throw Error(reason)}
function decimal(s){
 return /^[+-]?(?:\d+\.?\d*|\.\d+)(?:[Ee][+-]?\d+)?$/.test(s)&&Number.isFinite(+s)&&Math.abs(+s)<=1e12
}
export function makeStudy(result,n=24,seed=8389){
 check(Number.isInteger(n)&&n>=6&&n<=256,'Choose 6 to 256 pairs.')
 const a=audit(result),j=a.result.job,r=robots.find(x=>x.id===j.robot)
 const part=r.parts[j.output],unit=part.unit||'1'
 const order=plan(n,seed).map(row=>row.first==='Nominal'?'A':'B')
 const key=[r.id,j.output,j.seed,a.result.index,n,seed].join('-')
 const inputs=[a.start.v,a.selected.v]
 // Explicit settings in the CSV prevent two searches with the same seed and
 // candidate index but different design ranges being mistaken for each other.
 const conditions=inputs.map(v=>v.join('|')).join('/')
 return {a,j,r,part,n,seed,order,inputs,unit,key,conditions}
}
const head='study,pair,first,unit,target,half_band,settings_a_b,source,A,B'
export function blank(s){return s.order.map(()=>[null,null])}
export function sheet(s,rows=blank(s),demo=false){
 return [head,...s.order.map((first,i)=>[s.key,i+1,first,s.unit,s.j.target,s.j.band,s.conditions,demo?'synthetic':'bench',...rows[i]].join(','))].join('\n')
}
export function readSheet(s,txt){
 check(typeof txt==='string'&&txt.length<=400000,'Choose a study CSV below 400 KB.')
 const lines=txt.trim().split(/\r?\n/)
 check(lines.shift()===head,'Use the run sheet from this page. Simulation audit exports are separate.')
 check(lines.length===s.n,'The number of rows must match the planned pairs.')
 const rows=blank(s),seen=new Set()
 let source
 for(const line of lines){
  const [key,id,first,unit,target,band,sets,kind,x,y,...more]=line.split(',').map(a=>a.trim())
  check(key===s.key&&sets===s.conditions&&decimal(target)&&decimal(band)&&+target===s.j.target&&+band===s.j.band,'Different study settings. Check the design, target, pair count and seed.')
  check(!more.length&&Number.isInteger(+id)&&+id>0&&+id<=s.n&&!seen.has(+id),'Check the column count and pair numbers. Each pair must occur once.')
  check(first===s.order[id-1]&&unit===s.unit,'Pair '+id+' has the wrong order or unit.')
  check(['synthetic','bench'].includes(kind)&&(!source||source===kind),'Use a single source for the entire sheet.')
  check([x,y].every(v=>v===''||decimal(v)),'Pair '+id+' needs finite numbers or blank values.')
  seen.add(+id);source=kind
  rows[id-1]=[x===''?null:+x,y===''?null:+y]
 }
 return {rows,demo:source==='synthetic'}
}
export function simulate(s,offset=0){
 check(Number.isFinite(offset)&&Math.abs(offset)<=3,'Use a shift between −3 and +3 half-bands.')
 // A stress demonstration resampling the matched model draws, never bench evidence.
 return s.order.map((_,i)=>{
  const k=(s.seed+7919*i)%auditN
  return [s.a.a[k],s.a.b[k]+offset*s.j.band]
 })
}
export function analyse(s,rows){
 const pass=v=>Math.abs(v-s.j.target)<=s.j.band
 const complete=rows.filter(pair=>pair.every(Number.isFinite)),n=complete.length
 let gain=0,loss=0
 const hit=[0,0]
 for(const [a,b] of complete){
  hit[0]+=+pass(a);hit[1]+=+pass(b)
  if(!pass(a)&&pass(b))gain++
  if(pass(a)&&!pass(b))loss++
 }
 const rates=hit.map(h=>n?h/n:null)
 const forecast=[s.a.start.hits/auditN,s.a.selected.hits/auditN]
 const intervals=hit.map(h=>n===s.n?wilson(h,n):null)
 return {n,hit,rates,forecast,intervals,gain,loss,p:n===s.n?signTest(gain,loss):null}
}
export function report(s,rows,demo){
 const a=analyse(s,rows)
 const pct=x=>x===null?'—':(100*x).toFixed(2)+'%'
 return ['# '+s.r.name+' · paired comparison', '',
 demo?'**Synthetic stress test. These are simulated responses.**':'**User-supplied readings. Hardware provenance has not been independently checked.**',
 '',s.part.out+' · '+s.j.target+' ± '+s.j.band+' '+s.unit,'Study '+s.key+' · '+a.n+' of '+s.n+' pairs complete','',
 '| Parameter | A · Start | B · Selected |','|---|---:|---:|',
 ...s.r.inputs.map(([name,u],i)=>'| '+name+' '+u+' | '+s.inputs[0][i]+' | '+s.inputs[1][i]+' |'),
 '',...a.rates.map((rate,i)=>['A','B'][i]+' · model '+pct(a.forecast[i])+' · sample '+pct(rate)+(a.intervals[i]?' · 95% Wilson interval '+a.intervals[i].map(pct).join(' to '):'')),
 '',a.gain+' B-only passes, '+a.loss+' A-only passes. '+(a.n<s.n?'Inference withheld until all pairs are complete.':a.p===null?'No discordant pairs.':'Two-sided exact McNemar p = '+a.p.toPrecision(5)+'.'),
 '', 'The paired test compares pass rates between A and B. It does not test agreement with the model. One independent matched pair counts as one observation. Repeated frames do not count as new trials.',
 '',s.r.model,'','## Run sheet','','```csv',sheet(s,rows,demo),'```'].join('\n')
}
// Linear least squares on the known drive frequency. Centred time coordinates
// improve conditioning. Fit an offset and drift alongside the two quadratures.
export function amplitude(text,hz){
 check(hz>0&&Number.isFinite(hz),'A positive drive frequency is required.')
 check(typeof text==='string'&&text.length<2e6,'Choose a signal under 2 MB.')
 const lines=text.trim().split(/\r?\n/)
 check(lines.shift().trim()==='time_s,position_mm','Expected time_s,position_mm in the first row.')
 check(lines.length>=24&&lines.length<=50000,'Use 24 to 50,000 samples.')
 const data=lines.map((line,i)=>{
  const parts=line.split(',').map(x=>x.trim())
  check(parts.length===2&&parts.every(decimal),'Check signal row '+(i+2)+'.')
  return parts.map(Number)
 })
 const t0=data[0][0],duration=data.at(-1)[0]-t0
 check(duration*hz>=3,'Record at least three full drive cycles.')
 for(let i=1;i<data.length;i++){
  const dt=data[i][0]-data[i-1][0]
  check(dt>0&&dt*hz<=.25+1e-9,'Use increasing timestamps and at least four samples per cycle without gaps.')
 }
 const m=Array.from({length:4},()=>[0,0,0,0,0])
 const design=data.map(([t,x])=>{
  const phase=2*Math.PI*hz*(t-t0)
  const row=[1,(t-t0)/duration-.5,Math.sin(phase),Math.cos(phase),x]
  for(let i=0;i<4;i++)for(let j=0;j<5;j++)m[i][j]+=row[i]*row[j]
  return row
 })
 for(let i=0;i<4;i++){
  const denom=m[i][i]
  check(denom>1e-9*data.length,'The signal cannot resolve the drive frequency.')
  for(let j=i;j<5;j++)m[i][j]/=denom
  for(let k=0;k<4;k++)if(k!==i){
   const b=m[k][i]
   for(let j=i;j<5;j++)m[k][j]-=b*m[i][j]
  }
 }
 const c=m.map(r=>r[4])
 const fitted=design.map(r=>c.reduce((sum,x,i)=>sum+x*r[i],0))
 const residual=Math.sqrt(fitted.reduce((sum,x,i)=>sum+(data[i][1]-x)**2,0)/data.length)
 return {samples:data.length,hz,stroke:Math.hypot(c[2],c[3]),residual,drift:c[1]/duration}
}
