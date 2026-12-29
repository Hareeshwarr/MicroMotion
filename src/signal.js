import {current,defaults,lock,storePlan,validate} from './acquisition.js'
import {mock,readTrace,summary,analyse} from './signal-core.js'
import {scope,meters,lines,button,num} from './scope.js'
import {vault} from './trace-vault.js'
import {$,el,link,download} from './world-ui.js'
let ref=current(),worker,run,metrics,seed=8388,ticket=0
let temporary=!ref
ref||=lock(defaults)
const status=t=>{$('sgStatus').textContent=t}
function reference(){
 const p=ref.config
 lines('sgRef',[['Plan',temporary?'Example':ref.id.slice(0,8)],['Drive',p.hz+' Hz'],['Camera',p.fps+' fps'],['Exposure',p.us+' µs'],['Duration',p.seconds+' s'],['Error / loss',p.tolerance+'% / '+p.loss+'%']])
 if(temporary)$('sgRef').append(button('Freeze example',()=>{
  try{storePlan(ref);temporary=false;reference();$('sgSave').disabled=!metrics;status('Example plan frozen on this device.')}catch{status('Cannot store a plan here. Use JSON export.')}
 }))
}
function reset(){
 worker?.terminate();run=metrics=null
 for(const id of ['sgSave','sgExport','sgCSV'])$(id).disabled=true
 for(const id of ['sgTrace','sgPower','sgMeters','sgQuality','sgFindings','sgChannel','sgOrigin'])$(id).replaceChildren()
 $('sgName').textContent='Trace';status('')
 return ++ticket
}
function draw(){
 if(!metrics)return
 const {trace,spectrum}=metrics
 scope('sgTrace',[{points:trace.map(([x,y])=>[x,y]),color:'var(--signal)'},{points:trace.map(([x,,z])=>[x,z]),dash:'5 4'}],'Elapsed time (ms)','Recorded and fitted values')
 scope('sgPower',[{points:spectrum,color:'var(--signal)'}],'Frequency (Hz)','Single-tone explained variance')
}
function processTrace(data,name,randomSeed=null){
 const id=reset()
 $('sgName').textContent=name
 $('sgOrigin').textContent=data.practice?'Synthetic':'Imported · unverified'
 status('Fitting signal…')
 const config=ref.config
 function done({analysis:a,error}){
  if(id!==ticket)return
  worker?.terminate()
  if(error){status(error);return}
  metrics=a
  run={schema:'mm.signal.1',id:crypto.randomUUID(),plan:ref,created:new Date().toISOString(),name,seed:randomSeed,...data,metrics:summary(a)}
  meters('sgMeters',[['Peak',a.peak==null?'—':num(a.peak)+' Hz'],['Error',a.error==null?'—':num(a.error)+'%'],['Fit R²',num(a.r2)]])
  lines('sgQuality',[['Frames',a.n],['Median rate',num(a.rate)+' fps'],['Duration',num(a.duration)+' s'],['Inferred loss',a.missing+' · '+num(a.lost)+'%'],['RMS jitter',num(a.jitter)+'%'],['Amplitude',num(a.amplitude)]])
  $('sgChannel').textContent=data.channel
  $('sgFindings').textContent=a.flags.join(' · ')||'Within the timing and single-tone limits.'
  $('sgFindings').className=a.flags.length?'aq-warning':''
  $('sgSave').disabled=temporary
  $('sgCSV').disabled=$('sgExport').disabled=false
  status(temporary?'Freeze a reference plan to save runs.':'')
  draw()
 }
 function fallback(){
  if(id!==ticket)return
  try{done({analysis:analyse(config,data.points)})}catch(e){done({error:e.message})}
 }
 try{
  worker=new Worker('/signal-worker.js',{type:'module'})
  worker.onmessage=e=>done(e.data)
  worker.onerror=e=>{e.preventDefault();fallback()}
  worker.postMessage({config,points:data.points})
 }catch{fallback()}
}
function generate(){
 const s=$('sgType')
 $('sgFile').value=''
 processTrace(mock(ref.config,s.value,seed),s.selectedOptions[0].textContent,seed++)
}
$('sgType').onchange=generate;$('sgNew').onclick=generate
$('sgPlan').onchange=async e=>{
 const f=e.target.files[0]
 if(!f)return
 const id=reset()
 try{
  if(f.size>8192)throw Error('Choose a plan JSON under 8 KB.')
  const v=validate(JSON.parse(await f.text()))
  if(id!==ticket)return
  storePlan(v);ref=v;temporary=false;reference();generate()
 }catch(e){if(id===ticket)status(e.message)}
}
$('sgFile').onchange=async e=>{
 const f=e.target.files[0]
 if(!f)return
 const id=reset()
 try{
  if(f.size>2400000)throw Error('File exceeds 2.4 MB.')
  const data=readTrace(await f.text())
  if(id===ticket)processTrace(data,f.name)
 }catch(e){if(id===ticket)status(e.message)}
}
$('sgSave').onclick=async()=>{
 if(!run||temporary)return
 const id=ticket
 $('sgSave').disabled=true
 try{
  await vault('add',run)
  if(id===ticket)status('Run saved on this device.')
 }catch{if(id===ticket){status('Local storage unavailable. Export run JSON.');$('sgSave').disabled=false}}
}
$('sgExport').onclick=()=>download('run-'+run.id.slice(0,8)+'.json',JSON.stringify(run))
$('sgCSV').onclick=()=>{
 const rows=run.points.map(([t,y])=>[run.practice?'Synthetic':'Imported',run.id,t,y].join(','))
 download('trace-'+run.id.slice(0,8)+'.csv',['setting,trial,time_s,'+run.channel,...rows].join('\n'),'text/csv')
}
window.addEventListener('resize',draw)
reference();generate()
