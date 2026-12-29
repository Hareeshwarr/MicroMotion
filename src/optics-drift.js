import {readClip,writeClip,banner,fail,need} from './optic-ui.js'
import {applyMotion,compareMotion,motionCSV,transform} from './optical-motion.js'
import {$,el,download} from './world-ui.js'
import {num,scope,meters,lines} from './scope.js'
const mode=$('odMode'),limit=$('odLimit'),slider=$('odIndex'),canvas=$('odTracks')
const methods=['raw','shift','pair'],labels=['Camera','Translation','Two points']
function main(){
 let c=readClip(),selected,summary,audit,timer
 if(!c?.motion){
  need('Load a recording with stationary references or start the camera-shake example. Starting the example replaces the active trace in this tab.','/optics/video?case=shake','Start example')
  return
 }
 banner(c)
 const m=c.motion
 mode.value=m.method;mode.options[2].disabled=m.base.length<2;limit.value=m.limit
 slider.max=c.rows.length-1
 const ctx=canvas.getContext('2d')
 function stop(){clearInterval(timer);timer=null;$('odPlay').textContent='Play'}
 function draw(){
  if(!audit)return
  const i=+slider.value,now=summary.traces[i],a=audit[i]
  const xs=summary.traces.flatMap(s=>methods.flatMap(k=>s[k]?[s[k][0]]:[]))
  const min=Math.min(...xs),span=Math.max(...xs)-min||1
  const scale=x=>192+(x-min)/span*557
  ctx.fillStyle='#090b0d';ctx.fillRect(0,0,800,250)
  ctx.font='16px monospace'
  for(let j=0;j<=10;j++){
   const x=192+55.7*j
   ctx.fillStyle='#272c31';ctx.fillRect(x,15,1,214)
   if(j%2===0){ctx.fillStyle='#aab0b5';ctx.fillText(String(Math.round(min+span*j/10)),x-12,244)}
  }
  methods.forEach((k,j)=>{
   const y=48+68*j
   ctx.fillStyle='#3d4146';ctx.fillRect(182,y,585,1)
   ctx.fillStyle=mode.value===k?'#a0daff':'#cdced0';ctx.font='19px Inter,sans-serif'
   ctx.fillText(labels[j],20,y+6)
   const p=now[k]
   if(p){
    const x=scale(p[0])
    ctx.beginPath();ctx.roundRect(x-19,y-10,38,20,10);ctx.fill()
    ctx.fillStyle='#090b0d';ctx.fillRect(x-1,y-8,2,16)
   }else ctx.fillText(j===2&&m.base.length===1?'Unavailable':'Gap',364,y-5)
  })
  $('odTime').textContent='Frame '+(i+1)+' · '+num(now.t)+' s'
  $('odWhy').textContent=a.reason?'Excluded · '+a.reason:a.residual==null?'No independent check for this method.':'Independent error · '+num(a.residual)+' px'
 }
 function compute(){
  stop()
  $('opStatus').textContent=''
  const settings={...m,method:mode.value,limit:limit.valueAsNumber}
  selected=null
  const changed=mode.value!==c.motion.method||settings.limit!==c.motion.limit
  $('odScale').hidden=changed
  $('odKeep').disabled=$('odCSV').disabled=true
  try{
   if(!Number.isFinite(settings.limit)||settings.limit<.1||settings.limit>100)throw Error('Use a check threshold from 0.1 to 100 px.')
   summary=compareMotion(c,settings.limit)
   audit=m.samples.map(s=>transform(m.base,s,mode.value,settings.limit))
   let error
   try{
    const result=applyMotion(c,settings)
    selected=result.clip;audit=result.audit
   }catch(e){error=e}
   const count=audit.filter(a=>a.point).length
   $('odCount').textContent=summary.matched+' shared frames'
   meters('odMetrics',labels.map((name,j)=>[name,summary.net[j]==null?'—':num(summary.net[j])+' px']))
   const pts=audit.flatMap((a,i)=>a.residual==null?[]:[[c.rows[i][0],a.residual]])
   const gaps=audit.length-count
   lines('odRows',[['Accepted',count],['Excluded',gaps],['Reference failures',audit.filter(a=>a.reason&&a.reason!=='target').length],['Maximum residual',pts.length?num(Math.max(...pts.map(p=>p[1])))+' px':'—']])
   $('odJump').disabled=!gaps
   const t0=c.rows[0][0],end=c.rows.at(-1)[0]
   if(pts.length)scope('odPlot',[{points:pts,dots:true,color:'var(--signal)'},{points:[[t0,settings.limit],[end,settings.limit]],dash:'4 4'}],'Time (s) · check residual in px','Reference residuals and acceptance limit',[t0,end])
   else $('odPlot').replaceChildren(el('p','Choose a correction with a spare reference to inspect residuals.'))
   draw()
   if(error)throw error
   $('odKeep').disabled=!changed;$('odCSV').disabled=false
  }catch(e){fail(e)}
 }
 slider.oninput=()=>{stop();draw()}
 $('odPlay').onclick=()=>{
  if(timer)return stop()
  $('odPlay').textContent='Pause'
  timer=setInterval(()=>{slider.value=(+slider.value+1)%audit.length;draw()},60)
 }
 $('odJump').onclick=()=>{
  stop()
  for(let n=1;n<=audit.length;n++){
   const i=(+slider.value+n)%audit.length
   if(!audit[i].point){slider.value=i;draw();return}
  }
 }
 $('odCSV').onclick=()=>download('camera-motion.csv',motionCSV(selected),'text/csv')
 $('odKeep').onclick=()=>{
  if(!selected)return
  try{
   const frame=JSON.parse(sessionStorage.getItem('optical.frame'))
   if(frame?.id!==c.id)throw Error('Open the active recording again.')
   const next={...selected,id:crypto.randomUUID()}
   writeClip(next)
   try{sessionStorage.setItem('optical.frame',JSON.stringify({...frame,id:next.id}))}catch(e){writeClip(c);throw e}
   c=next;compute();$('opStatus').textContent='Correction applied. Calibrate against the original image.'
  }catch(e){fail(e)}
 }
 mode.onchange=limit.oninput=compute
 compute()
}
try{main()}catch(e){fail(e)}
