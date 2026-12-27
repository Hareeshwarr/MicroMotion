import {robots} from './library.js'
import {clean,pack} from './engineering.js'

// Two-sided Wilson score interval for independent Bernoulli trials at a fixed N.
const z=1.959963984540054
const Z=z*z, maxRuns=5000
const fmt=x=>String(Number(x.toPrecision(5)))
const pct=x=>Number((x*100).toFixed(2))+'%'
const check=(x,lo,hi)=>Number.isFinite(x)&&x>=lo&&x<=hi
const success=(x,p)=>x>=p.target-p.band&&x<=p.target+p.band
const numeric=s=>typeof s==='string'&&/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(s.trim())?Number(s):NaN
const finite=x=>check(x,-1e12,1e12)
export function wilson(k,n){
 if(!Number.isInteger(k)||!Number.isInteger(n)||k<0||k>n||n<1)throw Error('Invalid trial counts.')
 const center=k+Z/2, half=z*Math.sqrt(k*(1-k/n)+Z/4)
 return [k===0?0:(center-half)/(n+Z),k===n?1:(center+half)/(n+Z)]
}
export function designPlan(q){
 const r=robots.find(a=>a.id===q.get('robot'))||robots[0]
 const v=clean(r,r.inputs.map((_,i)=>q.get('input'+i)))
 const output=q.get('output')==='1'?1:0,nominal=r.solve(v)[output]
 const get=(key,lo,hi,def)=>{const x=numeric(q.get(key));return check(x,lo,hi)?x:def}
 const target=get('target',-1e10,1e10,+nominal.toPrecision(6))
 return {r,v,output,nominal,target,band:get('band',1e-10,1e10,+(Math.abs(target)*.1||1).toPrecision(5)),
  planned:Math.round(get('planned',5,maxRuns,60)),required:get('required',1,99.9,90)}
}
export function acceptanceRule({required,planned}){
 const p=required/100, min=Math.ceil(Z*p/(1-p))
 // Wilson lower endpoint >= p iff successes >= np + z sqrt(np(1-p)).
 const k=Math.ceil(planned*p+z*Math.sqrt(planned*p*(1-p)))
 return {min,k,allowed:planned-k}
}
export function assess(p,data){
 const n=data.length
 if(n>p.planned||data.some(x=>!finite(x)))throw Error('Invalid measurements.')
 if(!n)return {n,k:0,status:'Awaiting measurements'}
 const k=data.filter(x=>success(x,p)).length
 const [low,high]=wilson(k,n)
 const mean=data.reduce((s,x)=>s+x,0)/n
 const sd=n>1?Math.sqrt(data.reduce((s,x)=>s+(x-mean)**2,0)/(n-1)):null
 const status=n<p.planned?'Collection in progress':low>=p.required/100?'Meets the planned threshold':
  high<p.required/100?'Below the planned threshold':'Inconclusive at this sample size'
 return {n,k,mean,sd,low,high,status}
}
export function readMeasurements(text,p){
 if(text.length>1e6)throw Error('Use a CSV under 1 MB.')
 const rows=text.trim().split(/\r?\n/)
 const head=rows.shift().toLowerCase().split(',').map(s=>s.trim()).join(',')
 if(!['value','run,value','run,value,unit'].includes(head))throw Error('Use the header value or run,value. See CSV format.')
 if(rows.length>p.planned)throw Error('The file exceeds the planned number of trials.')
 const data=[]
 rows.forEach((row,i)=>{
  const parts=row.split(',').map(s=>s.trim())
  const bad=s=>{throw Error('Row '+(i+2)+' · '+s)}
  if(parts.length!==head.split(',').length)bad('Check the column count.')
  if(head!=='value'&&parts.shift()!==String(i+1))bad('Run numbers must start at 1 and increase by 1.')
  if(parts.length===2&&parts[1]!==(p.r.parts[p.output].unit||'1'))bad('The unit differs from the selected output.')
  if(parts[0]==='')return
  if(i!==data.length)bad('Fill missing trials in sequence.')
  const value=numeric(parts[0])
  if(!finite(value))bad('Enter a number between −10¹² and 10¹².')
  data.push(value)
 })
 if(!data.length)throw Error('No measurements found.')
 return data
}
export function example(p){
 let seed=8388
 const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)+.5)/4294967296
 // Teaching sequence only. This scatter is arbitrary, not a component prediction.
 return Array.from({length:p.planned},()=>p.nominal+p.band*.5*Math.sqrt(-2*Math.log(random()))*Math.cos(2*Math.PI*random()))
}
const units=p=>p.r.parts[p.output].unit||'1'
export function sheet(p,data=[]){
 return ['run,value,unit',...Array.from({length:p.planned},(_,i)=>[i+1,data[i]??'',units(p)].join(','))].join('\n')
}
const settings=p=>({robot:p.r.id,...pack(p.v),output:p.output,target:p.target,band:p.band,required:p.required,planned:p.planned})
const planRows=p=>[['Parameter','Value','Unit'],...p.r.inputs.map(([nm,u],i)=>[nm,p.v[i],u]),
 ['Nominal '+p.r.parts[p.output].out,p.nominal,units(p)],['Target',p.target,units(p)],['Half-width',p.band,units(p)],['Minimum yield',p.required,'%'],['Planned runs',p.planned,'']]
