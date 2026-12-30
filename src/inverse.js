import {defaults,dimensions,display,family,original,recipe,route,validate} from './inverse-core.js'
import {designLink} from './designs.js'
const $=id=>document.getElementById('iv'+id)
const el=(tag,text='',cls='')=>{const e=document.createElement(tag);e.textContent=text;if(cls)e.className=cls;return e}
const fmt=n=>String(+n.toPrecision(5))
const project=new URLSearchParams(location.hash.slice(1)).get('project')
const suffix=project&&/^[a-zA-Z0-9_-]{1,80}$/.test(project)?'#project='+project:''
let base,r,worker,result,unit,rows=[],selection
function setup(s){
 base=s.base;r=family(base.robot)
 $('Robot').value=r.id
 $('Image').src='/models/'+r.id+'.webp'
 $('Image').alt=r.name+' family illustration'
 $('Size').textContent=r.size+' nominal'
 $('Base').href=designLink(base)+suffix
 $('Metric').replaceChildren(...r.parts.map((m,i)=>new Option(m.out,i)))
 $('Metric').value=String(s.output)
 for(const key of ['Target','Band','Seed','Spread'])$(key).value=s[key.toLowerCase()]
 $('Fields').replaceChildren(...dimensions(base).map((f,i)=>{
  const label=el('label'),input=el('input')
  input.type='checkbox';input.checked=!!(s.mask&(1<<i));input.value=1<<i
  label.append(input,el('span',f.name),el('output',display(f,f.start)))
  return label
 }))
 update()
}
function mask(){
 return [...$('Fields').querySelectorAll(':checked')].reduce((a,c)=>a+Number(c.value),0)
}
function update(){
 $('Count').textContent=$('Fields').querySelectorAll(':checked').length+' / '+$('Fields').children.length
 unit=r.parts[+$('Metric').value].unit
 document.querySelectorAll('#iv .iv-unit').forEach(e=>e.textContent=unit)
}
function stop(){
 worker?.terminate();worker=null
 $('Results').setAttribute('aria-busy','false')
 $('Run').disabled=false
}
function clear(message){
 stop();result=null
 $('Waiting').hidden=false;$('Report').hidden=true
 $('Message').textContent=message
 $('Waiting').textContent=message?'Review the search settings.':'Run the search to compare designs.'
}
function dirty(){
 clear('')
 if($('Robot').value!==r.id)setup(defaults(original(family($('Robot').value))))
 update()
 history.replaceState(null,'',route(base)+suffix)
}
$('Form').oninput=dirty
$('Metric').onchange=()=>{
 const s=defaults(base,+$('Metric').value)
 $('Target').value=s.target;$('Band').value=s.band;update()
}
$('Robot').onchange=()=>{setup(defaults(original(family($('Robot').value))));run()}
$('Reset').onclick=()=>{setup(defaults(base));run()}
$('Form').onsubmit=e=>{e.preventDefault();run()}
function run(){
 clear('')
 if(!mask()){clear('Select at least one adjustable input.');return}
 let s
 try{
  s=validate({base,output:+$('Metric').value,target:$('Target').valueAsNumber,band:$('Band').valueAsNumber,
   seed:$('Seed').valueAsNumber,spread:$('Spread').valueAsNumber,mask:mask()})
 }catch(e){clear(e.message);return}
 history.replaceState(null,'',route(base,s)+suffix)
 $('Waiting').textContent='Evaluating designs…'
 $('Run').disabled=true;$('Results').setAttribute('aria-busy','true')
 try{
  worker=new Worker('/inverse-worker.js',{type:'module'})
  const task=worker
  task.onmessage=({data})=>{
   if(worker!==task)return
   stop()
   if(data.error){clear(data.error);return}
   result=data.result
   render()
  }
  task.onerror=()=>{if(worker===task)clear('Search unavailable. Reload and try again.')}
  task.postMessage(s)
 }catch{clear('This browser could not start the search worker.')}
}
const pct=a=>+(100*a.hits/a.n).toFixed(1)+'%'
const label=i=>i?'Design '+String(i).padStart(2,'0'):'Starting'
function render(){
 const {baseline,shortlist,history:trials,settings:s,space,method,matched,rejected,rankedFirst}=result
 rows=[baseline,...shortlist]
 const target=s.target,band=s.band
 $('Report').hidden=false;$('Waiting').hidden=true
 $('Method').textContent=method+' · '+trials.length+' designs'
 $('Headline').textContent=matched+' of '+trials.length+' nominal designs met '+fmt(target)+' ± '+fmt(band)+' '+unit+' without warnings.'
 if(!shortlist.length)$('Headline').textContent+=' No eligible alternatives. Unlock more inputs or edit the starting design.'
 else if(!shortlist[0].train.match)$('Headline').textContent+=' All listed alternatives miss the nominal target.'
 if(rankedFirst===0)$('Headline').textContent+=' The starting design ranked first.'
 $('Foot').textContent=s.spread?'¹ Share of 256 held-out simulations in band without warnings. Model estimates only.':'¹ Zero variation repeats one nominal case. This does not test robustness.'
 $('Nominal').textContent=unit||'Nominal'
 const nums=rows.flatMap(({audit:a})=>[a.low,a.high,a.nominal])
 const l=Math.min(target-band,...nums),h=Math.max(target+band,...nums),padding=Math.max((h-l)*.06,1e-13)
 const min=l-padding,max=h+padding
 const scale=x=>(x-min)/(max-min)*100
 $('Ticks').replaceChildren(el('span',fmt(min)),el('span',fmt(max)))
 $('Rows').replaceChildren(...rows.map(({audit:a},i)=>{
  const row=el('button','','iv-grid'),chart=el('span','','iv-whisker')
  function mark(cls,left,right){
   const line=el('span','',cls)
   line.style.left=scale(left)+'%'
   if(right!==undefined)line.style.width=(scale(right)-scale(left))+'%'
   chart.append(line)
  }
  mark('iv-band',target-band,target+band);mark('iv-mid',target)
  mark('iv-range',a.low,a.high);mark('iv-dot',a.nominal)
  row.append(el('span',label(i)),el('output',fmt(a.nominal)),chart,el('output',pct(a)))
  row.setAttribute('aria-description','Nominal value in '+unit+', 5th to 95th percentile '+fmt(a.low)+' to '+fmt(a.high)+', '+a.hits+' of '+a.n+' in band without warnings.')
  row.onclick=()=>choose(i)
  return row
 }))
 $('Stats').textContent=(method==='Bayesian'?'A Gaussian process chooses proposals using a lower confidence bound after initial samples. The search is partial.':'Every available combination was checked.')+' '+rejected+' nominal designs were excluded for model warnings. '+space.toLocaleString('en-US')+' combinations available.'
 const reasons=new Map()
 for(const t of trials)for(const note of t.train.alerts)reasons.set(note,1+(reasons.get(note)||0))
 $('Reasons').replaceChildren(...[...reasons].map(([note,n])=>el('li',n+' × '+note)))
 $('Scope').textContent='The table shows up to five alternatives with distinct nominal responses or simulated ranges. Download the full search to inspect all configurations. Visual finishes stay fixed.'
 $('Limits').textContent=r.model
 const path=[],bad=[]
 let best=Infinity
 const peak=Math.max(.01,...trials.map(a=>Math.log1p(a.train.error/s.band)))
 for(const t of trials){
  const x=8+t.index*444/Math.max(1,trials.length-1)
  const y=103-92*Math.log1p(t.train.error/s.band)/peak
  if(!t.train.alerts.length)best=Math.min(best,t.train.error)
  if(Number.isFinite(best))path.push(x+','+(103-92*Math.log1p(best/s.band)/peak))
  bad.push('<circle cx="'+x+'" cy="'+y+'" r="2.2" fill="currentColor" opacity="'+(t.train.alerts.length?'.16':'.55')+'"/>')
 }
 $('Curve').innerHTML='<svg viewBox="0 0 460 110" role="img" aria-label="Nominal target error by evaluation, best eligible result shown as a line">'+bad.join('')+'<polyline points="'+path.join(' ')+'" stroke="currentColor" stroke-width="1.6" fill="none"/></svg>'
 $('Curve').append(el('p','Target error on a log(1 + error / band) scale, in evaluation order. Lower is better. The line follows the smallest eligible error so far.'))
 choose(rankedFirst===null||rankedFirst===0?0:1)
}
function choose(i){
 selection=i
 Array.from($('Rows').children).forEach((row,k)=>row.setAttribute('aria-pressed',String(k===i)))
 const row=rows[i],a=row.audit,b=rows[0].audit
 $('Selection').textContent=i?label(i):'Starting design'
 $('Open').href=designLink(row.data,i?base:null)+suffix
 const table=$('Change')
 table.replaceChildren()
 function line(name,from,to){
  const div=el('div')
  div.append(el('span',name),el('output',from),el('output',to))
  table.append(div)
 }
 line('Parameter','Starting',i?label(i):'Current')
 for(const c of row.changes)line(c.name,c.from,c.to)
 const value=(n,u)=>fmt(n)+(u?' '+u:'')
 r.parts.forEach((part,k)=>line(part.out,value(b.results[k],part.unit),value(a.results[k],part.unit)))
 a.metrics.forEach((m,k)=>{
  if(m.n!==b.metrics[k].n||m.label==='Stop clearance')line(m.label,value(b.metrics[k].n,m.unit),value(m.n,m.unit))
 })
 line('5–95% range',fmt(b.low)+' – '+fmt(b.high),fmt(a.low)+' – '+fmt(a.high))
 line('In band, no warning',b.hits+' / '+b.n,a.hits+' / '+a.n)
 line('With warnings',b.warnings+' / '+b.n,a.warnings+' / '+a.n)
 if(a.clipped||b.clipped)line('Clipped at limits',b.clipped+' / '+b.n,a.clipped+' / '+a.n)
 $('Comments').textContent=a.alerts.join(' ')||(!a.match?'Nominal response is outside the target band.':'')
}
function download(ext,content){
 const link=el('a')
 link.href=URL.createObjectURL(new Blob([content],{type:ext==='json'?'application/json':'text/csv'}))
 link.download='inverse-'+r.id+'-'+result.settings.seed+'.'+ext;link.click()
 setTimeout(()=>URL.revokeObjectURL(link.href),2000)
}
$('JSON').onclick=()=>download('json',JSON.stringify({...result,selected:rows[selection].index,replay:route(base,result.settings)},null,2))
$('CSV').onclick=()=>{
 const s=result.settings
 const head=['evaluation','phase','family','response','unit','target','band','variation_pct','seed','nominal','nominal_match','model_warnings','training_hits_32','check_hits_256','check_p05','check_p95','loss','studio_path','training_clipped_32','check_clipped_256','ranked_first']
 const csv=result.history.map(row=>[row.index,row.phase,r.id,r.parts[s.output].out,unit,s.target,s.band,s.spread,s.seed,row.train.nominal,row.train.match,row.train.alerts.join(' '),row.train.hits,row.audit?.hits,row.audit?.low,row.audit?.high,row.loss,designLink(row.data),row.train.clipped,row.audit?.clipped,row.index===result.rankedFirst])
 download('csv',[head,...csv].map(line=>line.map(cell=>'"'+String(cell??'').replaceAll('"','""')+'"').join(',')).join('\r\n'))
}
try{setup(recipe(location.search));run()}
catch{setup(defaults(original(family('capsule'))));clear('Invalid search link. Review the default capsule settings before starting.')}
