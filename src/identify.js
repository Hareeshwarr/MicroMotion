import {identify,nominal,example,examples,inputCSV,parseCSV,resultCSV} from './identify-core.js'
const $=id=>document.getElementById('id19'+id)
const fmt=(x,d=4)=>String(+x.toPrecision(d))
const row=(name,x,y)=>`<div class="id19row"><span>${name}</span><output>${x}</output><output>${y}</output></div>`
const key='mm.identify.19'
function graph(data,a,width,show){
 const {position:y,force:f}=data
 const {n,N,baseline,pred}=a
 const x=i=>60+(width-76)*i/(N-1)
 const residual=pred.map((v,i)=>y[i]-v)
 const peak=paths=>1.08*paths.reduce((hi,series)=>series.reduce((z,v)=>Math.max(z,Math.abs(v)),hi),1e-7)
 const series=show==='residual'?residual:f
 const limit=peak([y,pred,baseline]),lower=peak([series])
 const top=v=>126-v*83/limit,bot=v=>302-v*44/lower
 const line=(arr,scale,k)=>`<path class="id19line ${k}" d="${Array.from(arr,(v,i)=>(i?'L':'M')+x(i).toFixed(2)+' '+scale(v).toFixed(2)).join('')}"/>`
 const grid=(y,max)=>[-max,0,max].map(v=>`<path d="M60 ${y(v)}H${width-16}" stroke="var(--border)"/><text x="53" y="${y(v)+5}" text-anchor="end">${fmt(v,2)}</text>`).join('')
 const ticks=width<440?3:5
 return `<svg viewBox="0 0 ${width} 384" role="img" aria-label="Shuttle position and ${show} in time. Shading marks the withheld interval.">
 <rect x="${x(n)}" y="26" width="${x(N-1)-x(n)}" height="322" fill="var(--ice)" opacity=".08"/>
 <text x="60" y="17">Fit</text><text x="${width-16}" y="17" text-anchor="end">Withheld</text>
 <path d="M${x(n)} 26V348" stroke="var(--ice)" stroke-dasharray="4 4"/>
 ${grid(top,limit)}${grid(bot,lower)}
 ${Array.from({length:ticks+1},(_,i)=>{
 const k=Math.round(i*(N-1)/ticks)
 return `<path d="M${x(k)} 26V348" stroke="var(--border)"/><text x="${x(k)}" y="373" text-anchor="${!i?'start':i===ticks?'end':'middle'}">${k}${i===ticks?' ms':''}</text>`
 }).join('')}
 ${line(baseline,top,'ref')}${line(y,top,'obs')}${line(pred,top,'fit')}
 <text x="60" y="240">${show==='residual'?'Residual · mm':'Net force · mN'}</text>
 ${line(series,bot,'fit')}<path id="id19cursor" d="M0 28V348" stroke="var(--g2)" stroke-dasharray="2 3"/></svg>`
}
export function identifyPage({root,save,go,download}){
 const q=new URLSearchParams(location.search)
 let data,a,mode='clean',dead=false,serial=0,view='residual',width=640
 root.innerHTML=`<div class="catalog12 studio14 lab15 identify19">
 <div class="title12"><h1>System identification</h1><div class="actions12">
 <button id="id19Import">Import CSV</button><input id="id19File" type="file" accept=".csv,text/csv" hidden>
 <button id="id19Export">Export fit</button><button id="id19Save" class="primary">Save trial</button></div></div>
 <div class="grid15"><div class="left15"><section class="panel12">
 <div class="line12"><h2>Position · mm</h2><span id="id19Source"></span></div>
 <div class="id19legend"><span>Observed</span><span>Starting</span><span>Fitted</span>
 <select aria-label="Lower trace" id="id19View"><option value="residual">Residual</option><option value="force">Net force</option></select></div>
 <div id="id19Chart"></div>
 <div id="id19Inspect"><input type="range" aria-label="Time in milliseconds" id="id19Time" min="0" step="1"><div id="id19Values"></div></div>
 <p id="id19Message" role="status"></p></section>
 <section id="id19Accuracy" class="panel12"></section>
 <details class="model12"><summary>Model and fit method</summary>
 <p>The free shuttle starts at rest at zero displacement. A linear spring and viscous damper act on one mass. Each force sample drives the subsequent 1 ms interval. The response uses the exact transition for that held force. No stops, sensor lag or contact forces are inferred.</p>
 <p>The first 70% of the record determines the parameters. A logarithmic frequency and damping grid, followed by local refinement, minimises squared position error. Static gain is fitted analytically at each point. The bounds are 0.5–5 g, 10–100 N/m and damping ratio 0.02–1.</p>
 <p>The model predicts the final 30% continuously from the initial state using the supplied force. This checks prediction later in the same trace. For closed-loop traces, the controller may already have reacted to disturbances. Use an independent run before relying on a fit.</p>
 <p>The condition number is the ratio of largest to smallest singular values of the local position sensitivity matrix in log parameters. Values above 100 trigger a warning. This heuristic cannot establish uniqueness or physical validity.</p></details>
 </div><div class="right15"><section class="panel12"><h2>Input trace</h2>
 <label class="control15">Source<select id="id19Mode">${Object.entries(examples).map(([k,t])=>`<option value="${k}">${t}</option>`).join('')}<option value="transfer" disabled hidden>Controller replay</option><option value="file" disabled hidden>Imported CSV</option></select></label>
 <p id="id19Note"></p><button id="id19CSV">Download input CSV</button></section>
 <section class="panel12" id="id19Fit"></section>
 <details class="model12"><summary>CSV requirements</summary>
 <p>Start at rest. Record net force, including any external load, and calibrated position on the same clock. Supply 300–10,000 rows at 1 kHz under 1 MB. Start at 0 ms, increasing by 1 ms. Use a decimal point.</p>
 <code>time_ms,force_mN,position_mm</code><p>Imported traces remain in this tab. Export the fitted trace before leaving. Opening controller tests puts only the three fitted coefficients into the address.</p></details></div></div></div>`
 function seek(i){
  $('Time').value=i
  $('cursor').setAttribute('transform','translate('+(60+(width-76)*i/(a.N-1))+' 0)')
  $('Values').innerHTML=[['Time',i+' ms'],['Observed',fmt(data.position[i])+' mm'],['Fitted',fmt(a.pred[i])+' mm'],['Force',fmt(data.force[i])+' mN']].map(([k,v])=>`<div>${k}<output>${v}</output></div>`).join('')
 }
 const measure=()=>Math.max(328,Math.min(950,$('Chart').clientWidth||640))
 function draw(){
  if(!a)return
  width=measure()
  $('Chart').innerHTML=graph(data,a,width,view)
  seek(+$('Time').value)
 }
 function load(kind,source,error=''){
  mode=kind;data=source;a=null
  const synthetic=Object.hasOwn(examples,mode)
  $('Mode').value=mode
  $('Save').hidden=!synthetic
  $('Save').disabled=$('Export').disabled=$('View').disabled=true
  $('CSV').disabled=!source
  $('Inspect').hidden=$('Accuracy').hidden=$('Fit').hidden=true
  $('Chart').replaceChildren()
  $('Values').replaceChildren()
  $('Source').textContent=!source?'No data':(synthetic?'Synthetic':mode==='file'?'Imported':'Simulated')+' · '+source.position.length+' samples'
  $('Note').textContent=synthetic?'Synthetic · 2.35 g, 54 N/m, damping ratio 0.165. Position noise σ = 2 µm.'+(mode==='shift'?' Spring rate changes to 70 N/m at 840 ms.':mode==='flat'?' Drive disconnected.':''):mode==='file'?'Check the time base, force polarity and units before interpreting fitted parameters.':'A simulated controller trace from the fault tests. Total force includes external loading.'
  history.replaceState({},'',synthetic?'/identify?mode='+mode:mode==='transfer'?'/identify?transfer=1':'/identify')
  if(!source){$('Message').textContent=error;return}
  try{a=identify(data)}catch(e){$('Message').textContent=e.message;return}
  const {n,N,initial,errors,warnings,kappa,fit}=a
  $('Time').max=N-1;$('Time').value=n
  $('Message').textContent=warnings.join(' ')
  $('Save').disabled=$('Export').disabled=$('View').disabled=false
  $('Inspect').hidden=$('Accuracy').hidden=$('Fit').hidden=false
  $('Accuracy').innerHTML=`<h2>Position error</h2>${row('RMSE · µm','Starting','Fitted')}
   ${row('Fit · '+n+' samples',fmt(initial[0]*1000),fmt(errors[0]*1000))}
   ${row('Withheld · '+(N-n),fmt(initial[1]*1000),fmt(errors[1]*1000))}
   <p>Predictions use the recorded net force through the full trace. Only the first ${n} positions enter the fit.</p>`
  $('Fit').innerHTML=`<h2>Mechanical parameters</h2>${row('Input','Starting','Fitted')}
   ${['Mass · g','Spring · N/m','Damping ratio'].map((k,i)=>row(k,nominal[i],fmt(fit[i],5))).join('')}
   <p>Local condition number · ${kappa===null?'Rank deficient':fmt(kappa)}</p>
   <button id="id19Test" class="primary">Test fitted shuttle</button>
   ${mode==='file'?'<p>Only the fitted mass, spring and damping enter the next page’s URL.</p>':''}`
  $('Test').onclick=()=>go('/resilience?'+new URLSearchParams({input0:fit[0],input1:fit[1],input2:fit[2]}))
  draw()
 }
 $('View').onchange=e=>{view=e.target.value;draw()}
 $('Time').oninput=e=>seek(+e.target.value)
 $('Chart').onclick=e=>{
  if(!a)return
  const rect=$('Chart').querySelector('svg').getBoundingClientRect()
  if(rect.width)seek(Math.round((a.N-1)*Math.min(1,Math.max(0,((e.clientX-rect.left)/rect.width*width-60)/(width-76)))))
 }
 $('Mode').onchange=e=>{serial++;load(e.target.value,example(e.target.value))}
 $('CSV').onclick=()=>download('shuttle-input.csv',inputCSV(data),'text/csv')
 $('Export').onclick=()=>download('shuttle-fit.csv',resultCSV(data,a),'text/csv')
 $('Import').onclick=()=>$('File').click()
 $('File').onchange=async e=>{
  const file=e.target.files[0];if(!file)return
  e.target.value=''
  const id=++serial
  try{
   if(file.size>1e6)throw Error('Choose a CSV under 1 MB.')
   const text=await file.text()
   if(dead||id!==serial)return
   load('file',parseCSV(text))
  }catch(error){if(!dead&&id===serial)load('file',null,error.message)}
 }
 $('Save').onclick=()=>{
  if(!a||!Object.hasOwn(examples,mode))return
  save('snapshot','Shuttle identification · '+examples[mode],{module:'DesignBench',state:{settings:{lab:'identify',mode},source:'Synthetic · '+examples[mode],scope:'Free shuttle at 1 kHz. First 70% used for fitting.',results:{parameters:a.fit,fitRMSE_mm:a.errors[0],heldRMSE_mm:a.errors[1],condition:a.kappa},table:[['Parameter','Fitted'],...['Mass (g)','Spring (N/m)','Damping ratio'].map((t,i)=>[t,a.fit[i]])]}})
 }
 if(q.get('transfer')==='1'){
  try{
   const csv=sessionStorage.getItem(key)
   if(!csv)throw Error('No replay in this tab. Send a trace from the controller tests or select an example.')
   load('transfer',parseCSV(csv))
  }catch(e){load('transfer',null,e.message)}
 }else{
  const k=Object.hasOwn(examples,q.get('mode'))?q.get('mode'):'clean'
  load(k,example(k))
 }
 const observer=typeof ResizeObserver==='function'?new ResizeObserver(()=>{if(!dead&&width!==measure())draw()}):null
 observer?.observe($('Chart'))
 return ()=>{dead=true;observer?.disconnect()}
}
