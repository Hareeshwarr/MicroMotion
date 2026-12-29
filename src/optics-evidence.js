import {scan,settingsFor,auditKey,conclusions} from './witness-audit.js'
import {study,reopen,noteKey,printable} from './witness-report.js'
import {getPair,key,decimate} from './witness-clock.js'
import {$,download} from './world-ui.js'
import {scope,lines} from './scope.js'
let source,criteria,result,pending,serial=0
function redraw(){
 if(!result)return
 const {a,b}=result.f
 scope('wePlot',[{points:decimate(b),dots:true,color:'var(--signal)'},{points:decimate(a),dots:true}],'Time (s) · position (mm)','Position of camera and probe on the camera clock')
}
function current(){return study(source,criteria,$('weName').value,$('weNotes').value)}
function load(){
 source=getPair()
 criteria=JSON.parse(sessionStorage.getItem(auditKey)||'null')||settingsFor(source)
 result=scan(source,criteria)
 const saved=JSON.parse(sessionStorage.getItem(noteKey)||'null')
 $('weName').value=saved?.name??'Paired displacement';$('weNotes').value=saved?.notes??''
 $('weOrigin').textContent=source.origin
 redraw()
 lines('weList',Object.keys(conclusions).map(k=>[k,result.events.filter(e=>e.verdict===k).length]).filter(x=>x[1]))
 $('weInfo').textContent=result.events.length+' intervals · '+(result.f.ok?'Clock check within tolerance':'Timing unverified')+' · '+(criteria.independent?'Independent paths assumed':'Independence unconfirmed')
 $('weJSON').disabled=$('wePrint').disabled=false
}
function error(e){$('opStatus').textContent=e.message}
for(const k of ['weName','weNotes'])$(k).oninput=()=>{
 try{sessionStorage.setItem(noteKey,JSON.stringify({name:$('weName').value,notes:$('weNotes').value}))}catch{error(Error('Notes could not be saved in this tab. Download JSON before leaving.'))}
}
$('weJSON').onclick=()=>download('paired-study.json',JSON.stringify(current()))
$('wePrint').onclick=()=>download('paired-study.html',printable(current()),'text/html')
$('weFile').onchange=async()=>{
 const i=++serial;pending=null;$('weRestore').disabled=true;$('wePreview').textContent=''
 try{
  const file=$('weFile').files[0]
  if(!file||file.size>5e6)throw Error('Choose a paired JSON file below 5 MB.')
  const opened=reopen(await file.text());if(i!==serial)return
  pending=opened.fresh
  $('wePreview').textContent=pending.name+' · '+pending.results.events.length+' intervals. '+(opened.matches?'Recalculation matches the saved summary.':'Saved summary differs. Recalculated values will replace it.')+' Check the source and sensor independence.'
  $('weRestore').disabled=false
 }catch(e){if(i===serial)$('wePreview').textContent=e.message}
}
$('weRestore').onclick=()=>{
 if(!pending)return
 const keys=[key,auditKey,noteKey],before=keys.map(k=>sessionStorage.getItem(k))
 try{
  const {source,criteria,name,notes}=pending
  ;[source,criteria,{name,notes}].forEach((s,i)=>sessionStorage.setItem(keys[i],JSON.stringify(s)))
  load();pending=null;$('weRestore').disabled=true;$('wePreview').textContent='Recalculated from the saved recordings.';$('opStatus').textContent=''
 }catch(e){
  keys.forEach((k,i)=>{if(before[i]===null)sessionStorage.removeItem(k);else sessionStorage.setItem(k,before[i])})
  error(e)
 }
}
window.addEventListener('resize',redraw)
try{load()}catch(e){$('weJSON').disabled=$('wePrint').disabled=true;error(e)}
