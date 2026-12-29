// The comparison and the proposed physical plan are separate records.
// Only explicit "Add to study" actions retain the frozen settings here.
export const planKey='mm-study-plans-v1', wallKey='mm-wall-comparison-v1'
export const families=['capsule','magnetic','soft','acoustic','light','biohybrid','janus','electric','gripper']
const between=(v,a,b)=>Number.isInteger(v)&&v>=a&&v<=b
export function validPlan(record){
 const p=record?.settings,rows=record?.results?.order
 if(!p||!families.includes(p.family)||!/^plan-[0-9]+$/.test(p.plan?.id)||!Number.isFinite(Date.parse(p.plan?.time)))return false
 if(!between(p.seed,1,999999)||!between(p.blocks,2,12)||!between(+p.drive,2,4)||!between(+p.wall,1,3)||typeof p.off!=='boolean')return false
 if(![p.hypo,p.rules,p.measure].every(v=>typeof v==='string'&&v.length<=10000))return false
 const size=(+p.drive+Number(p.off))*(+p.wall+1)
 if(!Array.isArray(rows)||rows.length!==size*p.blocks||rows.length!==record.results.planned)return false
 const permitted=new Set()
 for(let i=p.off?0:1;i<=+p.drive;i++)for(let j=0;j<=+p.wall;j++)permitted.add((i?'D'+i:'Off')+'-'+(j?'W'+j:'Still'))
 for(let b=0;b<p.blocks;b++){
  const block=new Set(rows.slice(b*size,(b+1)*size))
  if(block.size!==size||[...block].some(s=>!permitted.has(s)))return false
 }
 return true
}
export function plans(){
 try{return JSON.parse(localStorage.getItem(planKey)||'[]').filter(validPlan)}catch{return []}
}
export function addPlan(record){
 if(!validPlan(record))throw Error('Invalid frozen plan')
 const list=plans().filter(r=>r.settings.plan.id!==record.settings.plan.id)
 localStorage.setItem(planKey,JSON.stringify([record,...list]))
}
export function wallRecord(){
 try{
  const r=JSON.parse(localStorage.getItem(wallKey))
  if(r?.source!=='Simulated'||r.unit!=='mm/s'||!Number.isFinite(Date.parse(r.capturedAt)))return null
  if(!['both','drive','wall','neither','wallEffect','interaction'].every(k=>Number.isFinite(r[k])))return null
  if(!['f','k','mu','load','rate','drive'].every(k=>Number.isFinite(r.settings[k])))return null
  if(Math.abs(r.both-r.drive-r.wallEffect)>1e-7||Math.abs(r.wallEffect-r.wall+r.neither-r.interaction)>1e-7)return null
  return r
 }catch{return null}
}
