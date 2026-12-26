// One document keeps logger-to-overlay transfers, calibration state and the linked tour intact.
import './workbench.mjs'
import './workbench-v2.mjs'
import './workbench-v3.mjs'
import {FAMILIES,defaultConfigFor} from '../pass8/atlas-data.mjs'
import {decodeShareLink} from '../../public/vault.js'
const wb=window.__workbench,v2=window.__wb2,v3=window.__wb3,bridge=window.MicroMotionBridge
const $=id=>document.getElementById(id)
const view=()=>document.querySelector('.wb-tabs [aria-selected=true]').id.slice(4)
const tabs=Array.from(document.querySelectorAll('.wb-tabs [role=tab]'),t=>t.id.slice(4))
const controls=()=>Array.from(document.querySelectorAll('input[type=range][id],input[type=checkbox][id],#fs-track,#fs-axis'))
function choose(name){
 if(tabs.includes(name))$('tab-'+name).click()
}
const picker=$('viewPicker')
for(const name of tabs){
 const o=document.createElement('option');o.value=name;o.textContent=$('tab-'+name).textContent;picker.append(o)
}
picker.value=view()
const actions=open=>{
 document.body.classList.toggle('studioActionsOpen',open)
 $('studioSettings').setAttribute('aria-expanded',String(open))
}
$('studioSettings').onclick=()=>actions(!document.body.classList.contains('studioActionsOpen'))
picker.onchange=()=>{actions(false);command(false);choose(picker.value)}
function command(open){
 document.body.classList.toggle('commands',open);$('command').setAttribute('aria-expanded',String(open))
 if(open){$('cmdk-input').focus();$('cmdk-input').select()}
}
$('command').onclick=()=>command(!document.body.classList.contains('commands'))
function press(key,value){
 const b=Array.from(document.querySelectorAll('button[data-'+key+']')).find(t=>t.dataset[key]===value)
 b?.click()
}
function applyControls(values){
 for(const el of controls()){
  const x=values[el.id]
  if(x===undefined||(el.type==="checkbox"?el.checked===!!x:el.value===String(x)))continue
  if(el.type==='checkbox')el.checked=!!x
  else if(el.type==='range'&&Number.isFinite(+x))el.value=x
  else if(el.tagName==='SELECT'&&Array.from(el.options).some(t=>t.value===x))el.value=x
  else continue
  el.dispatchEvent(new Event(el.type==='range'?'input':'change',{bubbles:true}))
 }
}
const post=m=>{if(window!==parent)parent.postMessage(m,location.origin)}
document.addEventListener('viewchange',({detail})=>{
 const tab=detail.slice(4)
 picker.value=tab
 if(tab==='lab3d')v2.initLab3D().then(v2.resizeLab)
 if(tab==='actuator')v2.drawActuator()
 if(tab==='logger')v2.drawLogger()
 if(tab!=='logger'&&v2.lg.running)v2.setRunning(false)
 post({kind:'stationTab',view:tab})
})
document.addEventListener('click',e=>{
 if(e.target.closest('[data-load],#cmdk-apply')){
  let key=wb.state.config.family
  if(FAMILIES.includes(key)){v3.runbook.setFamily(key);v3.renderRunbook()}
  command(true);$('active-title').scrollIntoView({block:'nearest'})
 }
})
v3.tour.onChange(s=>{
 post({kind:'tourState',active:s.active})
 if(s.active){actions(false);command(false);window.scrollTo(0,0)}
})
bridge?.on('units',p=>{if(wb.units.system!==p.unitSystem)press('units',p.unitSystem)})
function readControls(){
 return Object.fromEntries(controls().map(el=>[el.id,el.type==='checkbox'?el.checked:el.value]))
}
window.snapshot=()=>{
 wb.flush()
 const tab=view(),params=readControls(),s=wb.state,r=wb.overlay
 const log=JSON.parse(v2.logger.toJSON())
 return {settings:{...params,tab,family:s.config.family,cmap:v2.lab.cmap,fault:v2.lab.fault,punit:v2.act.unit,source:v3.overlaySource},
  source:'Experimental workbench · '+tab,config:s.config,
  logger:tab==='logger'?{samples:log.samples,markers:log.markers,source:v2.lg.source,cursor:v2.lg.cursor}:undefined,runbook:tab==='runbook'?v3.runbook.snapshot():undefined,
  external:tab==='overlay'&&v3.overlaySource==='logger'?v3.fsState.loggerBench:undefined,results:{overlay:tab==='overlay'?{source:v3.overlaySource,n:r?.n,rmse_m:r?.rmse,mae_m:r?.mae,lag_s:r?.timeLag}:undefined,summary:document.querySelector('#view-'+tab+' .metrics')?.innerText},
  camera:tab==='lab3d'&&v2.lab.ready?v2.lab.view.snapshotState():undefined,
  sweep:tab==='capsule'?s.sweep?.rows:undefined,
  scope:'Simulated outputs and imported traces have different provenance. A microswimmer trace cannot validate the capsule model.'}
}
async function reopen(record,shared=false){
 const s=record.settings||{}
 window.reopening=true
 try{
  if(v3.tour.active)v3.tour.exit()
  v2.setRunning(false)
  if(v2.lg.reader)await v2.lg.reader.cancel()
  choose(s.tab||'atlas')
  if(s.tab==='lab3d')await v2.initLab3D()
  applyControls(s);wb.flush()
  if(FAMILIES.includes(s.family)){
   wb.setConfig(record.config||defaultConfigFor(s.family),'saved settings')
   v3.runbook.setFamily(s.family)
  }
  if(!shared&&record.runbook)v3.runbook.restoreFamily(record.runbook)
  v3.renderRunbook()
  if(!shared&&record.logger){
   const log=record.logger
   v2.logger.clear();v2.logger.pushAll(log.samples)
   for(const m of log.markers)v2.logger.mark(m.label,m.t_ms,m.note)
   v2.lg.cursor=log.cursor;v2.lg.source=log.source;$('lg-source').textContent=log.source;v2.drawLogger()
  }
  v3.fsState.loggerBench=record.external||null
  v3.applySource(s.source==='figshare'?'figshare':record.external?'logger':'synthetic')
  if(v2.lab.ready){if(record.camera)v2.lab.view.restoreState(record.camera);press('cmap',s.cmap);press('fault',s.fault)}
  press('punit',s.punit)
  wb.redrawAll()
 }finally{window.reopening=false}
}
window.restore=record=>reopen(record)
window.applySharedSettings=values=>reopen({settings:values},true)
async function receiveLink(fragment){
 const {config,verified}=await decodeShareLink(fragment)
 if(!verified||!FAMILIES.includes(config.family))throw Error('Incompatible configuration')
 const p=config.parameters
 const finite=v=>Number.isFinite(v)?v:undefined
 const vals={'sl-f':finite(p.driveFrequency?.value),'sl-f0':finite(p.driveForce?.value),'sl-muf':finite(p.muForward),'sl-mub':finite(p.muBackward)}
 choose(config.family==='capsule'?'capsule':'atlas')
 applyControls(vals);wb.flush();wb.setConfig(config,'shared configuration');command(true)
 v3.runbook.setFamily(config.family);v3.renderRunbook()
}
addEventListener('message',e=>{
 if(e.source!==parent||!e.data)return
 const a=e.data
 if(a.kind==='parseCommand'){
  command(true);$('cmdk-input').value=a.query;$('cmdk-form').requestSubmit()
 }
 if(a.kind==='station'){
  if(a.fragment&&a.fragment.startsWith('#trial='))receiveLink(a.fragment).catch(()=>post({kind:'stationError'}))
  else if(a.view==='tour')v3.tour.start()
  else if(a.view==='command')command(true)
  else if(a.view)choose(a.view)
 }
 if(a.kind==='tourKey')v3.tour.handleKey({key:a.key})
 if(a.kind==='sharedControls')window.applySharedSettings(a.settings)
 if(a.kind==='importPositions'){
  wb.setExternalBench(a.data,a.label);choose('overlay')
 }
 if(a.studio===1&&a.action==='active'){
  if(!a.value){v2.setRunning(false);v2.lg.reader?.cancel().catch(()=>{});if(v3.tour.active)v3.tour.exit()}
  else requestAnimationFrame(()=>{wb.redrawAll();v2.drawActuator();v2.drawLogger();v2.resizeLab()})
 }
})
if(window===parent&&location.hash.startsWith('#trial='))receiveLink(location.hash).catch(()=>command(true))

$('residual-file').onclick=()=>{
 const r=wb.overlay,s=r.series
 const header='source,origin_aligned,time_s,bench_m,simulation_m,sim_minus_bench_m'
 const name=v3.overlaySource==='figshare'?('Figshare_'+$('fs-track').value+'_'+$('fs-axis').value):v3.overlaySource
 const csv=[header,...s.t.map((t,i)=>[name.replace(/[^a-zA-Z0-9_.-]/g,'_'),r.originAlign,t,s.bench[i],s.sim[i],s.residual[i]].join(','))].join('\r\n')
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([csv],{type:'text/csv'}));a.download='micromotion-residuals.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000)
}
