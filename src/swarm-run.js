import {environment,swarm,dt} from './swarm-engine.js'
import {geometry} from './arena-config.js'
import {trainPolicy} from './policy.js'
export const length=400
export const sample=(s,data)=>({...data,x:Float32Array.from(s.x),y:Float32Array.from(s.y),arrived:Uint8Array.from(s.arrived)})
function initial(s){
 const n=s.x.length
 const mean=a=>a.reduce((z,x)=>z+x,0)/n
 const meanX=mean(s.x),meanY=mean(s.y)
 return {time:0,hit:0,contacts:0,meanX,meanY,spread:Math.sqrt(s.x.reduce((z,x,j)=>z+(x-meanX)**2+(s.y[j]-meanY)**2,0)/n)}
}
export function trial(input,record=true,prepared=null){
 const cfg={...input,policy:prepared?.policy??(input.controller==='learned'?trainPolicy({...input,seed:input.trainingSeed||input.seed}):undefined)}
 const env=prepared?.env||environment(cfg)
 const direct=swarm(cfg,env,'direct'),guided=swarm(cfg,env,cfg.controller)
 const frames=[],fields=[]
 let a=initial(direct),b=initial(guided),curr=cfg,currentEnv=env
 let timeA=0,timeB=0,downUntil=-1
 for(let k=0;k<=length;k++){
  const edits=cfg.events.filter(e=>e[0]===k)
  if(edits.some(e=>e[1]!==-2)){
   curr=geometry(cfg,k)
   currentEnv=environment(curr)
   const movedA=direct.retarget(curr,currentEnv),movedB=guided.retarget(curr,currentEnv)
   function sync(agent,m){
    const {spread,meanX,meanY}=initial(agent)
    return {...m,spread,meanX,meanY}
   }
   if(movedA)a=sync(direct,a)
   if(movedB)b=sync(guided,b)
  }
  if(edits.some(e=>e[1]===-2))downUntil=k+40
  if(record){
   if(!k||currentEnv!==fields.at(-1)?.env){
    const {policy,...scene}=curr
    fields.push({env:currentEnv,scene})
   }
   frames.push({t:k*dt,field:fields.length-1,loss:k<downUntil,direct:sample(direct,a),guided:sample(guided,b)})
  }
  if(k===length)break
  const o={power:k<downUntil?0:1}
  timeA+=dt*(cfg.count-a.hit)/cfg.count;timeB+=dt*(cfg.count-b.hit)/cfg.count
  a=direct.step(o);b=guided.step(o)
 }
 return {frames,fields,result:{direct:a,guided:b,timeA,timeB},prepared:{env,policy:cfg.policy}}
}
export const settings={flow:[-20,-10,0,10,20],noise:[0,.2,.4,.6,.8],cohesion:[0,.25,.5,.75,1],diffusion:[0,2,5,10,20]}
export function runGrid(cfg,axis,repeats){
 const tasks=[]
 for(const level of settings[axis])for(let i=0;i<repeats;i++){
  const seed=(cfg.seed+i*9941)>>>0||1
  tasks.push({...cfg,events:[],[axis]:level,seed,trainingSeed:cfg.trainingSeed||cfg.seed})
 }
 return tasks
}
export function summary(rows,axis,n){
 return settings[axis].map(level=>{
  const group=rows.filter(x=>x.level===level)
  if(!group.length)return null
  const diff=group.map(z=>100*(z.guided.hit-z.direct.hit)/n)
  const mean=fn=>group.reduce((a,b)=>a+fn(b),0)/group.length
  const paired=diff.reduce((a,b)=>a+b)/diff.length
  const sd=diff.length>1?Math.sqrt(diff.reduce((s,x)=>s+(x-paired)**2,0)/(diff.length-1)):null
  return {level,n:group.length,a:mean(z=>100*z.direct.hit/n),b:mean(z=>100*z.guided.hit/n),paired,sd,
   contact:mean(z=>100*(z.guided.contacts-z.direct.contacts)/n),time:mean(z=>z.timeB-z.timeA)}
 }).filter(Boolean)
}
