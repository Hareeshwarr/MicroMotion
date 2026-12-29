import {$,el,download} from './world-ui.js'
import {meters,lines,scope,num} from './scope.js'
import {current,defaults,lock,storePlan,validate} from './acquisition.js'
import {mock,analyse,summary} from './signal-core.js'
import {review,recheck,markdown} from './repeat-core.js'
import {vault,availablePlans} from './trace-vault.js'
let previous=[],checked=[],result,raw=[],ticket=0,worker,imported=[],source='demo',origin=''
const sets=$('rpSets'),src=$('rpSource')
const status=t=>{$('rpStatus').textContent=t}
function clear(){
 worker?.terminate()
 result=null;raw=[]
 $('rpReport').disabled=$('rpExport').disabled=true
 for(const id of ['rpMeters','rpChart','rpList','rpPlan','rpFinding','rpTag','rpNote'])$(id).replaceChildren()
 $('rpNote').value=''
 $('rpTitle').textContent='Compare repeats'
 $('rpResume').hidden=true
 $('rpSourceLabel').hidden=true
 status('')
 return ++ticket
}
function demo(stable){
 const ref=lock(defaults)
 return Array.from({length:5},(_,i)=>{
  const seed=8388+i,data=mock(defaults,!stable&&i===3?'gap':'clean',seed)
  return {schema:'mm.signal.1',id:crypto.randomUUID(),plan:ref,seed,created:ref.created,name:'Practice '+(i+1),...data,metrics:summary(analyse(defaults,data.points))}
 })
}
function plot(){
 if(!result)return
 const n=result.unique.length,p=result.unique[0].plan.config
 const points=result.unique.flatMap(({metrics:m},i)=>m.peak==null?[]:[[i+1,m.peak]])
 const line=value=>[[1,value],[Math.max(2,n),value]]
 const band=result.band.map(v=>({points:line(v),color:'var(--secondary)',dash:'4 4'}))
 scope('rpChart',[...band,{points:line(p.hz)}, {points,dots:true,color:'var(--signal)'}],'Run number · frequency in Hz','Fitted peaks relative to planned limits',[1,Math.max(2,n)])
}
function render(){
 const suffix=src.value==='practice'
 const subset=checked.filter(r=>r.practice===suffix)
 if(!subset.length)return
 raw=previous.filter((r,i)=>checked[i].practice===suffix)
 result=review(subset)
 const {n,unique,mean,sd,interval,band,duplicates,flagged,changed,verdict}=result
 const ref=unique[0].plan,p=ref.config
 $('rpTitle').textContent=verdict
 $('rpTag').textContent=suffix?'Synthetic':'Imported · unverified'
 meters('rpMeters',[['Distinct',unique.length],['Mean Hz',num(mean)],['SD Hz',num(sd)],['Flagged',flagged]])
 lines('rpPlan',[['Plan',ref.id.slice(0,8)],['Drive',p.hz+' Hz'],['Rate',p.fps+' fps'],['Exposure',p.us+' µs'],['Duration',p.seconds+' s'],['Peak band',band.map(num).join(' – ')+' Hz'],['Max loss',p.loss+'%']])
 const text=interval?'95% mean interval · '+interval.map(num).join(' – ')+' Hz':'Two resolved peaks are needed for an interval.'
 $('rpFinding').textContent=text+' · '+n+' resolved · '+duplicates.length+' exact duplicates excluded'+(changed?' · '+changed+' summaries changed':'')
 $('rpList').replaceChildren(...unique.map((r,i)=>{
  const d=el('details'),m=r.metrics,needs=m.flags.length||r.changed
  const s=el('summary',(i+1)+' · '+r.name)
  s.append(el('span',m.peak==null?'Unresolved':num(m.peak)+' Hz',needs?'aq-warning':''))
  d.open=!!needs
  d.append(s,el('p',[m.n+' samples',num(m.rate)+' fps',m.missing+' inferred missing','Fit R² '+num(m.r2),r.seed!=null?'Seed '+r.seed:null].filter(Boolean).join(' · ')))
  if(needs)d.append(el('p',[...m.flags,r.changed?'Stored metrics differ from reanalysis':null].filter(Boolean).join(' · '),'aq-warning'))
  d.append(el('p',r.created+' · '+r.id,'aq-note'))
  if(source!=='files'&&source!=='stable'&&source!=='demo'){
   const remove=el('button','Delete local run','outline')
   remove.onclick=async()=>{
    if(remove.textContent==='Delete local run'){
     remove.textContent='Confirm deletion'
     remove.onblur=()=>{remove.textContent='Delete local run'}
     return
    }
    remove.disabled=true
    try{await vault('delete',r.id);await openSet()}catch{remove.disabled=false;status('Could not remove this recording.')}
   }
   d.append(remove)
  }
  return d
 }))
 $('rpReport').disabled=$('rpExport').disabled=false
 $('rpResume').hidden=source==='demo'||source==='stable'
 $('rpResume').onclick=e=>{try{storePlan(ref)}catch{e.preventDefault();status('Could not store this plan.')}}
 plot()
}
function inspect(runs,id,notes=''){
 if(id!==ticket)return
 if(!runs.length||runs.length>100)throw Error('Select 1 to 100 runs.')
 const ref=JSON.stringify(validate(runs[0].plan))
 if(runs.some(r=>JSON.stringify(validate(r.plan))!==ref))throw Error('These recordings use different plans. Open one plan at a time.')
 previous=runs
 function done(data){
  if(id!==ticket)return
  if(data.progress){status('Checking '+data.progress+' / '+runs.length);return}
  worker?.terminate()
  if(data.error){status(data.error);return}
  checked=data.rows
  const types=new Set(checked.map(r=>r.practice))
  src.value=types.has(false)?'import':'practice'
  $('rpSourceLabel').hidden=types.size<2
  $('rpNote').value=notes
  status(origin)
  try{render()}catch(e){status(e.message)}
 }
 function fallback(){
  if(id!==ticket)return
  try{done({rows:runs.map(recheck)})}catch(e){done({error:e.message})}
 }
 status('Recalculating from raw traces…')
 try{
  worker=new Worker('/repeat-worker.js',{type:'module'})
  worker.onmessage=e=>done(e.data)
  worker.onerror=e=>{e.preventDefault();fallback()}
  worker.postMessage(runs)
 }catch{fallback()}
}
async function openSet(){
 const id=clear()
 source=sets.value
 try{
  if(source==='demo'||source==='stable'){
   origin='Illustrative runs · generated here'
   inspect(demo(source==='stable'),id)
  }else if(source==='files'){
   origin='Opened locally · unverified files'
   inspect(imported,id)
  }else{
   origin='Saved on this device'
   const rows=await vault('list',source)
   if(id!==ticket)return
   inspect(rows.sort((a,b)=>a.created.localeCompare(b.created)),id)
  }
 }catch(e){if(id===ticket)status(e.message)}
}
$('rpFiles').onchange=async e=>{
 const files=[...e.target.files]
 if(!files.length)return
 const id=clear()
 try{
  if(files.length>100||files.reduce((n,f)=>n+f.size,0)>25000000)throw Error('Open up to 100 JSON files totalling 25 MB.')
  const items=await Promise.all(files.map(async f=>JSON.parse(await f.text())))
  if(id!==ticket)return
  imported=items.flatMap(x=>x.schema==='mm.repeat.1'?x.runs:[x])
  if(![...sets.options].some(o=>o.value==='files'))sets.add(new Option('Opened files','files'))
  sets.value=source='files';origin='Opened locally · unverified files'
  inspect(imported,id,items.length===1?String(items[0].notes||'').slice(0,2400):'')
 }catch(e){if(id===ticket)status(e.message)}
 e.target.value=''
}
src.onchange=()=>{ $('rpNote').value='';try{render()}catch(e){clear();status(e.message)} }
sets.onchange=openSet
$('rpReport').onclick=()=>download('repeatability.md',markdown(result,$('rpNote').value),'text/markdown')
$('rpExport').onclick=()=>{
 const {unique,...stats}=result
 download('micromotion-repeats.json',JSON.stringify({schema:'mm.repeat.1',created:new Date().toISOString(),runs:raw,notes:$('rpNote').value,stats}))
}
window.addEventListener('resize',plot)
async function init(){
 const id=ticket
 try{
  const plans=await availablePlans(),active=current()?.id
  for(const p of plans.sort((a,b)=>b.created.localeCompare(a.created))){
   sets.add(new Option(p.config.hz+' Hz · '+p.config.fps+' fps · '+p.id.slice(0,8),p.id))
  }
  if(ticket!==id)return
  if(plans.length)sets.value=plans.find(p=>p.id===active)?.id||plans[0].id
 }catch{}
 if(ticket===id)openSet()
}
init()
