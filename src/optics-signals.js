import clip from './optical-example.json'
import {demo,modes,stats,seriesCSV} from './witness.js'
import {$,download} from './world-ui.js'
import {meters,scope,button} from './scope.js'
let pair,timer
const slider=$('wtFrame'),ctx=$('wtScene').getContext('2d')
function render(){
 const i=+slider.value,{a,b}=pair,t=a[0][0]+i/120
 const p=a[Math.floor(i/4)][1],q=b.find(v=>Math.abs(v[0]-t)<.001)?.[1]
 $('wtTime').textContent=t.toFixed(3)+' s'
 const canvas=$('wtScene'),small=canvas.clientWidth>0&&canvas.clientWidth<570
 const height=small?390:240
 if(canvas.height!==height)canvas.height=height
 ctx.fillStyle='#090a0b';ctx.fillRect(0,0,800,height)
 if(small){
  ctx.textAlign='center'
  ctx.font='32px monospace'
  for(let k=0;k<=10;k++){
   const x=216+48*k
   ctx.fillStyle=k%2?'#2a2b30':'#45464b';ctx.fillRect(x,28,2,280)
   if(!(k%2)){ctx.fillStyle='#d5d7db';ctx.fillText((k/4).toFixed(1),x,357)}
  }
  ctx.fillText('mm',765,357)
  for(const [y,label,v,col] of [[76,'Camera',p,'#fff'],[222,'Probe',q,'#93daff']]){
   ctx.fillStyle='#47494d';ctx.fillRect(176,y,585,3)
   ctx.fillStyle=col;ctx.fillText(label,88,y+10)
   if(v==null){ctx.fillText('No sample',428,y-18);continue}
   const x=216+192*v
   ctx.fillRect(216,y-2,192*v,6)
   ctx.beginPath();ctx.roundRect(x-42,y-22,84,44,22);ctx.fill()
   ctx.fillStyle='#121315';ctx.fillRect(x-3,y-22,6,44)
   ctx.fillStyle=col;ctx.fillText(v.toFixed(3),x,y+66)
  }
 }else{
 ctx.font='17px monospace';ctx.textAlign='center'
 for(let k=-1;k<=10;k++){
  const x=214+k*51
  ctx.fillStyle=k%2?'#242529':'#37383a';ctx.fillRect(x,26,1,165)
  if(!(k%2)){ctx.fillStyle='#b0b5bc';ctx.fillText((k/4).toFixed(1),x,218)}
 }
 ctx.fillText('mm',772,218)
 for(const [y,label,v,col] of [[66,'CAMERA',p,'#fff'],[151,'PROBE',q,'#93daff']]){
  ctx.fillStyle='#393b3f';ctx.fillRect(146,y,616,2)
  ctx.fillStyle=col;ctx.fillText(label,76,y+5)
  if(v==null){ctx.fillText('No sample',408,y-13);continue}
  const x=214+v*204
  ctx.fillRect(214,y-1,v*204,4)
  ctx.beginPath();ctx.roundRect(x-33,y-16,66,32,16);ctx.fill()
  ctx.fillStyle='#121315';ctx.fillRect(x-2,y-16,4,32);ctx.fillStyle=col;ctx.fillText(v.toFixed(3),x,y+37)
 }
 }
 canvas.setAttribute('aria-label','Camera '+p.toFixed(3)+' mm. Probe '+(q==null?'missing':q.toFixed(3)+' mm')+'.')
 scope('wtPlot',[{points:b,dots:true,color:'var(--signal)'},{points:a,dots:true},{points:[[t,-.1],[t,2.6]],dash:'4 4',color:'var(--secondary)'}],'Time (s) · displacement (mm)','Position relative to the start of the interval',[a[0][0],a.at(-1)[0]])
}
function pause(){clearInterval(timer);timer=null;$('wtPlay').textContent='Play'}
function set(n){
 pause();pair=demo(clip.rows,n)
 const s=stats(pair.b)
 for(const [i,b] of [...$('wtModes').children].entries())b.setAttribute('aria-pressed',String(i===n))
 meters('wtValues',[['Camera range',stats(pair.a).span.toFixed(3)+' mm'],['Probe range',s.span.toFixed(3)+' mm'],['Probe net',Math.abs(s.net).toFixed(3)+' mm']])
 const [title,text]=!pair.independent?['Inconclusive','Both channels depend on the same recorder. A shared failure can hide real motion. Repeat with independent logging.']:s.gap>.025?['Missing evidence','The probe loses the middle of the interval. Matching endpoints cannot rule out a round trip.']:s.span>.15?['The sensors disagree','The probe moves and returns to its starting point. Check timing, sensor mounting and stale frames before attributing a fault.']:['Consistent with a pause','Neither channel resolves movement above 0.15 mm. Smaller or faster motion could still be missed.']
 $('wtVerdict').textContent=title;$('wtExplain').textContent=text;render()
}
modes.forEach((m,i)=>$('wtModes').append(button(m,()=>set(i))))
slider.oninput=()=>{pause();render()}
$('wtPlay').onclick=()=>{if(timer)return pause();slider.value=0;$('wtPlay').textContent='Pause';render();timer=setInterval(()=>{slider.value=+slider.value+1;render();if(+slider.value===80)pause()},50)}
$('wtSave').onclick=()=>download('synthetic-pair.csv',seriesCSV(pair),'text/csv')
window.addEventListener('resize',render)
set(1)
