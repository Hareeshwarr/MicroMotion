import {noteKey} from './witness-report.js'
import {auditKey} from './witness-audit.js'
import {alignPair,fixture,parse,getPair,key,decimate} from './witness-clock.js'
import {seriesCSV} from './witness.js'
import {loadAnalysis} from './optic-ui.js'
import {calibrate,scaled} from './optical-core.js'
import {$,download} from './world-ui.js'
import {scope,lines,meters,num} from './scope.js'
let source,fit,raw=false,revision=0
const demo=fixture()
function draw(){
 if(!fit)return
 const {a,b}=raw?source:fit
 $('wpOrigin').textContent=source.origin+' · '+(raw?'Raw time':'Camera time')
 $('wpN').textContent=a.length+' + '+b.length+' samples'+(Math.max(a.length,b.length)>1200?' · display reduced':'')
 scope('wpPlot',[{points:decimate(b),dots:true,color:'var(--signal)'},{points:decimate(a),dots:true}],raw?'Device times (s)':'Camera time (s)','Camera and probe positions in millimetres')
 $('wpToggle').textContent=raw?'Show aligned time':'Show raw time'
}
function clear(){
 revision++;fit=null
 for(const k of ['Plot','Metrics','Fit','Message','Origin','N','Error'])$('wp'+k).replaceChildren()
 $('wpReview').hidden=true
 $('wpCSV').disabled=$('wpToggle').disabled=true
}
function change(){
 clear();$('wpMessage').textContent='Align again to replace the last saved pair.'
}
function show(s,save){
 clear();raw=false
 const f=alignPair(s)
 if(save){
  const sameChannels=source&&source.origin===s.origin&&JSON.stringify(source.a)===JSON.stringify(s.a)&&JSON.stringify(source.b)===JSON.stringify(s.b)
  sessionStorage.setItem(key,JSON.stringify(s))
  if(!sameChannels){sessionStorage.removeItem(auditKey);sessionStorage.removeItem(noteKey)}
 }
 $('wpReview').hidden=false
 fit=f;source=s
 $('wpPulses').value=s.pulses.join('\n');$('wpLimit').value=s.limit
 $('wpToggle').disabled=false;$('wpCSV').disabled=!f.ok
 meters('wpMetrics',[['Time offset',num(f.offset*1000)+' ms'],['Rate correction',num(1e6*(f.rate-1))+' ppm'],['Max error',f.worst==null?'Unchecked':num(f.worst)+' ms']])
 lines('wpFit',f.errors.map((e,i)=>['Check pulse at '+num(s.pulses[i+1][0])+' s',num(e)+' ms']))
 $('wpMessage').textContent=f.ok?'Timing checks pass within '+s.limit+' ms. This tests clock alignment only.':f.worst==null?'Add an interior check pulse to verify alignment.':'Timing outside tolerance. Check pulse pairing and clock drift.'
 $('wpMessage').className=f.ok?'':'aq-warning'
 draw()
}
function fail(e){$('wpError').textContent=e.message}
let local=false
for(const id of ['wpPulses','wpLimit'])$(id).oninput=change
function sourceChange(){
 change()
 if(!local&&!$('wpA').files.length&&!$('wpB').files.length){$('wpPulses').value=source.pulses.join('\n');delete $('wpPulses').dataset.custom;return}
 if(!$('wpPulses').dataset.custom){if($('wpPulses').value===source.pulses.join('\n'))$('wpPulses').value='';$('wpPulses').dataset.custom='1'}
 $('wpMessage').textContent=local?'Calibrated trace selected. Add the matching probe CSV and pulse pairs.':'Select both recordings and enter their pulse times.'
}
$('wpLocal').onclick=()=>{if(!loadAnalysis())return fail(Error('Track and calibrate a video in this tab first.'));local=true;$('wpA').value='';sourceChange()}
$('wpA').onchange=()=>{local=false;sourceChange()}
$('wpB').onchange=sourceChange
async function read(file){if(!file||file.size>2e6)throw Error('Choose both CSV files, up to 2 MB each.');return parse(await file.text())}
$('wpApply').onclick=async()=>{
 clear();const n=revision
 try{
  const s={...source,pulses:parse($('wpPulses').value,true),limit:+$('wpLimit').value}
  const x=$('wpA').files[0],y=$('wpB').files[0]
  if(local||x||y){
   if(local){
    const rec=loadAnalysis()
    if(!rec)throw Error('Calibrate the active video first.')
    s.a=scaled(rec.c,calibrate(rec.v.xs,rec.v.pitch)).map(([t,v])=>[t,v])
    s.origin=rec.c.synthetic?'Synthetic video + CSV':'Local video + CSV'
   }else{s.a=await read(x);s.origin='Imported CSV'}
   s.b=await read(y)
  }
  if(n===revision)show(s,true)
 }catch(e){if(n===revision)fail(e)}
}
$('wpDemo').onclick=()=>{local=false;$('wpA').value=$('wpB').value='';delete $('wpPulses').dataset.custom;try{show(demo,true)}catch(e){fail(e)}}
$('wpToggle').onclick=()=>{raw=!raw;draw()}
$('wpCSV').onclick=()=>download('paired-position.csv',seriesCSV(fit),'text/csv')
for(const c of ['A','B'])$('wpExample'+c).onclick=()=>download('synthetic-'+c+'.csv','time_s,position_mm\n'+demo[c.toLowerCase()].join('\n'),'text/csv')
window.addEventListener('resize',draw)
try{show(getPair(),false)}catch(e){show(demo,false);fail(e)}
