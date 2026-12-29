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
export function compare(rows,text){
 const lines=text.trim().split(/\r?\n/),head=lines.shift().trim()
 if(head==="second,pressure_kpa,imu_m_s2,position_mm,current_ma,source"){const a=lines.map(l=>l.split(","));if(a.some(r=>r.length!==6)||new Set(a.map(r=>r[5])).size!==1)throw Error("Use a single Logger source.");return {...compare(rows,"time_s,position_mm\n"+a.map(r=>[r[0],r[3]].join(",")).join("\n")),source:"Logger · "+a[0][5].slice(0,50)}}
 const tracker=head==='setting,trial,second,position_mm'
 if(!tracker&&head!=='time_s,position_mm')throw Error('Use Tracker CSV or time_s,position_mm.')
 if(lines.length<3||lines.length>50000)throw Error('Use 3–50,000 samples from one trial.')
 const data=lines.map(line=>line.split(','))
 if(tracker&&new Set(data.map(r=>r.slice(0,2).join(','))).size!==1)throw Error('Select a single trial.')
 const a=data.map(r=>{
 if(r.length!==(tracker?4:2)||r.slice(-2).some(x=>!x.trim()||!Number.isFinite(+x)||Math.abs(+x)>1e9))throw Error('Invalid numeric row.')
 return r.slice(-2).map(Number)
 })
 let gap=0,flat=0,start=0
 const aligned=[]
 for(let i=0;i<a.length;i++){
 const [t,y]=a[i],s=t-a[0][0]
 if(i){
 const dt=t-a[i-1][0]
 if(dt<=0)throw Error('Timestamps must increase.')
 // Exclude out-of-window readings and never join static values across missing frames.
 if(s>2)continue
 gap=Math.max(dt,gap)
 if(y!==a[i-1][1]||dt>.100000001)start=i
 flat=Math.max(flat,t-a[start][0])
 }
 const j=Math.min(999,Math.floor(s*500)),pred=rows[j][1]+(s*500-j)*(rows[j+1][1]-rows[j][1])
 aligned.push([s,y-a[0][1],pred])
 }
 if(aligned.length<3)throw Error('Need three samples in the first two seconds.')
 return {source:tracker?data[0][0].slice(0,60):'User CSV, provenance unknown',aligned,gap,flat,rmse:Math.sqrt(aligned.reduce((s,[,x,y])=>s+(x-y)**2,0)/aligned.length)}
}
