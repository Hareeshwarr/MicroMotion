import {checkClip} from './optical-core.js'
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])
const valid=(p,w,h)=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite)&&p[0]>=0&&p[1]>=0&&p[0]<w&&p[1]<h
export function checkReferences(base,w,h){
 if(!Array.isArray(base)||base.length<1||base.length>3||base.some(p=>!valid(p,w,h)))throw Error('Select one to three distinct references in the first frame.')
 if(base.some((p,i)=>base.slice(i+1).some(q=>dist(p,q)<18)))throw Error('Place references at least 18 analysis pixels apart.')
}
export function transform(base,samples,method,limit=3){
 const [target,a,b,c]=samples
 if(method==='raw')return {point:target,reason:target?'':'target'}
 if(!a||method==='pair'&&!b)return {point:null,reason:'reference'}
 const [u,v,w]=base
 let s=1,r=0
 if(method==='pair'){
  const x=b[0]-a[0],y=b[1]-a[1],X=v[0]-u[0],Y=v[1]-u[1]
  const q=x*x+y*y
  if(q<36)return {point:null,reason:'geometry'}
  s=(x*X+y*Y)/q;r=(x*Y-y*X)/q
  if(Math.hypot(s,r)<.7||Math.hypot(s,r)>1.4)return {point:null,reason:'geometry'}
 }
 const apply=([x,y])=>[u[0]+s*(x-a[0])-r*(y-a[1]),u[1]+r*(x-a[0])+s*(y-a[1])]
 const check=method==='pair'?w:v,observed=method==='pair'?c:b
 const residual=check&&observed?dist(apply(observed),check):null
 const reason=check&&!observed?'check missing':residual>limit?'check failed':!target?'target':''
 return {point:reason?null:apply(target),reason,residual,angle:Math.atan2(r,s)*180/Math.PI,scale:Math.hypot(s,r)}
}
export function applyMotion(clip,motion){
 const {base,samples,method,limit}=motion
 const {w,h}=clip
 checkReferences(base,w,h)
 if(!['raw','shift','pair'].includes(method)||method==='pair'&&base.length<2||!Number.isFinite(limit)||limit<.1||limit>100)throw Error('Invalid reference settings.')
 if(!Array.isArray(samples)||samples.length!==clip.rows.length)throw Error('Marker and reference sample counts differ.')
 const audit=samples.map(row=>{
  if(!Array.isArray(row)||row.length!==base.length+1||row.some(p=>p!==null&&!valid(p,w,h)))throw Error('Invalid reference trace.')
  const a=transform(base,row,method,limit)
  if(a.point&&!valid(a.point,w,h)){a.point=null;a.reason='outside frame'}
  return a
 })
 const rows=audit.map(({point},i)=>[clip.rows[i][0],...(point||[null,null])])
 return {clip:checkClip({...clip,rows,motion:{base,samples,method,limit}}),audit}
}
export function motionCSV(c){
 const {audit}=applyMotion(c,c.motion)
 return ['time_s,raw_x_px,raw_y_px,corrected_x_px,corrected_y_px,check_error_px,correction_deg,scale_factor,status,method,source',...audit.map((a,i)=>[c.rows[i][0],...(c.motion.samples[i][0]||[null,null]),...(a.point||[null,null]),a.residual,a.angle,a.scale,a.reason||'ok',c.motion.method,c.synthetic?'synthetic':'local'].join(','))].join('\n')
}
export function compareMotion(clip,limit){
 const {samples,base}=clip.motion
 const traces=samples.map((row,i)=>{
  const t=clip.rows[i][0]
  const pair=base.length<2?null:transform(base,row,'pair',limit)
  const shift=transform(base.slice(0,1),row,'shift',limit)
  return {t,raw:row[0],shift:shift.point,pair:pair?.point,check:pair?.residual}
 })
 const both=traces.filter(a=>a.raw&&a.shift&&(base.length===1||a.pair))
 const travel=key=>both.length<2||!both[0][key]?null:both.at(-1)[key][0]-both[0][key][0]
 return {traces,matched:both.length,net:['raw','shift','pair'].map(travel)}
}
