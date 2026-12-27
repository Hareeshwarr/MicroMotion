import {pair,solveTube,section,knobs,options,cells,frames,readOutlet,errors,identifyWall,demoOutlet} from './compliant-tube.js'
const $=k=>document.getElementById('tube-'+k)
const n=(v,d=3)=>(Math.abs(v)<.5*10**-d?0:v).toFixed(d)
const csv=rows=>rows.map(r=>r.join(',')).join('\n')
const readout=(k,v)=>`<div class="read14"><span>${k}</span><output>${v}</output></div>`
const fields=['Probe pressure','Outlet flow','Probe diameter','Stored volume']
const units=['kPa','µL/s','µm','µL']
const get=(f,i,m)=>[f.p[i],f.q[cells],250*Math.sqrt(f.a[i]),f.stored][m]
const fraction=e=>{const box=e.currentTarget.getBoundingClientRect();return Math.min(1,Math.max(0,(e.clientX-box.left)/box.width))}
// The axial scale is linear. Radius is deliberately magnified in this section.
function channel(f,i){
 const mid=121,dx=15
 const wall=(j,z,d=0)=>mid+z*(62*Math.sqrt(f.a[j])+d)
 const path=(z,d)=>'M0 '+n(wall(0,z,d),2)+' '+Array.from(f.a,(_,j)=>'L'+(j+.5)*dx+' '+n(wall(j,z,d),2)).join(' ')+' L720 '+n(wall(cells-1,z,d),2)
 let stream='',segments='',press=''
 for(let j=0;j<cells;j++){
  const x=j*dx
  const [p,q,,ext]=section(f,j)
  segments+=`<rect x="${x}" width="15.2" height="230" fill="var(--ice)" opacity="${.045+Math.min(.34,Math.abs(p)*.18)}"/>`
  if(ext>.035)press+=`<path d="M${x+7.5} ${wall(j,-1,13+ext*18)}v${ext*18}" stroke-width="10" stroke="var(--g2)" opacity="${Math.min(1,.25+ext/2.6)}"/>`
  if(j%4!==2||Math.abs(q)<.0005)continue
  const w=7+Math.min(39,26*Math.sqrt(Math.abs(q)/f.a[j]))
  for(const z of [-.63,0,.63]){
   const y=wall(j,z),v=w*(1-z*z)
   stream+=`<path transform="translate(${x} ${y}) scale(${Math.sign(q)} 1)" d="M${-v/2} 0 H${v/2} m-5 -4 l5 4 -5 4" opacity="${Math.min(.94,.32+Math.abs(q))}"/>`
  }
 }
 const pos=(i+.5)*dx
 return `<svg viewBox="0 0 720 230" aria-hidden="true">
 <defs><clipPath id="tubeClip"><path d="${path(-1)} L720 ${wall(47,1)} ${Array.from(f.a,(_,j)=>'L'+(47.5-j)*dx+' '+n(wall(47-j,1),2)).join(' ')} L0 ${wall(0,1)}Z"/></clipPath>
 <pattern id="tubeGrid" width="30" height="30" patternUnits="userSpaceOnUse"><path d="M30 0H0V30" stroke="var(--border)" fill="none"/></pattern></defs>
 <rect width="720" height="230" fill="url(#tubeGrid)"/><g clip-path="url(#tubeClip)">${segments}<g fill="none" stroke="var(--ice)" stroke-width="2" stroke-linejoin="round">${stream}</g></g>
 <g fill="none">${[-1,1].map(z=>`<path d="${path(z,5)}" stroke-width="10" stroke="var(--g3)" opacity=".34"/><path d="${path(z)}" stroke="var(--g1)" stroke-width="2"/><path d="M0 ${mid+z*62}h720" stroke="var(--g2)" opacity=".7" stroke-width="1.4" stroke-dasharray="7 6"/>`).join('')}${press}
 <path d="M${pos} 0V230" stroke="var(--g1)" stroke-width="1.6"/></g>
 ${[-1,1].map(z=>`<circle cx="${pos}" cy="${wall(i,z)}" r="5" fill="var(--bg)" stroke="var(--g1)" stroke-width="2"/>`).join('')}
 </svg>`
}
function curve(run,i,m,observed){
 const ys=[run.soft,run.rigid].map(s=>s.results.map(f=>get(f,i,m)))
 const obs=m===1&&observed?observed:[]
 const values=ys.flat().concat(obs.map(r=>r[1]))
 let lo=Math.min(...values),hi=Math.max(...values)
 if(m!==2){lo=Math.min(lo,0);hi=Math.max(hi,0)}
 if(hi-lo<1e-7){lo-=.01;hi+=.01}
 const y=v=>154-(v-lo)*144/(hi-lo)
 const poly=(a,j)=>`<polyline class="plotline15 a${1-j}" points="${a.map((v,k)=>n(k*640/frames,1)+','+n(y(v),2)).join(' ')}"/>`
 return `<div class="tubeScale"><span>${n(hi,m===2?1:3)}</span><span>${n(lo,m===2?1:3)}</span></div>
 <div id="tube-plot"><svg viewBox="0 0 640 164" preserveAspectRatio="none" aria-hidden="true"><path d="M0 10H640M0 82H640M0 154H640 M160 0V164 M320 0V164 M480 0V164" stroke="var(--border)"/>
 ${lo<0&&hi>0?`<path d="M0 ${y(0)}H640" stroke="var(--g3)"/>`:''}${ys.map(poly).join('')}
 ${obs.filter((_,j)=>j%Math.ceil(obs.length/300)===0).map(([t,v])=>`<circle cx="${t*160}" cy="${y(v)}" r="3.5" stroke="var(--g1)" fill="var(--bg)"/>`).join('')}</svg>
 <i id="tube-at"></i><div class="tubeAxis"><span>0 s</span><span>1 s</span><span>2 s</span><span>3 s</span><span>4 s</span></div></div>`
}
export function compliancePage({root,download,save}){
 const query=new URLSearchParams(location.search)
 const init=(key,max,d)=>{const a=query.get(key);return a?.trim()&&Number.isInteger(+a)&&+a>=0&&+a<=max?+a:d}
 let s=options(query),k=init('cursor',frames,174),i=init('axis',47,24),m=init('measure',3,1)
 let run,job=0,dead=false,observed=null,token=0,synthetic=false,revision=0,identified=false
 root.innerHTML=`<div class="catalog12 studio14 lab15 tube17">
 <div class="title12"><h1>Compliant channel</h1><div class="actions12"><button id="tube-csv">Export CSV</button><button class="primary" id="tube-save">Save trial</button></div></div>
 <div class="grid15"><div class="left15">
 <section class="stage15"><div class="top15"><h2>Axial section</h2><span>24 mm · radial scale ×16.5</span></div>
 <div class="tubeAxis tubeIn"><span>Inlet <output id="tube-in"></output></span><span>Outlet <output>0 kPa</output></span></div>
 <div id="tube-view" role="img" aria-label="Simulated tube. Dashed lines show unloaded walls. Arrows indicate flow direction and overhead bars show external loading."></div>
 <div class="tubeAxis"><span>0</span><span>6</span><span>12</span><span>18</span><span>24 mm</span></div>
 <label class="tubeLine">Probe<input type="range" min="0" max="47" id="tube-probe"><output id="tube-x"></output></label>
 <div class="tubeLive"><div>Pressure<output id="tube-p"></output></div><div>Local flow<output id="tube-q"></output></div><div>Diameter<output id="tube-dia"></output></div></div>
 <div class="tubeLine"><button id="tube-play" class="primary">Play</button><input aria-label="Playback position" id="tube-time" type="range" min="0" max="400"><output id="tube-t"></output></div></section>
 <section class="panel12 tubePair"><div class="line12"><h2>Wall response</h2><select aria-label="Plotted signal" id="tube-signal">${fields.map((f,j)=>`<option value="${j}">${f} · ${units[j]}</option>`).join('')}</select></div>
 <div class="tubeLegend"><span>Compliant <output id="tube-soft"></output></span><span>Rigid <output id="tube-rigid"></output></span><span id="tube-measured" hidden>Measured</span></div>
 <div id="tube-chart"></div>
 <div class="read14"><span>Net outlet volume · 4 s</span><output id="tube-net"></output></div>
 <div class="read14"><span>Minimum outlet flow</span><output id="tube-min"></output></div>
 <div class="tools15"><button id="tube-reverse">Show minimum</button><button id="tube-field">Export spatial field</button></div></section>
 <section class="panel12 tubeImport"><h2>Outlet calibration</h2>
 <p>Use synchronised readings from 0 to 4 s. Your file stays in this tab and is excluded from saved trials.</p>
 <div class="tools15"><button id="tube-open">Import CSV</button><button id="tube-demo">Synthetic trace</button><button id="tube-template">CSV template</button><button id="tube-clear" hidden>Remove file</button><input hidden type="file" accept=".csv,text/csv" id="tube-file"></div>
 <p id="tube-origin"></p><p id="tube-error" role="alert"></p><div id="tube-metrics" aria-live="polite"></div>
 <div id="tube-fitbox" hidden><div class="tools15"><button class="primary" id="tube-fit">Fit wall parameters</button><button id="tube-apply" hidden>Apply fit</button></div>
 <p id="tube-msg" role="status"></p><div id="tube-fitresult"></div></div>
 <details><summary>Format and scoring</summary><p>Header time_s,outlet_ul_s with 5 to 4,001 increasing timestamps. Both model traces are interpolated at every observation time. RMSE uses all rows equally. Display markers are thinned to 300. No time shift or gain is fitted.</p>
 <p>For 20 or more rows spanning the pulse and recovery, fit the first 70% of observations in time order. Search 0–0.25 /kPa in 0.01 increments and 0–300 ms in 20 ms increments, then refine the best time constant at 5 ms spacing. The last 30% only score the result. Later readings from one trace cannot establish transfer to another run. Parameter estimates can be ambiguous. At zero compliance the wall time constant is unidentifiable.</p></details></section>
 </div><div class="right15"><section class="panel12 tubeSettings"><div class="line12"><h2>Test conditions</h2><button id="tube-reset">Reset</button></div>
 <label class="control15">Loading<select id="tube-mode"><option value="travelling">Travelling squeeze</option><option value="stationary">Fixed squeeze</option><option value="steady">Inlet step</option></select></label>
 ${Object.entries(knobs).map(([key,[title,a,b,d]])=>`<label class="tune15">${title}<span><output id="tube-out-${key}"></output></span><input id="tube-${key}" type="range" min="${a}" max="${b}" step="${d}"></label>`).join('')}
 <p>Changing a setting recomputes both traces. The rigid wall ignores external loading.</p></section>
 <section class="panel12 tubeChecks"><h2>Numerical checks</h2><div id="tube-check"></div><p id="tube-exact"></p>
 <button id="tube-refine">Double resolution</button><p id="tube-refined" role="status"></p></section>
 <details class="model12"><summary>Equations and limits</summary>
 <p>Incompressible Newtonian liquid, density 1,000 kg/m³, unloaded diameter 250 µm. The section exaggerates radius. Dashed lines mark resting walls. Bars show external load. Arrows show local flow direction with length scaled by the square root of mean speed.</p>
 <p>Pressure deforms the wall. Area changes alter viscous resistance and store or release fluid. For a = area / resting area, the wall obeys τ da/dt + a = 1 + C(p − pₑ). A rolling Gaussian load with 2.184 mm standard deviation moves from 20% to 80% of the length, or stays centred. Its sine-squared envelope runs from 0.45 to 2.95 s. The inlet pulse runs from 0 to 2.55 s. The step mode holds inlet pressure constant without a squeeze.</p>
 <p>48 axial cells, 10 ms time steps. Implicit pressure and storage solve, with Poiseuille resistance 8μℓ/(πr⁴) for segment length ℓ and viscosity μ evaluated at the preceding radius. The outlet is at zero gauge pressure. Positive flow runs toward the outlet. The numerical check integrates flow across the wall law at steady state and compares it with a separate constant-head simulation without loading or damping.</p>
 <p>Assumes slow, slender flow. Fluid inertia, axial wall tension, buckling, leakage, contact and turbulence are omitted. Artificial bench geometry. No hardware or physiological validation.</p></details>
 <div class="refs12"><a href="/tools/Actuator">Pneumatic sequencer</a><a href="/tools/Logger">Bench logger</a><a href="/arena">Swarm arena</a></div></div></div></div>`
 const settings=()=>({...s,cursor:k,axis:i,measure:m,lab:'compliance'})
 const sync=()=>history.replaceState({},'','/compliance?'+new URLSearchParams(settings()))
 function display(){
  const f=run.soft.results[k],[p,q,d]=section(f,i)
  $('time').value=k;$('time').setAttribute('aria-valuetext',n(f.t,2)+' seconds')
  $('t').textContent=n(f.t,2)+' s'
  $('view').innerHTML=channel(f,i)
  $('in').textContent=n(f.inlet)+' kPa'
  $('p').textContent=n(p)+' kPa'
  $('q').textContent=n(q)+' µL/s'
  $('dia').textContent=n(d,1)+' µm'
  $('at').style.left=k/frames*100+'%'
  for(const key of ['soft','rigid'])$(key).textContent=n(get(run[key].results[k],i,m),m===2?1:3)
 }
 function chart(){
  $('probe').value=i;$('x').textContent=n((i+.5)/2,2)+' mm'
  $('probe').setAttribute('aria-valuetext',$('x').textContent)
  $('signal').value=m
  $('measured').hidden=m!==1||!observed
  $('chart').innerHTML=curve(run,i,m,observed)
  $('plot').onclick=e=>seek(Math.round(fraction(e)*frames))
  display()
 }
 function compare(){
  $('clear').hidden=$('fitbox').hidden=!observed
  $('measured').textContent=synthetic?'Synthetic':'Measured'
  if(!observed)$('origin').textContent=''
  if(!identified){
   revision++
   $('msg').textContent='';$('fitresult').innerHTML=''
   $('apply').hidden=true;$('fit').disabled=false
  }
  const rmse=r=>Math.sqrt(errors(r,observed).reduce((z,x)=>z+x*x,0)/observed.length)
  $('metrics').innerHTML=observed?readout('Observations',observed.length)+['soft','rigid'].map((k,j)=>readout((j?'Rigid':'Compliant')+' RMSE',n(rmse(run[k]),5)+' µL/s')).join(''):''
 }
 function stop(){
  if(job)cancelAnimationFrame(job)
  job=0;$('play').textContent='Play'
 }
 function seek(v){stop();k=v;display();sync()}
 function solve(applied=false){
  identified=applied;stop()
  run=pair(s)
  const {soft,rigid,relative,check}=run
  const low=soft.results.reduce((a,f)=>f.q[cells]<a.q[cells]?f:a)
  $('min').textContent=n(low.q[cells])+' µL/s'
  $('reverse').onclick=()=>seek(Math.round(low.t/soft.dt))
  $('net').textContent=n(soft.throughput)+' vs '+n(rigid.throughput)+' µL'
  $('check').innerHTML=readout('Peak Reynolds no.',n(soft.maxRe,2))+readout('Max volume error',soft.worst.toExponential(1)+' µL')+readout('Steady flow error',(relative*100).toExponential(2)+'%')
  $('exact').textContent='At '+check.pressure+' kPa, the analytic flow is '+n(run.exact,6)+' µL/s. The solver gives '+n(run.computed,6)+' µL/s.'
  $('refined').textContent=''
  $('mode').value=s.mode;$('drive').closest('label').hidden=s.mode==='steady'
  for(const [key,[,,,,,unit]] of Object.entries(knobs)){
   $(key).value=s[key];$('out-'+key).textContent=s[key]+' '+unit
  }
  compare();chart();sync()
 }
 $('refine').onclick=()=>{
  const fine=solveTube(s,96,800)
  const delta=Math.abs(fine.throughput-run.soft.throughput)
  $('refined').textContent='96 cells · 5 ms. Net outlet volume '+n(fine.throughput,6)+' µL. Absolute change '+delta.toExponential(2)+' µL.'
 }
 $('time').oninput=e=>seek(+e.target.value)
 $('signal').onchange=e=>{m=+e.target.value;chart();sync()}
 $('probe').oninput=e=>{i=+e.target.value;chart();sync()}
 $('view').onclick=e=>{i=Math.min(47,Math.floor(fraction(e)*48));chart();sync()}
 $('play').onclick=()=>{
  if(job){stop();sync();return}
  if(k===frames)k=0
  $('play').textContent='Pause'
  const start=performance.now()-k*10
  const tick=now=>{
   if(dead)return
   const next=Math.max(0,Math.min(frames,Math.floor((now-start)/10)))
   if(next!==k){k=next;display()}
   if(k===frames){stop();sync()}else job=requestAnimationFrame(tick)
  }
  job=requestAnimationFrame(tick)
 }
 for(const key of Object.keys(knobs)){
  $(key).oninput=e=>$('out-'+key).textContent=e.target.value+' '+knobs[key][5]
  $(key).onchange=e=>{s[key]=+e.target.value;solve()}
 }
 $('mode').onchange=e=>{s.mode=e.target.value;solve()}
 $('reset').onclick=()=>{s=options(new URLSearchParams());k=174;i=24;m=1;solve()}
 $('demo').onclick=()=>{
  token++;synthetic=true;identified=false;observed=demoOutlet(s);m=1
  $('origin').textContent='Synthetic · 0.16 /kPa, 120 ms, ±0.0015 µL/s noise · '+s.mode+', inlet '+s.pressure+' kPa, external '+(s.mode==='steady'?0:s.drive)+' kPa, '+s.viscosity+' mPa·s.'
  $('error').textContent='';compare();chart();sync()
 }
 $('fit').onclick=async()=>{
  stop();sync()
  const id=++revision
  $('fit').disabled=true;$('fitresult').innerHTML='';$('apply').hidden=true
  try{
   const a=await identifyWall(s,observed,(j,N)=>{
    if(dead||revision!==id)return false
    $('msg').textContent='Searching · '+Math.round(j/N*100)+'%'
    return true
   })
   if(!a||dead||id!==revision)return
   $('msg').textContent=(synthetic?'Synthetic':'Imported')+' · '+a.cut+' training rows · '+(observed.length-a.cut)+' held out'
   $('fitresult').innerHTML=readout('Area compliance',a.coupling+' /kPa')+readout('Wall time constant',a.coupling?a.damping+' ms':'Unidentifiable')+
    readout('Training RMSE',n(a.train,5)+' µL/s')+readout('Held out · before fit',n(a.before,5)+' µL/s')+readout('Held out · after fit',n(a.test,5)+' µL/s')
   $('apply').hidden=false
   $('apply').onclick=()=>{
    s.coupling=a.coupling
    if(a.coupling)s.damping=a.damping
    $('apply').hidden=true;$('msg').textContent+=' · applied'
    m=1;solve(true)
   }
  }catch(err){if(!dead&&id===revision)$('msg').textContent=err.message}
  finally{if(!dead&&id===revision)$('fit').disabled=false}
 }
 $('open').onclick=()=>$('file').click()
 $('file').onchange=async e=>{
  const file=e.target.files[0];e.target.value=''
  if(!file)return
  const ticket=++token
  try{
   if(file.size>200000)throw Error('Use a CSV smaller than 200 kB.')
   const points=readOutlet(await file.text())
   if(dead||ticket!==token)return
   identified=false;synthetic=false;observed=points;m=1;$('origin').textContent='Imported CSV · local observations';$('error').textContent=''
   compare();chart();sync()
  }catch(err){if(!dead&&ticket===token)$('error').textContent=err.message+(observed?' Previous file retained.':'')}
 }
 $('clear').onclick=()=>{token++;identified=false;synthetic=false;observed=null;$('error').textContent='';compare();chart()}
 $('template').onclick=()=>download('outlet-template.csv','time_s,outlet_ul_s\n'+Array.from({length:81},(_,j)=>n(j/20,2)+',').join('\n'),'text/csv')
 const table=()=>[['time_s','inlet_kPa','inflow_uL_s','outlet_uL_s','rigid_outlet_uL_s','stored_uL','imbalance_uL','probe_mm','probe_kPa','probe_uL_s','diameter_um','load_kPa'],
 ...run.soft.results.map((f,j)=>[f.t,f.inlet,f.q[0],f.q[cells],run.rigid.results[j].q[cells],f.stored,f.imbalance,(i+.5)/2,...section(f,i)])]
 $('csv').onclick=()=>download('channel-probe.csv',csv(table()),'text/csv')
 $('field').onclick=()=>download('channel-field.csv',csv([['time_s','position_mm','pressure_kPa','flow_uL_s','diameter_um','load_kPa'],...run.soft.results.flatMap(f=>Array.from(f.p,(_,j)=>[f.t,(j+.5)/2,...section(f,j)]))]),'text/csv')
 $('save').onclick=()=>{
  stop();sync()
  const {soft,rigid,relative}=run
  save('snapshot','Channel · '+s.mode,{module:'DesignBench',state:{settings:settings(),source:'Coupled microtube · simulated'+(identified?(synthetic?' · synthetic fit':' · fit from local observations'):''),scope:'Reduced compliant wall and viscous flow. Local observations excluded.',results:{outlet_uL:soft.throughput,rigid_uL:rigid.throughput,volume_error_uL:soft.worst,relative_steady_error:relative},table:table()}})
 }
 solve()
 return ()=>{dead=true;stop()}
}
