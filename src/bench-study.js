import {makeStudy,blank,readSheet,sheet,simulate,report,analyse,amplitude} from './bench-study-core.js'
import sample from './reference23.json'
const $=id=>document.getElementById(id)
const value=n=>String(+n.toPrecision(7))
const pct=x=>x===null?'—':(100*x).toFixed(2)+'%'
function alertUser(text='',warn=false){
 $('benchAlert').textContent=text
 $('benchAlert').dataset.warn=warn
}
function download(name,text){
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob([text],{type:name.endsWith('.csv')?'text/csv;charset=utf-8':'text/markdown'}))
 a.download=name;a.click()
 setTimeout(()=>URL.revokeObjectURL(a.href),2000)
}
function init(){
 let result=sample
 if(location.hash.startsWith('#batch=')){
  if(location.hash.length>22000)throw Error('Invalid design link.')
  result=JSON.parse(atob(location.hash.slice(7).replaceAll('-','+').replaceAll('_','/')))
 }
 let study=makeStudy(result),manual=blank(study),rows=manual,demo=false,fit=null
 const {j,r,inputs,unit}=study
 $('batchLink').href='/compute#batch='+btoa(JSON.stringify(study.a.result))
 $('studyTitle').textContent=r.name
 $('studyResponse').textContent=study.part.out
 $('studyBand').textContent='Target '+value(j.target)+' ± '+value(j.band)+' '+unit
 $('benchAssumptions').textContent=r.model
 $('studySettings').innerHTML=r.inputs.map(([name,u],i)=>'<tr><td>'+name+(u?' ('+u+')':'')+'</td><td>'+value(inputs[0][i])+'</td><td class="'+(inputs[0][i]===inputs[1][i]?'':'changed')+'">'+value(inputs[1][i])+'</td></tr>').join('')
 $('unitA').textContent='A · '+unit;$('unitB').textContent='B · '+unit
 const trace=j.robot==='capsule'&&j.output===0
 const reference=JSON.stringify(study.a.result.job)===JSON.stringify(sample.job)&&study.a.result.index===sample.index
 function hasData(){return manual.some(pair=>pair.some(v=>v!==null))}
 function changed(){return +$('nPairs').value!==study.n||+$('studySeed').value!==study.seed}
 function pending(){
  const dirty=changed(),invalid=!!$('entries').querySelector('[aria-invalid=true]')
  for(const id of ['exportPlan','readMeasurements','demoToggle','exportData','saveReport'])$(id).disabled=dirty||invalid
  $('entries').querySelectorAll('input').forEach(el=>{el.readOnly=dirty||demo})
  $('fitTrace').hidden=dirty||!trace||demo
  if(dirty)alertUser('Update the plan to apply the new trial count and order.',true)
  else if(invalid)alertUser('Correct the highlighted readings before exporting.',true)
  else alertUser()
  return invalid
 }
 function draw(){
  const stats=analyse(study,rows),{n,hit,rates,forecast,intervals,gain,loss,p}=stats
  $('planInputs').disabled=demo||hasData()
  $('benchSource').textContent=demo?'Synthetic example':hasData()?'Entered readings':'Plan only'
  $('benchSource').dataset.warn=demo
  $('demoToggle').textContent=demo?'Return to bench data':'Try synthetic data'
  $('shiftBox').hidden=$('stressInfo').hidden=!demo
  $('referenceEffect').hidden=!demo||!reference
  if(demo){
   const offset=+$('shift').value*j.band
   const predicted=study.a.b.reduce((n,x)=>n+Number(Math.abs(x+offset-j.target)<=j.band),0)
   $('stressInfo').textContent='Across all '+study.a.b.length.toLocaleString('en-US')+' model draws this shift puts '+pct(predicted/study.a.b.length)+' of B in band. The chart compares the original prediction with the smaller synthetic sample.'
  }
  $('shiftValue').textContent=value(+$('shift').value*j.band)+' '+unit
  const bar=(name,f,cls='')=>'<div class="'+cls+'"><span>'+name+'</span><i><span style="width:'+((f||0)*100)+'%"></span></i><output>'+pct(f)+'</output></div>'
  $('barChart').innerHTML=forecast.map((rate,i)=>{
   const k=i?'B':'A'
   return bar(k+' · Model',rate)+bar(k+(demo?' · Synthetic':' · Readings'),rates[i],'sample')
  }).join('')
  const complete=n===study.n
  const summary=[demo?'Synthetic stress test using model draws. Returning to bench data restores your entries.':'A is the starting design. B is the selected design.']
  if(n)summary.push('Within band in '+n+' complete pairs — A '+hit[0]+', B '+hit[1]+'. B alone passed '+gain+' times and A alone passed '+loss+' times.')
  if(complete){
   summary.push('95% Wilson intervals · A '+intervals[0].map(pct).join(' to ')+' · B '+intervals[1].map(pct).join(' to ')+'.')
   summary.push(p===null?'No discordant pairs. The paired test is undefined.':'Exact two-sided McNemar test · p = '+(+p.toPrecision(4))+'. This tests the difference between designs.')
  }else summary.push('Complete all '+study.n+' pairs to calculate uncertainty.')
  $('benchSummary').innerHTML=summary.map(x=>'<p>'+x+'</p>').join('')
  $('progressText').textContent=n+' / '+study.n+' pairs complete · '+(demo?'Synthetic data':'Only complete pairs count')
  $('order').textContent=study.order.filter(a=>a==='A').length+' pairs start with A. '+study.order.filter(a=>a==='B').length+' start with B.'
  pending()
 }
 function table(){
  $('entries').innerHTML=rows.map((pair,i)=>'<tr><td>'+(i+1)+'</td><td>'+study.order[i]+'</td>'+pair.map((x,k)=>'<td><input type="number" step="any" data-pair="'+i+'" data-arm="'+k+'" aria-label="Pair '+(i+1)+' design '+(k?'B':'A')+' in '+unit+'" value="'+(x??'')+'"></td>').join('')+'</tr>').join('')
  $('tracePair').max=study.n
  draw()
 }
 function clearFit(){fit=null;$('signalInfo').textContent='';$('applySignal').hidden=true}
 $('studyPlan').oninput=pending
 $('studyPlan').onsubmit=e=>{
  e.preventDefault()
  if(hasData()||demo)return
  try{
   study=makeStudy(result,+$('nPairs').value,+$('studySeed').value)
   rows=manual=blank(study);clearFit();table()
  }catch(err){alertUser(err.message,true)}
 }
 $('entries').oninput=e=>{
  const x=e.target
  if(x.readOnly||demo)return
  const valid=!x.validity.badInput&&(x.value===''||Number.isFinite(+x.value)&&Math.abs(+x.value)<=1e12)
  x.setAttribute('aria-invalid',String(!valid))
  manual[+x.dataset.pair][+x.dataset.arm]=valid&&x.value!==''?+x.value:null
  draw()
 }
 function stress(){
  rows=simulate(study,+$('shift').value)
  table()
 }
 $('demoToggle').onclick=()=>{
  demo=!demo
  if(demo)stress()
  else {rows=manual;table()}
 }
 $('shift').oninput=stress
 $('exportPlan').onclick=()=>download(study.key+'-blank.csv',sheet(study))
 $('exportData').onclick=()=>download(study.key+(demo?'-synthetic':'-readings')+'.csv',sheet(study,rows,demo))
 $('saveReport').onclick=()=>download(study.key+'-comparison.md',report(study,rows,demo))
 $('readMeasurements').onclick=()=>$('sheetFile').click()
 $('sheetFile').onchange=async e=>{
  const file=e.target.files[0];e.target.value=''
  if(!file)return
  try{
   if(file.size>400000)throw Error('Choose a CSV below 400 KB.')
   const data=readSheet(study,await file.text())
   if(!data.demo&&hasData()&&!confirm('Replace existing readings in this tab with the CSV?'))return
   clearFit()
   demo=data.demo
   if(!demo)manual=data.rows
   rows=data.rows;table()
   if(demo)$('shiftBox').hidden=$('stressInfo').hidden=true
   alertUser('Run sheet loaded. Check the readings and units.')
  }catch(err){alertUser(err.message,true)}
 }
 $('readSignal').onclick=()=>$('signalFile').click()
 $('traceArm').onchange=$('tracePair').oninput=clearFit
 $('signalFile').onchange=async e=>{
  const file=e.target.files[0];e.target.value=''
  if(!file)return
  clearFit()
  try{
   const arm=+$('traceArm').value,pair=+$('tracePair').value-1
   if(!Number.isInteger(pair)||!manual[pair])throw Error('Choose a valid pair number.')
   if(file.size>=2e6)throw Error('Choose a signal under 2 MB.')
   const f=amplitude(await file.text(),inputs[arm][3])
   if(arm!==+$('traceArm').value||pair!==+$('tracePair').value-1||!manual[pair])return
   fit={arm,pair,...f}
   $('signalInfo').textContent=f.hz+' Hz · '+f.samples+' samples · amplitude '+value(f.stroke)+' mm · RMS residual '+value(f.residual)+' mm · drift '+value(f.drift)+' mm/s.'
   $('applySignal').hidden=false
  }catch(err){$('signalInfo').textContent=err.message}
 }
 $('applySignal').onclick=()=>{
  if(!fit||demo||changed())return
  const {arm,pair,stroke}=fit
  if(manual[pair][arm]!==null&&!confirm('Replace the existing reading for this pair?'))return
  manual[pair][arm]=stroke
  table();clearFit()
  $('signalInfo').textContent='Recorded '+value(stroke)+' mm for pair '+(pair+1)+', design '+(arm?'B':'A')+'.'
 }
 window.addEventListener('beforeunload',e=>{if(hasData()){e.preventDefault();e.returnValue=true}})
 table()
}
try{init()}catch(e){
 $('comparison').hidden=true
 $('invalidStudy').hidden=false
 $('invalidStudy').textContent='This design could not be checked. Reopen Batch design and choose Compare on bench.'
 $('exportPlan').disabled=$('readMeasurements').disabled=true
}
