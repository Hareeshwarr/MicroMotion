import {validate} from './acquisition.js'
import {analyse,summary} from './signal-core.js'
// Two-sided 95% Student t critical values. Conservative df=30 beyond 30.
const critical=[0,12.706,4.303,3.182,2.776,2.571,2.447,2.365,2.306,2.262,2.228,2.201,2.179,2.16,2.145,2.131,2.12,2.11,2.101,2.093,2.086,2.08,2.074,2.069,2.064,2.06,2.056,2.052,2.048,2.045,2.042]
export function recheck(raw){
 const plan=validate(raw?.plan)
 if(raw.schema!=='mm.signal.1'||typeof raw.practice!=='boolean'||typeof raw.id!=='string'||!/^[a-f0-9-]{36}$/i.test(raw.id)||!Number.isFinite(Date.parse(raw.created)))throw Error('Expected a MicroMotion signal run.')
 const seed=Number.isInteger(raw.seed)?raw.seed:null
 const metrics=summary(analyse(plan.config,raw.points))
 const changed=['peak','r2','missing','duration'].some(k=>{
  const a=raw.metrics?.[k],b=metrics[k]
  return a!==b&&!(Number.isFinite(a)&&Number.isFinite(b)&&Math.abs(a-b)<1e-7)
 })||JSON.stringify(raw.metrics?.flags)!==JSON.stringify(metrics.flags)
 return {schema:raw.schema,id:raw.id,created:new Date(raw.created).toISOString(),plan,name:String(raw.name||'Trace').slice(0,180),channel:String(raw.channel||'signal').slice(0,40),seed,practice:raw.practice||seed!==null,points:raw.points,metrics,changed}
}
export function review(rows){
 if(!rows.length)throw Error('Choose at least one run.')
 const ids=new Set(),seen=new Set(),first=rows[0]
 const key=JSON.stringify(first.plan)
 let flagged=0,changed=0
 const unique=[],duplicates=[]
 for(const r of rows){
  if(JSON.stringify(r.plan)!==key||r.practice!==first.practice)throw Error('Review a single plan and source type at a time.')
  const signature=JSON.stringify(r.points)
  if(seen.has(signature)){duplicates.push(r.id);continue}
  if(ids.has(r.id))throw Error('Conflicting traces use the same run ID.')
  seen.add(signature);ids.add(r.id)
  unique.push(r)
  if(r.changed)changed++
  if(r.metrics.flags.length)flagged++
 }
 const peaks=unique.map(r=>r.metrics.peak).filter(Number.isFinite)
 const n=peaks.length,mean=n?peaks.reduce((a,b)=>a+b,0)/n:null
 const sd=n>1?Math.sqrt(peaks.reduce((a,b)=>a+(b-mean)**2,0)/(n-1)):null
 const margin=n>1?critical[Math.min(n-1,30)]*sd/Math.sqrt(n):null
 const {hz,tolerance}=first.plan.config
 const band=[hz*(1-tolerance/100),hz*(1+tolerance/100)]
 const interval=n>1?[mean-margin,mean+margin]:null
 const verdict=flagged||changed?'Inspect flagged runs':n<3?'Collect more repeats':interval[0]<band[0]||interval[1]>band[1]?'Interval crosses limits':'Within screening limits'
 return {unique,duplicates,n,mean,sd,band,interval,flagged,changed,verdict}
}
export function markdown(result,notes){
 const safe=x=>String(x).replace(/[^a-zA-Z0-9., (+)%_\-µ/]/g,' ')
 const s=result.unique[0],p=s.plan.config
 return ['# Repeatability review',s.practice?'Synthetic practice':'Imported data · provenance unverified','Frozen plan '+s.plan.id+' · '+s.plan.created,p.hz+' Hz at '+p.fps+' fps · '+p.us+' µs · '+p.seconds+' s','Allowed frequency error '+p.tolerance+'% · inferred loss '+p.loss+'%',result.verdict,'Distinct runs '+result.unique.length+' · excluded duplicates '+result.duplicates.length+' · flagged '+result.flagged+' · changed summaries '+result.changed,'Mean Hz '+(result.mean??'unavailable')+' · sample SD '+(result.sd??'unavailable'),'Approximate 95% t interval in Hz '+(result.interval?.join(' to ')||'unavailable'),'All resolved peaks included, even when flagged. Independence and near-normal sampling are assumed. No hardware validation.','## Run log',...result.unique.map(r=>[r.id,safe(r.name),r.created,(r.metrics.peak??'unresolved')+' Hz',r.metrics.missing+' missing',r.changed?'Summary mismatch':'',...r.metrics.flags].filter(Boolean).join(' · ')),'## Observation',safe(notes)].join('\n\n')
}