const source={demo:'Synthetic example',csv:'Local CSV',manual:'Manual entry',mixed:'Local CSV and manual entry',empty:'No data'}
export function report(p,values,origin){
 const a=assess(p,values), rule=acceptanceRule(p)
 const desc=source[origin]
 return ['# '+p.r.name+' · bench check','',desc+' · '+p.r.parts[p.output].out+' · '+a.status,'',
  ...(origin==='demo'?['Synthetic data only. Seed 8388. Independent normal draws around the model prediction with standard deviation equal to half the specified half-width.','']:[]),
  '## Test plan','',...planRows(p).slice(1).map(([s,v,u])=>'- '+s+' = '+v+' '+u),
  '- Acceptance requires at least '+rule.k+' successful trials out of '+p.planned+(rule.allowed<0?' (unattainable)':''), '',
  '## Results','',a.k+' of '+a.n+' measurements within the inclusive band ('+pct(a.k/a.n)+').',
  'Mean '+fmt(a.mean)+' '+units(p)+' · Sample SD '+(a.sd===null?'unavailable':fmt(a.sd)+' '+units(p)),
  '95% Wilson interval '+pct(a.low)+' to '+pct(a.high)+'.','',
  'The final rule compares the lower endpoint of the two-sided 95% Wilson interval with the required fraction after the planned run count. Interim results are descriptive. The interval assumes independent trials under fixed conditions. Measurement uncertainty and calibration error are excluded.','',
  p.r.model,'','## Ordered readings','', '| Run | '+p.r.parts[p.output].out+' ('+units(p)+') | In band |','|---:|---:|:---|',
  ...values.map((v,i)=>'| '+(i+1)+' | '+v+' | '+(success(v,p)?'Yes':'No')+' |')].join('\n')
}

