import {kinds,reference,settings,compare,pairedData,identifyCSV,auditCSV,traceCSV,sweepCSV} from './resilience-core.js'
import seeds from '../public/control-seeds.csv'
const $=k=>document.getElementById('rt'+k)
const fmt=(x,n=4)=>String(+x.toPrecision(n))
const id=i=>String(i+1).padStart(3,'0')
const row=(label,a,b)=>`<div class="rt-row"><span>${label}</span><output>${a}</output><output>${b}</output></div>`
const field=(label,k,x,min,max,step='any')=>`<label class="control15">${label}<input name="${k}" type="number" min="${min}" max="${max}" value="${x}" required step="${step}"></label>`
const path=(rows,x,y,key)=>rows.map((p,i)=>(i?'L':'M')+x(i).toFixed(2)+' '+y(p[key]).toFixed(2)).join('')
const bound=(rows,k)=>rows.reduce((a,t)=>Math.max(a,Math.abs(t[k])),0)
function scope(tr,event,mode,width){
 const {a,b,raw}=tr,w=width-69,x=i=>53+w*i/999
 const lines=mode==='drive'?[[a,'applied','base'],[b,'applied','blue']]:mode==='sensor'?[[b,'x','ref'],[b,'sensor','base'],[b,'y','blue']]:[[a,'ref','ref'],[a,'x','base'],[b,'x','blue'],...(mode==='gains'?[[raw,'x','gold']]:[])]
 const h=Math.max(.001,...lines.map(([set,k])=>bound(set.rows,k))),y=v=>117-89*v/h
 const tickCount=width>500?5:4
 const ticks=Array.from({length:tickCount+1},(_,i)=>i/tickCount)
 const grid=[-h,-h/2,0,h/2,h].map(v=>`<path d="M53 ${y(v)}H${w+53}"/><text x="47" y="${y(v)+4}" text-anchor="end">${fmt(v,2)}</text>`).join('')
 const events=event.fault==='none'?'':`<rect x="${x(event.start)}" width="${x(event.end)-x(event.start)}" y="10" height="207" fill="var(--g2)" opacity=".085"/>`
 const on=b.rows.map((r,i)=>r.recovering?`M${x(i)} 217v4`:'').join('')
 return `<svg viewBox="0 0 ${width} 248" role="img" aria-label="Time series across one second. The shaded window is the simulated disturbance.">
 <g class="rt-grid">${grid}${ticks.map(t=>`<path d="M${x(999*t)} 10V217"/><text x="${x(999*t)}" y="240" text-anchor="middle">${t===1?'1 s':t}</text>`).join('')}</g>${events}
 ${lines.map(([set,k,c])=>`<path class="rt-series ${c}" d="${path(set.rows,x,y,k)}"/>`).join('')}
 <path d="${on}" stroke="var(--ice)" stroke-width="1.9"/>
 <g id="rtcursor"><path d="M0 10V219" stroke="var(--g2)" stroke-dasharray="2 4"/>${lines.map(([set,k,c],i)=>`<circle class="${c}" data-dot="${i}" r="3.5"/>`).join('')}</g>
 </svg>`
}
function mechanism(){
 // Schematic section. The reference marker and both shuttles use one display scale.
 const coil=(x,n)=>Array.from({length:n},(_,i)=>`<rect x="${x+i*6}" y="-18" width="5" height="36" rx="2.5" fill="url(#rtMetal)" opacity=".74"/>`).join('')
 const marks=Array.from({length:45},(_,i)=>`M${70+10*i} 81v${i%5===2?7:3}`).join('')
 return `<svg viewBox="0 0 580 170" role="img" aria-label="Schematic cross-sections of nominal and robust capsule shuttles. Motion exaggerated.">
 <defs>
 <linearGradient id="rtMetal" x1="0" x2="0" y1="0" y2="1"><stop stop-color="#777e85"/><stop offset=".19" stop-color="#edeff1"/><stop offset=".39" stop-color="#b4b8bc"/><stop offset=".57" stop-color="#6b7076"/><stop offset=".87" stop-color="#35393e"/><stop offset="1" stop-color="#93989f"/></linearGradient>
 <linearGradient id="rtSleeve" x1="0" x2="0" y1="0" y2="1"><stop stop-color="#b9bec4"/><stop offset=".12" stop-color="#595e65"/><stop offset=".24" stop-color="#16181b"/><stop offset=".7" stop-color="#2b2d31"/><stop offset=".93" stop-color="#65696e"/><stop offset="1" stop-color="#c3c4c8"/></linearGradient>
 </defs>
 <path d="${marks}" stroke="var(--g3)" stroke-width="1"/>
 ${[43,127].map((y,j)=>`<g transform="translate(0 ${y})">
 <rect x="58" y="-29" width="464" height="58" rx="29" fill="url(#rtSleeve)" stroke="#878a90"/>
 <rect x="70" y="-22" width="440" height="44" rx="22" fill="#090a0c"/>
 <rect x="73" y="-4" width="434" height="8" fill="url(#rtMetal)"/>
 ${coil(105,7)}${coil(434,7)}
 <path d="M97 -21V21M483 -21V21M151 -21V21M429 -21V21" stroke="url(#rtMetal)" stroke-width="6"/>
 <g id="rtbody${j}"><rect x="-36" y="-17" width="72" height="34" rx="4" fill="url(#rtMetal)" stroke="#b5b6b9" stroke-width=".8"/>
 <path d="M-26 -17V17M26 -17V17M-21 -17V17M21 -17V17" stroke="#26282c" stroke-width="2"/>
 <rect x="-3" y="-18" width="6" height="36" fill="${j?'var(--ice)':'#fbfbfb'}"/></g>
 <path id="rttarget${j}" d="M-6 -36h12l-6 8zM0 -28V28" fill="var(--g1)" stroke="var(--g1)" stroke-dasharray="3 3"/>
 <text x="20" y="6" fill="${j?'var(--ice)':'var(--g2)'}" font-size="18">${j?'B':'A'}</text></g>`).join('')}
 </svg>`
}
export function resiliencePage({root,download,save,go,toast}){
 const q=new URLSearchParams(location.search),s=settings(q)
 let worker,disposed=false,result,event,tr,width=600,clock=505,frame,mode='position'
 const alarms=()=>s.fallback?(s.resolution&&s.guard?'Motion check enabled':'Repeated reading check'):'Fallback disabled'
 const fromQ=key=>/^\d+$/.test(q.get(key)||'')?Number(q.get(key)):-1
 let selected=fromQ('trial')
 if(selected>191)selected=-1
 const config=()=>({lab:'resilience',...s,fault:event?.fault||s.fault,...(selected>=0?{trial:selected}:{}),cursor:clock})
 const sync=()=>history.replaceState({},'','/resilience?'+new URLSearchParams(config()))
 root.innerHTML=`<div class="catalog12 studio14 lab15 rt19">
 <div class="title12"><h1>Fault testing</h1><div class="actions12"><a href="/servo?${new URLSearchParams(s)}" class="button">Shuttle control</a><button id="rtsave" disabled>Save trial</button></div></div>
 <div class="grid15"><div class="left15">
 <section class="panel12" id="rtstage">
 <div class="rt-head"><div><h2>Shuttle replay</h2><span id="rtcase">Simulated · 1 kHz</span></div>
 <select id="rtfault" aria-label="Reference disturbance" disabled>${Object.entries(kinds).map(([k,v])=>`<option value="${k}">${v}</option>`).join('')}</select></div>
 <div id="rtread"></div>
 <div id="rtdevice"></div>
 <div class="rt-label"><span>Position · mm</span><span>Motion exaggerated</span></div>
 <div class="rt-head" id="rtviews"><select id="rtview" aria-label="Plot quantity" disabled><option value="position">Position · mm</option><option value="sensor">Sensor · mm</option><option value="drive">Drive · mN</option><option value="gains">Fallback effect · mm</option></select><div id="rtkey"></div></div>
 <div id="rtplot"></div>
 <div class="rt-bar"><button id="rtplay" disabled>Play</button><input aria-label="Time in ms" type="range" id="rttime" min="0" max="999" value="505" step="1" disabled><output id="rtclock">505 ms</output></div>
 <div id="rtstatus" role="status">Tuning controller…</div></section>
 <section id="rtresults" class="panel12" hidden>
 <div class="rt-head"><h2>Unseen trials</h2><select aria-label="Choose a test case" id="rtorder"><option value="all">All cases</option><option value="bad">Regressions</option><option value="good">Improvements</option></select></div>
 <div id="rtstats"></div>
 <div id="rtalarms"></div><div id="rtmatrix"></div>
 <p>Each cell compares one pair. Blue marks lower error with B, amber marks higher error. Stronger colour means a larger change.</p>
 <label class="control15">Replay case<select id="rtcasepick"></select></label>
 <div id="rtdetails"></div>
 <div class="actions12"><button id="rtpaired" class="primary">Analyse pairs</button><button id="rtcsv">Trial CSV</button></div></section>
 <section id="rtsweep" class="panel12" hidden><div class="rt-head"><h2>Sensor resolution</h2><button id="rtsweepCsv">Export CSV</button></div>
 <p>Compare two freeze detectors on the same 192 cases with fixed gains. Each cell shows false alarms out of 128 and misses out of 64. Select a cell to replay the setting with fallback enabled.</p>
 <div id="rtsweepTable"></div><p id="rtsweepNote"></p>
 <details><summary>Reference study · 10 additional seeds</summary>
 <p>Default mechanics and 5 µm steps. We retrained each seed and replayed identical cases with both detectors. These reference results stay fixed when you change the controls.</p>
 ${row('Cases','Repeats','Motion check')}${row('False alarms','1,279 / 1,280','432 / 1,280')}${row('Missed freezes','23 / 640','95 / 640')}
 <p>The motion check cut false alarms but missed more freezes. It also increased average tracking error for each of these seeds.</p>
 <div class="actions12"><a class="button" href="/resilience?seed=16307&resolution=5&guard=1">Replay seed 16307</a><button id="rtseeds">Study CSV</button></div></details></section>
 <details class="model12"><summary>Model and test protocol</summary>
 <p>The shuttle moves inside a fixed shell with a linear spring, viscous damping and no contact. The solver uses the exact response to a constant force over each millisecond. A positive position step starts at 80 ms, reverses to half magnitude at 450 ms and returns to zero at 800 ms. A is tuned on clean operation. B is tuned on varied disturbances. The assembly is schematic. Compare the two strokes at a common magnification within a case.</p>
 <p>A uses the PID gains selected by Shuttle control for two clean masses. B searches the same gain grid over four training cases per single condition, including clean operation. It minimises a weighted average of mean loss and the worst five losses. Loss is position RMSE divided by step size plus 0.025 times normalised RMS drive and 0.05 times the fraction of clipped commands.</p>
 <p>When enabled, B counts identical readings and compares them with an independent model driven by its own commands. After six repeats and a discrepancy above 0.005 mm it feeds back the estimate until the reading changes. It has no access to true motion or fault labels. Quantisation, hidden loads and sensor noise can defeat this approach.</p>
 <p>Each of six groups has 32 held-out cases with new timings and magnitudes. Mass varies ±15%, stiffness ±10%, damping ±20% capped at critical damping and lag −1 to +2 ms floored at zero. Onsets span 285–514 ms. Durations span 70–245 ms. Load is ±15–45% of the drive limit, retained drive 15–60%, offset ±0.025–0.075 mm. Combined freezes and loads are excluded from training.</p>
 <p>For rounded signals, the optional motion check also requires the predicted sensor reading to move more than two increments or 5 µm, whichever is larger, since the reading last changed. Both the motion and discrepancy conditions must persist for 6 ms plus three nominal sensor time constants, rounded up. Continuous readings use the original detector.</p>
 <p>The detector counts a freeze as missed if it never switches during that interval. False alarms count cases without freezes where it switches at least once. Both policies train with continuous measurements. The test rounds to the nearest specified increment in µm after sensor lag and offset. A held sample stays constant. This model omits random sensor noise.</p>
 <p>Reference replays use the original 420–580 ms scenario and nominal mechanics. Error is root mean squared position error over the entire second. No hardware control or physical validation.</p></details>
 </div><div class="right15">
 <section class="panel12" id="rtscore"><h2>Tracking error</h2><div id="rtmetrics"></div></section>
 <form class="panel12" id="rtform"><div class="rt-head"><h2>Training</h2><a href="/resilience">Reset</a></div>
 ${field('Tail weight · %','risk',s.risk,0,100,1)}
 <label class="control15">Frozen sensor<select name="fallback"><option value="1" ${s.fallback?'selected':''}>Model fallback</option><option value="0" ${!s.fallback?'selected':''}>Keep reading</option></select></label>
 ${field('Random seed','seed',s.seed,0,4294967295,1)}

 ${field('Test resolution · µm','resolution',s.resolution,0,50,1)}
 <label class="control15">Detection rule<select name="guard"><option value="1" ${s.guard?'selected':''}>Motion check</option><option value="0" ${!s.guard?'selected':''}>Repeats only</option></select></label>
 <p>Zero uses continuous readings. Rounding applies only to replays and held-out tests.</p>
 <details><summary>Mechanics and sensor</summary>
 ${field('Mass · g','input0',s.input0,.5,5)}${field('Spring · N/m','input1',s.input1,10,100)}${field('Damping ratio','input2',s.input2,.02,1)}${field('Limit · mN','input4',s.input4,1,25)}
 ${field('Step · mm','target',s.target,.01,1)}${field('Lag · ms','lag',s.lag,0,25)}</details>
 <button type="submit" class="primary" id="rtrun">Tune and test</button><p id="rtpending"></p></form>
 <section id="rttools" class="panel12" hidden><h2>Replay data</h2>
 <div class="actions12"><button id="rtfit">Fit mechanics</button><button id="rttrace">Trace CSV</button><button id="rtreport">Lab report</button></div>
 <p>Fit mechanics uses B’s simulated net force and true displacement. This checks solver consistency. Import a measured trace in <a href="/identify">System identification</a> for a bench comparison.</p></section>
 </div></div></div>`
 $('fault').value=s.fault
 function pause(){cancelAnimationFrame(frame);frame=0;$('play').textContent='Play'}
 function seek(t){
  if(!tr)return
  clock=Math.min(999,Math.max(0,Math.round(t)))
  const x=53+(width-69)*clock/999
  const r=tr.b.rows[clock],a=tr.a.rows[clock]
  $('time').value=clock;$('clock').textContent=clock+' ms'
  $('cursor').setAttribute('transform','translate('+x+' 0)')
  const points=mode==='sensor'?[r.x,r.sensor,r.y]:mode==='drive'?[a.applied,r.applied]:[a.ref,a.x,r.x,tr.raw.rows[clock].x]
  const height=+$('plot').dataset.h
  $('cursor').querySelectorAll('circle').forEach((c,i)=>c.setAttribute('cy',117-89*points[i]/height))
  for(const [j,value] of [a.x,r.x].entries()){
   const scale=+$('device').dataset.scale
   $('body'+j).setAttribute('transform','translate('+(290+scale*value)+' 0)')
   $('target'+j).setAttribute('transform','translate('+(290+scale*r.ref)+' 0)')
   $('pos'+j).textContent=value.toFixed(4)
  }
  $('feedback').textContent=r.recovering?'Estimating':r.fault==='none'?'Tracking':kinds[r.fault]
 }
 function draw(){
  if(!tr)return
  const {a,b,raw}=tr
  const h=mode==='drive'?Math.max(bound(a.rows,'applied'),bound(b.rows,'applied')):mode==='sensor'?Math.max(b.peak,bound(b.rows,'sensor'),bound(b.rows,'y')):Math.max(s.target,a.peak,b.peak,mode==='gains'?raw.peak:0)
  $('plot').dataset.h=Math.max(.001,h)
  width=Math.max(316,Math.min(1000,$('plot').clientWidth||600))
  $('plot').innerHTML=scope(tr,event,mode,width)
  $('key').innerHTML=(mode==='sensor'?['True B','Reading','Feedback']:mode==='drive'?['','A','B']:['Target','A','B',mode==='gains'?'B without fallback':'']).map((title,i)=>title?`<span class="k${i}">${title}</span>`:'').join('')
  seek(clock)
 }
 function replay(d,t){
  pause();event=d;selected=d.id??-1
  tr=compare(s,result,d)
  const {a,b,raw}=tr
  $('case').textContent=(selected<0?'Reference':'Case '+id(selected))+' · '+(d.fault==='none'?'clean':d.start+'–'+d.end+' ms')
  $('fault').value=d.fault
  $('device').dataset.scale=96/Math.max(a.peak,b.peak,s.target)
  $('metrics').innerHTML=row('RMSE · mm','A','B')+row('This replay',fmt(a.rms),fmt(b.rms))+row('Mean · 192',fmt(result.total.nominal),fmt(result.total.robust))+row('95th percentile',fmt(result.total.p95a),fmt(result.total.p95b))+
   `<p>B without fallback in this replay · ${fmt(raw.rms)} mm</p><details><summary>PID gains</summary>${['kp','ki','kd'].map(key=>row(key.toUpperCase(),fmt(result.nominal[key]),fmt(result.best[key]))).join('')}<p>${result.tested} gain sets × 20 training cases. Kp in mN/mm, Ki in mN/(mm·s), Kd in mN·s/mm.</p></details>`
  $('status').textContent=(d.fault!=='none'?'Shaded interval · '+kinds[d.fault].toLowerCase()+'. ':'')+(b.alarm>=0?'B first switched to its model at '+b.alarm+' ms. Blue marks show '+b.predicted+' ms on fallback.':s.fallback?'B used sensor readings throughout.':'Model fallback disabled.')
  $('details').textContent=selected<0?'The reference replay sits outside the 192-case audit.':'Case '+id(selected)+' · mass '+fmt(s.input0*d.mass)+' g · spring '+fmt(s.input1*d.stiffness)+' N/m · damping '+fmt(Math.min(1,s.input2*d.damping))+' · lag '+fmt(Math.max(0,s.lag+d.delay))+' ms'
  $('matrix').querySelectorAll('button').forEach(btn=>btn.setAttribute('aria-pressed',String(+btn.dataset.i===selected)))
  $('casepick').value=selected
  clock=t??(d.fault==='none'?485:Math.floor((d.start+d.end)/2))
  draw();sync()
 }
 function choose(n){
  replay(n<0?reference($('fault').value):result.rows[n])
  $('stage').scrollIntoView?.({block:'nearest',behavior:'instant'})
 }
 function matrix(){
  const show=d=>$('order').value==='all'||($('order').value==='bad'?d.robust>d.nominal:d.robust<d.nominal)
  const label=r=>id(r.id)+' · '+kinds[r.fault]+' · '+fmt(r.nominal,3)+' / '+fmt(r.robust,3)+' mm'
  $('matrix').innerHTML=Object.entries(kinds).map(([key,name])=>{
   const rows=result.rows.filter(x=>x.fault===key)
   return `<div class="rt-group"><span>${name}</span><div>${rows.map(d=>`<button type="button" aria-label="${label(d)}" title="${label(d)}" aria-pressed="${d.id===selected}" data-i="${d.id}" class="${d.robust>d.nominal?'worse':'better'}" ${show(d)?'':'disabled'} style="--strength:${d.robust===d.nominal?0:Math.min(1,.2+Math.abs(d.robust-d.nominal)/s.target*2.8)}"></button>`).join('')}</div></div>`
  }).join('')
  $('casepick').innerHTML='<option value="-1">Reference</option>'+result.rows.filter(show).sort((a,b)=>Math.abs(b.nominal-b.robust)-Math.abs(a.nominal-a.robust)).map(d=>`<option value="${d.id}">${label(d)}</option>`).join('')
  if(selected<0||show(result.rows[selected]))$('casepick').value=selected
  else replay(reference(event.fault))
 }
 function ready(r){
  if(disposed)return
  result=r
  $('device').innerHTML=mechanism()
  $('read').innerHTML='<div>A · Nominal<output id="rtpos0"></output></div><div>B · Robust<output id="rtpos1"></output></div><div>B · Feedback<output id="rtfeedback"></output></div>'
  const m=r.total
  $('stats').innerHTML=`<p>Over 192 paired trials, B reduced tracking error in <strong>${m.wins}</strong> and increased it in <strong>${m.losses}</strong>. ${m.n-m.wins-m.losses} ties.</p>`
  $('alarms').innerHTML=s.fallback?'<h2>Freeze detector</h2>'+row('Cases','Missed','False alarm')+row(s.resolution?s.resolution+' µm':'Continuous',m.missed+' / 64',m.falseAlarms+' / 128'):'<p>Fallback disabled. No freeze detection.</p>'
  const cell=(x,rule)=>{
   const g=x[rule],on=s.fallback&&s.resolution===x.resolution&&s.guard===+(rule==='guarded')
   return `<a class="rt-sensor" ${on?'aria-current="true"':''} aria-label="${x.resolution} micrometres · ${rule} · ${g.falseAlarms} false alarms, ${g.misses} misses" href="/resilience?${new URLSearchParams({...s,fallback:1,resolution:x.resolution,guard:+(rule==='guarded')})}"><span>${g.falseAlarms} / ${g.misses}</span><i style="width:${100*g.falseAlarms/128}%"></i></a>`
  }
  $('sweepTable').innerHTML='<div class="rt-srow"><span>Step · µm</span><span>Repeats</span><span>Motion check</span></div>'+r.sweep.map(x=>`<div class="rt-srow"><span>${x.resolution||'Ideal'}</span>${cell(x,'repeat')}${cell(x,'guarded')}</div>`).join('')
  const probe=r.sweep.find(x=>x.resolution===(s.resolution||5))
  $('sweepNote').textContent='At '+probe.resolution+' µm, mean tracking error was '+fmt(probe.repeat.mean)+' mm with repeats and '+fmt(probe.guarded.mean)+' mm with the motion check. Bars show false alarm rate.'
  $('sweepCsv').onclick=()=>download('detector-resolution.csv',sweepCSV(r.sweep),'text/csv')
  $('sweep').hidden=false
  $('pending').textContent=alarms()+' · simulation only'
  for(const k of ['save','play','time','fault','view'])$(k).disabled=false
  for(const k of ['tools','results'])$(k).hidden=false
  matrix()
  replay(result.rows[selected]||reference(s.fault),fromQ('cursor')>=0?Math.min(999,fromQ('cursor')):undefined)
 }
 $('play').onclick=()=>{
  if(frame){pause();sync();return}
  if(clock>=999)seek(0)
  const t=performance.now(),offset=clock
  function step(now){
   if(disposed)return
   seek(offset+(now-t)/4)
   if(clock<999)frame=requestAnimationFrame(step)
   else {pause();sync()}
  }
  frame=requestAnimationFrame(step)
  $('play').textContent='Pause'
 }
 $('time').oninput=e=>{pause();seek(+e.target.value)}
 $('time').onchange=sync
 $('plot').onclick=e=>{
  if(!tr)return
  const box=$('plot').getBoundingClientRect()
  pause();seek(((e.clientX-box.left)/box.width*width-53)*999/(width-69));sync()
 }
 $('view').onchange=e=>{mode=e.target.value;draw()}
 $('fault').onchange=e=>replay(reference(e.target.value))
 $('order').onchange=matrix
 $('matrix').onclick=e=>{const btn=e.target.closest('button');if(btn&&!btn.disabled)choose(+btn.dataset.i)}
 $('casepick').onchange=e=>choose(+e.target.value)
 $('form').oninput=()=>{$('pending').textContent='Tune and test to apply these changes.'}
 $('form').onsubmit=e=>{
  e.preventDefault()
  const params=new URLSearchParams({...s,fault:$('fault').value})
  for(const el of $('form').querySelectorAll('[name]'))params.set(el.name,el.value)
  go('/resilience?'+params)
 }
 function transfer(key,payload,link){
  try{sessionStorage.setItem('mm.'+key+'.19',payload);go('/'+link+'?transfer=1')}
  catch{toast('Local storage unavailable. Export the CSV instead.')}
 }
 $('paired').onclick=()=>transfer('paired',JSON.stringify(pairedData(s,result)),'paired')
 $('fit').onclick=()=>transfer('identify',identifyCSV(tr.b),'identify')
 $('csv').onclick=()=>download('controller-audit.csv',auditCSV(result),'text/csv')
 $('trace').onclick=()=>download('controller-trace.csv',traceCSV(tr),'text/csv')
 $('save').onclick=()=>save('snapshot','Fault testing · '+kinds[event.fault],{module:'DesignBench',state:{settings:config(),source:'Simulated capsule shuttle',scope:'One second at 1 kHz. Model-based fallback. No device control.',results:{audit:result.total,nominal:result.nominal,robust:result.best,scenario:event},table:[['Condition','Mean A (mm)','Mean B (mm)','B wins'],...Object.entries(result.groups).map(([k,g])=>[kinds[k],g.nominal,g.robust,g.wins])]}})
 $('seeds').onclick=()=>download('control-seeds.csv',seeds,'text/csv')
 $('report').onclick=()=>download('controller-study.md',`# Capsule shuttle · fault testing

Simulation only. Tracking RMSE uses true position over a one-second run.

[Replay the case](${location.origin}/resilience?${new URLSearchParams(config())})

${alarms()}. Tail weight ${s.risk}%. Seed ${s.seed}. The gain grid has ${result.tested} settings. Training uses 20 cases. Compound faults appear only in the audit.

|Controller|Kp|Ki|Kd|Replay RMSE (mm)|
|---|---:|---:|---:|
|A · nominal|${result.nominal.kp}|${result.nominal.ki}|${result.nominal.kd}|${tr.a.rms}|
|B · robust|${result.best.kp}|${result.best.ki}|${result.best.kd}|${tr.b.rms}|

## Independent simulation draws

|Condition|Mean A (mm)|Mean B (mm)|B lower|B higher|
|---|---:|---:|---:|---:|
${Object.entries(result.groups).map(([k,g])=>'|'+[kinds[k],g.nominal,g.robust,g.wins,g.losses].join('|')+'|').join('\n')}

A uses clean training. B uses disturbed training. Test resolution ${s.resolution?s.resolution+' µm':'continuous'}. ${s.fallback?'Missed freezes '+result.total.missed+'/64. False alarms '+result.total.falseAlarms+'/128.':'Detector off.'} Random sensor noise is absent. A false or missed switch is possible. The linear model excludes contact. This is a planning aid only.
`,'text/markdown')
 const observer=new ResizeObserver(()=>{if(!disposed&&tr&&width!==Math.max(316,Math.min(1000,$('plot').clientWidth||600)))draw()})
 observer.observe($('plot'))
 function fail(){if(!disposed)$('status').textContent='Worker unavailable. Reset to try again.'}
 try{
  worker=new Worker('/resilience-worker.js',{type:'module'})
  worker.onmessage=({data})=>{
   if(disposed)return
   if(data.done){$('status').textContent='Training · '+data.done+' of '+data.count+' gain sets';return}
   worker.terminate()
   if(data.result)ready(data.result);else fail()
  }
  worker.onerror=fail;worker.postMessage(s)
 }catch{fail()}
 return ()=>{disposed=true;worker?.terminate();observer.disconnect();pause()}
}
