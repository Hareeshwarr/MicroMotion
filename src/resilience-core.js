import {config,simulate,tune,gainGrid,start,end} from './servo-core.js'

export const kinds={none:'Clean',load:'Load',freeze:'Freeze',bias:'Offset',drop:'Brownout',combined:'Freeze + load'}
const keys=Object.keys(kinds)
export function settings(q){
 const read=(key,defaultValue,limit)=>{
  const raw=q.get(key)
  return raw?.trim()&&Number.isInteger(+raw)&&+raw>=0&&+raw<=limit?+raw:defaultValue
 }
 const s=config(q)
 return {...s,fault:Object.hasOwn(kinds,q.get('fault'))?q.get('fault'):'freeze',seed:read('seed',8388,4294967295),risk:read('risk',60,100),resolution:read('resolution',0,50),guard:read('guard',1,1),fallback:read('fallback',1,1)}
}
function random(seed){
 return ()=>{
  seed=(seed+0x6d2b79f5)|0
  let n=Math.imul(seed^seed>>>15,1|seed)
  n^=n+Math.imul(n^n>>>7,61|n)
  return ((n^n>>>14)>>>0)/4294967296
 }
}
export const reference=fault=>({fault,start,end,mass:1,stiffness:1,damping:1,delay:0,drop:.35,load:-.3,bias:.05})
// No compound faults during tuning. Test on new timing, magnitudes and plant variations.
export function scenarios(s,train=false){
 const rnd=random((train?0x88af232f:0xdec19e13)^s.seed)
 const all=[]
 for(const fault of keys.slice(0,train?5:6)){
  for(let i=0;i<(train?4:32);i++){
   const t=Math.floor(285+rnd()*230),len=Math.round(70+rnd()*175)
   all.push({fault,start:t,end:t+len,mass:.85+.30*rnd(),stiffness:.9+.2*rnd(),damping:.8+.4*rnd(),delay:-1+3*rnd(),
    drop:.15+.45*rnd(),load:(rnd()>.5?1:-1)*(.15+.3*rnd()),bias:(rnd()>.5?1:-1)*(.025+.05*rnd())})
  }
 }
 return all
}
export function test(s,g,event,protect=false,record=false){
 const plant={...s,input1:s.input1*event.stiffness,input2:Math.min(1,s.input2*event.damping),fault:event.fault,lag:Math.max(0,s.lag+event.delay)}
 return simulate(plant,g,event.mass,record,{...event,model:s,guard:s.guard,resolution:(s.resolution||0)/1000},protect)
}
const mean=xs=>xs.reduce((a,x)=>a+x,0)/xs.length
const quantile=(xs,p)=>xs.slice().sort((a,b)=>a-b)[Math.ceil(xs.length*p)-1]
export function metrics(rows){
 const avg=key=>mean(rows.map(r=>r[key]))
 return {n:rows.length,nominal:avg('nominal'),robust:avg('robust'),unprotected:avg('unprotected'),
  p95a:quantile(rows.map(r=>r.nominal),.95),p95b:quantile(rows.map(r=>r.robust),.95),
  wins:rows.filter(r=>r.robust<r.nominal).length,losses:rows.filter(r=>r.robust>r.nominal).length,
  missed:rows.filter(r=>['freeze','combined'].includes(r.fault)&&!r.inside).length,
  falseAlarms:rows.filter(r=>!['freeze','combined'].includes(r.fault)&&r.outside>0).length,
  flags:rows.filter(r=>r.alarm>=0).length}
}
export function run(s,progress=()=>{}){
 const train=scenarios(s,true),nominal=tune(s),training={...s,resolution:0}
 const candidates=[...gainGrid(s)]
 let best=null
 for(const [i,g] of candidates.entries()){
  const scores=train.map(d=>test(training,g,d,!!s.fallback).score)
  scores.sort((a,b)=>b-a)
  const avg=mean(scores),tail=mean(scores.slice(0,5)),loss=avg+(tail-avg)*s.risk/100
  if(!best||loss<best.loss)best={...g,avg,tail,loss}
  if((i+1)%24===0)progress(i+1,candidates.length)
 }
 const rows=scenarios(s).map((d,id)=>{
  const a=test(s,nominal,d),raw=test(s,best,d)
  const b=s.fallback?test(s,best,d,true):raw
  return {id,...d,nominal:a.rms,robust:b.rms,unprotected:raw.rms,alarm:b.alarm,predicted:b.predicted,inside:b.inside,outside:b.outside,resolution_um:s.resolution,drive:b.drive,peak:b.peak,saturation:b.saturation}
 })
 const groups=Object.fromEntries(keys.map(k=>[k,metrics(rows.filter(d=>d.fault===k))]))
 return {nominal,best,rows,groups,total:metrics(rows),tested:candidates.length}
}
export function compare(s,result,d){
 const a=test(s,result.nominal,d,false,true),b=test(s,result.best,d,!!s.fallback,true)
 return {a,b,raw:test(s,result.best,d,false,true)}
}
export function pairedData(s,result){
 return {settings:{lab:'resilience',...s},rows:result.rows.map(({fault,nominal,robust})=>({condition:kinds[fault],nominal,robust}))}
}
export function identifyCSV(b){
 return ['time_ms,force_mN,position_mm',...b.rows.map(r=>[r.i,r.applied+r.load,r.x].join(','))].join('\n')
}
export function auditCSV(result){
 const cols=Object.keys(result.rows[0])
 return [cols.map(k=>({start:'start_ms',end:'end_exclusive_ms',delay:'lag_delta_ms',bias:'offset_mm',load:'load_fraction',drop:'drive_retained',inside:'fallback_during_freeze_ms',outside:'fallback_outside_freeze_ms',alarm:'first_alarm_ms',predicted:'prediction_ms',drive:'drive_rms_mN',peak:'abs_peak_mm',nominal:'nominal_rmse_mm',robust:'robust_rmse_mm',unprotected:'robust_unprotected_rmse_mm'})[k]||k).join(','),
 ...result.rows.map(row=>cols.map(k=>row[k]).join(','))].join('\n')
}
export function traceCSV({a,b,raw}){
 return ['time_ms,reference_mm,nominal_mm,robust_mm,robust_without_fallback_mm,sensor_mm,feedback_mm,nominal_drive_mN,robust_drive_mN,load_mN,predicting,fault',
 ...b.rows.map((r,i)=>[i,r.ref,a.rows[i].x,r.x,raw.rows[i].x,r.sensor,r.y,a.rows[i].applied,r.applied,r.load,+r.recovering,r.fault].join(','))].join('\n')
}

// Compare detector rules without changing fitted gains or the disturbances.
// Each pair is exactly matched. This is an exploratory sensitivity sweep.
export function sensorSweep(s,best){
 const cases=scenarios(s)
 return [...new Set([0,1,5,10,20,50,s.resolution])].sort((a,b)=>a-b).map(resolution=>{
  const variants=[0,1].map(guard=>{
   let misses=0,falseAlarms=0,total=0
   const testSettings={...s,resolution,guard}
   for(const d of cases){
    const t=test(testSettings,best,d,true)
    if(['freeze','combined'].includes(d.fault))misses+=!t.inside
    else falseAlarms+=t.outside>0
    total+=t.rms
   }
   return {misses,falseAlarms,mean:total/cases.length}
  })
  return {resolution,repeat:variants[0],guarded:variants[1]}
 })
}
export function sweepCSV(sweep){
 const headers=['resolution_um','rule','misses','freeze_cases','false_alarms','other_cases','mean_rmse_mm']
 return [headers,...sweep.flatMap(x=>['repeat','guarded'].map(k=>[x.resolution,k,x[k].misses,64,x[k].falseAlarms,128,x[k].mean]))].map(x=>x.join(',')).join('\n')
}