function drawChart(el,p,values){
 const w=Math.max(225,el.clientWidth||580),h=238
 const compact=w<470
 const left=compact?50:76,right=w-15
 const lo=p.target-p.band,hi=p.target+p.band
 const pad=Math.max(1,Math.abs(p.target))*Number.EPSILON*8,min=Math.min(lo-pad,...values),max=Math.max(hi+pad,...values)
 const y=v=>194-(v-min)*155/(max-min),x=i=>left+(right-left)*i/(p.planned-1)
 const labels=[hi,p.target,lo]
 const txt=v=>compact?String(+v.toPrecision(3)):fmt(v)
 const points=values.map((v,i)=>[x(i).toFixed(2),y(v).toFixed(2)])
 const marks=Array.from({length:compact?4:6},(_,i)=>Math.round(i*(p.planned-1)/(compact?3:5))).filter((k,j,a)=>a.indexOf(k)===j)
 const rows=labels.filter((v,i)=>i===1||Math.abs(y(v)-y(p.target))>17)
 el.innerHTML=`<svg viewBox="0 0 ${w} ${h}" width="100%" height="${h}" role="img" aria-label="Measurements by run. Shading marks the acceptable band. Crosses show out-of-band readings.">
 <g stroke="var(--border)" fill="none">${marks.map(i=>`<path d="M${x(i)} 16V209"/>`).join('')}<path d="M${left} 209H${right}"/></g>
 <rect x="${left}" y="${y(hi)}" width="${right-left}" height="${y(lo)-y(hi)}" fill="var(--ice)" opacity=".075"/>
 <path d="M${left} ${y(lo)}H${right}M${left} ${y(hi)}H${right}" stroke="var(--ice)" opacity=".5"/>
 <path d="M${left} ${y(p.target)}H${right}" stroke="var(--g3)" stroke-dasharray="3 4"/>
 ${rows.map(v=>`<text x="${left-6}" y="${y(v)+4}" text-anchor="end" ${txt(v).length>(compact?5:9)?'textLength="'+(left-10)+'" lengthAdjust="spacingAndGlyphs"':''}>${txt(v)}</text>`).join('')}
 ${marks.map(i=>`<text x="${x(i)}" y="230" text-anchor="middle">${i+1}</text>`).join('')}
 ${values.length<300?`<polyline fill="none" stroke="var(--ice)" opacity=".55" stroke-width="1.3" points="${points.join(' ')}"/>`:''}
 <path fill="none" stroke="var(--ice)" stroke-width="${values.length>300?2:4}" stroke-linecap="round" d="${points.map(([a,b],i)=>success(values[i],p)?'M'+a+' '+b+'h.01':'').join('')}"/>
 <path fill="none" stroke="var(--warn17a)" stroke-width="2" d="${points.map(([a,b],i)=>!success(values[i],p)?'M'+a+' '+b+'m-3 -3l6 6m-6 0l6 -6':'').join('')}"/>
 </svg>`
}

