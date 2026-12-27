import {robots,initialValues} from './library.js'
import {clean,pack} from './engineering.js'
export const pages={arena:'Swarm arena',policy:'Policy training',campaigns:'Batch experiments','swarm-study':'Swarm study'}
export const layouts=[
 ['Channel',[[185,111,65],[337,196,51],[435,72,48]]],
 ['Slalom',[[150,68,64],[276,192,66],[409,70,66]]],
 ['Twin gate',[[228,55,51],[228,211,54],[397,133,68]]],
 ['Open channel',[]]
]
export const profiles={helix:0,roller:0,acoustic:1,light:0,janus:0,chain:1,electric:0,biohybrid:0,tracer:-1}
const defaults={seed:8388,count:72,flow:12,speed:45,diffusion:.6,cohesion:.35,noise:.25,rlEpisodes:1800,rlRate:.24,rlGamma:.98,rlRisk:5}
export const controls={flow:['Channel flow',-35,50,1,'µm/s'],speed:['Swim speed',0,180,.1,'µm/s'],diffusion:['Diffusivity',0,35,.01,'µm²/s'],noise:['Heading noise',0,1,.01,''],cohesion:['Cohesion',0,1,.01,''],count:['Agents',8,144,1,''],seed:['Seed',1,4294967295,1,''],rlEpisodes:['Episodes',0,5000,1,''],rlRate:['Learning rate',.05,.8,.01,''],rlGamma:['Discount',.9,.999,.001,''],rlRisk:['Risk',0,20,.1,'']}
export const clamp=(x,l,h)=>Math.min(h,Math.max(l,x))
export const within=(s,a,b,d)=>s!==null&&s!==''&&Number.isFinite(+s)&&+s>=a&&+s<=b?+s:d
const vals=(x,n)=>typeof x==='string'&&x.length<180&&x.split(',').length===n&&x.split(',').every(z=>z.trim()!==''&&Number.isFinite(+z))?x.split(',').map(Number):null
export const profile=(r,v)=>{
 const speed=Math.abs(r.solve(v)[profiles[r.id]]??0)
 const d=({'tracer':()=>r.solve(v)[0],janus:()=>1.380649e-23*298.15/(6*Math.PI*v[4]*.001*v[3]*1e-9)*1e12,chain:()=>1.380649e-23*298.15/(6*Math.PI*v[4]*.001*v[3]*v[2]*1e-9)*1e12})[r.id]
 return {robot:r.id,...pack(v),speed:Math.min(180,speed),diffusion:d?Math.min(35,d()):.6,limited:speed>180||!!d&&d()>35}
}
export function geomValid(obs,target){
 const [tx,ty,tr]=target
 if(tr<10||tr>40||tx<tr+80||tx>600-tr||ty<tr||ty>270-tr)return false
 return obs.every(([x,y,r],j)=>r>=10&&r<=80&&x-r>=70&&x+r<=595&&y-r>=0&&y+r<=270&&Math.hypot(x-tx,y-ty)>r+tr+3&&obs.slice(0,j).every(([a,b,s])=>Math.hypot(x-a,y-b)>=r+s+3))
}
export function config(q){
 let c={target:[554,135,26],obs:layouts[0][1].map(t=>t.slice()),controller:q.get('controller')==='learned'?'learned':'guided',events:[]}
 if(q.has('measured')&&within(q.get('measured'),0,19,-1)>=0){c.measured=Math.trunc(+q.get('measured'));c.fitLag=Math.round(within(q.get('fitLag'),1,50,5))}
 if(q.has('trainingSeed'))c.trainingSeed=Math.round(within(q.get('trainingSeed'),1,4294967295,8388))
 const r=robots.find(r=>r.id===q.get('robot')&&Object.hasOwn(profiles,r.id))
 if(r)Object.assign(c,profile(r,clean(r,r.inputs.map((f,i)=>q.get('input'+i)))))
 for(const [k,[,lo,hi,step]] of Object.entries(controls)){
  const x=within(q.get(k),lo,hi,c[k]??defaults[k])
  c[k]=step===1?Math.round(x):x
 }
 const target=vals(q.get('goal'),3)||c.target
 const data=q.get('walls')
 const obs=data==null?c.obs:data===''?[]:data.split('_').slice(0,6).map(t=>vals(t,3))
 if(obs.every(Boolean)&&geomValid(obs,target)){c.obs=obs;c.target=target}
 for(let i=0;i<16;i++){
  const event=vals(q.get('event'+i),2)||vals(q.get('event'+i),5)
  if(!event)break
  const [frame,id]=event
  if(!Number.isInteger(frame)||frame<0||frame>399||frame<(c.events.at(-1)?.[0]??0))break
  if(event.length===2&&id===-2)c.events.push(event)
  else if(event.length===5&&Number.isInteger(id)&&id>=-1&&id<obs.length){
   const scene=geometry(c,frame)
   if(id===-1)scene.target=event.slice(2);else scene.obs[id]=event.slice(2)
   if(!geomValid(scene.obs,scene.target))break
   c.events.push(event)
  }else break
 }
 return c
}
export function geometry(c,frame){
 const s={...c,obs:c.obs.map(p=>p.slice()),target:c.target.slice()}
 for(const [step,id,...item] of c.events||[])if(step<=frame){
  if(id===-1)s.target=item
  else if(id>=0)s.obs[id]=item
 }
 return s
}
export function flat(c){
 const settings={controller:c.controller,walls:c.obs.map(a=>a.join(',')).join('_'),goal:c.target.join(',')}
 for(const k of Object.keys(controls))settings[k]=c[k]
 if(c.measured!=null){settings.measured=c.measured;settings.fitLag=c.fitLag}
 if(c.trainingSeed)settings.trainingSeed=c.trainingSeed
 if(c.robot){
  settings.robot=c.robot
  for(const k of ['input0','input1','input2','input3','input4'])if(c[k]!=null)settings[k]=c[k]
 }
 ;(c.events||[]).forEach((event,i)=>settings['event'+i]=event.join(','))
 return settings
}
export const link=(page,c,extra={})=>page==='swarm-study'?'/swarm-study':'/'+page+'?'+new URLSearchParams({...flat(c),...extra})
export const defaultConfig=()=>config(new URLSearchParams())
export function fromDesign(r,v){
 return link('arena',{...defaultConfig(),...profile(r,v)})
}
export function sourceRobot(c){
 const r=robots.find(r=>r.id===c.robot)
 return r?{r,v:clean(r,r.inputs.map((a,i)=>c['input'+i]))}:null
}
export function loadProfile(c,id){
 c={...c,measured:undefined,fitLag:undefined}
 if(id==='custom')return {...c,robot:undefined,limited:false}
 const r=robots.find(r=>r.id===id)
 return {...c,...profile(r,initialValues(r))}
}
