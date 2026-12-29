import {analyseSheet,outcomeFor,sample,examplePlan} from './block-analysis.js'
import {plans,planKey,wallKey,wallRecord} from './study-store.js'
const $=id=>document.getElementById(id)
const demo=new URLSearchParams(window.location.search).get('example')==='1'
const list=demo?[examplePlan]:plans(),wall=demo?null:wallRecord()
let current,notesKey,analysis,revision=0
const say=t=>$('studyStatus').textContent=t
const mode=wall?Object.fromEntries(['f','k','mu','load','rate','drive'].map(k=>[k,wall.settings[k]])):null
const labels=[['both','Drive and wall'],['drive','Drive only'],['wall','Wall only'],['neither','Neither'],['wallEffect','Added wall effect'],['interaction','Interaction']]
const element=(name,text)=>{const e=document.createElement(name);e.textContent=text;return e}
function choose(i){
 current=list[i]
 clearAnalysis()
 $('runAnalysis').hidden=!current
 if(current){
  const v=current.settings
  try{$('analysisOutcome').textContent=v.measure+' · '+outcomeFor(v)[0]}catch{$('runAnalysis').hidden=true}
 }
 const v=current?.settings
 notesKey='mm-study-notes-'+(v?.plan.id||'general')
 $('noteLabel').textContent=v?'Notes for '+v.plan.id:'General notes'
 if(!demo)try{$('studyNotes').value=localStorage.getItem(notesKey)||''}catch{say('Storage unavailable. Export to keep your work.')}
 if(!v)return
 $('planDetail').hidden=true;$('noPlan').hidden=true
 $('hypothesis').textContent=v.hypo
 $('planInfo').replaceChildren(...[current.results.planned+' runs',v.blocks+' blocks','Seed '+v.seed].map(t=>element('strong',t)))
 $('decisions').textContent=v.rules
 $('trialOrder').replaceChildren(...current.results.order.map((pair,i)=>element('li','Block '+(1+Math.floor(i*v.blocks/current.results.planned))+' · '+pair)))
 $('openPlan').href='/tools/Design?plan='+encodeURIComponent(v.plan.id)
 $('planDetail').hidden=false
}
list.forEach(({settings:p},i)=>$('choosePlan').add(new Option(p.family+' · '+p.plan.id,i)))
$('choosePlan').onchange=e=>choose(+e.target.value)
choose(0)
$('studyNotes').oninput=e=>{
 if(demo)return
 try{localStorage.setItem(notesKey,e.target.value);say('Notes saved in this browser.')}catch{say('Notes could not be saved. Export a report before leaving.')}
}
if(wall){
 $('noRun').hidden=true;$('wallDetail').hidden=false
 $('wallMeta').textContent='Simulated · '+new Date(wall.capturedAt).toLocaleString()+' · '+mode.f+' Hz'
 for(const [k,label] of labels){
  const row=document.createElement('div')
  row.append(element('dt',label),element('dd',wall[k].toFixed(2)+' mm/s'))
  $('wallInfo').append(row)
 }
 $('openWall').href='/research/exeter/transit?'+new URLSearchParams(mode)
}
$('dropPlan').onclick=()=>{
 if(demo||!current||!confirm('Remove this plan and its notes from this browser?'))return
 try{localStorage.setItem(planKey,JSON.stringify(plans().filter(p=>p.settings.plan.id!==current.settings.plan.id)));localStorage.removeItem(notesKey);location.reload()}catch{say('Removal failed. Check browser storage.')}
}
$('dropWall').onclick=()=>{
 if(!confirm('Remove the saved capsule comparison?'))return
 try{localStorage.removeItem(wallKey);location.reload()}catch{say('Removal failed. Check browser storage.')}
}
function exportStudy(json){
 const notes=$('studyNotes').value,stamp=new Date().toISOString()
 const v=current?.settings
 const include=!!wall&&(!v||v.family==='capsule')
 const report={schema:'micromotion.study/1',created:stamp,proposal:current||null,notes,runSheet:analysis,independentSimulation:include?wall:null}
 const md=['# MicroMotion study record',stamp]
 if(v)md.push('## Proposed study · '+v.family,v.plan.id+' · '+v.plan.time,'Seed '+v.seed+' · '+v.blocks+' blocks',v.hypo,'Primary outcome · '+v.measure,v.rules,'### Run order',current.results.order.map((s,i)=>(i+1)+'. '+s).join('\n'))
 if(analysis){
  const a=analysis
  md.push('## Block analysis · '+a.source,a.contrast,
   $('sheetStatus').textContent,'Mean interaction · '+$('effect').textContent,$('spread').textContent,
   a.blocks.map((v,i)=>'Block '+(i+1)+' · '+(v===null?'Incomplete':v.toFixed(3)+' '+a.unit)).join('\n\n'),
   '### Run checks',a.runs.map(r=>'- '+r.id+' · '+r.cell+' · '+r.status+' · '+(r.value??'—')).join('\n'))
 }
 if(include)md.push('## Independent capsule simulation','Simulated only. This result was calculated independently of any proposed trial plan.',wall.capturedAt,labels.map(([k,t])=>'- '+t+' · '+wall[k].toFixed(3)+' mm/s').join('\n'),JSON.stringify(mode),$('openWall').href)
 md.push('## Observations',notes||'No notes recorded.')
 const a=document.createElement('a')
 a.download=(v?.plan.id||'study')+(json?'.json':'.md')
 a.href=URL.createObjectURL(new Blob([json?JSON.stringify(report,null,2):md.join('\n\n')],{type:json?'application/json':'text/markdown'}))
 a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000)
 say('Report prepared.'+(analysis?' Includes '+analysis.source+'.':'')+(include?' Includes the independent capsule simulation.':''))
}
$('studyJson').onclick=()=>exportStudy(true)
$('studyExport').onclick=()=>exportStudy(false)
window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()})

