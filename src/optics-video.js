import {drawAnchors,drawBench} from './optical-render.js'
import {applyMotion,checkReferences,motionCSV} from './optical-motion.js'
import {$,el,download,link} from './world-ui.js'
import {locate,accepted,traceCSV,checkClip} from './optical-core.js'
import {readClip,writeClip,banner,svgMarker,pixel,fail} from './optic-ui.js'
import {meters,scope,num} from './scope.js'
const canvas=$('ovCanvas'),ctx=canvas.getContext('2d',{willReadFrequently:true}),movie=$('ovMovie'),seek=$('ovFrame')
let clip,point,url,timer,token=0,running=false,first,marker,still
let anchors=[],tracked=[],audit=[]
const pos=p=>p?[p.x,p.y]:null
const overlay=points=>drawAnchors(ctx,points)
const demo=i=>drawBench(ctx,clip,i)
function halt(){clearInterval(timer);timer=null;$('ovPlay').textContent='Play'}
function show(i,afterSeek=false){
 if(!clip)return
 const [t,x,y]=clip.rows[i]
 if(clip.synthetic)demo(i)
 else if(still)ctx.drawImage(still,0,0,canvas.width,canvas.height)
 else{
  if(!afterSeek&&Math.abs(movie.currentTime-t)>.0002){movie.currentTime=t;return}
  ctx.drawImage(movie,0,0,canvas.width,canvas.height)
 }
 const raw=clip.motion?.samples[i]
 if(raw)overlay(raw.slice(1))
 if(raw?.[0])svgMarker(ctx,...raw[0])
 else if(x!=null)svgMarker(ctx,x,y)
 $('ovTime').textContent=num(t)+' s · '+(x==null?'Missing':num(x)+' px')
}
function stage(){
 const pts=accepted(clip)
 const raw=clip.motion?.samples.flatMap((r,i)=>r[0]?[[clip.rows[i][0],r[0][0]]]:[])
 $('ovCompare').hidden=!raw
 if(raw){
  const res=audit.flatMap(a=>a.residual==null?[]:[a.residual])
  $('ovCheck').textContent='Raw travel '+num(raw.at(-1)[1]-raw[0][1])+' px · '+(res.length?'Max check error '+num(Math.max(...res))+' px':'No independent check')
 }
 meters('ovStats',[['Frames',clip.rows.length],['Gaps',clip.rows.length-pts.length],['Net X',num(pts.at(-1)[1]-pts[0][1])+' px']])
 scope('ovPlot',[...(raw?[{points:raw,color:'var(--secondary)'}]:[]),{points:pts.map(([t,x])=>[t,x]),color:'var(--signal)',dots:true}],'Time (s) · horizontal position in px','Detected positions only')
}
function finished(){
 if(clip.motion){
  const result=applyMotion(clip,clip.motion);clip=result.clip;audit=result.audit
 }
 checkClip(clip)
 try{writeClip(clip);$("ovNext").replaceChildren(link("Calibrate trace →","/optics/scale"));$('ovNext').append(link('Inspect events →','/optics/events'));if(clip.motion)$("ovNext").prepend(link("Check drift →","/optics/drift"));sessionStorage.setItem('optical.frame',JSON.stringify({id:clip.id,image:first}))}catch{fail(Error('Tab storage unavailable. Export the trace before leaving.'))}
 seek.max=clip.rows.length-1;seek.value=0;seek.disabled=false
 $('ovOutputs').hidden=false;$('ovPlay').disabled=false
 stage();show(0)
}
function reset(){
 token++;running=false;halt();movie.pause();still=null
 $('ovNext').replaceChildren();$('ovTol').disabled=false
 $('ovStop').hidden=true;$('ovStart').disabled=false
 for(const id of ['ovPlay','ovFrame'])$(id).disabled=true
 $('ovOutputs').hidden=true;$('ovCompare').hidden=true;$('ovPicking').hidden=true
 for(const id of ['ovPlot','ovStats','opStatus','ovTime'])$(id).replaceChildren()
}
function begin(synthetic){
 clip={id:crypto.randomUUID(),schema:'mm.optics.1',w:canvas.width,h:canvas.height,synthetic,rows:[]}
 if(anchors.length){
  if(anchors.includes(undefined)||anchors.filter(Boolean).length!==anchors.length)throw Error('Select references in order, starting with A.')
  tracked=anchors.slice()
  const base=anchors.map(pos)
  checkReferences(base,clip.w,clip.h)
  clip.motion={base,samples:[],method:base.length>=2?'pair':'shift',limit:3}
 }
 banner(clip)
}
function sample(time){
 const image=ctx.getImageData(0,0,canvas.width,canvas.height)
 const found=locate(image,point,+$('ovTol').value)
 if(clip.motion){
  const refs=tracked.map((a,i)=>{
   const hit=locate(image,a,+$('ovTol').value)
   if(hit)tracked[i]=hit
   return pos(hit)
  })
  clip.motion.samples.push([pos(found),...refs])
 }
 if(found)point=found
 clip.rows.push([time,found?.x??null,found?.y??null])
 return found
}
function example(shake=false,pause=false){
 anchors=shake?[[110,100],[690,100],[400,266]].map(([x,y])=>({x,y,rgb:[250,250,250]})):[]
 reset();if(url)URL.revokeObjectURL(url);url=null;movie.onseeked=movie.onloadeddata=movie.onerror=movie.onended=null
 $('ovFile').value='';canvas.width=800;canvas.height=404
 begin(true);if(pause)clip.scenario='pause';point={x:153,y:182,rgb:[128,212,255]}
 $('ovHint').textContent=pause?'Separate marker loss, a possible pause and a failed reference check. Open the event timeline to inspect them.':shake?'The camera drifts, rotates and zooms. A and B correct the motion. C checks the result.':'Follow the blue marker. Two frames deliberately hide it. Use the slider to inspect frames 45 and 46.'
 for(let i=0;i<120;i++){demo(i);if(!i)first=canvas.toDataURL();sample(i/30)}
 try{finished()}catch(e){fail(e)}
}
function stop(){
 if(!running)return
 running=false;$('ovTol').disabled=false;movie.pause();token++;$('ovStop').hidden=true;$('ovStart').disabled=false
 try{finished();$('ovHint').textContent='Scrub to inspect the result. Choose the file again to select a different marker.'}
 catch(e){fail(e)}
}
function track(){
 if(!$('ovTol').checkValidity()||!$('ovTol').value)return fail(Error('Use tolerance 5 to 180.'))
 if(!url)return example(!!clip?.motion,clip?.scenario==='pause')
 if(!marker)return fail(Error('Click the marker in the first frame.'))
 if(!movie.requestVideoFrameCallback)return fail(Error('Video timestamps need a browser with requestVideoFrameCallback.'))
 try{
  if(anchors.length){
   checkReferences(Array.from(anchors,pos),canvas.width,canvas.height)
   if(anchors.some(p=>Math.hypot(p.x-marker.x,p.y-marker.y)<18))throw Error('Keep fixed references at least 18 pixels from the initial target.')
  }
 }catch(e){return fail(e)}
 reset();begin(false);running=true;point=marker;$('ovTol').disabled=true
 const id=token
 $('ovStop').hidden=false;$('ovStart').disabled=true
 movie.onended=stop
 const step=(_,meta)=>{
  if(!running||id!==token)return
  ctx.drawImage(movie,0,0,canvas.width,canvas.height)
  if(meta.mediaTime>(clip.rows.at(-1)?.[0]??-1)){
   const found=sample(meta.mediaTime)
   if(found)svgMarker(ctx,found.x,found.y)
   $('ovTime').textContent=clip.rows.length+' frames'
  }
  if(clip.rows.length>=1800)stop()
  else movie.requestVideoFrameCallback(step)
 }
 const start=()=>{
  if(id!==token)return
  movie.requestVideoFrameCallback(step)
  movie.play().catch(()=>{if(id===token){reset();fail(Error('Playback failed. Try a compatible MP4 or WebM.'))}})
 }
 if(movie.currentTime!==0){movie.addEventListener('seeked',start,{once:true});movie.currentTime=0}else start()
}
$('ovFile').onchange=e=>{
 const f=e.target.files[0];if(!f)return
 e.target.value=''
 reset();clip=null;marker=null;anchors=[];$('ovRole').selectedIndex=0
 if(url)URL.revokeObjectURL(url)
 url=URL.createObjectURL(f);movie.onended=null;movie.onseeked=null
 $('opOrigin').textContent='Local video'
 $('ovHint').textContent='Select a high-contrast marker on the first frame, then track it.'
 $('ovStart').disabled=true
 movie.onloadeddata=()=>{
  const ratio=Math.min(1,800/Math.max(movie.videoWidth,movie.videoHeight))
  canvas.width=Math.round(movie.videoWidth*ratio);canvas.height=Math.round(movie.videoHeight*ratio)
  ctx.drawImage(movie,0,0,canvas.width,canvas.height)
  first=canvas.toDataURL('image/png');$('ovPicking').hidden=false
  movie.onseeked=()=>{if(!running&&clip?.rows.length)show(+seek.value,true)}
 }
 movie.onerror=()=>fail(Error('Video could not be decoded. Try a compatible local MP4 or WebM.'))
 movie.src=url
}
canvas.onclick=e=>{
 if(!url||running||clip||movie.readyState<2)return
 ctx.drawImage(movie,0,0,canvas.width,canvas.height)
 const [x,y]=pixel(e,canvas)
 const pick={x,y,rgb:[...ctx.getImageData(x,y,1,1).data.slice(0,3)]}
 const role=$('ovRole').selectedIndex
 if(role)anchors[role-1]=pick
 else marker=pick
 if(marker)svgMarker(ctx,marker.x,marker.y)
 overlay(anchors.map(pos));$('ovStart').disabled=!marker

}
$('ovPlay').onclick=()=>{
 if(timer)return halt()
 $('ovPlay').textContent='Pause'
 timer=setInterval(()=>{seek.value=(+seek.value+1)%clip.rows.length;show(+seek.value)},clip.synthetic?50:160)
}
seek.oninput=()=>{halt();show(+seek.value)}
$('ovStart').onclick=track;$('ovStop').onclick=stop;$('ovDemo').onclick=()=>example();$('ovShake').onclick=()=>example(true)
$('ovCase').onclick=()=>example(true,true)
$('ovClear').onclick=()=>{
 anchors=[];$('ovRole').selectedIndex=0
 ctx.drawImage(movie,0,0,canvas.width,canvas.height)
 if(marker)svgMarker(ctx,marker.x,marker.y)
}
$('ovCSV').onclick=()=>download('marker.csv',clip.motion?motionCSV(clip):traceCSV(clip),'text/csv')
$('ovJSON').onclick=()=>download('recording.json',JSON.stringify(clip))
function resume(){
 const preset=new URLSearchParams(location.search).get('case')
 if(preset==='pause'){history.replaceState(null,'',location.pathname);return example(true,true)}
 if(preset==='shake'){
  history.replaceState(null,'',location.pathname);return example(true)
 }
 try{
  const old=readClip(),frame=JSON.parse(sessionStorage.getItem('optical.frame')||'null')
  if(!old||old.id!==frame?.id)return example()
  reset();clip=old;banner(clip);first=frame.image;canvas.width=clip.w;canvas.height=clip.h
  if(clip.synthetic){
   $('ovHint').textContent='Restored the example trace. Tracking again starts a new recording.'
   return finished()
  }
  const img=new Image(),id=token
  $('ovStart').disabled=true
  img.onload=()=>{
   if(id!==token)return
   still=img;finished();$('ovStart').disabled=true
   $('ovHint').textContent='Restored positions over the first frame. Reopen the source video to track again.'
  }
  img.onerror=()=>fail(Error('Please reopen the source video.'))
  img.src=first
 }catch(e){fail(e)}
}
resume()
