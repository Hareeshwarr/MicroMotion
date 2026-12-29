import {calibrate,scaled} from './optical-core.js'
import {modelCSV,align} from './sync-core.js'
import {loadAnalysis,banner,need,fail} from './optic-ui.js'
import {meters,num,lines,scope} from './scope.js'
import {$,download,link} from './world-ui.js'
function init(){
 const data=loadAnalysis()
 if(!data)return need('Calibrate a recording in this tab before synchronising.','/optics/scale','Calibrate')
 const {c,v}=data,pts=scaled(c,calibrate(v.xs,v.pitch))
 banner(c)
 const slider=$('oyFrame'),mode=$('oyMode'),ids=['oySpeed','oyAmp','oyHz','oyLag']
 let run,config,model,timer,low,span,fileId=0
 const saved=JSON.parse(sessionStorage.getItem('mm.sync')||'null')
 const key=JSON.stringify(v)
 if(saved?.key===key){
  const q=saved.config
  ids.forEach((k,i)=>$(k).value=[q.speed,q.amp,q.hz,q.lag*1000][i])
  model=q.model;if(model)mode.value='file'
 }else if(!c.synthetic)for(const id of ids.slice(0,3))$(id).value=''
 function pause(){clearInterval(timer);timer=null;$('oyPlay').textContent='Play'}
 function frame(){
  if(!run)return
  const [t,y,z,d]=run.points[+slider.value]
  $('oyPhase').textContent=+slider.value<run.split?'Alignment':'Held out'
  $('oyRead').textContent=num(t)+' s · observed '+num(y)+' mm · model '+num(z)+' mm · Δ '+num(d)+' mm'
  const x=v=>102+450*(v-low)/span
  $('oyReplay').innerHTML='<svg viewBox="0 0 580 92" role="img" aria-label="Synchronised position indicators">'+[y,z].map((a,i)=>'<text x="10" y="'+(30+42*i)+'" font-size="14" fill="currentColor">'+(i?'Model':'Marker')+'</text><path d="M102 '+(25+42*i)+' h450" stroke="var(--edge)"/><rect x="'+(x(a)-13)+'" y="'+(17+42*i)+'" width="26" height="16" rx="8" fill="'+(i?'currentColor':'var(--signal)')+'"/>').join('')+'</svg>'
 }
 function draw(){
  if(!run)return
  const points=run.points,split=points[run.split][0]
  scope('oyPlot',[{points:points.map(([t,,z])=>[t,z])},{points:points.map(([t,y])=>[t,y]),dots:true,color:'var(--signal)'},{points:[[split,low],[split,low+span]],dash:'3 4',color:'var(--secondary)'}],'Elapsed time (s) · position in mm','Tracked and simulated position')
 }
 function fit(){
  pause();run=null
  for(const id of ['oyPlot','oyStats','oyWarning','oyErrors','oyRead','oyReplay','oyPhase','opStatus','oyNext'])$(id).replaceChildren()
  const file=mode.value==='file'
  $('oyUpload').hidden=!file;$('oyParams').hidden=file
  try{
   if(file&&!model)throw Error('Open a simulation CSV.')
   const [speed,amp,hz,ms]=ids.map(id=>$(id).valueAsNumber)
   config={speed,amp,hz,lag:ms/1000,model:file?model:null}
   run=align(pts,config)
   const ys=run.points.flatMap(([,a,b])=>[a,b])
   low=Math.min(...ys);span=Math.max(...ys)-low||1
   meters('oyStats',[['Lag',num(run.dt*1000)+' ms'],['Offset',num(run.bias)+' mm'],['Holdout RMSE',num(run.test)+' mm']])
   lines('oyErrors',[['Fit samples',run.split],['Holdout samples',run.points.length-run.split],['Fit RMSE',num(run.train)+' mm'],['Zero-lag holdout',num(run.baseline)+' mm']])
   $('oyWarning').textContent=run.warnings.join(' ')
   slider.max=run.points.length-1;slider.value=run.split;draw();frame()
  }catch(e){fail(e)}
  for(const k of ['oySave','oyPlay','oyExport','oyFrame'])$(k).disabled=!run
 }
 for(const k of ids)$(k).oninput=fit
 mode.onchange=fit
 $('oyFile').onchange=async e=>{
  const f=e.target.files[0],id=++fileId
  model=null;fit()
  if(!f)return
  try{if(f.size>2000000)throw Error('Use a model CSV under 2 MB.');const text=await f.text();if(id===fileId){model=modelCSV(text);fit()}}catch(e){fail(e)}
 }
 slider.oninput=()=>{pause();frame()}
 $('oyPlay').onclick=()=>{
  if(timer)return pause()
  $('oyPlay').textContent='Pause'
  timer=setInterval(()=>{slider.value=(+slider.value+1)%run.points.length;frame()},65)
 }
 $('oySave').onclick=()=>{
  try{
   sessionStorage.setItem('mm.sync',JSON.stringify({key,config}))
   $('opStatus').textContent='Saved this alignment in the current tab.'
   $('oyNext').replaceChildren(link('Project review →','/optics/review'))
  }catch(e){fail(e)}
 }
 $('oyExport').onclick=()=>download('synchronised.csv',['time_s,observed_mm,model_mm,residual_mm,split,source',...run.points.map((row,i)=>[...row,i<run.split?'fit':'held_out',c.synthetic?'synthetic':'video'].join(','))].join('\n'),'text/csv')
 window.addEventListener('resize',draw);fit()
}
try{init()}catch(e){fail(e)}
