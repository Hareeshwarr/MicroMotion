import {Box,Bookmark,Play,Pause,Orbit,Slice,Grid2X2,Tags,Wind,Video,Focus,Activity,Download,RotateCcw,SkipForward,SlidersHorizontal,X} from 'lucide'
import {setup} from './stage.js'
import {Camera,compact,csv,graph,fmt} from './telemetry.ts'
import {families,faults} from './home.js'
const $=id=>document.getElementById(id),post=data=>{if(window!==parent)parent.postMessage(data,'*')}
const options=(id,obj)=>$(id).replaceChildren(...Object.entries(obj).map(([k,v])=>new Option(v,k)))
const spec={
 frequency:['Drive frequency',0,100,.1,'Hz'],amplitude:['Drive multiplier',0,2,.05,'×'],friction:['Friction',0,1,.01,''],stiffness:['Elastic modulus',1,100,1,'kPa'],damping:['Damping ratio',0,1,.01,''],pressure:['Pressure',0,20,.1,'kPa'],wave:['Wave frequency',0,3,.05,'Hz'],phase:['Phase lag',0,180,1,'°'],duty:['Duty cycle',0,1,.01,''],viscosity:['Viscosity',.5,20,.1,'mPa·s'],field:['Field strength',0,20,.1,'mT'],flow:['Opposing flow',-100,150,1,'µm/s'],pitch:['Helix pitch',9,20,.5,'µm'],radius:['Helix radius',1.5,5,.1,'µm']
}
const keys=f=>f==='capsule'?['frequency','amplitude','friction','stiffness','damping','pressure','wave','phase','duty']:f==='gripper'?['frequency','amplitude','friction']:f==='soft'?['frequency','amplitude','viscosity','stiffness','damping']:f==='magnetic'?['frequency','field','viscosity','flow']:['frequency','amplitude','viscosity','flow']
const span={capsule:540,magnetic:4,soft:25,acoustic:2,light:2,biohybrid:2,janus:2,electric:2,gripper:4}
const methods={capsule:'Rapier rigid shell with an axial internal mass, compliant end stop, velocity-dependent friction and eight radial XPBD chamber constraints. This is a reduced model of a test channel.',soft:'Single bending mode under a periodic drive, with viscous damping.',gripper:'Two constrained opposing jaws closing around a rigid sphere.',magnetic:'Magnetic torque against viscous drag with an overdamped phase and thermal diffusion.',acoustic:'Standing-wave radiation force with a sinusoidal spatial gradient.',light:'Prescribed photothermal drift and Brownian diffusion.',electric:'Electrokinetic drift and a nonuniform-field gradient.',biohybrid:'Abstract swimming with decaying propulsion and rotational diffusion.',janus:'Propulsion decays with available fuel in a Brownian particle model.'}
function defaults(family){return {family,seed:8388,frequency:family==='capsule'?22:family==='magnetic'?18:1.5,amplitude:1,friction:.23,stiffness:24,damping:.45,pressure:10,wave:.65,phase:60,duty:.55,viscosity:2.5,field:6,flow:12,pitch:13,radius:3}}
let p=defaults('capsule'),variant='friction',alternate=.52,ab=false,opts={grid:true,cut:true,arrows:false,cloud:false,coupling:3}
let frames=[],events=[],index=0,stage,ready=false,paused=false,active=true,archive=false,dirty=true,awaited=false,cam,armed=null
let worker=null,resetPending=0,elapsed=0,last=0,prev=0,rate=0,restorePending=null
const icons={Box,Bookmark,Play,Pause,Orbit,Slice,Grid2X2,Tags,Wind,Video,Focus,Activity,Download,RotateCcw,SkipForward,SlidersHorizontal,X}
const drawIcon=name=>'<svg width="16" height="16" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" fill="none" aria-hidden="true">'+icons[name][2].map(([t,props])=>'<'+t+' '+Object.entries(props).map(([k,v])=>k+'="'+v+'"').join(' ')+'/>').join('')+'</svg>'
document.querySelectorAll('[data-icon]').forEach(el=>el.outerHTML=drawIcon(el.dataset.icon))
document.querySelectorAll('button[title]').forEach(el=>el.setAttribute('aria-label',el.title))

