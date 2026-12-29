import {mountDevice} from '../public/validation-device.js'
import {scene} from './exeter-scene.js'
import {compare} from './exeter-core.js'
const $=id=>document.getElementById(id),set=(id,v)=>$(id).textContent=v
const controls=[...document.querySelectorAll('#ex aside input')]
let source='',rig,run,worker,playing=false,explode=false,hide=false,raw='',last,frame,revision=0
try{rig=scene($('view'))}catch{set('stamp','3D unavailable · use trace below')}
function panel(n){
 if(n===3&&!$('papers').childElementCount)refresh()
 document.querySelectorAll('#ex section').forEach((s,i)=>s.hidden=i!==n)
 document.querySelectorAll('#ex [data-panel]').forEach((b,i)=>{b.setAttribute('aria-pressed',i===n);b.onclick=()=>panel(i)})
}
panel(location.hash==='#bench'?2:location.hash==='#evidence'?3:0)
if(['#bench','#evidence'].includes(location.hash)) $('analysis').scrollIntoView()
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
 for(const [a,color] of [[run.control,ink],[data,ink],[bench,'#38aedb']]){
 ctx.beginPath();ctx.setLineDash(a===run.control?[4,5]:[]);ctx.strokeStyle=color;ctx.lineWidth=1.7
 a.forEach(([t,y],i)=>ctx[i&&(a!==bench||t-a[i-1][0]<=.100000001)?'lineTo':'moveTo'](X(t),Y(y)));ctx.stroke()
 if(a===bench){ctx.fillStyle=color;for(const [t,y] of a)ctx.fillRect(X(t)-1,Y(y)-1,2,2)}
 }
 ctx.fillRect(X(row[0]),10,1,145)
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
function check(){
 if(!run)return
 delete run.check
 try{
 if(raw){
 const a=run.check=compare(run.rows,raw);if(source)a.source=source
 set('diagnostic',a.source+' · Blue trace · '+a.aligned.length+' aligned samples · RMSE '+a.rmse.toFixed(3)+' mm · Max gap '+a.gap.toFixed(3)+' s · Longest flat span '+a.flat.toFixed(3)+' s.'+(a.gap>.100000001?' Gaps above 100 ms break a flat span.':'')+(a.flat>=.25?' Possible freeze or stop.':''))
 }else set('diagnostic','No trace loaded.')
 }catch(e){set('diagnostic',e.message)}
 draw()
}
$('file').onchange=async()=>{
 const file=$('file').files[0];source='';raw='';check()
 if(!file)return
 if(file.size>5000000)return set('diagnostic','Use a file under 5 MB.')
 const data=await file.text();if(file===$('file').files[0]){raw=data;check()}
}
function show(id,lines){
 $(id).replaceChildren(...lines.map(s=>{const d=document.createElement('div');d.className='result';d.textContent=s;return d}))
}
function start(action){
 pause();worker?.terminate()
 const rev=++revision
 set('state',action==='fit'?'Fitting 86 synthetic trials. This may take a minute. Run comparison to cancel.':'Computing…');$('analysis').inert=true
 const fail=msg=>{if(rev!==revision)return;set('state',msg);$('analysis').inert=false;worker?.terminate()}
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
controls.forEach(c=>c.oninput=()=>{revision++;worker?.terminate();pause();update();$('analysis').inert=false;set('state','Inputs changed. Run to update the previous results.')})
$('defaults').onclick=()=>{for(const c of controls)c.value=c.defaultValue;update();start('run')}
for(const [id,a] of [['simulate','run'],['find','search'],['fit','fit']])$(id).onclick=()=>start(a)
function save(name,body){
 const a=document.createElement('a');a.download=name;a.href=URL.createObjectURL(new Blob([body]));a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000)
}
$('csvRun').onclick=()=>run&&save('simulation.csv','time_s,position_mm\n'+run.rows.map(r=>r.slice(0,2).join(',')).join('\n'))
$('saveRun').onclick=()=>run&&save('capsule-study.json',JSON.stringify({schema:'micromotion.exeter.1',source:'simulation',columns:['s','shell_mm','stroke_mm','speed_mm_s','bumper_mN','wall_mN'],...run},null,2))
update();start('run')
mountDevice($('capture'),(csv,kind)=>{
 $('file').value='';raw=csv;source=kind==='serial'?'Read-only serial capture':'Imported recording';check()
})
$('removeTrace').onclick=()=>{raw='';source='';$('file').value='';check()}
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
