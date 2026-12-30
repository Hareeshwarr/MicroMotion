import {simulateCapsule} from '../station/pass6/capsule-nonsmooth.mjs'
export const wave=(t,x,hz)=>.5-.5*Math.cos(2*Math.PI*(t*hz-x/60))
export function run(p){
 const contactExt=(t,x,v)=>p.load*.001*wave(t,x*1000,p.rate)**3*Math.tanh((.06*p.rate-v)/.004)
 const {samples}=simulateCapsule({f:p.f,k:p.k,F0:(p.drive??65)*.001,friction:{muF:p.mu,muB:p.mu}},2,500,{contactExt})
 const rows=samples.map(s=>[s.t,s.xs*1000,s.q*1000,s.vs*1000,s.Fb*1000,contactExt(s.t,s.xs,s.vs)*1000])
 if(rows.some(r=>!r.every(Number.isFinite)))throw Error('Solver failed. Change the inputs.')
 return {p,rows,speed:rows.at(-1)[1]/2}
}
// Sequential Gaussian process upper confidence bound with fixed RBF prior.
export function search(p){
 const xs=Array.from({length:26},(_,i)=>i+10),m=xs.map(()=>0),K=xs.map(x=>xs.map(y=>100*Math.exp(-.5*((x-y)/3)**2))),trials=[]
 for(let j=0;j<10;j++){
 const u=m.map((v,i)=>trials.some(t=>t.f===xs[i])?-Infinity:v+1.8*Math.sqrt(Math.max(0,K[i][i])))
 const i=[0,13,25][j]??u.indexOf(Math.max(...u)),f=xs[i],{speed}=run({...p,f})
 trials.push({f,speed})
 const col=K[i].slice(),den=col[i]+.01,d=speed-m[i]
 for(let a=0;a<xs.length;a++){
 m[a]+=col[a]*d/den
 for(let b=0;b<xs.length;b++)K[a][b]-=col[a]*col[b]/den
 }
 }
 return trials
}
const formats={
 'source,second,position_mm,offset_mm,area_px,status':'audit',
 'setting,trial,second,position_mm':'tracker',
 'second,pressure_kpa,imu_m_s2,position_mm,current_ma,source':'logger',
 'second,pressure_kpa,imu_m_s2,position_mm,current_ma':'channels',
 'time_s,position_mm':'plain'
}
const trackerFlags=new Set(['Accepted','Marker missing','Check first marker','Large jump','Area change','Ambiguous','Missing position'])
export function compare(rows,text){
 const lines=text.trim().split(/\r?\n/),head=lines.shift().trim()
 if(!Object.hasOwn(formats,head))throw Error('Use Tracker Audit or Bench CSV, Logger CSV or time_s,position_mm.')
 if(lines.length<3||lines.length>50000)throw Error('Use 3–50,000 samples from one trial.')
 const type=formats[head],width=head.split(',').length
 const numeric=v=>v.trim()&&Number.isFinite(+v)&&Math.abs(+v)<=1e9
 const aligned=[],breaks=[],sourceRows=[]
 let gap=0,flat=0,stationaryAt=0,prev=-Infinity,origin,offset,id,source,missing=0,beyond=0,cut=false
 for(const [i,line] of lines.entries()){
  const row=line.split(',').map(cell=>cell.trim())
  if(row.length!==width)throw Error('Unexpected column count at line '+(i+2)+'.')
  let [t,y]=row,tag='',drop=false
  if(type==='tracker'){
   tag=row[0]+','+row[1];source=row[0].slice(0,60)
   t=row[2];y=row[3]
  }else if(type==='audit'){
   if(!trackerFlags.has(row[5]))throw Error('Unknown Tracker status at line '+(i+2)+'.')
   tag=row[0];source='Tracker audit · '+tag.slice(0,60)
   t=row[1];y=row[2];drop=row[5]!=='Accepted'
  }else if(type==='logger'||type==='channels'){
   tag=row[5]||'';source='Logger · '+(tag.slice(0,50)||'Unknown source')
   y=row[3];drop=y===''
  }else source='User CSV, provenance unknown'
  if(i&&tag!==id)throw Error('Use a single trial and source.')
  id=tag
  if(!numeric(t)||(!drop&&!numeric(y)))throw Error('Invalid numeric value at line '+(i+2)+'.')
  t=Number(t);y=Number(y)
  if(t<=prev)throw Error('Timestamps must increase.')
  prev=t
  if(drop){missing++;cut=true;continue}
  if(!aligned.length){origin=t;offset=y}
  const s=t-origin
  if(s>2){beyond++;continue}
  const x=y-offset
  if(aligned.length){
   const [lastT,lastX]=aligned.at(-1),dt=s-lastT
   gap=Math.max(dt,gap)
   if(cut||dt>.100000001)breaks.push(aligned.length)
   if(cut||x!==lastX||dt>.100000001)stationaryAt=s
   flat=Math.max(flat,s-stationaryAt)
  }
  const j=Math.min(999,Math.floor(s*500)),pred=rows[j][1]+(s*500-j)*(rows[j+1][1]-rows[j][1])
  aligned.push([s,x,pred]);sourceRows.push(i+2);cut=false
 }
 if(aligned.length<3)throw Error('Need three usable positions within two seconds of the first usable sample.')
 const mean=fn=>aligned.reduce((total,[,x,y])=>total+fn(x-y),0)/aligned.length
 return {source,aligned,sourceRows,breaks,origin,offset,missing,beyond,gap,flat,
  rmse:Math.sqrt(mean(e=>e*e)),mae:mean(Math.abs),bias:mean(e=>e)}
}
export function residualCSV(check){
 const cuts=new Set(check.breaks)
 return ['source_line,time_s,recorded_mm,simulated_mm,residual_mm,break_before',
  ...check.aligned.map(([t,x,y],i)=>[check.sourceRows[i],t,x,y,x-y,Number(cuts.has(i))].join(','))].join('\r\n')
}

// A 25 Hz virtual camera observes a fixed run. Hold the recording constant
// across further model runs so comparison never retrains on a moving target.
export function practiceAudit(rows){
 const csv=['source,second,position_mm,offset_mm,area_px,status']
 for(let i=0;i<=50;i++){
  const t=(i/25).toFixed(2)
  if(i>=15&&i<=18){
   csv.push('SyntheticCamera,'+t+',,,,Marker missing')
   continue
  }
  const frame=i>=30&&i<=38?30:i
  const position=.96*rows[frame*20][1]+.035*Math.sin(frame*2.3)
  csv.push(['SyntheticCamera',t,position.toFixed(4),0,120,'Accepted'].join(','))
 }
 return csv.join('\n')
}
export function peakResidual(aligned){
 let peak=0
 const magnitude=row=>Math.abs(row[1]-row[2])
 for(let i=1;i<aligned.length;i++)if(magnitude(aligned[i])>magnitude(aligned[peak]))peak=i
 return peak
}