function clearAnalysis(){
 revision++
 analysis=null
 $('sheetResult').hidden=$('clearSheet').hidden=true
 $('sheetStatus').textContent='Session only. Export before switching plans or leaving.'
 $('sheetFile').value=''
}
function renderAnalysis(a){
 analysis=a
 $('sheetResult').hidden=$('clearSheet').hidden=false
 const {accepted,missing,flagged}=a.counts
 $('sheetStatus').textContent=a.source+' · '+accepted+' accepted · '+missing+' missing · '+flagged+' flagged. Export before switching plans or leaving.'
 const format=n=>n===null?'Incomplete':n.toFixed(2)+' '+a.unit
 $('effect').textContent=a.n?format(a.mean):'No complete contrasts'
 $('spread').textContent=a.n+' of '+a.blocks.length+' contrasts complete. '+(a.n>1?'SD '+format(a.sd)+'.':'SD requires two complete contrasts.')
 const scale=Math.max(...a.blocks.map(Math.abs))||1
 $('effectPlot').replaceChildren(...a.blocks.map((v,i)=>{
  const row=element('div',''),bar=element('span',''),fill=element('i','')
  const distance=Math.abs(v)*50/scale
  fill.style.width=distance+'%'
  fill.style.left=(v<0?50-distance:50)+'%'
  bar.setAttribute('aria-hidden','true')
  bar.append(fill)
  row.append(element('span','B'+(i+1)),bar,element('span',format(v)))
  return row
 }))
 $('blockMath').replaceChildren(...a.blocks.map((v,i)=>{
  const row=element('div','')
  const cells=['D2-W1','D2-Still','D1-W1','D1-Still'].map(cell=>a.runs.find(r=>r.cell===cell&&r.block===i+1))
  const bad=cells.filter(r=>r.status!=='accepted')
  const number=r=>String(+r.value.toPrecision(10))
  const [x,y,z,w]=cells
  row.append(element('strong','Block '+(i+1)),element('p',v===null?bad.map(r=>r.id+' '+r.status).join(' · '):
   '('+number(x)+' − '+number(y)+') − ('+number(z)+' − '+number(w)+') = '+format(v)))
  return row
 }))
 $('exceptions').textContent='Run checks · '+(missing+flagged)+' excluded'
 $('runChecks').replaceChildren(...a.runs.map(r=>element('li',r.id+' · '+r.cell+' · '+r.status+' · '+(r.value??'—'))))
}
$('clearSheet').onclick=clearAnalysis
$('sampleSheet').onclick=()=>{clearAnalysis();renderAnalysis(sample(current))}
$('importSheet').onclick=()=>$('sheetFile').click()
$('sheetFile').onchange=async e=>{
 const file=e.target.files[0]
 if(!file)return
 clearAnalysis()
 const ticket=revision
 try{
  if(file.size>2000000)throw Error('Choose a CSV smaller than 2 MB.')
  const text=await file.text()
  if(ticket===revision)renderAnalysis(analyseSheet(text,current))
 }catch(err){if(ticket===revision)$('sheetStatus').textContent=err.message}
}

if(demo){
 const page=$('recordPage')
 page.classList.add('practice')
 const back=page.querySelector('a.back')
 back.href='/study'
 back.textContent='Study record'
 page.querySelector('h1').textContent='One flagged reading'
 document.title='One flagged reading · MicroMotion'
 $('tryStudy').hidden=true
 $('analysisOutcome').hidden=true
 $('runAnalysis').querySelector('h2').textContent='Wall effect at two drive settings'
 $('runAnalysis').querySelector('.sr-actions').hidden=true
 $('independentResult').before($('runAnalysis'))
 page.querySelector('.sr-grid').prepend($('independentResult').parentElement)
 $('effectChange').hidden=false
 for(const id of ['choosePlan','dropPlan','sampleSheet','importSheet','clearSheet','independentResult'])$(id).hidden=true
 $('openPlan').hidden=true
 $('exampleAction').hidden=false
 $('noteLabel').textContent='Practice notes · session only'
 say('Synthetic capsule study · 12 runs in 3 blocks')
 const baseline=sample(current)
 const show=flag=>{
  $('flagExample').setAttribute('aria-pressed',String(flag))
  $('flagExample').textContent=(flag?'Restore':'Flag')+' run B02-R01'
  const result=flag?sample(current,'B02-R01'):baseline
  renderAnalysis(result)
  $('sheetStatus').textContent=flag?'1 reading flagged · Block 2 excluded':'12 accepted readings · All blocks included'
  $('effectChange').textContent=flag?
   'B02-R01 is the D1 reading with wall motion. Without it, block 2 is incomplete. The mean across the remaining blocks changes from '+baseline.mean.toFixed(2)+' to '+result.mean.toFixed(2)+' mm.':
   'Each bar shows how much more the wall changed displacement at D2 than at D1. Flag the first reading in block 2 to see how the estimate changes.'
  $('clearSheet').hidden=true
 }
 $('flagExample').onclick=()=>show($('flagExample').getAttribute('aria-pressed')!=='true')
 show(false)
}
