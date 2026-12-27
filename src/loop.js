import {robots} from './library.js'
import {pack} from './engineering.js'
import {robotFor} from './tolerance-core.js'
import {parameters,query,startSeed,runSpec,auditCSV,protocol,analyseSheet} from './loop-audit.js'
const $=id=>document.getElementById('ld'+id)
const F=x=>String(+x.toPrecision(5)),P=x=>(100*x).toFixed(1)+'%',pp=x=>(x>0?'+':'')+(100*x).toFixed(1)
const url=(path,settings)=>'/'+path+'?'+new URLSearchParams(settings)
const field=(label,k,x,min,max,step='any')=>`<label>${label}<input required type="number" step="${step}" min="${min}" max="${max}" value="${x}" name="${k}"></label>`
const options=(list,active)=>list.map(([id,t])=>`<option value="${id}" ${active===id?'selected':''}>${t}</option>`).join('')
const svg=(inside,label)=>`<svg viewBox="0 0 680 290" role="img" aria-label="${label}">${inside}</svg>`
const grid=Array.from({length:5},(_,i)=>`<path d="M15 ${22+59*i}H665" stroke="var(--border)"/>`).join('')
function distribution(s,a){
 const samples=a.baseline.samples.concat(a.best.samples)
 const lo=Math.min(...samples),hi=Math.max(...samples),pad=Math.max(hi-lo,s.band)*.06
 const l=lo-pad,h=hi+pad,n=80,w=650/n,x=v=>Math.min(665,Math.max(15,15+650*(v-l)/(h-l)))
 function bins(set){
  const b=Array(n).fill(0)
  for(const v of set)b[Math.min(n-1,Math.floor((v-l)*n/(h-l)))]++
  return b
 }
 const base=bins(a.baseline.samples),best=bins(a.best.samples)
 const peak=Math.max(...base,...best),y=v=>258-236*v/peak
 const min=x(s.target-s.band),max=x(s.target+s.band)
 const marks=[0,.25,.5,.75,1].map(t=>`<text x="${15+t*650}" y="282" text-anchor="${t===0?'start':t===1?'end':'middle'}">${F(l+t*(h-l))}</text>`).join('')
 const path=best.map((v,i)=>'V'+y(v)+'H'+(15+(i+1)*w)).join('')
 return svg(`${grid}<rect x="${min}" y="10" width="${max-min}" height="248" fill="var(--ice)" opacity=".09"/>
 ${[s.target-s.band,s.target+s.band].filter(v=>v>=l&&v<=h).map(v=>`<path d="M${x(v)} 10V258" stroke="var(--ice)" stroke-dasharray="4 4"/>`).join('')}
 ${base.map((v,i)=>`<rect x="${15+w*i}" y="${y(v)}" width="${w-1}" height="${258-y(v)}" fill="var(--g2)" opacity=".4"/>`).join('')}
 <path d="M15 258${path}V258" stroke="var(--ice)" stroke-width="2" fill="var(--ice)" fill-opacity=".11"/>
 ${marks}${base.map((v,i)=>`<rect x="${15+i*w}" y="8" width="${w}" height="250" fill="transparent"><title>${F(l+(h-l)*(i+.5)/n)} · ${v} baseline · ${best[i]} proposed</title></rect>`).join('')}`,
 'Holdout distribution. Peak bin '+peak+' samples. Shaded band shows the specification.')
}
function traces(s,runs){
 const rates=runs.flatMap(rows=>rows.map(v=>v.rate))
 const lo=Math.max(0,Math.min(...rates)-.02),hi=Math.min(1,Math.max(...rates)+.02)
 return svg(grid+runs.map((rows,i)=>{
 const pts=rows.map(v=>[15+(v.round-1)/Math.max(1,s.rounds-1)*650,258-(v.rate-lo)*236/(hi-lo)])
 return `<g stroke="${i%2?'var(--g2)':'var(--ice)'}"><polyline fill="none" stroke-width="2" stroke-dasharray="${i<2?'none':'6 4'}" points="${pts.join(' ')}"/>${pts.map(([x,y],j)=>`<circle cx="${x}" cy="${y}" r="3"><title>Search ${i+1} · round ${j+1} · ${P(rows[j].rate)}</title></circle>`).join('')}</g>`
 }).join('')+`<text x="15" y="16">${P(hi)}</text><text x="15" y="282">${P(lo)}</text><text x="665" y="282" text-anchor="end">${s.rounds} rounds</text>`,'Training fraction in band by round')
}
export function loopPage({root,save,download,toast,go}){
 const q=new URLSearchParams(location.search),s=parameters(q),r=robotFor(s.robot),p=r.parts[s.output],unit=p.unit||'1'
 const settings={lab:'loop',...query(s)}
 let workers=[],dead=false,scene=null,a=null,mode='distribution',seq=0,measured=null
 const runs=Array.from({length:s.restarts},()=>[])
 const total=()=>runs.reduce((sum,row)=>sum+(row.at(-1)?.candidates||0),0)
 const action=(id,t)=>`<button id="ld${id}" disabled>${t}</button>`
 const link=(page,title,v,extra={})=>`<a class="button" href="${url(page,{robot:s.robot,...pack(v),...extra})}">${title}</a>`
 const label=([name,u])=>name+(u?' · '+u:'')
 root.innerHTML=`<div class="catalog12 studio14 ld18">
 <div class="title12"><h1>Automated design</h1><div class="actions12"><a href="/design-study" class="button">Benchmark</a><select aria-label="Robot" id="ldrobot">${options(robots.map(x=>[x.id,x.name]),s.robot)}</select>${action('save','Save trial')}</div></div>
 <div class="ld-layout"><div class="ld-main">
 <section class="panel12 ld-mainpanel"><div class="ld-top"><div><span class="ld-kicker">Simulated yield</span><div id="ldyield" class="ld-number">—</div></div><div id="lddiff"></div></div>
 <nav aria-label="Result view" id="ldtabs"><button data-view="distribution" aria-pressed="true">Holdout</button><button data-view="history">Search</button><button data-view="model">3D assembly</button></nav>
 <div id="ldplot"></div><div id="ldlegend"></div>
 <div role="status" id="ldstatus">Preparing search…</div></section>
 <section id="ldchoice" class="panel12" hidden></section>
 <section class="panel12" id="ldbench" hidden><h2>Bench comparison</h2><p>Test both configurations once per block. The sheet randomises their order across 30 blocks. Record ${p.out.toLowerCase()} in ${unit} under “measurement”.</p>
 <div class="actions12"><button id="ldprotocol">Download run sheet</button><button id="ldupload">Import measurements</button><input id="ldfile" type="file" accept=".csv,text/csv" hidden></div>
 <div id="ldmeasure" role="status"></div><p>Measurements stay in this tab. Export a report to keep the summary. Inspect physical limits and reset the apparatus between trials.</p></section>
 <details class="model12"><summary>Model and search method</summary><p>${r.model}</p>
 <p>Each search uses stratified proposals, differential evolution and local refinement. Each candidate faces 256 common training draws. A higher fraction in band wins, followed by smaller target RMSE and less movement from the starting point.</p>
 <p>${s.restarts>1?'A second screen ranks all finalists and the baseline on 1,024 fresh draws. ':''}A separate 4,096 paired draws evaluate the selected design and baseline. The approximate 95% interval for the change combines Wilson intervals for gains and losses with a Bonferroni correction. It covers sampling uncertainty under this model.</p>
 <p>Search radius is a fraction of each input’s full allowed range. Input variation is uniform and independent around each setting, clipped to the model domain. A lock fixes the nominal value during search. Locked inputs still vary in trials. Zero has zero relative variation. Bead counts round to whole numbers.</p>
 <p>Results guide prototype tests. Model assumptions, tolerance truncation and repeated use of the same holdout can all bias conclusions. Use a fresh seed before drawing conclusions.</p></details>
 </div>
 <div class="ld-side"><form id="ldform" class="panel12">
 <div class="ld-top"><h2>Objective</h2><a href="/loop?robot=${s.robot}">Reset</a></div>
 <select id="ldout" aria-label="Response">${options(r.parts.map((x,i)=>[i,x.out+' · '+(x.unit||'1')]),s.output)}</select>
 <div class="ld-pair">${field('Target','target',s.target,-1e10,1e10)}${field('Allow ±','band',s.band,1e-14,1e10)}</div>
 <h2>Design inputs</h2><div class="ld-edit ld-label"><span>Parameter</span><span>Baseline</span><span>Lock</span></div>
 ${r.inputs.map((d,i)=>`<div class="ld-edit"><label for="ldv${i}">${label(d)}</label><input id="ldv${i}" name="input${i}" type="number" required min="${d[2]}" max="${d[3]}" step="${r.id==='chain'&&i===2?1:'any'}" value="${s.v[i]}"><label><input type="checkbox" name="lock${i}" aria-label="Lock ${d[0]}" ${s.locked[i]?'checked':''}></label></div>`).join('')}
 <div class="ld-pair">${field('Input variation ±%','spread',s.spread,0,50)}${field('Search radius %','radius',s.radius,0,100,1)}</div>
 <details><summary>Search settings</summary><div class="ld-pair">${field('Searches','restarts',s.restarts,1,4,1)}${field('Rounds','rounds',s.rounds,1,100,1)}</div>${field('Seed','seed',s.seed,0,4294967295,1)}</details>
 <button type="submit" id="ldrun" class="primary">Run search</button><button type="button" id="ldstop">Cancel</button>
 <div id="lddirty" role="status"></div></form>
 <div class="panel12" id="ldexport" hidden><h2>Experiment record</h2><div class="actions12"><button id="ldreport">Report</button><button id="ldcsv">Paired CSV</button><button id="ldjson">JSON</button><button id="ldcopy">Copy setup link</button></div></div>
 </div></div></div>`
 const stop=()=>{workers.forEach(w=>w.terminate());workers=[]}
 function redraw(){
  const id=++seq
  scene?.destroy();scene=null
  const plot=$('plot'),legend=$('legend')
  plot.classList.toggle('ld-model',mode==='model')
  for(const btn of $('tabs').querySelectorAll('button'))btn.setAttribute('aria-pressed',String(btn.dataset.view===mode))
  if(mode==='model'){
   plot.innerHTML='<div id="model14"></div>'
   legend.textContent='Concept geometry · '+(a?'selected design':'starting design')
   import('/assembly.js').then(({mountAssembly})=>{
    if(!dead&&seq===id)scene=mountAssembly(document.getElementById('model14'),r,(a?.best.v||s.v).slice(),toast)
   }).catch(()=>{if(!dead&&seq===id)plot.textContent='3D unavailable. Open the design in Robot builder.'})
  }else if(mode==='history'||!a){
   plot.innerHTML=traces(s,runs)
   legend.innerHTML=runs.map((run,i)=>`<span>Search ${i+1} · ${run.length?P(run.at(-1).rate):'—'}</span>`).join('')
  }else{
   plot.innerHTML=distribution(s,a)
   legend.innerHTML=`<span class="ld-base">Starting design</span><span class="ld-new">Selected</span><span>${F(s.target-s.band)} – ${F(s.target+s.band)} ${unit}</span>`
  }
 }
 function show(){
  const {best:b,baseline:o}=a
  const extra={output:s.output,target:s.target,band:s.band,spread:s.spread,seed:s.seed}
  const verdict=a.low>0?'Higher simulated yield':a.high<0?'Lower simulated yield':'No clear yield difference'
  $('yield').textContent=P(b.rate)
  $('diff').innerHTML=`<strong>${pp(a.delta)} pp</strong><span>Baseline ${P(o.rate)}</span>`
  $('status').textContent=total().toLocaleString('en-GB')+' candidates across '+s.restarts+' search'+(s.restarts===1?'':'es')+' · '+b.hits.toLocaleString('en-GB')+' of 4,096 fresh trials in band'
  $('stop').hidden=true
  for(const key of ['choice','bench','export'])$(key).hidden=false
  $('save').disabled=false
  const row=(name,x,y)=>`<div class="ld-result"><span>${name}</span><output>${x}</output><output>${y}</output></div>`
  $('choice').innerHTML=`<div class="ld-top"><h2>${verdict}</h2><span>${a.index===-1?'Baseline retained':'Search '+((a.index??0)+1)+' · round '+b.round}</span></div>
  <p>95% interval for change · ${pp(a.low)} to ${pp(a.high)} percentage points. ${a.gain} trials moved into range and ${a.loss} moved out.</p>
  ${row('Configuration','Baseline','Selected')}
  ${r.inputs.map((d,i)=>row(label(d),F(s.v[i]),F(b.v[i]))).join('')}
  ${row('Target RMSE · '+unit,F(o.rms),F(b.rms))}${row('Below / above band',o.below+' / '+o.above,b.below+' / '+b.above)}
  <div class="actions12">${link('builder','Edit design',b.v)}${link('tolerances','Check variation',b.v,extra)}${link('acceptance','Verify on bench',b.v,extra)}${r.id==='capsule'?link('servo','Test controller',b.v)+link('resilience','Stress test',b.v):link('twin','Sensor twin',b.v,extra)}</div>
  <details><summary>Most extreme trial · ${F(b.worst.value)} ${unit}</summary><p>${r.inputs.map((d,i)=>d[0]+' '+F(b.worst.v[i])+' '+d[1]).join(' · ')}</p>${link('builder','Inspect extreme case',b.worst.v)}</details>
  <div class="actions12"><a class="button" href="${url('loop',{...settings,...pack(b.v),seed:(s.seed+1)>>>0})}">Refine with fresh seed</a></div>`
  redraw()
 }
 function summary(){
  const compact=({samples,...rest})=>rest
  return {schema:'micromotion.loop/1',model:r.model,settings,inputs:r.inputs.map(label),output:p.out,unit,
   candidates:total(),history:runs,searchSeeds:runs.map((_,i)=>startSeed(s,i)),audit:{...a,history:undefined,best:compact(a.best),baseline:compact(a.baseline)},bench:measured}
 }
 $('report').onclick=()=>{
  const {best:b,baseline:o}=a
  download('design-'+r.id+'.md',`# ${r.name} · design study

${r.model}

Goal · ${p.out} ${s.target} ± ${s.band} ${unit}. Uniform input variation ±${s.spread}%.

|Input|Baseline|Selected|
|---|---:|---:|
${r.inputs.map((d,i)=>'|'+label(d)+'|'+s.v[i]+'|'+b.v[i]+'|').join('\n')}

## Simulation
${total()} candidate evaluations. ${s.restarts} seeded searches, ${s.rounds} rounds each.
${o.hits} vs ${b.hits} of 4096 paired held-out draws in range.
Change ${pp(a.delta)} percentage points (approximate 95% interval ${pp(a.low)} to ${pp(a.high)}).
Worst selected response by target error · ${b.worst.value} ${unit}.

## Bench data
${measured?measurementText(measured):'No measurements imported.'}

[Reproduce settings](${location.origin+url('loop',settings)})
`,'text/markdown')
 }
 $('copy').onclick=async()=>{const href=location.origin+url('loop',settings);try{await navigator.clipboard.writeText(href);toast('Setup link copied')}catch{const el=document.createElement('input');el.value=href;el.readOnly=true;el.setAttribute('aria-label','Setup link');$('copy').replaceWith(el);el.select()}}
 $('json').onclick=()=>download('design-'+r.id+'.json',JSON.stringify(summary(),null,2),'application/json')
 $('csv').onclick=()=>download('paired-'+r.id+'.csv',auditCSV(s,a),'text/csv')
 $('protocol').onclick=()=>download('bench-'+r.id+'.csv',protocol(s,a),'text/csv')
 $('upload').onclick=()=>$('file').click()
 function measurementText(m){
  return `Imported · ${m.n}/30 blocks. In band · baseline ${m.k[0]}, selected ${m.k[1]}. Target RMSE · ${m.rms.map(F).join(' vs ')} ${unit}. Mean measured minus nominal · ${m.bias.map(F).join(' vs ')} ${unit}. ${m.wins} gains, ${m.losses} losses. ${m.n<30?'Complete all blocks before interpreting the result.':'These counts describe this sample only.'}`
 }
 $('file').onchange=async e=>{
  const f=e.target.files[0];if(!f)return
  e.target.value=''
  try{
   if(f.size>1e6)throw Error('Use a file under 1 MB.')
   const txt=await f.text();if(dead)return
   measured=analyseSheet(txt,s,a)
   $('measure').textContent=measurementText(measured)
  }catch(err){if(!dead){measured=null;$('measure').textContent=err.message}}
 }
 $('save').onclick=()=>save('snapshot',r.name+' · automated design',{module:'DesignBench',state:{settings,source:r.name+' · simulated',scope:r.model,results:{...summary().audit,bench:measured},table:[['Input','Baseline','Selected'],...r.inputs.map((d,i)=>[label(d),s.v[i],a.best.v[i]])]}})
 $('robot').onchange=e=>go('/loop?robot='+e.target.value)
 $('out').onchange=e=>go(url('loop',{...pack(s.v),robot:s.robot,output:e.target.value}))
 $('form').oninput=()=>{$('dirty').textContent='Results use the previous settings until you run again.'}
 $('form').onsubmit=e=>{
  e.preventDefault()
  const next={...settings,locks:0}
  for(const el of $('form').querySelectorAll('[name]')){
   if(el.type==='checkbox'){if(el.checked)next.locks+=1<<+el.name.slice(4)}
   else next[el.name]=el.value
  }
  go(url('loop',next))
 }
 $('tabs').onclick=e=>{if(e.target.dataset.view){mode=e.target.dataset.view;redraw()}}
 function failed(message){stop();$('status').textContent=message;$('stop').hidden=true}
 $('stop').onclick=()=>failed('Search cancelled. Run again to restart.')
 function spawn(data,receive){
  try{
   const w=new Worker('/loop-worker.js',{type:'module'});workers.push(w)
   w.onmessage=e=>{
    if(dead||!workers.includes(w))return
    if(e.data.error)return failed(e.data.error)
    receive(e.data)
   }
   w.onerror=e=>{e.preventDefault();if(!dead&&workers.includes(w))failed('Search worker unavailable. Reload to retry.')}
   w.postMessage(data)
  }catch{failed('Enable browser workers to run this experiment.')}
 }
 let done=0
 redraw()
 runs.forEach((row,i)=>spawn({s:runSpec(s,i)},msg=>{
  if(msg.progress){
   row.push(msg.progress)
   $('status').textContent=total()+' evaluations · '+runs.reduce((t,row)=>t+row.length,0)+' / '+s.rounds*s.restarts+' rounds'
   if(mode!=='model'&&msg.progress.round%4===0)redraw()
  }else if(++done===runs.length){
   stop()
   if(done===1){a=msg.result;show()}
   else spawn({s,finalists:runs.map(row=>({v:row.at(-1).v,round:row.at(-1).found}))},msg=>{stop();a=msg.audit;show()})
  }
 }))
 return ()=>{dead=true;stop();scene?.destroy()}
}
