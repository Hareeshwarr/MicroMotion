import {config,simulate,tune,csv,start,end,faults,limits,duration} from './servo-core.js'
const $=id=>document.getElementById(id)
const n=(x,d=4)=>String(Number(x.toPrecision(d)))
const names={target:'Step · mm',lag:'Sensor lag · ms',kp:'Kp',ki:'Ki',kd:'Kd',input0:'Mass · g',input1:'Spring · N/m',input2:'Damping ratio',input4:'Drive limit · mN'}
const inputs=(s,k,[lo,hi]=limits[k])=>`<label class="control15">${names[k]}<input type="number" name="${k}" value="${s[k]}" min="${lo}" max="${hi}" step="any" required></label>`
const row=(t,a,b)=>`<div class="svRow"><span>${t}</span><output>${a}</output><output>${b}</output></div>`
const pos=(i,w)=>60+(w-79)*i/(duration-1)
function scope(s,a,b,show,w){
 const toX=i=>pos(i,w)
 const bound=1.12*Math.max(a.peak,b.peak,s.target,...b.rows.map(t=>show?Math.abs(t.y):0))
 const y1=v=>114-96*v/bound,y2=v=>274-46*v/s.input4
 const line=(data,key,y,cls)=>`<path d="${data.map((r,i)=>(i?'L':'M')+toX(i).toFixed(2)+' '+y(r[key]).toFixed(2)).join('')}" class="svTrace ${cls}"/>`
 const axis=(p,y)=>[-p,0,p].map(v=>`<path d="M60 ${y(v)}H${w-19}" stroke="var(--border)"/><text x="55" y="${y(v)+5}" text-anchor="end">${n(v,2)}</text>`).join('')
 return `<svg viewBox="0 0 ${w} 357" role="img" aria-label="Shuttle position and applied force across one second. The shaded interval marks the disturbance.">
 ${s.fault==='none'?'':`<rect x="${toX(start)}" y="18" width="${toX(end)-toX(start)}" height="302" fill="var(--g2)" opacity=".09"/>`}
 ${axis(bound,y1)+axis(s.input4,y2)}
 ${[0,200,400,600,800,999].map(i=>`<path d="M${toX(i)} 18V320" stroke="var(--border)"/><text x="${toX(i)}" y="344" text-anchor="middle">${i===999?'1 s':(i/1000).toFixed(1)}</text>`).join('')}
 ${line(a.rows,'ref',y1,'svRef')+line(a.rows,'x',y1,'svA')+line(b.rows,'x',y1,'svB')+line(a.rows,'applied',y2,'svA')+line(b.rows,'applied',y2,'svB')}
 ${show?line(b.rows,'y',y1,'svSensor'):''}
 <g id="svMark"><path d="M0 16V320" stroke="var(--g2)" stroke-dasharray="3 3"/><circle r="4" fill="var(--ice)"/><circle r="4" fill="var(--ice)"/></g></svg>`
}
export function servoPage({root,download,save,go}){
 let s=config(new URLSearchParams(location.search)),a,b,g,selection=455,raf,disposed=false,width=640
 root.innerHTML=`<div class="catalog12 studio14 lab15 sv18">
 <div class="title12"><h1>Shuttle control</h1><div class="tools15"><a id="svRobust" class="button">Fault testing</a><button id="svExport">Export CSV</button><button class="primary" id="svSave">Save trial</button></div></div>
 <div class="grid15"><div class="left15">
 <section class="panel12"><div class="line12"><h2>Position (mm) &amp; drive (mN)</h2><span>Simulated · 1 kHz</span></div>
 <div class="svKey"><span>Target</span><span>Manual</span><span>Tuned</span><label><input type="checkbox" id="svShow"> Tuned sensor</label></div>
 <div id="svScope"></div>
 <div class="svBar"><button id="svPlay">Play</button><input type="range" aria-label="Sample time in milliseconds" min="0" max="999" value="${selection}" id="svTime"><output id="svClock"></output></div>
 <div id="svValues"></div>
 <label class="control15">Test fault<select id="svFault">${Object.entries(faults).map(([k,t])=>`<option value="${k}">${t}</option>`).join('')}</select></label>
 <p id="svCaption"></p></section>
 <section class="panel12"><div class="line12"><h2>Tracking error</h2><span>RMSE · mm</span></div><div id="svStress"></div><p id="svNote" role="status"></p></section>
 <details class="model12"><summary>Controller and test protocol</summary><p>Free capsule shuttle with a fixed shell, linear suspension and no bumper. The bidirectional actuator holds force constant for each 1 ms step. The solver integrates the damped spring exactly over each step. The controller replaces the builder’s sinusoidal drive.</p>
 <p>The target steps from zero to the requested position at 80 ms, reverses to half its magnitude at 450 ms and returns to zero at 800 ms. The trace shows the last sample at 999 ms. Playback runs at one quarter speed.</p>
 <p>Parallel PID with conditional integration under saturation, first-order sensor lag and filtered derivative on measurement (weight 0.35). Kp uses mN/mm, Ki uses mN/(mm·s) and Kd uses mN·s/mm.</p>
 <p>The tuner averages scores for two fault-free runs with ±10% mass. It minimises position RMSE divided by step size plus 0.025 times normalised RMS drive and 0.05 times the clipped fraction. The gain grid scales with stiffness k and angular frequency ω. Kp/k uses 0.15, 0.4, 0.8, 1.5, 2.5 and 4. Ki/(kω) uses 0, 0.05, 0.15, 0.35, 0.7 and 1.2. Kdω/k uses 0.1, 0.4, 0.8, 1.2, 1.8 and 2.5. Values outside the input limits are omitted.</p>
 <p>All comparisons use nominal mass. RMSE uses true position, including transitions. Reusing the same step sequence limits generalisation. Simulation only. There is no device output or stability guarantee.</p></details>
 </div><div class="right15">
 <section class="panel12"><form id="svForm"><h2>Position controller</h2>
 ${['target','lag','kp','ki','kd'].map(k=>inputs(s,k)).join('')}
 <details><summary>Shuttle mechanics</summary>${inputs(s,'input0',[.5,5])+inputs(s,'input1',[10,100])+inputs(s,'input2',[.02,1])+inputs(s,'input4',[1,25])}</details>
 <div class="tools15"><button class="primary" id="svTune">Tune PID</button><button id="svReset" type="button">Reset</button></div><p id="svInfo" role="status"></p></form></section>
 <section class="panel12"><h2>Controller comparison</h2><div id="svReport"></div><button id="svAdopt">Apply tuned gains</button></section>
 <div class="refs12"><a id="svEdit">Edit capsule</a><a href="/impact">Test contact</a></div></div></div></div>`
 $('svFault').value=s.fault
 function seek(i){
  selection=i
  $('svTime').value=i
  $('svClock').textContent=i+' ms'
  const r=b.rows[i],mark=$('svMark')
  mark.setAttribute('transform','translate('+pos(i,width)+' 0)')
  const bound=1.12*Math.max(a.peak,b.peak,s.target,$('svShow').checked?b.sensorPeak:0)
  const dots=mark.querySelectorAll('circle')
  dots[0].setAttribute('cy',114-96*r.x/bound)
  dots[1].setAttribute('cy',274-46*r.applied/s.input4)
  $('svValues').innerHTML=[['Target',r.ref],['Tuned',r.x],['Sensor',r.y],['Drive',r.applied]].map(([k,v],j)=>`<div>${k}<output>${n(v)} ${j===3?'mN':'mm'}</output></div>`).join('')
 }
 function pause(){
  cancelAnimationFrame(raf);raf=null
  if(!disposed)$('svPlay').textContent='Play'
 }
 $('svPlay').onclick=()=>{
  if(raf)return pause()
  $('svPlay').textContent='Pause'
  const begin=performance.now()-(selection===999?0:selection*4)
  function tick(now){
   if(disposed)return
   seek(Math.max(0,Math.min(999,Math.floor((now-begin)/4))))
   if(selection===999)pause()
   else raf=requestAnimationFrame(tick)
  }
  raf=requestAnimationFrame(tick)
 }
 $('svTime').oninput=e=>{pause();seek(+e.target.value)}
 $('svScope').onpointerdown=e=>{
  const box=$('svScope').getBoundingClientRect()
  pause();seek(Math.round(Math.min(1,Math.max(0,((e.clientX-box.left)/box.width*width-60)/(width-79)))*999))
 }
 function graph(){
  width=Math.max(330,Math.min(760,$('svScope').clientWidth||640))
  $('svScope').style.aspectRatio=width+'/357'
  $('svScope').innerHTML=scope(s,a,b,$('svShow').checked,width);seek(selection)
 }
 $('svShow').onchange=graph
 function run(){
  pause()
  a=simulate(s);b=simulate(s,g)
  b.sensorPeak=Math.max(...b.rows.map(r=>Math.abs(r.y)))
  graph()
  const effect={none:'Fault-free comparison.',freeze:'The sensor holds its last reading.',drop:'Available drive falls to 35% of the clipped command.',bias:'The sensor reads 0.05 mm high.',load:'An external force of −'+n(.3*s.input4)+' mN acts on the shuttle.'}
  $('svCaption').textContent=(s.fault==='none'?'':'420–580 ms · ')+effect[s.fault]
  const outcomes=Object.keys(faults).map(fault=>{
   const p={...s,fault}
   return [fault,simulate(p,p,1,false).rms,simulate(p,g,1,false).rms]
  })
  $('svStress').innerHTML=row('Scenario','Manual','Tuned')+outcomes.map(([key,x,y])=>`<button class="svRow" aria-pressed="${s.fault===key}" data-f="${key}"><span>${faults[key]}</span><span>${n(x)}</span><span>${n(y)}</span></button>`).join('')
  $('svStress').querySelectorAll('button').forEach(el=>el.onclick=()=>{changeFault(el.dataset.f);$('svStress').querySelector('button[aria-pressed=true]').focus({preventScroll:true})})
  const worse=outcomes.filter(([,x,y])=>y>x).map(([key])=>faults[key].toLowerCase())
  $('svNote').textContent=worse.length?'Tuned gains increase error for '+worse.join(', ')+'.':'Tuned gains match or reduce error across these five model tests.'
  $('svReport').innerHTML=row('Metric','Manual','Tuned')+['kp','ki','kd'].map(k=>row(names[k],n(s[k],6),n(g[k],6))).join('')+row('RMSE · mm',n(a.rms),n(b.rms))+row('Peak |x| · mm',n(a.peak),n(b.peak))+row('RMS · mN',n(a.drive),n(b.drive))+row('Clipped',n(a.saturation*100)+'%',n(b.saturation*100)+'%')
  $('svRobust').href='/resilience?'+new URLSearchParams(s)
  $('svEdit').href='/builder?'+new URLSearchParams({...s,robot:'capsule'})
  $('svInfo').textContent=g.tested+' gain sets · '+(g.tested*2)+' simulations.'+(s.target*s.input1>s.input4?' The drive cannot hold the full step.':'')
  $('svAdopt').disabled=['kp','ki','kd'].every(k=>g[k]===s[k])
  $('svExport').disabled=$('svSave').disabled=false
 }
 function changeFault(fault){
  $('svFault').value=fault;s.fault=fault
  const draft=$('svSave').disabled
  run();if(draft)pending()
 }
 $('svFault').onchange=e=>changeFault(e.target.value)
 function pending(){
  $('svInfo').textContent='Tune PID to apply your edits.'
  $('svSave').disabled=$('svExport').disabled=$('svAdopt').disabled=true
 }
 const form=$('svForm')
 form.oninput=pending
 form.onsubmit=e=>{
  e.preventDefault()
  const q=new URLSearchParams(s)
  for(const el of form.querySelectorAll('input'))q.set(el.name,el.value)
  s=config(q);g=tune(s);run()
 }
 $('svAdopt').onclick=()=>{
  for(const k of ['kp','ki','kd'])form.querySelector('input[name='+k+']').value=s[k]=g[k]
  run()
 }
 $('svReset').onclick=()=>{s=config();for(const el of form.querySelectorAll('input'))el.value=s[el.name];$('svFault').value=s.fault;g=tune(s);run()}
 $('svExport').onclick=()=>download('capsule-servo-'+s.fault+'.csv',csv(a,b),'text/csv')
 $('svSave').onclick=()=>save('snapshot','Shuttle control · '+faults[s.fault],{module:'DesignBench',state:{
  settings:{lab:'servo',robot:'capsule',...s},source:'Simulated shuttle · PID',scope:'1 kHz position loop. Linear free shuttle. No hardware validation.',
  results:{manual_rmse_mm:a.rms,tuned_rmse_mm:b.rms,gains:g},
  table:[['Time (ms)','Reference (mm)','Manual (mm)','Tuned (mm)','Tuned drive (mN)'],...b.rows.filter(t=>t.i%10===0).map(t=>[t.i,t.ref,a.rows[t.i].x,t.x,t.applied])]
 }},'Sampled at 10 ms for this report. Reopen for the full millisecond trace.')
 g=tune(s);run()
 const observer=typeof ResizeObserver==='function'?new ResizeObserver(()=>{
  if(!disposed&&width!==Math.max(330,Math.min(760,$('svScope').clientWidth||640)))graph()
 }):null
 observer?.observe($('svScope'))
 return ()=>{disposed=true;observer?.disconnect();pause()}
}
