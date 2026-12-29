import {marks,calibrate,scaled} from './optical-core.js'
import {readClip,banner,pixel,fail,need} from './optic-ui.js'
import {lines,meters,num,scope,button} from './scope.js'
import {$,download,link} from './world-ui.js'
function init(){
 const c=readClip(),frame=JSON.parse(sessionStorage.getItem('optical.frame')||'null')
 if(!c||frame?.id!==c.id)return need('Track a recording in this tab to calibrate it.','/optics/video','Open tracker')
 banner(c)
 const im=new Image(),canvas=$('osCanvas'),mode=$('osMode')
 canvas.width=c.w;canvas.height=c.h
 const ctx=canvas.getContext('2d',{willReadFrequently:true})
 let row=c.synthetic?338:null,xs=[],k=null,pts
 $('osPitch').value=c.synthetic?5:''
 function redraw(){
  ctx.drawImage(im,0,0,c.w,c.h)
  k=null;$('osApply').disabled=true
  for(const id of ['osMetrics','osTrace','osOut','osResult','osCount','opStatus'])$(id).replaceChildren()
  const auto=mode.value==='row'
  $('osThreshold').hidden=!auto
  $('osHint').textContent=auto?'Click through the centre of a row of dark, evenly spaced marks. Verify every blue circle.':'Choose the two endpoints of a known horizontal distance. Click again to restart.'
  if(row==null)return
  try{
   if(auto)xs=marks(ctx.getImageData(0,0,c.w,c.h),row,+$('osDark').value)
   for(const x of xs){
    ctx.beginPath();ctx.arc(x,row,Math.max(5,c.w/70),0,Math.PI*2);ctx.strokeStyle='#0073d4';ctx.lineWidth=2;ctx.stroke()
   }
   $('osCount').textContent=xs.length+' marks'
   if(xs.length<2)return
   k=calibrate([...xs].sort((a,b)=>a-b),$('osPitch').valueAsNumber)
   pts=scaled(c,k)
   lines('osResult',[['Pixels per interval',num(k.slope)],['Worst pitch error',auto?num(100*k.worst)+'%':'Unknown'],['Slope SE',k.se==null?'Unknown':num(k.se)+' px']])
   meters('osMetrics',[['Scale',num(k.scale)+' mm/px'],['Net X',num(pts.at(-1)[1])+' mm'],['Accepted',pts.length]])
   scope('osTrace',[{points:pts.map(([t,x])=>[t,x]),dots:true,color:'var(--signal)'}],'Time (s) · displacement in mm','Horizontal displacement versus time')
   $('osApply').disabled=false
  }catch(e){fail(e)}
 }
 function save(){
  if(!k)return
  try{
   sessionStorage.setItem('mm.scale',JSON.stringify({id:c.id,xs:k.xs,pitch:k.pitch,row,threshold:+$('osDark').value}))
   const csv=['setting,trial,second,position_mm',...pts.map(([t,x])=>[c.synthetic?'Synthetic':'Video',c.id,t,x].join(','))].join('\n')
   $('osOut').replaceChildren(button('Bench CSV ↓',()=>download('calibrated.csv',csv,'text/csv')),link('Uncertainty →','/optics/uncertainty'),link('Synchronise →','/optics/sync'),link('Signal audit →','/bench/signal'))
   $('opStatus').textContent='Calibration saved in this tab.'
  }catch(e){fail(e)}
 }
 im.onload=()=>{
  const saved=JSON.parse(sessionStorage.getItem('mm.scale')||'null')
  if(saved?.id===c.id){
   row=saved.row;xs=saved.xs;$('osDark').value=saved.threshold||85;$('osPitch').value=saved.pitch
   if(xs.length===2)mode.value='two'
  }
  canvas.onclick=e=>{
   const [x,y]=pixel(e,canvas)
   if(mode.value==='two'){if(xs.length===2)xs=[];xs.push(x)}
   row=y;redraw()
  }
  mode.onchange=()=>{xs=[];row=null;redraw()}
  $('osPitch').oninput=$('osDark').oninput=redraw
  $('osApply').onclick=save;redraw()
 }
 im.onerror=()=>fail(Error('Reload the recording to restore its first frame.'))
 im.src=frame.image
}
try{init()}catch(e){fail(e)}
