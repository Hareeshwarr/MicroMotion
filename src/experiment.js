import {projectAction,experimentLink} from './research-project.js'
import {projectStore} from './projects.js'
import {subject} from './library-core.js'
import {examples,run,convert,extract} from './paper-core.js'
import catalog from './research-catalog.json'
import seed from './world-seed.json'
import {cleanDOI,indexRecords,reference} from './graph-core.js'
import {$,el,download,link,lookup} from './world-ui.js'
const lib=indexRecords(seed,catalog),study=$('pxStudy'),method=$('pxMethod'),fields=$('pxFields')
const names={sampling:'Camera sampling',mobility:'Swimmer mobility',capsule:'Capsule repeats',track:'Trajectory sampling',speed:'Signed speed comparison'}
const axes={sampling:['Time (ms)','Drive','Camera frames'],mobility:['Stroke','Reported','Model'],capsule:['Repeat','Published peak','Run speed'],track:['Lag (s)','All frames','Thinned'],speed:['Time (s)','Reference','Interpolated']}
let chosen,example,mode,values={},bindings={},result,synthetic=false,tracks,epoch=0,sourceText
let saveRun,pending,restoreProject,restoreKey,expected
const restore=new URLSearchParams(location.hash.slice(1))
try{
 if(restore.has('project')){
  const p=projectStore(localStorage).read(restore.get('project'))
  const pin=p.items.find(r=>r.localRun&&r.local===restore.get('run'))
  if(pin&&pin.url===experimentLink(new URLSearchParams(location.search).get('doi'))){
   pending=pin.localRun;restoreProject=p.id;restoreKey=location.hash
  }
 }
}catch{}
const fmt=n=>String(+n.toPrecision(6))
for(const [doi,ex] of Object.entries(examples))study.add(new Option(ex.label,doi))
study.add(new Option('Other DOI or pasted text','manual'))
function action(name,click){
 const b=el('button',name,'outline');b.type='button';b.onclick=click;return b
}
function control(id,title,unit,initial,opts,min,max){
 const input=el(opts?'select':'input'),label=el('label',title+(unit?' ('+unit+')':''))
 input.id='px-'+id
 if(opts)for(const [v,k] of opts)input.add(new Option(k,v))
 else {input.type='number';input.min=min;input.max=max;input.step='any'}
 input.value=initial
 input.oninput=()=>{delete bindings[id];calculate()}
 label.append(input);fields.append(label)
 values[id]={input,unit}
 return input
}
function review(){
 const list=$('pxValues'),text=$('pxText').value,matches=extract(text)
 $('pxHint').textContent=matches.length+' candidate values · first 60 decimal quantities with supported units. Check the context before applying a value.'
 list.replaceChildren()
 for(const m of matches){
  const row=el('div')
  row.append(el('strong',m.literal),el('div',m.context))
  for(const [key,{unit,input}] of Object.entries(values)){
   if(!unit||input.tagName!=='INPUT')continue
   const number=convert(m,unit)
   if(number===null||number<input.min*1||number>input.max*1)continue
   row.append(action('Use as '+input.parentNode.firstChild.textContent.split(' (')[0]+' →',()=>{
    input.value=number;bindings[key]={...m,source:text===sourceText?chosen.locator:'User excerpt',converted:number,targetUnit:unit}
    calculate();input.focus()
   }))
  }
  list.append(row)
 }
}
function draw(r){
 const box=$('pxChart'),[xlabel,ref,obs]=axes[mode]
 let series=r.points.map(([x,y])=>[x,y]),base=r.points.map(([x,,z])=>[x,z])
 if(mode==='sampling'){
  const hz=+values.hz.input.value
  base=Array.from({length:401},(_,i)=>[i*10/hz,Math.cos(2*Math.PI*i/100)])
  series=series.map(([t,y])=>[t*1000,y]).filter(([t])=>t<=4000/hz+1e-8)
 }
 const all=base.concat(series),xs=all.map(v=>v[0]),ys=all.map(v=>v[1])
 let left=Math.min(...xs),right=Math.max(...xs),lo=Math.min(0,...ys),hi=Math.max(0,...ys)
 if(lo===hi)hi=lo+1
 if(left===right)left=0
 const W=Math.max(294,Math.round(box.clientWidth||620)),H=245
 const X=t=>64+(W-84)*(t-left)/(right-left),Y=y=>18+(hi-y)*166/(hi-lo)
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg')
 svg.setAttribute('viewBox','0 0 '+W+' '+H)
 svg.setAttribute('role','img');svg.setAttribute('aria-label',r.label+' by '+xlabel)
 const add=(tag,props,text)=>{
  const node=document.createElementNS(svg.namespaceURI,tag)
  for(const [k,v] of Object.entries(props))node.setAttribute(k,v)
  if(text!=null)node.textContent=text
  svg.append(node)
 }
 const label=(x,y,t,anchor='middle')=>add('text',{x,y,'text-anchor':anchor,fill:'currentColor','font-size':11},t)
 const short=n=>String(+n.toPrecision(3)).length>7?n.toExponential(1):String(+n.toPrecision(3))
 for(let i=0;i<=4;i++){
  const v=lo+(hi-lo)*i/4,y=Y(v)
  add('line',{x1:62,x2:W-19,y1:y,y2:y,stroke:'var(--line)'})
  label(55,y+4,short(v),'end')
 }
 const ticks=['capsule','mobility','track'].includes(mode)?xs.slice(0,base.length):[left,(left+right)/2,right]
 ticks.forEach((t,i)=>{if(ticks.length<=6||i%Math.ceil(ticks.length/5)===0||i===ticks.length-1)label(X(t),207,short(t),i===ticks.length-1?'end':'middle')})
 label((W+40)/2,232,xlabel)
 for(const [points,color,i] of [[base,'currentColor',0],[series,'var(--signal)',1]]){
  if(mode!=='sampling'||!i)add('polyline',{points:points.map(([x,y])=>X(x)+','+Y(y)).join(' '),fill:'none',stroke:color,'stroke-width':1.8,'stroke-dasharray':!i&&mode!=='sampling'?'5 4':'none'})
  if(mode!=='sampling'||i)for(const [x,y] of points)add('circle',{cx:X(x),cy:Y(y),r:i?3.5:4.5,fill:i?color:'var(--bg)',stroke:color})
 }
 box.replaceChildren(svg)
 $('pxLegend').replaceChildren(el('b',obs),'  /  '+ref+'  ·  '+(mode==='sampling'?('normalised amplitude, first four cycles'+(r.samplesPerCycle*4>=100?' · first 100 samples shown':'')):mode==='speed'?'travel in mm':r.unit))
}
function calculate(){
 const p={}
 for(const [k,{input}] of Object.entries(values))p[k]=input.type==='textarea'?input.value:input.value===''?NaN:Number(input.value)
 if(mode==='capsule')p.synthetic=synthetic
 result=null
 const target=$('pxResult')
 target.replaceChildren()
 try{
  if(mode==='track'&&!tracks)throw Error('Loading calibrated tracks…')
  const r=run(mode,p,tracks?.[p.track])
  if(mode==='sampling'&&example?.mode==='sampling'){$('pxNext').textContent='Plan capture →';$('pxNext').href='/bench/capture?hz='+p.hz+'&fps='+p.fps}
  $('pxTitle').textContent=r.label+' · '+r.unit
  for(const [label,num] of [[axes[mode][1],r.baseline],[mode==='capsule'?'Mean':mode==='sampling'?'Apparent':axes[mode][2],r.observed],['Difference',r.difference]]){
   const d=el('div');d.append(el('small',label),el('strong',fmt(num)));target.append(d)
  }
  $('pxMeaning').textContent=r.detail+(mode==='sampling'?' '+fmt(r.samplesPerCycle)+' frames per cycle.':r.percent===null?'':' Signed difference '+fmt(r.percent)+'% of the absolute reference.')
  $('pxOrigin').textContent=r.origin
  draw(r)
  result={parameters:p,output:r}
 }catch(err){
  $('pxTitle').textContent=names[mode]
  for(const id of ['pxMeaning','pxLegend','pxOrigin'])$(id).replaceChildren()
  $('pxChart').replaceChildren(el('p',err.message))
 }
 $('pxCsv').disabled=!result
 if(saveRun)saveRun.disabled=!result
 $('pxJson').disabled=$('pxReport').disabled=!result
}
function configure(){
 mode=method.value;values={};bindings={};synthetic=false;fields.replaceChildren()
 const preset=$('pxPresets')
 preset.replaceChildren()
 const matched=example?.mode===mode
 $('pxLimit').textContent=matched?example.note:mode==='sampling'?'This generic timing check assumes one sinusoidal drive, ideal exposure and uniform frame timing. Enter your own values.':'Check axis, units, elapsed time and test conditions. A speed comparison alone does not reproduce a paper.'
 $('pxNext').textContent=matched?'Related workspace →':''
 $('pxNext').hidden=!matched
 if(matched)$('pxNext').href=example.path
 if(mode==='sampling'){
  control('hz','Drive','Hz',matched?300:'',null,.1,100000)
  const fps=control('fps','Camera','fps',240,null,1,1e6)
  if(matched)bindings.hz={source:chosen.locator,literal:'300 Hz',converted:300}
  for(const f of [240,600,1200,3000])preset.append(action(f+' fps',()=>{fps.value=f;fps.oninput()}))
 }else if(mode==='mobility')control('steps','Steps per stroke','',64,[8,16,32,64,128,256,512,1024,2048].map(x=>[x,x]))
 else if(mode==='capsule'){
  control('condition','Published peak','',0,[[0,'15 Hz · 30% duty'],[1,'20 Hz · 50% duty']])
  const label=el('label','Signed travel (mm), seconds'),input=el('textarea')
  input.id='px-rows';input.rows=5;input.maxLength=500
  values.rows={input};input.oninput=calculate
  label.append(input);fields.append(label)
  const load=b=>{synthetic=b;input.value=b?'36,10\n38,10\n37,10\n35,10\n39,10':'';calculate()}
  fields.append(action('Practice data',()=>load(true)),action('Clear',()=>load(false)))
  load(true)
 }else if(mode==='track'){
  if(tracks){
   const list=tracks.flatMap((t,i)=>t.group===example.group?[[i,t.name]]:[])
   control('track','Source file','',list[0][0],list)
   control('lag','Lag in frames','',16,[8,16,24,32].map(x=>[x,x+' · '+x/25+' s']))
   control('stride','Keep every','',4,[[2,'2nd frame'],[4,'4th frame'],[8,'8th frame']])
  }else{
   const id=chosen.doi
   fetch('/api/tracks').then(r=>r.json()).then(rows=>{
    if(!Array.isArray(rows)||rows.length!==20)throw Error()
    tracks=rows
    if(id===chosen.doi&&mode==='track')configure()
   }).catch(()=>{if(id===chosen.doi&&mode==='track')$('pxChart').textContent='Tracks unavailable. Reload with a connection or install the offline library.'})
  }
 }else{
  control('target','Reported speed','mm/s','',null,-1e8,1e8)
  control('travel','Signed travel','mm','',null,-1e7,1e7)
  control('duration','Duration','s','',null,.000001,1e7)
 }
 if(pending&&mode===pending.mode&&(mode!=='track'||tracks)){
  const snapshot=pending
  pending=null
  for(const [k,v] of Object.entries(values)){
   if(Object.hasOwn(snapshot.parameters,k)){
    v.input.value=String(snapshot.parameters[k])
    if(bindings[k]?.converted!==Number(v.input.value))delete bindings[k]
   }
  }
  expected=snapshot.expected
  synthetic=mode==='capsule'&&snapshot.parameters.synthetic===true
  $('pxNotes').value=typeof snapshot.notes==='string'?snapshot.notes.slice(0,3000):''
  $('pxStatus').textContent='Reopened local inputs · recalculated with the current model'
 }
 review();calculate()
 if(expected!==undefined){
  const same=result&&Math.abs(result.output.observed-expected)<=1e-9*Math.max(1,Math.abs(expected))
  $('pxStatus').textContent=same?'Recalculated · matches saved result':'Check inputs · result differs from saved value'
  expected=undefined
 }
}
function setStudy(record){
 ++epoch
 const doi=record?.doi||''
 example=examples[doi];study.value=example?doi:'manual'
 chosen={doi,title:record?.title||'Manual source',authors:record?.authors||[],year:record?.year,locator:example?.locator||record?.origin||'User excerpt'}
 $('pxDoi').value=doi
 $('pxLibrary').href='/research/library'+(doi?'?record='+encodeURIComponent(doi):'')
 $('pxGraph').href='/research/graph'+(doi?'?doi='+encodeURIComponent(doi):'')
 $('pxStatus').textContent=example?'Curated method':doi?'No curated match · choose a manual check':'Enter a DOI or paste methods below.'
 $('pxSource').replaceChildren(doi?link(chosen.title+' ↗','https://doi.org/'+doi):el('strong',chosen.title),el('p',chosen.locator))
 $('pxNotes').value=''
 sourceText=example?.evidence||record?.abstract||''
 $('pxText').value=sourceText
 $('pxExtract').open=!example
 method.replaceChildren()
 for(const key of new Set([example?.mode,'speed','sampling'].filter(Boolean)))method.add(new Option(names[key],key))
 if(pending&&[...method.options].some(o=>o.value===pending.mode))method.value=pending.mode
 else pending=null
 history.replaceState(null,'',experimentLink(doi)+(pending?restoreKey:''))
 saveRun=projectAction($('pxProject'),{...chosen,topic:subject(chosen)},()=>result&&({
  label:names[mode]+' · '+chosen.title.slice(0,120)+(synthetic?' · Practice':''),
  created:new Date().toISOString(),title:chosen.title,mode,expected:result.output.observed,parameters:result.parameters,notes:$('pxNotes').value
 }))
 if(pending&&restoreProject)$('pxProject').querySelector('select').value=restoreProject
 configure()
}
async function find(input){
 const doi=cleanDOI(input)
 if(!doi){$('pxStatus').textContent='Enter a DOI such as 10.21227/tk3a-1g56.';return}
 if(examples[doi]||lib.has(doi)){setStudy(lib.get(doi));return}
 if(pending){setStudy({doi,title:pending.title||doi,origin:'Saved source'});return}
 ++epoch;$('pxDoi').value=doi;$('pxStatus').textContent='Looking up metadata…'
 const ticket=epoch
 try{
  const data=await lookup({doi}),r=data.records[0],record=reference(r,data.provider)
  if(!record||record.doi!==doi)throw Error()
  if(ticket===epoch&&cleanDOI($('pxDoi').value)===doi)setStudy({...record,abstract:r.abstract,origin:r.abstractSource||data.provider})
 }catch{
  if(ticket!==epoch||cleanDOI($('pxDoi').value)!==doi)return
  setStudy(lib.get(doi)||{doi,title:doi,origin:'User DOI · unverified'})
  $('pxStatus').textContent='Online lookup unavailable. Check the source and paste an excerpt.'
 }
}
function save(md){
 if(!result)return
 const report={pointColumns:mode==='sampling'?['seconds','normalised camera sample']:[axes[mode][0],axes[mode][2],axes[mode][1]],schema:'micromotion.experiment.1',created:new Date().toISOString(),source:chosen,mode,parameterUnits:Object.fromEntries(Object.entries(values).map(([k,v])=>[k,v.unit||null])),applied:bindings,...result,limits:$('pxLimit').textContent,notes:$('pxNotes').value}
 if(!md)return download('experiment.json',JSON.stringify(report,null,2))
 const r=result.output,safe=t=>String(t).replace(/[\r\n]+/g,' ').replace(/[\\<>\[\]*_#~\x60]/g,'\\$&')
 const body=['# '+names[mode],safe(chosen.title),chosen.doi?'https://doi.org/'+chosen.doi:'Manual entry',safe(chosen.locator),report.created,'## '+r.label,'Reference '+r.baseline+' '+r.unit,'Result '+r.observed+' '+r.unit,'Difference '+r.difference+' '+r.unit+(r.percent===null?'':' ('+fmt(r.percent)+'%)'),r.origin,r.detail,report.limits,'## Inputs',...Object.entries(result.parameters).map(([k,v])=>safe(k)+' = '+safe(v)+' '+(values[k]?.unit||'')),...Object.entries(bindings).map(([k,v])=>safe(k)+' from '+safe(v.source)+' · '+safe(v.literal)),'## Observation',safe(report.notes)].join('\n\n')
 download('experiment.md',body,'text/markdown')
}
$('pxLookup').onsubmit=e=>{e.preventDefault();find($('pxDoi').value)}
$('pxReport').onclick=()=>save(true);$('pxJson').onclick=()=>save(false)
$('pxText').oninput=review
method.onchange=()=>{pending=null;configure()}
study.onchange=()=>{pending=null;setStudy(lib.get(study.value))}
window.addEventListener('resize',()=>{if(result)draw(result.output)})
$('pxDoi').oninput=()=>{$('pxStatus').textContent='Choose Find to load a new source. The calculation below retains its current reference.'}
const start=new URLSearchParams(location.search).get('doi')
if(start)find(start);else setStudy(pending?undefined:lib.get(study.value))
$('pxCsv').onclick=()=>{
 if(!result)return
 const header=mode==='sampling'?'time_s,camera_sample':mode==='speed'?'time_s,model_mm,reference_mm':mode==='track'?'lag_s,thinned_um2,all_um2':'step,observed,reference'
 download('comparison.csv',[header,...result.output.points.map(row=>row.join(','))].join('\r\n')+'\r\n','text/csv')
}
$('pxImport').onclick=()=>$('pxFile').click()
$('pxFile').onchange=async()=>{
 const file=$('pxFile').files[0]
 if(!file)return
 $('pxFile').value=''
 try{
  if(file.size>250000)throw Error()
  const doc=JSON.parse(await file.text()),doi=cleanDOI(doc.source?.doi)
  if(doc.schema!=='micromotion.experiment.1'||!doc.source||(doc.source.doi&&!doi)||
   ![examples[doi]?.mode,'sampling','speed'].includes(doc.mode)||typeof doc.mode!=='string'||
   !Number.isFinite(doc.output?.observed)||!doc.parameters)throw Error()
  const p=doc.parameters
  if(doc.mode==='track'){
   if(!tracks){
    const data=await (await fetch('/api/tracks')).json()
    if(!Array.isArray(data)||data.length!==20)throw Error()
    tracks=data
   }
   if(!Number.isInteger(p.track)||tracks[p.track]?.group!==examples[doi].group)throw Error()
  }
  if(doc.mode==='capsule'&&(typeof p.rows!=='string'||p.rows.length>500))throw Error()
  run(doc.mode,p,tracks?.[p.track])
  pending={mode:doc.mode,parameters:p,expected:doc.output.observed,notes:doc.notes}
  restoreProject=null;restoreKey=''
  setStudy(lib.get(doi)||{doi,title:doi||'Imported comparison',origin:'Imported file · unverified'})
 }catch{$('pxStatus').textContent='Cannot open this comparison. Check the experiment JSON and source data.'}
}
