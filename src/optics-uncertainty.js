import {calibrate,propagate} from './optical-core.js'
import {loadAnalysis,need,banner,fail} from './optic-ui.js'
import {meters,num,scope} from './scope.js'
import {$,el,link,download} from './world-ui.js'
function main(){
 const data=loadAnalysis()
 if(!data)return need('Apply a scale to a recording in this tab first.','/optics/scale','Calibrate recording')
 const {c,v}=data,k=calibrate(v.xs,v.pitch)
 banner(c)
 const fields=['ouMarker','ouReference','ouPitch','ouSeed']
 const key=JSON.stringify(v)
 let report
 const saved=JSON.parse(sessionStorage.getItem('mm.budget')||'null')
 const start=saved?.key===key?Object.values(saved.p):c.synthetic?[.5,.25,.01,8388]:['','','',8388]
 $('ouHint').textContent=(c.synthetic?'Example uncertainties are illustrative.':'Use standard deviations measured for your setup.')+(c.motion?.method&&c.motion.method!=='raw'?' Reference drift correction error is excluded.':'')
 function run(){
  $('ouSave').disabled=$('ouExport').disabled=true
  for(const id of ['ouStats','ouPlot','ouBudget','ouRange','opStatus','ouNext'])$(id).replaceChildren()
  try{
   const [marker,reference,pitchSD,seed]=fields.map(id=>$(id).valueAsNumber)
   const p={marker,reference,pitchSD,seed}
   const result=propagate(c,k,p),{base,interval,variances,sd,hist}=result
   report={schema:'mm.budget.1',id:c.id,key,p,result,scale:k,synthetic:c.synthetic}
   meters('ouStats',[['Net travel',num(base)+' mm'],['Linearised SD',num(sd)+' mm'],['Draws','8,192']])
   if(sd>0)scope('ouPlot',[{points:hist,color:'var(--signal)'}],'Displacement (mm) · draw count','Distribution of simulated displacements')
   $('ouRange').textContent='Central 95% under assumed errors · '+interval.map(num).join(' to ')+' mm'
   for(const [i,label]of ['Marker positions','Scale fit and marks','Physical pitch'].entries()){
    const pct=sd?100*variances[i]/(sd*sd):0
    const d=el('div',null,'aq-line')
    const bar=el('progress');bar.max=100;bar.value=pct;bar.setAttribute('aria-label',label)
    d.append(el('span',label),bar,el('span',pct.toFixed(1)+'%'));$('ouBudget').append(d)
   }
   $('ouSave').disabled=$('ouExport').disabled=false
  }catch(e){fail(e)}
 }
 fields.forEach((id,i)=>{$(id).value=start[i];$(id).oninput=run})
 $('ouExport').onclick=()=>download('uncertainty.json',JSON.stringify(report,null,2))
 $('ouSave').onclick=()=>{
  try{sessionStorage.setItem('mm.budget',JSON.stringify(report));$('opStatus').textContent='Estimate saved for this recording in this tab.';$('ouNext').replaceChildren(link('Synchronise model →','/optics/sync'))}catch(e){fail(e)}
 }
 run()
}
try{main()}catch(e){fail(e)}
