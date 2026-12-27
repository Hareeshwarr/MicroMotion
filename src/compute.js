import {robots,initialValues} from './library.js'
import {clean,pack} from './engineering.js'
import {config,sizes,auditN} from './batch-core.js'
import runner from './batch.py'
import {notebook} from './notebook23.js'
import example from './reference23.json'
const $=id=>document.getElementById(id)
const q=new URLSearchParams(location.search)
const num=x=>String(+x.toPrecision(6)),pct=x=>(x*100).toFixed(2)+'%',count=x=>x.toLocaleString('en-US')
const signed=x=>(x>0?'+':'')+(x*100).toFixed(2)
const robot=id=>robots.find(r=>r.id===id)
const keys=['target','band','size','spread','radius','seed']
const getModel=()=>robot($('robot').value)
const items=(a,idx)=>a.map((s,i)=>'<option value="'+i+'" '+(idx===i?'selected':'')+'>'+s+'</option>').join('')
let worker,report
const storage='mm-batches-v1'
const recent=()=>{try{return JSON.parse(localStorage.getItem(storage)||'[]').filter(r=>robot(config(r.job).robot)).slice(0,6)}catch{return []}}
function showRuns(){
 const runs=recent()
 $('recentRuns').hidden=!runs.length
 $('runs').replaceChildren(...runs.map(r=>{
  const el=document.createElement('button')
  el.textContent=robot(r.job.robot).name+' · '+count(sizes[r.job.size][0])+' candidates'
  const label=document.createElement('small');label.textContent='Seed '+r.job.seed+' →'
  el.append(label);el.onclick=()=>run({restore:r})
  return el
 }))
}
$('clearRuns').onclick=()=>{try{localStorage.removeItem(storage)}catch{}showRuns()}
const msg=(s,warn=false)=>{$('jobStatus').textContent=s;$('jobStatus').dataset.warn=warn}
function budget(){
 const [c,n]=sizes[+$('size').value]
 $('work').textContent=count(c*n)
}
function fill(r,job){
 $('robot').value=r.id
 const v=job?.v||initialValues(r)
 $('output').innerHTML=items(r.parts.map(p=>p.out+(p.unit?' ('+p.unit+')':'')),job?.output||0)
 $('variables').innerHTML=r.inputs.map(([name,unit,min,max],i)=>'<div><label>'+name+(unit?' ('+unit+')':'')+'<input type="number" id="v'+i+'" required step="'+(r.id==='chain'&&i===2?1:'any')+'" min="'+min+'" max="'+max+'" value="'+v[i]+'"></label><label class="lock"><input type="checkbox" id="lock'+i+'" aria-label="Lock '+name+'" '+(job?.locked?.[i]?'checked':'')+'>Lock</label></div>').join('')
 $('modelNote').textContent=r.model
 defaults()
 for(const k of keys)if(job?.[k]!==undefined)$(k).value=job[k]
 budget()
}
function values(){return getModel().inputs.map((_,i)=>$('v'+i).valueAsNumber)}
function defaults(){
 const y=getModel().solve(values())[+$('output').value]
 $('target').value=num(y)
 $('band').value=+(Math.abs(y||1)*.1).toPrecision(4)
}
function job(){
 const v=values()
 return config({robot:getModel().id,v,locked:v.map((_,i)=>$('lock'+i).checked),output:+$('output').value,...Object.fromEntries(keys.map(k=>[k,+$(k).value]))})
}
function clearView(text){
 report=null
 $('detail').hidden=true;$('outcome').textContent=text;$('source').textContent=''
}
function plot(a,b,target,band,unit){
 // Both series share the same edges, including all observed extremes.
 const low=Math.min(...a,...b,target-band),high=Math.max(...a,...b,target+band)
 const bins=60,step=(high-low)/bins
 const tally=y=>{
  const counts=new Array(bins).fill(0)
  for(const x of y)counts[Math.min(bins-1,Math.max(0,Math.floor((x-low)/step)))]++
  return counts
 }
 const x=tally(a),y=tally(b),peak=Math.max(...x,...y)
 const px=v=>48+(v-low)/(high-low)*540,py=n=>188-n/peak*160
 const lines=(d,color)=>'<path fill="none" stroke="'+color+'" stroke-width="2.5" d="M48 188'+d.map(n=>'V'+py(n).toFixed(2)+'h9').join('')+'V188"/>'
 $('hist').innerHTML='<svg viewBox="0 0 632 234" role="img" aria-label="Distribution of simulated responses, in '+unit+'. The shaded region is the target band."><rect x="'+px(target-band)+'" y="26" width="'+(px(target+band)-px(target-band))+'" height="162" fill="currentColor" opacity=".14"/>'+
 [0,.5,1].map(k=>'<path stroke="var(--edge)" d="M48 '+py(k*peak)+'h540"/><text x="41" y="'+(py(k*peak)+4)+'" text-anchor="end" fill="currentColor">'+Math.round(k*peak)+'</text>').join('')+
 lines(x,'var(--ink)')+lines(y,'var(--ice)')+
 [0,.5,1].map(k=>'<text x="'+(48+k*540)+'" y="219" fill="currentColor" text-anchor="'+(k===0?'start':k===1?'end':'middle')+'">'+num(low+(high-low)*k)+' '+unit+'</text>').join('')+'</svg><div class="key"><span>Starting design</span><span>Selected design</span><span>Target band</span></div>'
}
function draw(data,restored,remember,reference){
 report=data
 const {result,start,selected,interval,gain,loss,a,b,replay}=data,{job:j,backend,hits,index}=result
 const r=robot(j.robot),part=r.parts[j.output],[c,n]=sizes[j.size]
 if(restored)fill(r,j)
 $('source').textContent=(reference?'Study · ':restored?'Replay · ':'')+(backend==='browser'?'Browser':'JAX '+backend.toUpperCase())
 $('outcome').innerHTML='<output>'+pct(start.hits/auditN)+'</output> → <output>'+pct(selected.hits/auditN)+'</output><p>'+part.out+' · '+num(j.target)+' ± '+num(j.band)+' '+part.unit+' · '+count(auditN)+' paired simulations</p>'
 $('detail').hidden=false
 plot(a,b,j.target,j.band,part.unit)
 const delta=(gain-loss)/auditN
 const verdict=interval[0]>0?'Higher simulated yield':interval[1]<0?'Lower simulated yield':'No clear yield difference'
 $('counts').innerHTML='<b>'+verdict+'</b> · '+signed(delta)+' percentage points (approx. 95% interval '+signed(interval[0])+' to '+signed(interval[1])+'). '+count(gain)+' gains and '+count(loss)+' losses.<p>Candidate '+count(index+1)+' of '+count(c)+' · '+count(hits)+' / '+count(n)+' training hits · '+count(replay)+' on browser replay.</p>'
 if(replay!==hits)$('counts').innerHTML+='<p data-warn="true">Training score differs on replay. Check precision and file provenance before using this design.</p>'
 $('values').innerHTML=r.inputs.map(([label,unit],i)=>'<tr><td>'+label+(unit?' ('+unit+')':'')+'</td><td>'+num(start.v[i])+'</td><td class="'+(selected.v[i]===start.v[i]?'':'changed')+'">'+num(selected.v[i])+'</td></tr>').join('')
 const params={robot:r.id,...pack(selected.v)}
 $('buildDesign').href='/builder?'+new URLSearchParams(params)
 $('compareBench').href='/bench-study#batch='+btoa(JSON.stringify(result))
 $('tolerance').href='/tolerances?'+new URLSearchParams({...params,output:j.output,target:j.target,band:j.band,spread:j.spread,seed:j.seed,n:auditN})
 if(!remember)return
 const list=recent().filter(rec=>JSON.stringify(rec)!==JSON.stringify(result))
 try{localStorage.setItem(storage,JSON.stringify([result,...list].slice(0,6)))}catch{}
 showRuns()
}
function busy(state){
 for(const k of ['inputs','getBook','loadBatch','exampleRun'])$(k).disabled=state
 $('stopBatch').hidden=$('meter').hidden=!state;$('runBatch').hidden=state
}
function stop(){
 worker?.terminate();worker=null;busy(false)
}
function run(task){
 stop()
 clearView('Scoring matched trials…')
 busy(true);$('meter').value=0;msg(task.restore?'Checking candidate…':'Searching designs…')
 function fail(e){stop();msg(e,true);clearView('No result. Check the setup and try again.')}
 try{
  const w=worker=new Worker('/batch-worker.js')
  w.onerror=()=>{if(worker===w)fail('Worker unavailable. Reload or try the notebook.')}
  w.onmessage=({data})=>{
   if(worker!==w)return
   if(data.error)return fail(data.error)
   if(data.report){
    stop();draw(data.report,!!task.restore,!task.initial,task.reference)
    msg(task.initial?'Example run · simulated response':'Audit complete. Recent runs stay on this device.')
    if(innerWidth<801&&task.interactive)$('auditView').scrollIntoView({block:'start'})
   }else $('meter').value=data.progress
  }
  w.postMessage(task)
 }catch(e){fail(e.message)}
}
function download(name,body,type='application/json'){
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob([body],{type}));a.download=name;a.click()
 setTimeout(()=>URL.revokeObjectURL(a.href),2000)
}
$('robot').innerHTML=robots.map(r=>'<option value="'+r.id+'">'+r.name+'</option>').join('')
$('batchForm').oninput=()=>{msg('');clearView('Run the search to audit these settings.')}
$('robot').onchange=()=>fill(getModel())
$('output').onchange=defaults
$('size').onchange=budget
$('batchForm').oninvalid=()=>{$('baseSettings').open=true}
$('batchForm').addEventListener('invalid',()=>{$('baseSettings').open=true},true)
$('batchForm').onsubmit=e=>{e.preventDefault();try{run({job:job(),interactive:true})}catch(err){msg(err.message,true)}}
$('stopBatch').onclick=()=>{stop();msg('Search cancelled.');clearView('No candidate selected.')}
$('exampleRun').onclick=()=>run({restore:example,interactive:true,reference:true})
$('getBook').onclick=()=>{
 if(!$('batchForm').reportValidity())return
 try{
  const j=job()
  download('MicroMotion-'+j.robot+'-'+j.seed+'.ipynb',JSON.stringify(notebook(j,runner),null,1),'application/x-ipynb+json')
  $('colab').open=true;msg('Notebook prepared. Open it in Google Colab to run.')
  $('colab').scrollIntoView({block:'nearest'})
 }catch(e){msg(e.message,true)}
}
$('samples').onclick=()=>{
 const {a,b,result:{job:j}}=report
 const rows=['sample,robot,output_index,seed,target,band,start,selected,start_pass,selected_pass']
 for(let i=0;i<a.length;i++)rows.push([i+1,j.robot,j.output,j.seed,j.target,j.band,a[i],b[i],+ (Math.abs(a[i]-j.target)<=j.band),+ (Math.abs(b[i]-j.target)<=j.band)].join(','))
 download('audit-'+j.robot+'.csv',rows.join('\n'),'text/csv')
}
$('saveResult').onclick=()=>download('batch-'+report.result.job.robot+'.json',JSON.stringify(report.result,null,2))
$('loadBatch').onclick=()=>$('batchFile').click()
function restore(text){
 const data=JSON.parse(text)
 if(!data?.job)throw Error('Missing job')
 run({restore:data,interactive:true})
}
$('batchFile').onchange=async e=>{
 const file=e.target.files[0];e.target.value=''
 if(!file)return
 try{
  if(file.size>16384)throw Error('File too large')
  restore(await file.text())
 }catch{msg('Choose a MicroMotion result JSON under 16 KB.',true)}
}
const initial=robot(q.get('robot'))||robot('capsule')
fill(initial,{v:clean(initial,initial.inputs.map((_,i)=>q.get('input'+i)))})
showRuns()
if(location.hash.startsWith('#batch=')){
 try{
  const encoded=location.hash.slice(7)
  if(encoded.length>22000)throw Error()
  history.replaceState(null,'',location.pathname)
  restore(atob(encoded.replaceAll('-','+').replaceAll('_','/')))
 }catch{msg('Invalid result link. Import the result JSON instead.',true)}
}else if(q.get('study')==='capsule')run({restore:example,reference:true})
else run({job:job(),initial:true})