const field=(k,title,min,max,step='any')=>`<label class="control15">${title}<input id="ac-${k}" type="number" required min="${min}" max="${max}" step="${step}"></label>`
const line=(k,v)=>`<div class="read14"><span>${k}</span><output>${v}</output></div>`
export function acceptancePage({root,download,save,go}){
 const p=designPlan(new URLSearchParams(location.search))
 const robot=p.r,part=robot.parts[p.output],unit=part.unit
 const option=(val,title,selected)=>`<option value="${val}" ${selected?'selected':''}>${title}</option>`
 root.innerHTML=`<div class="catalog12 studio14 lab15 acceptance17">
 <div class="title12"><h1>Bench verification</h1><div class="actions12">
 <button id="ac-save">Save plan</button><button id="ac-export" class="primary">Export report</button></div></div>
 <div class="grid15">
 <div class="left15">
 <section class="panel12">
 <div class="line12"><h2>${part.out}${unit?' · '+unit:''}</h2><span id="ac-origin"></span></div>
 <div id="ac-plot"></div>
 <div class="line12"><span id="ac-bandlabel"></span><span id="ac-fails"></span></div>
 <div id="ac-stats" aria-live="polite"></div>
 <details id="ac-data"><summary>Run log</summary><div id="ac-log"></div></details>
 </section>
 <section class="panel12"><div class="line12"><h2>Measurements</h2><button id="ac-reset">Clear series</button></div>
 <form id="ac-entry"><label for="ac-value" id="ac-label"></label>
 <input type="number" maxlength="24" id="ac-value" min="-1e12" max="1e12" step="any" required><button class="primary">Add</button></form>
 <div class="tools15"><input hidden id="ac-file" type="file" accept=".csv,text/csv">
 <button id="ac-load">Import CSV</button><button id="ac-sheet">Blank sheet</button><button id="ac-csv">Export readings</button><button id="ac-demo">Load example</button></div>
 <p role="alert" id="ac-error"></p><p id="ac-source"></p>
 <details><summary>CSV format</summary><p>Use a single value column or the provided run,value,unit sheet in UTF-8. Keep run numbers in order, starting at 1. Use decimal points and ${unit||'1 for dimensionless values'}. Leave only future readings blank.</p></details>
 </section>
 </div><div class="right15"><section class="panel12">
 <h2>Test plan</h2>
 <form id="ac-plan">
 <label class="control15">Robot<select id="ac-robot">${robots.map(r=>option(r.id,r.name,r===robot)).join('')}</select></label>
 <label class="control15">Output<select id="ac-output">${robot.parts.map((m,i)=>option(i,m.out,i===p.output)).join('')}</select></label>
 ${field('target','Target '+unit,-1e10,1e10)}
 ${field('band','Tolerance ± '+unit,1e-10,1e10)}
 ${field('required','Min. yield %',1,99.9)}
 ${field('planned','Runs',5,maxRuns,1)}
 </form>
 <div id="ac-rule"></div><p id="ac-planError" role="alert"></p>
 <details><summary>Model inputs</summary>
 ${robot.inputs.map(([nm,u],i)=>line(nm,p.v[i]+' '+u)).join('')}${line('Predicted output',fmt(p.nominal)+' '+unit)}
 <p>${robot.model}</p></details>
 </section>
 <details class="model12"><summary>Decision rule</summary>
 <p>Choose the target, tolerance and run count before collecting new measurements. Use independent trials at the same operating point. Adjacent camera frames usually share errors.</p>
 <p>A trial succeeds within the inclusive band. At the planned count, the lower limit of the two-sided 95% Wilson score interval must reach the required yield. If the upper limit falls below it, the series misses the threshold. An overlapping interval is inconclusive.</p>
 <p>Interim estimates are descriptive. Repeated testing, changing the plan after seeing results, or calibration errors can invalidate this comparison. Meeting a threshold for one output cannot establish hardware safety.</p></details>
 <div class="refs12"><a id="ac-tol">Tolerance analysis</a><a href="/builder?${new URLSearchParams({robot:robot.id,...pack(p.v)})}">Robot builder</a></div>
 </div></div></div>`
 const panel=root.querySelector('.acceptance17'),$=id=>panel.querySelector('#ac-'+id)
 const keys=['target','band','required','planned']
 keys.forEach(k=>$(k).value=p[k])
 let data=[],origin='empty',upload=false,confirm=false
 const local=()=>origin!=='demo'&&origin!=='empty'
 const filename=()=>robot.id+'-'+origin+'-verification'
 const valid=()=>keys.every(k=>$(k).validity.valid)&&Math.abs(+cons('target'))*Number.EPSILON*2<+cons('band')
 const cons=k=>$(k).value
 const plot=()=>drawChart($('plot'),p,data)
 function drawLog(){
  if(!$('data').open)return
  $('log').innerHTML=data.map((x,i)=>`<div class="read14"><span>Run ${i+1}</span><output class="${success(x,p)?'':'ac-bad'}">${success(x,p)?'':'Outside · '}${x} ${unit}</output></div>`).join('')
 }
 function update(){
  confirm=false
  const locked=local()||upload
  const a=assess(p,data),rule=acceptanceRule(p),demo=origin==='demo'
  const query=new URLSearchParams(settings(p))
  history.replaceState({},'','/acceptance?'+query)
  $('tol').href='/tolerances?'+query
  ;[...$('plan').elements].forEach(input=>input.disabled=locked)
  $('rule').innerHTML=rule.allowed<0?`<p class="ac-bad">Even perfect results need at least ${rule.min} runs. Increase the plan or revise the required yield before starting.</p>`:
   line('Minimum in band',rule.k+' / '+p.planned)+line('Allowed misses',rule.allowed)
  $('origin').textContent=source[origin]+' · '+a.n+' / '+p.planned
  $('bandlabel').textContent='Band '+fmt(p.target-p.band)+' to '+fmt(p.target+p.band)+' '+unit
  $('fails').textContent=a.n?(a.n-a.k)+' outside band':''
  $('fails').className=a.n>a.k?'ac-bad':''
  $('stats').innerHTML=a.n?`
   <div class="ac-result"><strong>${pct(a.k/a.n)}</strong><span>${a.k} of ${a.n} in band</span></div>
   <div class="ac-gauge" aria-hidden="true"><div style="left:${100*a.low}%;width:${100*(a.high-a.low)}%"></div><i style="left:${p.required}%"></i><b style="left:${100*a.k/a.n}%"></b></div>
   <div class="line12"><span>95% Wilson interval · ${pct(a.low)}–${pct(a.high)}</span><span>Required ${p.required}%</span></div>
   <p><strong>${demo?'Example · ':''}${a.status}</strong></p>${line('Mean',fmt(a.mean)+' '+unit)}${line('Sample SD',a.sd===null?'—':fmt(a.sd)+' '+unit)}`
   :'<p>Enter the first measurement or import a CSV to lock the plan.</p>'
  $('reset').hidden=origin==='empty'
  $('reset').disabled=upload
  $('reset').textContent=demo?'Clear example':'Clear series'
  $('demo').hidden=locked||demo
  $('entry').hidden=local()&&a.n>=p.planned
  $('label').textContent='Run '+(demo?1:a.n+1)+(unit?' · '+unit:'')
  $('load').hidden=local()
  $('data').hidden=!a.n
  $('data').ontoggle=drawLog
  $('log').replaceChildren()
  drawLog()
  $('source').textContent=demo?'Synthetic example with illustrative noise. Adding or importing a reading replaces the example.':
    'Readings stay in this tab. Export before leaving. Save plan stores only settings.'
  setEnabled()
  plot()
 }
 function setEnabled(){
  const bad=!valid()
  $('planError').textContent=bad?'Check the plan ranges and decimal precision. Results show the last valid plan.':''
  for(const k of ['save','load','demo','sheet','export','csv'])$(k).disabled=bad||upload||(['export','csv'].includes(k)&&!data.length)
  for(const el of $('entry').elements)el.disabled=bad||upload
  if(bad)$('tol').removeAttribute('href')
 }
 $('plan').onsubmit=e=>e.preventDefault()
 keys.forEach(k=>$(k).oninput=()=>{
  if(!valid()){setEnabled();return}
  keys.forEach(key=>p[key]=+cons(key))
  if(origin==='demo')data=example(p)
  update()
 })
 $('robot').onchange=e=>go('/acceptance?robot='+e.target.value)
 $('output').onchange=e=>go('/acceptance?'+new URLSearchParams({robot:robot.id,...pack(p.v),output:e.target.value}))
 function replace(rows,from){
  data=rows;origin=from;$('error').textContent='';$('value').value='';update()
 }
 $('demo').onclick=()=>replace(example(p),'demo')
 $('reset').onclick=()=>{
  if(local()&&!confirm){confirm=true;$('reset').textContent='Confirm clear';$('error').textContent='Clearing removes all local readings.';return}
  replace([],'empty')
 }
 $('entry').onsubmit=e=>{
  e.preventDefault()
  const value=numeric($('value').value)
  if(!finite(value)||!valid()||upload||local()&&data.length>=p.planned)return
  replace(local()?[...data,value]:[value],['csv','mixed'].includes(origin)?'mixed':'manual')
  if(!$('entry').hidden)$('value').focus()
 }
 $('load').onclick=()=>$('file').click()
 $('file').onchange=async e=>{
  const file=e.target.files[0]
  e.target.value=''
  if(!file||local()||upload||!valid())return
  upload=true;update()
  try{
   if(file.size>1e6)throw Error('Use a CSV under 1 MB.')
   const rows=readMeasurements(await file.text(),p)
   if(!panel.isConnected)return
   data=rows;origin='csv';$('value').value='';$('error').textContent=''
  }catch(err){$('error').textContent=err.message}
  finally{upload=false;if(panel.isConnected)update()}
 }
 $('save').onclick=()=>save('snapshot',robot.name+' · verification plan',{module:'DesignBench',state:{
  settings:{...settings(p),stage:'acceptance'},scope:'Plan only. Measurements excluded.',source:robot.name+' · verification plan',table:planRows(p)}})
 $('sheet').onclick=()=>download(robot.id+'-run-sheet.csv',sheet(p),'text/csv')
 $('csv').onclick=()=>download(filename()+'.csv',sheet(p,data),'text/csv')
 $('export').onclick=()=>download(filename()+'.md',report(p,data,origin),'text/markdown')
 const observer=typeof ResizeObserver==='function'?new ResizeObserver(plot):null
 observer?.observe($('plot'))
 replace(example(p),'demo')
 return ()=>observer?.disconnect()
}
