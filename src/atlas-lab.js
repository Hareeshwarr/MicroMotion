import {comparisonPanel} from './wall-insight.js'
import {exportLog} from './mcap-export.js'
import {offerEvidence} from './investigations.js'
import {initial,limits,settings,contacts,interaction,mystery,faults,inference,domains,mapGrid} from './atlas-lab-core.js'
import {wave} from './exeter-core.js'
import {chart} from './atlas-plots.js'
import {createCamera} from './atlas-camera.js'
import {kit} from './exeter-kit.js'
const $=id=>document.getElementById(id),all=q=>[...document.querySelectorAll('#xl '+q)]
const page=+$('xl').dataset.page,root='/research/exeter'
const paths=['','/transit','/diagnosis','/sensing','/bench']
const titles=['Mechanism','Wall transport','Fault lab','Sensing','Engineering kit']
function load(k,f){try{return JSON.parse(localStorage.getItem(k))??f}catch{return f}}
function store(k,v){try{localStorage.setItem(k,JSON.stringify(v));return true}catch{return false}}
function btn(text,fn){const b=document.createElement('button');b.textContent=text;b.onclick=fn;return b}
function put(id,s){$(id).textContent=s}
function save(name,s){
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([s],{type:'text/plain'}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)
}
let note,kitNote,resize=()=>{},go=()=>{},p=settings(load('ex-rig',initial))
const url=new URL(location.href)
if(url.searchParams.has('f')){
 p=settings(Object.fromEntries([...url.searchParams].map(([k,v])=>[k,+v])))
}
function address(n,opt={}){return root+paths[n]+'?'+new URLSearchParams(opt)}
$('present').onclick=()=>{
 $('xl').classList.toggle('focus')
 put('present',$('xl').classList.contains('focus')?'Exit focus':'Focus')
 window.scrollTo(0,0)
}
document.addEventListener('keydown',e=>{
 if(e.target.matches('input,select,textarea')||e.ctrlKey||e.metaKey||e.altKey)return
 if(e.key==='f'||e.key==='Escape'&&$('xl').classList.contains('focus'))$('present').click()
 if(page<2&&e.code==='Space'&&!e.target.matches('button,a')){e.preventDefault();$('toggleRun').click()}
})
const cues=[
 'Pause on a contact. The moving mass compresses the stop, while the shell may keep sliding after release. Compare stroke and shell travel.',
 'Ask whether the wall moves the capsule on its own. Compare all four controls before attributing the combined motion to the drive.',
 'A single sensor can lie. Check the second trace and the drive before choosing a diagnosis.',
 'Compare a compliant training setup with a rigid test setup. Now train on the matching conditions. What changed?',
 'Export a physical model and a camera tracker. First check their alignment using the synthetic pair.'
]
function tour(){
 const box=$('cue');box.hidden=false
 const text=document.createElement('p');text.textContent=cues[page]
 const next=btn(page===4?'Finish':'Next station →',()=>{if(page===4)box.hidden=true;else location.assign(address(page+1,{tour:1}))})
 box.replaceChildren(text,btn('Show me',()=>go()),next,btn('Close',()=>box.hidden=true))
}
$('tour').onclick=tour
if(url.searchParams.has('tour'))tour()
new ResizeObserver(()=>resize()).observe($('xl'))
new MutationObserver(()=>resize()).observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']})
if(page<2)mechanics()
if(page===2)diagnosis()
if(page===3)sense()
if(page===4){
 const k=kit(p,save);resize=k.resize;go=k.go;kitNote=k.note
}

