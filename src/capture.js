import {defaults,settings,plan,recommend,current,storePlan,lock,limits} from './acquisition.js'
import {$,el,download,link} from './world-ui.js'
import {meters,scope,button,num} from './scope.js'
const fields=Object.keys(defaults),get=k=>$('aq-'+k)
let config
function update(p){for(const k of fields)get(k).value=p[k];draw()}
function strip(p){
 let svg='<svg viewBox="0 0 640 90" role="img" aria-label="First eight marker exposures">'
 for(let i=0;i<8;i++){
  svg+='<path d="M'+80*i+' 0v90" stroke="var(--line)"/>'
  for(let j=0;j<51;j++){
   const x=40+80*i+28*Math.cos(2*Math.PI*p.hz*(i/p.fps+(j/50-.5)*p.us/1e6))
   svg+='<circle cx="'+x+'" cy="36" r="8" fill="var(--signal)" opacity=".085"/>'
  }
  svg+='<text x="'+(40+i*80)+'" y="77" text-anchor="middle" font-size="16" fill="var(--secondary)">'+(i+1)+'</text>'
 }
 $('aqStrip').innerHTML=svg+'</svg>'
}
function draw(){
 try{
  const p=settings(Object.fromEntries(fields.map(k=>[k,get(k).valueAsNumber]))),r=plan(p)
  config=p
  $('aqVerdict').className=''
  meters('aqMeters',[['Drive',p.hz+' Hz'],['Apparent',num(r.fold)+' Hz'],['Amplitude',num(100*Math.abs(r.factor))+'%']])
  const end=Math.min(5/p.hz,60/p.fps,p.seconds)
  function trace(f,a){return Array.from({length:501},(_,i)=>[end*2*i,a*Math.cos(2*Math.PI*f*end*i/500)])}
  const points=Array.from({length:Math.min(r.frames,1+Math.floor(end*p.fps))},(_,i)=>[1000*i/p.fps,r.factor*Math.cos(2*Math.PI*p.hz*i/p.fps)])
  scope('aqStage',[{points:trace(p.hz,1),color:'var(--secondary)'},{points:trace(r.fold,r.factor),dash:'4 5'},{points,dots:true,color:'var(--signal)'}],'Time (ms)','Unit motion, camera averages and apparent frequency')
  strip(p)
  $('aqVerdict').textContent=r.warnings.length?r.warnings.join(' · ')+'.':'The planned rate and exposure meet the single-tone sampling rules.'
  $('aqVerdict').className=r.warnings.length?'aq-warning':''
  $('aqSummary').className='aq-note'
  $('aqSummary').textContent=r.frames+' frames · '+num(r.samples)+' per cycle'
  $('aqLock').disabled=false
 }catch(e){
  config=null
  $('aqSummary').className='aq-warning aq-note'
  for(const id of ['aqMeters','aqStage','aqStrip','aqVerdict'])$(id).replaceChildren()
  $('aqSummary').textContent=e.message;$('aqLock').disabled=true
 }
}
function saved(r){
 if(!r)return
 const p=r.config
 $('aqSaved').replaceChildren(el('div','Frozen · '+r.id.slice(0,8)+' · '+p.hz+' Hz / '+p.fps+' fps'),button('Restore',()=>update(p)),button('Plan JSON ↓',()=>download('capture-'+r.id.slice(0,8)+'.json',JSON.stringify(r,null,2))))
 $('aqSaved').append(link('Audit trace →','/bench/signal'))
}
for(const k of fields){
 const [a,b]=limits[k];get(k).min=a;get(k).max=b;get(k).oninput=draw
}
$('aqForm').onsubmit=e=>{
 e.preventDefault();if(!config)return
 const r=lock(config)
 saved(r)
 try{storePlan(r)}catch{$('aqSaved').append('Storage unavailable. Download this plan.')}
}
$('aqSummary').className='aq-note'
$('aqPresets').append(button('Show aliasing',()=>update({...defaults,fps:240})),button('Show blur',()=>update({...defaults,fps:800,us:1200})),button('Suggested rate',()=>update(recommend(config||defaults))))
const q=new URLSearchParams(location.search),start=current()
let input=q.has('hz')?{...defaults,hz:+q.get('hz'),fps:+q.get('fps')}:start?.config||defaults
if(q.has('hz'))input.us=Math.min(400,Math.floor(1e6/input.fps))
update(input);saved(start)
window.addEventListener('resize',draw)
