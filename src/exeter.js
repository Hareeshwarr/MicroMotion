import {mountDevice} from '../public/validation-device.js'
import {scene} from './exeter-scene.js'
import {compare,residualCSV,practiceAudit,peakResidual} from './exeter-core.js'
const $=id=>document.getElementById(id),set=(id,v)=>$(id).textContent=v
const controls=[...document.querySelectorAll('#ex aside input')]
let practice=false,peak=0
let source='',rig,run,worker,playing=false,explode=false,hide=false,raw='',last,frame,revision=0
try{rig=scene($('view'))}catch{set('stamp','3D unavailable · use trace below')}
const panels=['#experiment','#sensing','#bench','#evidence']
function panel(n){
 $('benchIntro').hidden=n!==2
 $('analysis').classList.toggle('checking',n===2)
 if(run)requestAnimationFrame(draw)
 if(n===3&&!$('papers').childElementCount)refresh()
 document.querySelectorAll('#ex section').forEach((s,i)=>s.hidden=i!==n)
 document.querySelectorAll('#ex [data-panel]').forEach((b,i)=>{b.setAttribute('aria-pressed',i===n);b.onclick=()=>{history.replaceState(history.state,'',location.pathname+location.search+panels[i]);panel(i)}})
}
function openPanel(){
 const index=panels.indexOf(location.hash)
 panel(Math.max(0,index))
 if(index>=0)requestAnimationFrame(()=>$('analysis').scrollIntoView())
}
openPanel()
addEventListener('hashchange',openPanel)
function params(){return Object.fromEntries(controls.map(c=>[c.id.slice(2),+c.value]))}
function update(){for(const c of controls)set('n'+c.id.slice(2),c.value+' '+c.dataset.unit)}
function pause(){playing=false;cancelAnimationFrame(frame);set('play','Play')}
function draw(){
 if(!run)return
 const row=run.rows[+$('time').value]
 rig?.draw(row,run.p,explode,hide)
 set('clock',row[0].toFixed(3)+' s')
 set('sample','Shell '+row[1].toFixed(2)+' mm · Stroke '+row[2].toFixed(2)+' mm · Bumper '+row[4].toFixed(1)+' mN')
 const c=$('trace'),ctx=c.getContext('2d'),w=c.clientWidth
 if(!w)return
 c.width=w*2;c.height=370;ctx.scale(2,2)
 const data=run.rows.map(r=>[r[0],r[1]]),bench=run.check?.aligned||[]
 const cuts=new Set(run.check?.breaks)
 const focus=!$('benchIntro').hidden&&bench.length?+$('inspectTrace').value:-1
 const ys=[...data,...bench,...run.control].map(r=>r[1]),lo=Math.min(...ys),hi=Math.max(...ys)
 const X=t=>52+t*(w-68)/2,Y=y=>150-130*(y-lo)/(hi-lo||1)
 const ink=getComputedStyle(c).color
 ctx.fillStyle=ink;ctx.font='11px monospace'
 for(let i=0;i<=4;i++){
 const y=lo+(hi-lo)*i/4
 ctx.fillText(y.toFixed(1),4,153-i*32.5)
 ctx.globalAlpha=.13;ctx.fillRect(52,150-i*32.5,w-68,1);ctx.globalAlpha=1
 ctx.fillText(i/2+'s',X(i/2)-8,174)
 }
 const sensor=document.documentElement.dataset.theme==='light'?'#007399':'#66ceff'
 for(const [a,color] of [[run.control,ink],[data,ink],[bench,sensor]]){
 ctx.beginPath();ctx.setLineDash(a===run.control?[4,5]:[]);ctx.strokeStyle=color;ctx.lineWidth=1.7
 a.forEach(([t,y],i)=>ctx[i&&(a!==bench||!cuts.has(i))?'lineTo':'moveTo'](X(t),Y(y)));ctx.stroke()
 if(a===bench){
  ctx.fillStyle=color
  const r=a.length<120?2.5:1
  for(const [t,y] of a){ctx.beginPath();ctx.arc(X(t),Y(y),r,0,2*Math.PI);ctx.fill()}
 }
 }
 ctx.fillStyle=ink
 ctx.fillRect(X(focus<0?row[0]:bench[focus][0]),10,1,145)
 if(focus>=0){
  const [t,y,pred]=bench[focus]
  const dot=(pen,x,v)=>{
   pen.fillStyle=sensor;pen.beginPath();pen.arc(x,v,4,0,2*Math.PI);pen.fill()
   pen.strokeStyle=ink;pen.lineWidth=1.5;pen.stroke()
  }
  dot(ctx,X(t),Y(y))
  const plot=$('residualTrace'),pen=plot.getContext('2d')
  plot.width=w*2;plot.height=224;pen.scale(2,2)
  const top=bench[peak],max=Math.max(.001,Math.abs(top[1]-top[2]))
  const R=v=>47-36*v/max
  pen.font='11px monospace'
  pen.fillStyle=ink
  for(const e of [-max,0,max]){
   pen.globalAlpha=e?.15:.4;pen.fillRect(52,R(e),w-68,1)
   pen.globalAlpha=1;pen.fillText(String(+e.toPrecision(3)),4,R(e)+4,44)
  }
  for(let i=0;i<=4;i++)pen.fillText(i/2+'s',X(i/2)-8,105)
  pen.beginPath();pen.strokeStyle=sensor;pen.lineWidth=1.7
  bench.forEach(([s,m,p],i)=>pen[i&&!cuts.has(i)?'lineTo':'moveTo'](X(s),R(m-p)))
  pen.stroke()
  pen.fillStyle=sensor
  for(const [s,m,p] of bench)pen.fillRect(X(s)-1.5,R(m-p)-1.5,3,3)
  pen.fillStyle=ink;pen.fillRect(X(t),5,1,84)
  dot(pen,X(t),R(y-pred))
 }

}
function tick(now){
 if(!playing)return
 const pos=Math.min(1000,Math.floor((now-last)/8))
 $('time').value=pos;draw()
 if(pos===1000)pause();else frame=requestAnimationFrame(tick)
}
$('play').onclick=()=>{if(!run)return;if(playing)return pause();playing=true;set('play','Pause');last=performance.now()-(+$('time').value%1000)*8;frame=requestAnimationFrame(tick)}
$('time').oninput=()=>{pause();draw()}
$('explode').onclick=()=>{explode=!explode;set('explode',explode?'Reassemble':'Explode assembly');draw()}
$('cut').onclick=()=>{hide=!hide;set('cut',hide?'Show wall':'Hide wall');draw()}
$('homeView').onclick=()=>rig?.reset()
new ResizeObserver(draw).observe($('analysis'))
new MutationObserver(draw).observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']})
function exportsReady(){
 const stale=!run||controls.some(c=>run.p[c.id.slice(2)]!==+c.value)
 $('csvRun').disabled=$('saveRun').disabled=stale
 $('saveResiduals').disabled=stale||!run?.check
 $('removeTrace').disabled=!raw&&!$('file').value
}
function fillValue(id,v,unit='mm'){
 const small=document.createElement('span')
 small.textContent=' '+unit
 $(id).replaceChildren(document.createTextNode(v.toFixed(3)),small)
}
function inspect(i){
 const a=run.check,[t,y,p]=a.aligned[i]
 $('inspectTrace').value=i;$('time').value=Math.round(t*500)
 const info='Sample '+(i+1)+' / '+a.aligned.length+' · CSV line '+a.sourceRows[i]
 set('pointLabel',info)
 $('inspectTrace').setAttribute('aria-valuetext',info+' at '+t.toFixed(3)+' seconds, residual '+(y-p).toFixed(3)+' mm')
 fillValue('bTime',t,'s');fillValue('bMeasured',y);fillValue('bPredicted',p);fillValue('bError',y-p)
 pause();draw()
}
$('inspectTrace').oninput=e=>inspect(+e.target.value)
$('peakError').onclick=()=>inspect(peak)
for(const canvas of [$('trace'),$('residualTrace')])canvas.onclick=e=>{
 if(!run?.check||$('benchIntro').hidden)return
 const t=2*(e.offsetX-52)/(canvas.clientWidth-68)
 const rows=run.check.aligned
 let lo=0,hi=rows.length-1
 while(lo<hi){
  const mid=(lo+hi)>>1
  if(rows[mid][0]<t)lo=mid+1
  else hi=mid
 }
 inspect(lo&&t-rows[lo-1][0]<rows[lo][0]-t?lo-1:lo)
}
function check(){
 if(!run)return
 delete run.check
 $('sampleReview').hidden=$('benchStats').hidden=$('bRecorded').hidden=true
 $('savePractice').hidden=!practice
 $('diagnostic').classList.remove('bench-error')
 try{
 if(raw){
  const a=compare(run.rows,raw);if(source)a.source=source
  peak=peakResidual(a.aligned)
  run.check=a
  const parts=[a.source,a.aligned.length+' aligned',a.missing+' rejected or missing']
  if(a.beyond)parts.push(a.beyond+' outside the 2 s window')
  parts.push('Max gap '+a.gap.toFixed(3)+' s')
  set('diagnostic',parts.join(' · '))
  fillValue('bRmse',a.rmse);fillValue('bMae',a.mae);fillValue('bBias',a.bias);fillValue('bFlat',a.flat,'s')
  $('bRecorded').textContent=practice?'Synthetic camera':'Recording'
  $('bNote').hidden=!practice&&a.flat<.25
  set('bNote',practice?'Synthetic 25 Hz camera with 4% scale loss and slight jitter. Frames drop at 0.60–0.72 s. The reading freezes from 1.20 to 1.52 s. This sample stays fixed across reruns.':'A flat span may indicate a stop or a frozen sensor. Check a second timestamped recording.')
  $('sampleReview').hidden=$('benchStats').hidden=$('bRecorded').hidden=false
  $('inspectTrace').max=a.aligned.length-1
  inspect(peak)
 }else set('diagnostic','Compare a recording with two seconds of simulated motion. The sample includes a camera freeze and missing frames.')
 }catch(e){set('diagnostic',e.message);$('diagnostic').classList.add('bench-error')}
 exportsReady();draw()
}
$('practiceTrace').onclick=()=>{
 if(!run)return
 $('file').value='';raw=practiceAudit(run.rows)
 practice=true;source='Synthetic camera · '+run.p.f+' Hz drive'
 check()
}
$('savePractice').onclick=()=>{if(practice)save('synthetic-camera-audit.csv',raw)}
$('file').onchange=async()=>{
 const file=$('file').files[0];practice=false;source='';raw='';check()
 if(!file)return
 if(file.size>5000000)return set('diagnostic','Use a file under 5 MB.')
 try{
  const data=await file.text()
  if(file===$('file').files[0]){raw=data.trim()?data:' ';check()}
 }catch{if(file===$('file').files[0])set('diagnostic','Unable to read this file.')}
}
function show(id,lines){
 $(id).replaceChildren(...lines.map(s=>{const d=document.createElement('div');d.className='result';d.textContent=s;return d}))
}
function start(action){
 pause();worker?.terminate()
 const rev=++revision
 set('state',action==='fit'?'Fitting 86 synthetic trials. This may take a minute. Run comparison to cancel.':'Computing…');$('analysis').inert=true
 const fail=msg=>{if(rev!==revision)return;exportsReady();set('state',msg);$('analysis').inert=false;worker?.terminate()}
 worker=new Worker('/exeter-worker.js',{type:'module'})
 worker.onerror=()=>fail('Worker unavailable. Reload to retry.')
 worker.onmessage=({data})=>{
 if(rev!==revision)return
 if(data.error)return fail(data.error)
 if(run&&JSON.stringify(run.p)===JSON.stringify(data.p)){
 if(!data.fit)data.fit=run.fit
 if(!data.trials.length)data.trials=run.trials
 }
 run=data;worker.terminate();$('analysis').inert=false
 $('exf').value=run.p.f;update()
 set('state','Simulated · '+run.p.f+' Hz · 2 s · ¼ speed replay')
 set('summary','Solid · Driven wall '+run.speed.toFixed(2)+' mm/s · Dashed · Wall force off '+run.baseline.toFixed(2)+' mm/s · Difference '+(run.speed-run.baseline).toFixed(2)+' mm/s')
 show('scores',run.trials.map((r,i)=>(i+1)+' / '+r.f+' Hz · '+r.speed.toFixed(3)+' mm/s'+(r.f===run.p.f?' · Best sampled':'')))
 show('senseResults',run.fit?Object.entries(run.fit.results).map(([key,v])=>key.replace(/[A-Z]/g,c=>' '+c.toLowerCase())+' · R² '+v.r2.toFixed(3)+' · RMSE '+v.rmse.toFixed(2)+' N/m'):[])
 $('time').value=0;check()
 }
 worker.postMessage({action,p:params()})
}
controls.forEach(c=>c.oninput=()=>{revision++;worker?.terminate();pause();update();exportsReady();$('analysis').inert=false;set('state',$('saveRun').disabled?'Inputs changed. Run again to update results and exports.':'Showing the last run at these settings.')})
$('defaults').onclick=()=>{for(const c of controls)c.value=c.defaultValue;update();start('run')}
for(const [id,a] of [['simulate','run'],['find','search'],['fit','fit']])$(id).onclick=()=>start(a)
function save(name,body){
 const a=document.createElement('a');a.download=name;a.href=URL.createObjectURL(new Blob([body]));a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000)
}
$('saveResiduals').onclick=()=>run?.check&&save('capsule-residuals.csv',residualCSV(run.check))
$('csvRun').onclick=()=>run&&save('simulation.csv','time_s,position_mm\n'+run.rows.map(r=>r.slice(0,2).join(',')).join('\n'))
$('saveRun').onclick=()=>run&&save('capsule-study.json',JSON.stringify({schema:'micromotion.exeter.1',source:'simulation',columns:['s','shell_mm','stroke_mm','speed_mm_s','bumper_mN','wall_mN'],...run},null,2))
update();start('run')
mountDevice($('capture'),(csv,kind)=>{
 $('file').value='';practice=false;raw=csv;source=kind==='serial'?'Read-only serial capture':'Imported recording';check()
})
$('removeTrace').onclick=()=>{practice=false;raw='';source='';$('file').value='';check()}
$('raise').onclick=()=>set('feedback','Pause first. Changing drive before verifying the measurement can hide the original fault.')
$('verify').onclick=()=>set('feedback','Compare independent timestamps and a fixed reference. Motion on camera suggests a tracking fault. If both show a stop, inspect contact and actuator output.')
async function refresh(){
 if($('refresh').disabled)return
 $('refresh').disabled=true;set('refresh','Refreshing…')
 try{
 const response=await fetch('/api/capsule-sources')
 if(!response.ok)throw Error()
 const data=await response.json()
 set('papers',data.stamp+' · '+data.status.join(' · '))
 for(const r of data.records){
 const a=document.createElement('a');a.textContent=r.kind+' / '+r.title
 a.href='https://doi.org/'+r.doi;a.target='_blank';a.rel='noopener';$('papers').append(a)
 }
 }catch{set('papers','Live search unavailable. The reference links above remain available.')}
 finally{$('refresh').disabled=false;set('refresh','Refresh papers and datasets')}
}
$('refresh').onclick=refresh
setInterval(()=>{if(!document.hidden&&!$('refresh').closest('section').hidden)refresh()},1800000)