function mechanics(){
 const fields=all('[data-k]'),unit={f:' Hz',k:' N/m',drive:' mN',mu:'',rate:' Hz',load:' mN'}
 let trials=[],pick=0,events=[],playing=false,frame,view=0,rig,worker,gridWorker,gridP,request=0,startTime,startSample
 let current,series,options,cycle=null,oldTempo
 const paint=chart($('plot'),'Simulated response over two seconds')
 const cuffs=all('#sleeves g')
 const states=['Both','Drive only','Wall only','Neither']
 const seek=x=>{stop();release();$('seek').value=Math.round(1000*x);draw()}
 const panel=page===1?comparisonPanel($,choose,store):null
 function controls(){
 for(const c of fields){
 const k=c.dataset.k
 ;[c.min,c.max,c.step]=limits[k]
 c.value=Math.abs(p[k]);put('read-'+k,p[k]+unit[k])
 }
 if(page===1)put('reverse',p.rate>0?'Reverse wave':'Forward wave')
 }
 function stop(){playing=false;cancelAnimationFrame(frame);put('toggleRun','Play')}
 function release(){
 if(!cycle)return
 cycle=null;$('tempo').value=oldTempo
 $('cycle').setAttribute('aria-pressed','false');put('cycle','Loop cycle')
 }
 function draw(){
 if(!current)return
 const i=+$('seek').value,row=current.rows[i],[t,x,q,v,b,w]=row
 put('tcode','T+ '+t.toFixed(3)+' s')
 const degrees=(t*current.p.f%1)*360
 put('phase',(current.p.drive?Math.floor(degrees)+'°  ·  ':'')+(b>0?'Stop compressed':Math.abs(v)<1e-6?'Shell at rest':v>0?'Forward slip':'Reverse slip'))
 $('phase').classList.toggle('contact',b>0)
 if(!view){
 $('shuttle').setAttribute('transform','translate('+q*18+' 0)')
 $('strokeNeedle').setAttribute('transform','translate('+q*18+' 0)')
 $('coil').setAttribute('transform','translate(-154 0) scale('+Math.max(.04,(109+q*18)/108)+' 1)')
 $('stopLight').setAttribute('stroke',b>0?'#ffba61':'#aeb3b9')
 const shift=-(x*18%54)
 $('sleeves').setAttribute('transform','translate('+shift+' 0)')
 cuffs.forEach((el,j)=>{
 const amp=current.p.load/60*wave(t,x+((j-10)*54+shift)/18,current.p.rate)**3
 el.setAttribute('transform','translate('+(j-10)*54+' 0) scale(1 '+(1-.28*amp)+')')
 })
 }else rig.paint(row,current.p,['','orbit','parts','bore'][view])
 $('metrics').innerHTML=[['Shell',x.toFixed(2)+' mm'],['Stroke',q.toFixed(2)+' mm'],['Stop',b.toFixed(1)+' mN'],['Wall',w.toFixed(1)+' mN']].map(([k,z])=>'<span><em>'+k+'</em>'+z+'</span>').join('')
 paint(series,{...options,time:t,seek})
 }
 function camera(n){
 if(n&&!rig)try{rig=createCamera($('perspective'))}catch{put('job','WebGL unavailable. The section view remains interactive.');n=0}
 view=n
 $('diagram').hidden=!!n;$('perspective').hidden=!n
 all('[data-view]').forEach(b=>b.setAttribute('aria-pressed',+b.dataset.view===n))
 put('viewTitle',['Longitudinal section','Orbit · drag to rotate','Exploded assembly','Axial camera · virtual'][n])
 draw();if(n)rig.reset()
 }
 all('[data-view]').forEach(b=>b.onclick=()=>camera(+b.dataset.view))
 function step(now){
 if(!playing)return
 const raw=startSample+(now-startTime)*.5*+$('tempo').value
 const n=cycle?cycle.a+((raw-cycle.a)%cycle.length):Math.min(1000,raw)
 $('seek').value=Math.round(n);draw()
 if(n>=1000)stop();else frame=requestAnimationFrame(step)
 }
 function play(){
 if(!current)return
 if(playing)return stop()
 startSample=+$('seek').value%1000;startTime=performance.now();playing=true;put('toggleRun','Pause')
 frame=requestAnimationFrame(step)
 }
 $('toggleRun').onclick=play
 $('tempo').onchange=()=>{if(playing){stop();play()}}
 $('seek').oninput=()=>{stop();release();draw()}
 $('cycle').onclick=()=>{
 if(!current)return
 stop()
 if(cycle){release();return}
 oldTempo=$('tempo').value
 const length=Math.round(500/current.p.f)
 const a=Math.max(0,Math.min(1000-length,+$('seek').value-Math.floor(length/2)))
 cycle={a,length};$('seek').value=a;$('tempo').value='.05'
 $('cycle').setAttribute('aria-pressed','true');put('cycle','Exit loop');play()
 }
 function jump(sign){
 if(!events.length)return
 const i=+$('seek').value
 const n=sign>0?events.find(n=>n>i)??events[0]:events.findLast(n=>n<i)??events.at(-1)
 seek(n/1000)
 }
 $('nextPeak').onclick=()=>jump(1);$('backPeak').onclick=()=>jump(-1)
 function choose(n){
 stop();release();$('exportMcap').disabled=false;pick=n;current=trials[n];events=contacts(current.rows)
 $('backPeak').disabled=$('nextPeak').disabled=!events.length
 put('count',events.length+' contact spans')
 if(page===0){
 const show=(col,title)=>{
 series=[{data:current.rows.map(r=>[r[0],r[col]])}]
 options={unit:title,events:events.map(i=>i/500)}
 for(const b of $('trialPicker').children)b.setAttribute('aria-pressed',+b.dataset.col===col)
 draw()
 }
 $('trialPicker').replaceChildren(...[['Stroke',2,'mm'],['Travel',1,'mm'],['Stop force',4,'mN'],['Velocity',3,'mm/s']].map(([k,col,unit])=>{
 const b=btn(k,()=>show(col,unit));b.dataset.col=col;return b
 }))
 show(2,'mm')
 put('finding','Mean shell speed '+current.speed.toFixed(2)+' mm/s. Ticks mark the largest sampled force in each contact span. Select a point on the trace to inspect that instant.')
 }else{
 panel.select(n)
 series=[{data:trials[n===0?1:0].rows,dashed:true},{data:current.rows}]
 options={unit:'mm'}
 const diff=interaction(trials)
 put('finding','Solid · '+states[n]+'. Dashed · '+states[n===0?1:0]+'. Interaction '+diff.toFixed(2)+' mm/s (both − drive only − wall only + neither). A nonzero result means the two effects do not simply add in this model.')
 draw()
 }
 note={settings:trials[0].p,speeds:trials.map(r=>r.speed),arm:n,selected:states[n],contactSpans:events.length}
 if(page)note.interaction=interaction(trials)
 offerEvidence('finding', 'Simulated · '+$('finding').textContent+' '+location.origin+address(page,{...trials[0].p,arm:n}))
 }
 function solve(){
 stop();worker?.terminate();const rev=++request
 const config={...p};controls();panel?.pending()
 put('job','Solving from rest…')
 worker=new Worker('/atlas-lab-worker.js',{type:'module'})
 worker.onmessage=({data})=>{
 if(rev!==request)return
 worker.terminate()
 if(data.error){put('job',data.error);panel?.pending('Solver error. Edit settings to retry.');return}
 trials=data.trials;store('ex-rig',config);$('seek').value=0
 panel?.update(trials)
 const selected=+url.searchParams.get('arm')
 choose(trials[selected]?selected:0);url.searchParams.delete('arm')
 put('job','2 s from rest · 500 samples/s · simulated')
 if(!matchMedia('(prefers-reduced-motion: reduce)').matches)play()
 }
 worker.onerror=()=>{put('job','Could not run the solver. Reload to retry.');panel?.pending('Solver unavailable. Reload to retry.')}
 worker.postMessage({mode:page?'transit':'mechanism',p:config})
 }
 fields.forEach(c=>c.oninput=()=>{
 const k=c.dataset.k;p[k]=+c.value*(k==='rate'?Math.sign(p.rate):1)
 worker?.terminate();request++;controls();stop();panel?.pending('Settings changed. Run again to update results.');put('job','Inputs changed. Run to replace the previous trial.')
 })
 $('rerun').onclick=solve
 $('factory').onclick=()=>{p={...initial};solve()}
 if(page)$('reverse').onclick=()=>{p.rate=-p.rate;solve()}
 $('exportMcap').onclick=()=>{
 if(!current)return
 const labels=['combined','drive_only','wall_only','idle']
 exportLog($('exportMcap'),trials.map((r,i)=>({topic:labels[i],fields:['time_s','shell_mm','stroke_mm','velocity_mm_s','stop_mN','wall_mN'],rows:r.rows})),{source:'Simulation, 500 Hz',settings:JSON.stringify(trials.map(t=>t.p))})
 }
 $('exportCsv').onclick=()=>{
 if(!current)return
 save('simulated-capsule.csv','time_s,shell_mm,stroke_mm,velocity_mm_s,stop_mN,wall_mN\n'+current.rows.map(r=>r.join(',')).join('\n'))
 }
 if(!page)$('sweepBtn').onclick=()=>{
 if(gridWorker){gridWorker.terminate();gridWorker=null;put('sweepBtn','Run 30 trials');put('best','Scan stopped. Only completed trials are available.');return}
 gridP={...p}
 const matrix=$('matrix'),grid=mapGrid(),cells=[]
 matrix.replaceChildren()
 function label(s){const d=document.createElement('span');d.textContent=s;matrix.append(d)}
 label('μ / Hz');grid.slice(0,6).forEach(g=>label(g.f))
 grid.forEach(({mu,f},i)=>{
 if(i%6===0)label(mu)
 const b=btn('–',()=>{p={...gridP,f,mu};solve();$('visual').scrollIntoView()});b.className='cell';b.disabled=true
 matrix.append(b);cells.push(b)
 })
 let n=0,best
 put('sweepBtn','Stop scan');put('best','Calculating…')
 gridWorker=new Worker('/atlas-lab-worker.js',{type:'module'})
 gridWorker.onmessage=({data})=>{
 if(data.point){
 const r=data.point,b=cells[n++];b.textContent=r.speed.toFixed(1);b.disabled=false
 b.title=r.f+' Hz · μ '+r.mu+' · '+r.speed.toFixed(3)+' mm/s'
 b.style.background='rgba(95,166,210,'+Math.min(.6,Math.abs(r.speed)/38)+')'
 if(!best||best.speed<r.speed)best=r
 put('best',n+' / 30 · Fastest sampled '+best.speed.toFixed(2)+' mm/s at '+best.f+' Hz, μ '+best.mu+'. Selecting a cell restores the scan inputs.')
 }else{gridWorker.terminate();gridWorker=null;put('sweepBtn','Run 30 trials');if(data.error)put('best',data.error)}
 }
 gridWorker.postMessage({mode:'map',p:gridP})
 }
 go=()=>{if(!current)return;if(page)choose(2);else{camera(0);jump(1);if(events.length)$('cycle').click()}}
 resize=draw;solve()
}
function diagnosis(){
 const panel=$('scope')
 panel.innerHTML='<small>Tracker · synthetic position</small><div id="faultChart"></div><p id="auxResult"></p><p id="driveResult"></p>'
 const plot=chart($('faultChart'),'Tracker and independent sensor')
 let challenge,aux=false,drive=false,answer=null,total=0,correct=0
 const paint=()=>{
 if(!challenge)return
 const lines=[{data:challenge.rows}]
 if(aux)lines.push({data:challenge.rows.map(r=>[r[0],r[2]]),signal:true,dashed:true})
 plot(lines)
 put('auxResult',aux?'Blue dashes · ideal second sensor. Maximum disagreement '+challenge.disagreement.toFixed(2)+' mm.':'Second sensor hidden.')
 put('driveResult',drive?'Drive command '+(challenge.id===1?'0':'65')+' mN · 20 Hz. Wall traction off.':'Drive command hidden.')
 }
 function start(){
 $('recordEvidence')?.remove()
 const id=challenge?(challenge.id+1+Math.floor(Math.random()*3))%4:Math.floor(Math.random()*4)
 const worker=new Worker('/atlas-lab-worker.js',{type:'module'})
 aux=drive=false;answer=null;note=null
 put('verdict','Preparing case…');put('guess','')
 $('again').disabled=true
 worker.onmessage=({data})=>{
 worker.terminate();$('again').disabled=false
 if(data.error){put('verdict',data.error);return}
 challenge=mystery(data.trials[1],data.trials[3],id)
 put('caseId','Trial '+(total+1)+' · '+correct+' / '+total+' correct')
 put('verdict','Choose the most likely cause.')
 faults.forEach((name,j)=>$('guess').append(btn(name,()=>{
 if(answer!=null)return
 answer=j;total++;if(j===id)correct++
 note={case:faults[id],choice:name,usedIndependentSensor:aux,checkedDrive:drive,correct:j===id}
 offerEvidence('verdict','Simulated fault · '+note.case+' · selected '+name+' · second sensor viewed '+aux+' · command checked '+drive)
 aux=drive=true;paint()
 put('caseId',correct+' / '+total+' correct')
 put('verdict',(j===id?'Correct. ':'Result · '+faults[id]+'. ')+[
 'The tracker held one value from 0.62 to 1.31 s while the second sensor moved.',
 'Both traces stayed at rest. The simulated drive was off.',
 'Tracker readings were multiplied by 1.25. Recheck the ruler calibration.',
 'The readings agree and the drive stayed on. No fault was added.'
 ][id])
 for(const b of $('guess').children)b.disabled=true
 })))
 paint()
 }
 worker.onerror=()=>{put('verdict','Solver unavailable. Retry.');$('again').disabled=false}
 worker.postMessage({mode:'transit',p:{...initial,load:0}})
 }
 $('aux').onclick=()=>{aux=true;paint()}
 $('command').onclick=()=>{drive=true;paint()}
 $('again').onclick=start
 go=()=>{aux=drive=true;paint()};resize=paint;start()
}
function sense(){
 $('scatter').innerHTML='<small>Predicted vs true stiffness · N/m</small><div id="cloud"></div><p>Blue points are held-out predictions. The dashed diagonal is exact agreement.</p>'
 const plot=chart($('cloud'),'Predicted spring stiffness against simulated ground truth')
 function fit(){
 const data=inference($('trainOn').value,$('testOn').value,$('outside').value==='out')
 const m=data.beyond?125:75
 plot([{data:[[0,0],[m,m]],dashed:true},{data:data.rows.map(r=>[r.k,r.prediction]),dots:true,signal:true}],{max:m,axis:'',unit:'ŷ'})
 $('inference').innerHTML='<div class="score">R² '+data.r2.toFixed(3)+'</div><div>RMSE '+data.rmse.toFixed(2)+' N/m</div><p>'+data.trainingSize+' training · 8 test samples. '+(data.r2<0?'Predicting the test mean would give lower squared error.':'Check performance after a change in contact.')+'</p>'
 $('residuals').innerHTML='<div class="flex"><h2>Prediction errors</h2><button id="features">Export features</button></div>'+data.rows.map(r=>'<div class="result"><span>True '+r.k.toFixed(2)+'</span><span>Predicted '+r.prediction.toFixed(2)+'</span><span>Δ '+(r.prediction-r.k).toFixed(2)+' N/m</span></div>').join('')
 $('features').onclick=()=>save('synthetic-stiffness.json',JSON.stringify(data,null,2))
 offerEvidence('inference','Synthetic spring regression · '+data.train+' → '+data.test+' · '+(data.beyond?'extrapolation':'in range')+' · R² '+data.r2.toFixed(4)+' · RMSE '+data.rmse.toFixed(3)+' N/m')
 note={training:data.train,testing:data.test,extrapolation:data.beyond,r2:data.r2,rmse:data.rmse}
 }
 $('trainOn').onchange=$('testOn').onchange=$('outside').onchange=fit
 $('matchPlant').onclick=()=>{$('trainOn').value=$('testOn').value;fit()}
 go=()=>{$('trainOn').value='reference';$('testOn').value='impact';$('outside').value='in';fit()}
 resize=fit;fit()
}
let historyRows=load('ex-observations',[])
if(!Array.isArray(historyRows))historyRows=[]
function historyView(){
 $('history').replaceChildren()
 historyRows.forEach((r,i)=>{
 const d=document.createElement('div');d.className='result'
 d.textContent=r.at+' · '+titles[r.page]+' · '+JSON.stringify(r.data)
 if(r.page<2)d.append(btn('Replay',()=>location.assign(address(r.page,{...settings(r.data.settings),arm:r.data.arm??0}))))
 d.append(btn('Delete',()=>{historyRows.splice(i,1);store('ex-observations',historyRows);historyView()}))
 $('history').append(d)
 })
 put('notes',historyRows.length+' saved')
}
$('pin').onclick=()=>{
 if(page===4)note=kitNote();if(!note)return put('notes','Complete a trial first.')
 historyRows.unshift({at:new Date().toISOString(),page,data:note})
 historyRows.length=Math.min(historyRows.length,100)
 historyView();if(!store('ex-observations',historyRows))put('notes','Session only · export to keep')
}
$('report').onclick=()=>{
 if(page===4)note=kitNote()
 const entries=historyRows.length?historyRows:note?[{at:new Date().toISOString(),page,data:note}]:[]
 if(!entries.length)return put('notes','Complete a trial first.')
 save('capsule-notebook.md',['# MicroMotion · Capsule studies','Independent educational exercises. Simulation and user-supplied traces are unvalidated.','Speeds in mm/s, ordered both, drive only, wall only, neither. Contact spans sampled at 500 Hz. Stiffness RMSE in N/m.',
 ...entries.map(r=>'## '+titles[r.page]+' · '+r.at+'\n\n'+JSON.stringify(r.data,null,2)+'\n\n'+location.origin+address(r.page,{...r.data.settings,arm:r.data.arm??0}))].join('\n\n'))
}
historyView()