let projection=true,warming=false,playState='',lastSize='',hasMesh=false
function refreshProjection(){
 const supported=p.family==='capsule'&&!ab&&!opts.cloud&&!hasMesh
 const show=supported&&projection&&opts.cut&&!opts.arrows
 $('orbit').hidden=!supported
 $('orbit').classList.toggle('on',!show)
 $('orbit').title=show?'Switch to 3D view':'Return to section view'
 $('orbit').setAttribute('aria-label',$('orbit').title)
 $('orbit').querySelector('span').textContent=show?'Orbit':'Section'
 $('view').classList.toggle('sectionView',show)
 for(const id of ['cut','grid','labels','arrows','cameraBtn'])$(id).setAttribute('aria-pressed',String($(id).classList.contains('on')))
 $('ticks').hidden=!opts.grid
 $('leaders').hidden=!show||!$('labels').classList.contains('on')
 $('cut').hidden=p.family!=='capsule'
 dirty=true
}
// Orthographic millimetre divisions, tied to the 26.1 mm projection.
function drawRuler(w,h,pitch){
 if(!Number.isFinite(pitch)||pitch<1)return
 const x0=Math.floor(w/2)+.5,y0=Math.floor(h/2)+.5
 let grid='',ticks='',marks=''
 const xx=[],yy=[]
 for(let i=-Math.ceil(w/pitch/2);i<=Math.ceil(w/pitch/2);i++){
  const x=Math.round(x0+i*pitch-.5)+.5
  ticks+='M'+x+' 0v'+(i%5?4:10)
  if(i%5===0){grid+='M'+x+' 0V'+h;xx.push(x)}
 }
 for(let i=-Math.ceil(h/pitch/2);i<=Math.ceil(h/pitch/2);i++){
  const y=Math.round(y0+i*pitch-.5)+.5
  ticks+='M0 '+y+'h'+(i%5?4:10)
  if(i%5===0){grid+='M0 '+y+'H'+w;yy.push(y)}
 }
 if(pitch>8)for(const x of xx)for(const y of yy)marks+='M'+(x-2)+' '+y+'h4m-2 -2v4'
 $('ticks').innerHTML='<svg aria-hidden="true" fill="none" viewBox="0 0 '+w+' '+h+'"><path stroke="var(--ruling)" d="'+grid+'"/><path stroke="var(--cross)" d="'+marks+ticks+'"/><path stroke="var(--g1)" d="M'+x0+' 0v12M0 '+y0+'h12"/></svg>'
}
function sizePlate(){
 const w=$('view').clientWidth,h=$('view').clientHeight
 const toolbar=$('view').querySelector('.overlay').offsetTop
 const centre=$('view').querySelector('.projection').offsetTop
 const key=[w,h,toolbar,centre].join('/')
 if(!w||!h||key===lastSize)return
 lastSize=key
 const reserve=h<300?76:w<=540?143:92
 // Fit the entire rotated image, even the transparent corners, above the controls.
 const angle=17*Math.PI/180
 const extent=(Math.sin(angle)+(4/9)*Math.cos(angle))/2
 const available=toolbar>centre?Math.max(0,toolbar-centre-9)/extent:Infinity
 const width=Math.min(w*(w<=540 ? .8 : .66),Math.max(72,(h-reserve)*1.46),available,1220)
 $('plate').dataset.fitted=key
 const plate=$('plate').style
 plate.setProperty('--size',width+'px')
 drawRuler(w,h,width/26.1)
 plate.setProperty('--five',width/26.1*5+'px')
 $('labels').hidden=w<363||h<315
 $('leaders').style.visibility=$('labels').hidden?'hidden':''
 dirty=true
}
const geometryObserver=new ResizeObserver(sizePlate)
geometryObserver.observe($('view'))
geometryObserver.observe($('view').querySelector('.overlay'))
$('saveView').onclick=()=>post({kind:'saveView'})
$('saveView').hidden=window===parent
$('orbit').onclick=()=>{
 projection=!$('view').classList.contains('sectionView')
 if(projection){opts.cut=true;opts.arrows=false;$('cut').classList.add('on');$('arrows').classList.remove('on')}
 else stage?.reset()
 refreshProjection()
}
$('cameraBtn').onclick=()=>{const pip=$('pip');pip.hidden=!pip.hidden;$('cameraBtn').classList.toggle('on',!pip.hidden);$('cameraBtn').setAttribute('aria-pressed',String(!pip.hidden))}
$('dismiss').onclick=()=>$('cameraBtn').click()
$('labels').onclick=()=>{$('labels').classList.toggle('on');refreshProjection()}
$('scope').onpointerdown=e=>{if(!frames.length)return;$('scope').setPointerCapture(e.pointerId);scrubGraph(e)}
$('scope').onpointermove=e=>{if($('scope').hasPointerCapture(e.pointerId))scrubGraph(e)}
function scrubGraph(e){const el=$('scope'),left=el.clientWidth<450?42:55;scrub(Math.round((e.offsetX-left)/(el.clientWidth-left-18)*(frames.length-1)))}
const opened=new Map()
function groups(){
 const groups=p.family==='capsule'?[['Drive',['frequency','amplitude']],['Contact',['friction','stiffness','damping']],['Pneumatics',['pressure','wave','phase','duty']]]:[['Parameters',keys(p.family)]]
 if(p.family==='magnetic'&&p.mode!=='rolling')groups.push(['Geometry',['pitch','radius']])
 return groups.map(([name,params])=>{
  const part=document.createElement('section'),group=document.createElement('details')
  group.innerHTML='<summary>'+name+'</summary>';group.open=opened.get(name)??(name!=='Pneumatics')
  group.ontoggle=()=>opened.set(name,group.open)
  group.append(...params.map(k=>controls(k,p[k],v=>{p[k]=v;reset()})))
  part.append(group);return part
 })
}
function controls(k,s,change){
 const [name,min,max,step,unit]=spec[k]
 const label=document.createElement('label');label.className='slider'
 label.innerHTML='<span class="between">'+name+'<output></output></span><input type="range" min="'+min+'" max="'+max+'" step="'+step+'" value="'+s+'">'
 const input=label.querySelector('input'),output=label.querySelector('output')
 const update=()=>{
  const num=(+input.value).toFixed(step===1?0:step===.1?1:2)
  output.innerHTML=num+' <em>'+unit+'</em>'
  input.style.setProperty('--percent',100*(+input.value-min)/(max-min)+'%')
 }
 update();input.oninput=update;input.onchange=()=>change(+input.value)
 return label
}
function alternative(){
 $('variant').hidden=!ab;$('compare').value=variant
 $('alternative').replaceChildren(controls(variant,alternate,v=>{alternate=v;reset()}))
}
function ui(){
 $('familyName').textContent=p.family==='capsule'?'Vibro-impact capsule':p.family==='magnetic'?(p.mode==='rolling'?'Magnetic microroller':'Helical swimmer'):families[p.family];$('method').textContent=methods[p.family]
 $('seed').value=p.seed;$('family').value=p.family;$('ab').checked=ab;$('cloud').checked=opts.cloud
 $('coupling').value=opts.coupling??3;$('gainValue').textContent=$('coupling').value;$('collective').hidden=!opts.cloud
 $('inputs').replaceChildren(...groups())
 if(['soft','magnetic'].includes(p.family)){
  const m=document.createElement('select');m.setAttribute('aria-label','Motion type')
  const o=p.family==='magnetic'?[['Helical',''],['Rolling','rolling']]:[['Tethered',''],['Free','free']]
  m.replaceChildren(...o.map(pair=>new Option(...pair)));m.value=p.mode||'';m.onchange=()=>{p.mode=m.value;ui();reset()};$('inputs').prepend(m)
 }
 options('compare',Object.fromEntries(keys(p.family).map(k=>[k,'B · '+spec[k][0]])))
 alternative()
 for(let k of ['cut','arrows','grid'])$(k).classList.toggle('on',opts[k])
 for(let b of $('faults').children)b.disabled=(b.dataset.key==='spasm'&&p.family!=='capsule')||(b.dataset.key==='friction'&&!['capsule','gripper'].includes(p.family))
 document.body.classList.toggle('split',ab);refreshProjection();sizePlate()
}
function family(f,params={}){
 p={...defaults(Object.hasOwn(families,f)?f:'capsule'),...params};ab=false;variant=p.family==='capsule'?'friction':'frequency';alternate=variant==='friction'?.52:p.frequency*1.5
 ui();reset()
}
function reset(warm=false){
 warming=warm===true
 archive=false;paused=false;frames=[];events=[];index=0;elapsed=0;dirty=true;cam=new Camera($('camera'));$('event').textContent='';$('track').disabled=true
 stage?.build(p);if(!ready)return
 resetPending++;awaited=true
 worker.postMessage({type:'reset',a:p,b:ab?{...p,[variant]:alternate}:null})
}
function emitFault(key){
 warming=false
 if(!Object.hasOwn(faults,key))return
 if(!ready||!frames.length){armed=key;return}
 if(archive||frames.at(-1).t>=12){armed=key;reset();return}
 if($('faults').querySelector('[data-key="'+key+'"]')?.disabled){$('event').textContent='Choose a compatible family first.';return}
 events.push({key,t:frames.at(-1).t+(awaited?.02:0)})
 worker.postMessage({type:'fault',key,side:'both',duration:1.5});paused=false;index=frames.length-1;dirty=true
}
function handle({data:d}){
 if(d.type==='ready'){ready=true;if(!archive)reset(!armed&&p.family==='capsule');return}
 if(d.type==='error'){$('event').textContent=d.message;paused=true;return}
 if(d.t===0)resetPending=Math.max(0,resetPending-1)
 if(resetPending>0||archive)return
 awaited=false
 if(d.t>12.001)return
 cam.sample(d,span[p.family]);frames.push(d)
 if(!paused||frames.length===1)index=frames.length-1
 if(warming&&!armed){
  if(d.t<1.2){awaited=true;worker.postMessage({type:'step',n:100});return}
  warming=false;paused=true;index=Math.min(37,frames.length-1);elapsed=0
 }
 if(d.t>=12){paused=true;index=frames.length-1}
 else if(!paused&&active&&elapsed>=20&&d.t>0){elapsed-=20;awaited=true;worker.postMessage({type:'step',n:100})}
 if(armed){let key=armed;armed=null;emitFault(key)}
 dirty=true
}
function display(){
 const f=frames[index];if(!f||!stage)return
 const a=f.a,micro=span[p.family]===2||span[p.family]===4&&p.family==='magnetic',k=micro?1000:1,unit=micro?'µm':'mm'
 $('state').textContent=archive?'Replay':paused?'Simulation · Paused':'Simulation · Running'
 const travel=Math.min(1.3,Math.max(-1.3,a.stroke*.55))/26.1
 $('slug').style.setProperty('--travel',travel*100+'%')
 $('leaders').style.setProperty('--offset',String(travel))
 const value=v=>Math.abs(v)>=10000||v!==0&&Math.abs(v)<.005?fmt(v,2):v.toFixed(2)
 $('distance').textContent=value(a.x*k)+' '+unit
 $('velocity').textContent=value(a.v*k)+' '+unit+'/s'
 $('mPosition').textContent=$('distance').textContent
 $('mVelocity').textContent=$('velocity').textContent
 $('mDrive').textContent=p.frequency.toFixed(1)+' Hz'
 $('clock').textContent='T+'+f.t.toFixed(2).padStart(5,'0')+' s'
 $('clock').title='Recorded duration '+frames.at(-1).t.toFixed(2)+' s'
 $('seek').setAttribute('aria-valuetext',$('clock').textContent+' of '+frames.at(-1).t.toFixed(2)+' s')
 const caption=paused?(index===frames.length-1&&(archive||f.t>=12)?'Replay':'Run'):'Pause'
 if(playState!==caption){
  playState=caption
  $('transport').innerHTML=drawIcon(paused?'Play':'Pause')
  $('play').innerHTML=drawIcon(paused?'Play':'Pause')+caption
  $('play').disabled=false
 }
 $('seek').style.setProperty('--percent',100*index/Math.max(1,frames.length-1)+'%')
 $('seek').max=frames.length-1;$('seek').value=index;$('track').disabled=index<1
 const base=frames[index-5]
 const stale=base&&f.measurement!=null&&base.measurement===f.measurement&&Math.abs(a.x-base.a.x)>span[p.family]/288
 $('event').classList.toggle('fault',a.faults.length>0)
 $('event').textContent=[...a.faults.map(x=>faults[x]),stale?'Check held marker against model':f.measurement==null?'No marker detected':''].filter(Boolean).join(' · ')
 if(f.b)$('bLabel').textContent='B  '+fmt(f.b.x*k)+' '+unit
 if(paused||index!==frames.length-1||archive)cam.sample(f,span[p.family],true)
 $('diag').replaceChildren(...[['Re',a.re],['Pe',a.pe],['Mason',a.mason],['Substeps',a.hz,' Hz'],['Residual',a.residual,' mm'],['Work',a.energy,' µJ'],['Contact force',a.force,' mN'],['FPS',rate]].map(([name,val,unit=''])=>{let box=document.createElement('div');box.textContent=name;const b=document.createElement('b');b.textContent=fmt(val,4)+unit;box.append(b);return box}))
 $('engine').textContent=a.engine+' · Simulated'
 graph($('scope'),frames,index,$('channel').value,events,micro)
}
function tick(ms){
 requestAnimationFrame(tick)
 if(!active||!stage||!frames.length){last=ms;return}
 const dt=Math.min(100,ms-last);last=ms
 if(!paused&&!warming){
  elapsed=Math.min(80,elapsed+dt*+$('speed').value)
  if(elapsed>=20){
   if(index<frames.length-1){index++;elapsed-=20;dirty=true}
   else if(archive||frames.at(-1).t>=12){paused=true;dirty=true}
   else if(!awaited){awaited=true;elapsed-=20;worker.postMessage({type:'step',n:100})}
  }
 }
 if(dirty){display();dirty=false}
 if(!$('view').classList.contains('sectionView'))stage.draw(frames[index],opts)
 counter++;if(ms-prev>=1000){rate=Math.round(counter*1000/(ms-prev));$('fps').textContent=rate+' fps';prev=ms;counter=0}
}
let counter=0
function scrub(n){warming=false;paused=true;index=Math.max(0,Math.min(n,frames.length-1));dirty=true}
options('family',families)
$('speed').value='1'
options('quickFault',{'':'Inject fault',...faults})
$('quickFault').onchange=e=>{if(e.target.value)emitFault(e.target.value);e.target.value=''}
$('family').onchange=e=>family(e.target.value)
$('default').onclick=()=>family(p.family)
$('seed').onchange=e=>{p.seed=Math.max(1,Math.min(2147483646,Math.trunc(+e.target.value||8388)));ui();reset()}
$('ab').onchange=e=>{ab=e.target.checked;ui();reset()}
$('compare').onchange=e=>{variant=e.target.value;const [,min,max]=spec[variant];alternate=+(min+.68*(max-min)).toFixed(2);alternative();reset()}
$('restart').onclick=reset
$('transport').onclick=()=>$('play').click()
$('play').onclick=()=>{warming=false;if(paused&&index===frames.length-1&&(archive||frames[index]?.t>=12))index=0;paused=!paused;dirty=true}
$('seek').oninput=e=>scrub(+e.target.value);$('latest').onclick=()=>scrub(frames.length-1)
$('channel').onchange=()=>dirty=true
$('home').onclick=()=>stage?.reset()
for(let k of ['cut','grid','arrows'])$(k).onclick=()=>{$(k).classList.toggle('on',opts[k]=!opts[k]);refreshProjection()}
$('cloud').onchange=e=>{$('collective').hidden=!(opts.cloud=e.target.checked);refreshProjection()}
$('coupling').oninput=e=>$('gainValue').textContent=e.target.value
$('coupling').onchange=e=>{opts.coupling=+e.target.value}
for(let [key,title] of Object.entries(faults)){
 let b=document.createElement('button');b.textContent=title;b.dataset.key=key;b.onclick=()=>{emitFault(key);$('stage').click()};$('faults').append(b)
}
for(const k of ['stage','editor','triggers'])$(k).onclick=()=>{
 document.body.classList.toggle('config',k!=='stage')
 document.body.classList.toggle('faultView',k==='triggers')
 $('inspectLabel').textContent=k==='triggers'&&window.innerWidth<=850?'Fault injection':'Inspector'
 for(let x of ['stage','editor','triggers']){
  $(x).classList.toggle('on',k===x)
  $(x).setAttribute('aria-pressed',String(k===x))
 }
 dirty=true
 if(k==='triggers')$('faultBox').querySelector('details').open=true
 $('parameters').scrollTop=0
}
$('mesh').onchange=async e=>{
 const file=e.target.files[0];if(!file)return;e.target.value=''
 try{await stage.loadMesh(file);hasMesh=true;refreshProjection();$('notes').textContent=file.name+' · display only, reload separately on reopen.';$('clear').hidden=false}
 catch(err){$('notes').textContent=err.message}
}
$('clear').onclick=()=>{stage?.loadMesh(null);hasMesh=false;refreshProjection();$('clear').hidden=true;$('notes').textContent='Overlay removed.'}
for(const id of ['vertical','horizontal']){
 let bar=$(id);bar.onpointerdown=e=>bar.setPointerCapture(e.pointerId)
 bar.onpointermove=e=>{if(!bar.hasPointerCapture(e.pointerId))return
 const vert=id==='vertical';document.documentElement.style.setProperty(vert?'--right':'--bottom',(vert?Math.max(250,Math.min(innerWidth*.55,innerWidth-e.clientX)):Math.max(155,Math.min(innerHeight*.65,innerHeight-e.clientY)))+'px');dirty=true}
}
window.onresize=()=>{
 dirty=true
 if(window.innerWidth>850&&document.body.classList.contains('config'))$('stage').click()
 // Refit as soon as the nested viewport resizes, then after the responsive
 // toolbar and inspector finish their layout. Unchanged geometry is a no-op.
 sizePlate()
 requestAnimationFrame(sizePlate)
}
document.addEventListener('keydown',e=>{
 if(e.key!=='Escape')return
 if(document.body.classList.contains('config'))$('stage').click()
 else if(!$('pip').hidden)$('dismiss').click()
})
$('track').onclick=()=>{paused=true;dirty=true;post({kind:'virtualTrack',synthetic:true,trace:frames.slice(0,index+1).map(d=>({t:d.t,p:d.measurement??null}))})}
$('export').onclick=()=>{const a=document.createElement('a');a.download=p.family+'-trial.csv';a.href=URL.createObjectURL(new Blob([csv(frames)],{type:'text/csv'}));a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000)}
window.snapshot=()=>{
 let image=null;try{if(frames[index])stage?.draw(frames[index],opts);image=stage?.shot()}catch{}
 const f=frames[index]
 return {source:'Simulated · 50 Hz replay',settings:{params:p,ab,variant,alternate,opts,index,channel:$('channel').value},results:{time_s:f?.t,position_mm:f?.a.x,work_uJ:f?.a.energy,engine:f?.a.engine,ensemble_R:opts.cloud?stage?.order():undefined},events,frames:compact(frames),image}
}
window.restore=s=>{
 if(!s?.frames?.length||!s.settings?.params||!Object.hasOwn(families,s.settings.params.family))return
 archive=true;warming=false;paused=true;awaited=false
 ;({params:p,ab,variant,alternate,opts,index}=s.settings)
 frames=s.frames;events=s.events||[];index=Math.max(0,Math.min(index||0,frames.length-1))
 $('channel').value=s.settings.channel||'x';ui();stage?.build(p);dirty=true
}
// A dedicated message port carries transferable RGBA pixels only on request.
// Replay already recorded frames, then continue stepping an unfinished trial.
let endStream=()=>{}
function streamCamera(port){
 endStream()
 const cv=document.createElement('canvas');cv.width=320;cv.height=170
 const sampler=new Camera(cv),context=cv.getContext('2d',{willReadFrequently:true})
 const source=frames,width=span[p.family]
 let cursor=0,timer,closed=false
 endStream=reason=>{
  if(closed)return
  closed=true;clearTimeout(timer);port.postMessage({done:true,reason});port.close()
 }
 function next(){
  if(closed)return
  if(active||frames!==source||!frames.length)return endStream('Trial changed.')
  const f=source[cursor]
  if(f){
   sampler.sample(f,width,true)
   const buffer=context.getImageData(0,0,320,170).data.slice().buffer
   port.postMessage({buffer,t:f.t,width},[buffer])
   if(f.t>=12||archive&&cursor>=source.length-1)return endStream()
   cursor++
  }else if(archive)return endStream()
  if(cursor>=source.length&&!archive&&!awaited){awaited=true;worker.postMessage({type:'step',n:100})}
  timer=setTimeout(next,f?20:8)
 }
 port.onmessage=()=>endStream()
 next()
}
addEventListener('message',e=>{
 if(e.source!==parent)return
 const a=e.data
 if(a?.studio&&a.action==='active'){active=a.value;dirty=true;if(active)endStream()}
 if(a?.kind==='cameraLink'&&e.ports.length)streamCamera(e.ports[0])
 if(a?.kind==='family')family(a.family)
 if(a?.kind==='schedule'){const s=a.settings;family('capsule',{wave:s.frequency,phase:s.phase,pressure:s.pressure,duty:s.duty})}
 if(a?.kind==='fault')emitFault(a.key)
 if(a?.kind==='requestLab')post({kind:'labTrace',samples:frames.map(({t,a})=>({t,x:a.x,acc:a.acc,force:a.force}))})
 if(a?.kind==='demo'){document.body.classList.toggle('demo',a.value);$('stage').click()}
})
new MutationObserver(()=>{dirty=true}).observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']})
ui();cam=new Camera($('camera'));requestAnimationFrame(tick)
async function boot(){
 try{
  worker=new Worker('/physics.js')
  worker.onmessage=handle;worker.onerror=e=>$('event').textContent='Solver unavailable. Reload the page.'
  stage=await setup();stage.build(p);dirty=true;refreshProjection()
 }catch(e){$('event').textContent=e.message}
}
boot()
window.applySharedSettings=cfg=>{
 const key=Object.hasOwn(families,cfg.family)?cfg.family:'capsule',values={}
 for(const k of keys(key)){
  const [,lo,hi]=spec[k]
  if(Number.isFinite(cfg[k])&&cfg[k]>=lo&&cfg[k]<=hi)values[k]=cfg[k]
 }
 if(key==='magnetic'){if(cfg.pitch>=9&&cfg.pitch<=20)values.pitch=+cfg.pitch;if(cfg.radius>=1.5&&cfg.radius<=5)values.radius=+cfg.radius}
 if(Number.isInteger(cfg.seed)&&cfg.seed>0&&cfg.seed<2147483647)values.seed=cfg.seed
 if(['rolling','free'].includes(cfg.mode))values.mode=cfg.mode
 family(key,values)
}
addEventListener('message',e=>{if(e.source===parent&&e.data?.kind==='sharedControls')window.applySharedSettings(e.data.settings)})
