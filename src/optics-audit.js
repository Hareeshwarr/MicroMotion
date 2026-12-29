import {$,el,download} from './world-ui.js'
import {scope,meters,button,num} from './scope.js'
import {getPair,decimate} from './witness-clock.js'
import {scan,conclusions,settingsFor,auditKey} from './witness-audit.js'
let data,review,selected,settings
function detail(){
 const item=review?.events[selected]
 $('waDetail').hidden=!item
 if(!item)return
 const [l,r,i,j]=item.indices
 scope('waPlot',[{points:decimate(review.f.b.slice(i,j)),dots:true,color:'var(--signal)'},{points:decimate(review.f.a.slice(l,r)),dots:true}],'Camera time (s)','Recorded positions for the selected interval',[item.start,item.end])
 meters('waValues',[['Camera range',num(item.cameraRange)+' mm'],['Probe range',num(item.probeRange)+' mm'],['Longest probe gap',num(item.gap)+' ms']])
 $('waNote').textContent=conclusions[item.verdict]
}
function select(n){
 const rows=review.events;selected=n
 const first=Math.floor(n/6)*6
 $('waList').replaceChildren(...rows.slice(first,first+6).map((item,i)=>{
  const b=button('',()=>select(first+i));b.className='wt-row'
  b.append(el('span',num(item.start)+' – '+num(item.end)+' s'),el('span',item.verdict))
  b.setAttribute('aria-pressed',String(first+i===n));return b
 }))
 const prev=button('Previous',()=>select(first-6)),next=button('Next',()=>select(first+6))
 prev.disabled=first===0;next.disabled=first+6>=rows.length
 $('waPager').replaceChildren(...(rows.length>6?[prev,next]:[]))
 detail()
}
function analyse(){
 try{
  const options={}
  for(const k of Object.keys(settingsFor(data)))options[k]=k==='independent'?$('wa-'+k).checked:+$('wa-'+k).value
  review=scan(data,options);settings=options
  const list=review.events
  $('waSave').disabled=!list.length
  $('waCount').textContent=list.length+' quiet interval'+(list.length===1?'':'s')
  $('waMessage').textContent=!review.f.ok?'Check timing pulses on Align clocks.':list.length?'Ranges use all accepted samples.':'No interval meets these criteria.'
  $('opStatus').textContent=''
  select(Math.max(0,list.findIndex(e=>e.verdict==='Disagreement')))
  sessionStorage.setItem(auditKey,JSON.stringify(settings))
  $('waReport').hidden=false
 }catch(e){
  $('waReport').hidden=true
  review=null;$('waSave').disabled=true;$('waList').replaceChildren();$('waPager').replaceChildren();detail()
  $('waCount').textContent='Check criteria';$('waMessage').textContent=e.message
 }
}
function init(s){
 for(const k of Object.keys(settingsFor(data))){
  const input=$('wa-'+k)
  if(k==='independent')input.checked=s[k]===true
  else input.value=s[k]
  input.oninput=analyse
 }
 analyse()
}
$('waReset').onclick=()=>init(settingsFor(data))
$('waSave').onclick=()=>download('interval-review.csv','start_s,end_s,camera_range_mm,probe_range_mm,probe_net_mm,max_probe_gap_ms,review\n'+review.events.map(e=>[e.start,e.end,e.cameraRange,e.probeRange,e.probeNet,e.gap,e.verdict]).join('\n'),'text/csv')
window.addEventListener('resize',detail)
try{
 data=getPair();$('waSource').textContent=data.origin
 init(JSON.parse(sessionStorage.getItem(auditKey)||'null')||settingsFor(data))
}catch(e){$('waReport').hidden=true;$('waSave').disabled=$('waReset').disabled=true;$('waMessage').textContent=e.message}
