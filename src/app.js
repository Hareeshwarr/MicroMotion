import {auditFile} from './transfer.js'
import {addPlan,plans} from '../public/study-store.js'
import {createInstrumentFrame} from '../public/instrument-frame.js'
import '../public/bridge.js'
import {catalog,matches,benchLink} from './catalog.js'
import {share,readShare} from './trials.js'
import {families,faults} from './home.js'
import {report} from './report.js'
import {UserRound,LogIn,LogOut,Sun,Moon,LayoutDashboard,ClipboardCheck,AudioLines} from 'lucide'
import {initial,limits} from '../design.js'
import {guestDB} from './guest.js'
import {PanelLeft,Box,ChartNoAxesCombined,SlidersHorizontal,Scale,FolderOpen,NotebookPen,Database,BookOpen,Grid2X2,Search,CircleHelp,Save,Play,Pause,RotateCcw,Maximize,Minimize,Waves,Plus,Minus,Focus,Activity,Magnet,Gauge,Wind,Axis3d,CircleDot,Download,Trash2,FileText,X,Bookmark,Upload,ScanLine,Network,FlaskConical,Orbit,Layers,Microscope,Settings2,Clock3,Workflow,Component,Video,Landmark,PenLine,ChartSpline,RefreshCw,ArrowDownToLine,Check,Info,Camera,Table2,BookMarked,Expand,ChevronDown,ChartScatter,Waypoints,Cuboid,Library,Book,Move3D} from 'lucide'
import {defaults,fields,solve} from '../model.js'
const $=id=>document.getElementById(id),esc=x=>String(x??'').replace(/[<>&"']/g,m=>({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;',"'":'&#39;'})[m]),fmt=(v,n=1)=>Number(v).toFixed(n),num=(v)=>Number(v.toFixed(3)),pct=x=>fmt(100*x)+'%',when=d=>new Date(d).toLocaleDateString(undefined,{day:'numeric',month:'short',year:'numeric'})
function icon(i,size=18){return '<svg width="'+size+'" height="'+size+'" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" fill="none" aria-hidden="true">'+i[2].map(([t,props])=>'<'+t+' '+Object.entries(props).map(([k,v])=>k+'="'+v+'"').join(' ')+'/>').join('')+'</svg>'}
const btn=(id,ic,label,cls='')=>'<button class="'+cls+'" id="'+id+'">'+icon(ic,17)+label+'</button>'
const bare=(id,ic,label)=>'<button id="'+id+'" class="bare" aria-label="'+label+'" title="'+label+'">'+icon(ic)+'</button>'
const link=(path,ic,label,cls='')=>'<a href="'+path+'" class="button '+cls+'">'+icon(ic,17)+label+'</a>'
const head=(title,desc='',actions='')=>'<div class="between heading"><div><h1>'+esc(title)+'</h1>'+'</div><div class="actions">'+actions+'</div></div>'
const table=(headers,rows)=>'<div class="wrap panel"><table><thead><tr>'+headers.map(a=>'<th>'+a+'</th>').join('')+'</tr></thead><tbody>'+rows.map(r=>'<tr>'+r.map(v=>'<td>'+v+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>'
const empty=(t,d,a='')=>'<div class="empty panel"><h2>'+t+'</h2><p>'+d+'</p>'+a+'</div>'
const $page=$('page'),modal=$('modal')
let timer,version=0,cleanup=()=>{},records=[],params={...defaults},sim=solve(params),active='',restore=null,autoCompare=[],savedTopic='',searchTerm='',files=[],currentPaper='',frames=new Map();
const core=window.MicroMotionBridgeCore
const protocol=core.createShellBridge({getFrames:()=>frames,onEvent:(_,kind,p)=>{if(kind==='a11y.summary'&&p.text)toast(p.text)}})
function preferences(){
 protocol.setTheme(theme)
 protocol.setUnits($('units').value||'lab')
 protocol.setA11y({reducedMotion:!!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches,contrast:window.matchMedia?.('(prefers-contrast: more)').matches?'more':'normal'})
}
try{$('units').value=localStorage.getItem('mm-units')||'lab'}catch{}
$('units').onchange=()=>{try{localStorage.setItem('mm-units',$('units').value)}catch{}preferences()}
const instruments={
 Workbench:['Experiment studio','Compare traces, test stiffness estimates and inspect the capsule cutaway.',ChartSpline],
 Lab3D:['3D lab','Compare motion, replay contact and inject sensor faults.',Box],
 Atlas:['Robot atlas','Choose one of nine robot families and load its settings.',Orbit],
 Logger:['Bench logger','Record sensor streams or replay a simulated signal.',AudioLines],
 Runbook:['Prototype runbook','Check the setup, log calibration and troubleshoot a run.',ClipboardCheck],
 Actuator:['Pneumatic sequencer','Design a travelling pressure wave for eight virtual chambers.',Waves],
 Stiffness:['Stiffness lab','Compare three estimators on synthetic vibration signals.',ChartNoAxesCombined],
 Live:['Flow navigation','Move obstacles, recompute the flow field and compare controllers.',Waypoints],
 Capsule:['Capsule dynamics','Test vibration, friction and contact in a simplified capsule.',Component],
 Swarm:['Swarm control','Compare collective motion under disturbances.',Network],
 Nano:['Nanoscale transport','Explore thermal diffusion and directed motion.',Orbit],
 Tracker:['Video tracker','Calibrate a colour marker and capture its trajectory locally.',Video],
 Bench:['Data bench','Inspect repeatability, signed travel and suspect trials.',ChartSpline],
 Design:['Experiment planner','Generate a randomised factorial design and trial log.',Table2],
 Jig:['Calibration jig','Change the geometry of a printable guide.',Cuboid],
 Challenge:['Fault injection','Replay tracker data and inject sensor failures.',ScanLine],
 Study:['Exploratory study','See why one stationary trace can conceal motion.',Microscope],
 Data:['Trajectory explorer','Replay eight published tracks and compare forecasts.',ChartScatter],
 Feed:['Literature monitor','Refresh five Europe PMC searches with an optional timer.',Book],
 Research:['Research guide','Explore research groups, open tools and primary sources.',Library],
 Archive:['Navigation archive','Review the original fixed-channel benchmark.',Landmark]
}
const nav=[
 ['Workspace'],['/robots',LayoutDashboard,'Robot library'],['/my-lab',FolderOpen,'My lab'],['/research',BookOpen,'Research'],['/guides',Book,'Guides'],['/loop',Workflow,'Automated design'],['/builder',Cuboid,'Robot builder'],['/compute',Workflow,'Batch design'],['/bench-study',Scale,'Bench comparison'],['/workbench',Box,'3D workbench'],['/projects',FolderOpen,'Research projects'],['/notebook',NotebookPen,'Trial vault'],
 ['Prototype testing'],['/match',Gauge,'Speed matching'],['/tolerances',SlidersHorizontal,'Tolerance analysis'],['/adaptive',Waypoints,'Adaptive experiments'],['/resilience',Activity,'Fault testing'],['/twin',AudioLines,'Sensor twin'],['/acceptance',ClipboardCheck,'Bench verification'],
 ['Control systems'],['/servo',Activity,'Shuttle control'],['/identify',ChartSpline,'System identification'],['/paired',Scale,'Paired trials'],
 ['Design'],['/components',Component,'Component tests'],['/map',Grid2X2,'Response map'],['/optimize',Waypoints,'Inverse design'],['/validate',ChartScatter,'Calibration'],['/revisions',Layers,'Design history'],['/tools/Atlas',Orbit,'Robot atlas'],
 ['Swarm control'],['/arena',Network,'Swarm arena'],['/policy',Waypoints,'Policy training'],['/campaigns',Workflow,'Batch experiments'],['/swarm-study',ChartNoAxesCombined,'Swarm study'],
 ['Physics'],['/compliance',Waves,'Compliant channel'],['/impact',Activity,'Capsule contact'],['/transport',Orbit,'Nano transport'],['/physics',Scale,'Solver comparison'],['/simulator',Magnet,'Helical swimmer'],['/tools/Capsule',Component,'Capsule dynamics'],
 ['Motion analysis'],['/trajectory-fit',ChartScatter,'Trajectory fit'],['/forecast',ChartSpline,'Motion forecast'],['/track-benchmark',ChartNoAxesCombined,'Forecast benchmark'],['/motion',Activity,'Motion lab'],['/datasets',Database,'Datasets'],
 ['Bench'],['/tools/Workbench',ChartSpline,'Experiment studio'],['/tools/Tracker',ScanLine,'Video tracker'],['/tools/Logger',AudioLines,'Bench logger'],['/tools/Bench',ChartSpline,'Data bench'],['/tools/Actuator',Waves,'Sequencer'],['/tools/Design',Table2,'Experiment planner'],['/tools/Challenge',Activity,'Fault injection'],['/tools/Runbook',ClipboardCheck,'Runbook'],
 ['Experiments'],['/sweep',Grid2X2,'Parameter sweep'],['/design',Component,'Design search'],['/experiments',FolderOpen,'Experiments'],['/compare',Scale,'Compare'],
 ['Research'],['/design-study',ChartScatter,'Design benchmark'],['/replication',Waves,'Three-sphere swimmer'],['/papers',BookOpen,'Literature'],['/tools/Feed',Book,'Monitor'],['/tools/Research',Library,'Research guide'],['/tools/all',Layers,'All tools']]
$('find').innerHTML=icon(Search,18)
$('guide').innerHTML=icon(CircleHelp,17)
$('menu').innerHTML=icon(PanelLeft,18)
const menuState=()=>{$('menu').setAttribute('aria-expanded',$('studioLinks').classList.contains('open'))}
$('menu').onclick=()=>{
 const opening=$('studioLinks').classList.toggle('open');menuState()
 if(opening)$('studioLinks').querySelector('a')?.focus()
}
function closeMenu(){
 const links=$('studioLinks')
 if(!links.classList.contains('open'))return
 links.classList.remove('open');menuState()
 if(links.contains(document.activeElement))$('menu').focus()
}
document.addEventListener('keydown',e=>{if(e.key==='Escape')closeMenu()})
document.addEventListener('focusin',e=>{if(!e.target.closest('#menu,#studioLinks'))closeMenu()})
function positionUnits(){
 const parent=innerWidth<=420?$('studioLinks'):$('theme').parentElement
 if($('units').parentElement!==parent)parent.insertBefore($('units'),innerWidth<=420?null:$('theme'))
}
positionUnits()
window.addEventListener('resize',()=>{closeMenu();positionUnits()})
closeMenu()
import {planNav} from './plan-nav.js'
const studioPages=JSON.parse($('studioPages')?.textContent||'[]')
const pagePaths=new Set(studioPages.map(([path])=>path))
function isFront(path){
 if(path==='/workspace'||path==='/robots/explorer'||path==='/study')return true
 if(pagePaths.size)return pagePaths.has(path)
 // Older cached HTML may lack the route directory.
 return /^\/(?:robots$|research|validation|investigations|optics|bench|compute|bench-study|tools(?:\/all)?$|my-lab|about|guides|labs)?(?:\/|$)/.test(path)
}
const cssRoutes={builder:'optimizer calibration',map:'optimizer calibration',validate:'optimizer calibration',optimize:'optimizer calibration',revisions:'optimizer calibration',arena:'policy',policy:'policy',campaigns:'policy','swarm-study':'policy',adaptive:'twin', 'design-study':'loop', 'trajectory-fit':'track-benchmark',forecast:'track-benchmark'}
for(const name of 'projects match tolerances twin acceptance compliance impact track-benchmark loop servo replication resilience identify paired'.split(' '))cssRoutes[name]=name
function pageStyles(path){
 const key=path.slice(1)
 if(!Object.hasOwn(cssRoutes,key))return
 for(const file of cssRoutes[key].split(' ')){
  if(document.getElementById('style-'+file))continue
  const node=document.createElement('link')
  node.id='style-'+file;node.rel='stylesheet';node.href='/'+file+'.css'
  document.head.append(node)
 }
}
function toast(msg){clearTimeout(timer);$('toast').hidden=false;$('toast').textContent=msg;timer=setTimeout(()=>$('toast').hidden=true,4000)}
function dialog(title,body){modal.setAttribute('aria-label',title);modal.innerHTML='<div class="between"><h2>'+esc(title)+'</h2>'+bare('close',X,'Close')+'</div>'+body+'<div class="err" id="error"></div>';$('close').onclick=()=>modal.close();if(!modal.open)modal.showModal()}
function fail(e){if(modal.open)$('error').textContent=e.message;else toast(e.message)}
window.addEventListener('unhandledrejection',e=>fail(e.reason))
let session,theme='dark',demo=false,contextFamily='capsule',contextVersion=0
try{theme=localStorage.getItem('lab-theme')==='light'?'light':'dark'}catch{}
const requestedTheme=new URLSearchParams(location.search).get('theme')
if(['dark','light'].includes(requestedTheme))theme=requestedTheme
async function api(path,data,method='POST'){
 if(path==='session'&&navigator.onLine===false)return {signedIn:false,offline:true}
 if(path==='records'||path.startsWith('records/')){
  const identity=await session
  if(!identity.signedIn)return guestDB(path,data,method,api)
 }
 if(['solve','sweep','design','study'].includes(path)&&!navigator.onLine&&navigator.onLine!==undefined)return (await import('/offline.js')).compute(path,data)
 const r=await fetch('/api/'+path,data?{method,headers:{'Content-Type':'application/json','X-Motion':'1'},body:JSON.stringify(data)}:{}).catch(async e=>{
 if(path==='session')return Response.json({signedIn:false,offline:true})
 if(['solve','sweep','design','study'].includes(path))return Response.json((await import('/offline.js')).compute(path,data))
 throw e});const res=await r.json()
 if(!r.ok)throw Error(res.error||'Request failed');return res
}
async function sync(){
 try{records=await api('records');network()}catch(e){$('network').className='warn';$('network').textContent='Offline';throw e}
}
function download(name,str,type='text/plain'){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([str],{type}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)}
function save(kind,title,payload={},notes='',id=null){
 dialog(id?'Edit record':'Save '+({project:'project',design:'design search',run:'experiment',snapshot:'snapshot',paper:'paper',note:'note',dataset:'dataset',study:'study',sweep:'sweep'}[kind]),'<form id="saveform"><label class="field">Title<input type="text" id="title" required maxlength="140" value="'+esc(title.slice(0,140))+'"></label><label class="field">Notes<textarea id="notes" maxlength="10000" placeholder="What did you observe?">'+esc(notes)+'</textarea></label>'+(kind==='note'&&!id?'<label class="field">Link a record<select id="related" class="wide"><option value="">None</option>'+records.map(r=>'<option value="'+r.id+'">'+esc(r.title)+'</option>').join('')+'</select></label>':'')+'<button class="primary wide">'+icon(Save)+'Save</button></form>')
 $('saveform').onsubmit=async e=>{
  e.preventDefault();const form=e.target;form.querySelector('button').disabled=true;
  try{
   const entry={kind,title:$('title').value,notes:$('notes').value,payload:$('related')?{linked:$('related').value}:payload}
   const result=await api('records'+(id?'/'+id:''),entry,id?'PATCH':'POST');modal.close();await sync();toast((await session).signedIn?'Saved to your account':'Saved in this browser')
   if(['/experiments','/notebook','/datasets'].includes(location.pathname))route()
   if(id)showRecord(id)
  }catch(err){fail(err)}finally{form.querySelector('button').disabled=false}
 }
}
function chart(target,series,xlabel='Drive frequency (Hz)',ylabel='Speed (µm/s)',selected=null,fc=null){
 const el=$(target),w=Math.max(280,el.clientWidth),h=232,x0=51,x1=w-19,y0=29,y1=193
 const points=series.flatMap(s=>s.data);let minX=Infinity,maxX=-Infinity,minY=Infinity,maxY=-Infinity
 for(let [x,y] of points){minX=Math.min(minX,x);maxX=Math.max(maxX,x);minY=Math.min(minY,y);maxY=Math.max(maxY,y)}
 if(minX===maxX)maxX++;if(minY===maxY)maxY++;
 let scale=Math.max(1e-9,(maxY-minY)/4),unit=10**Math.floor(Math.log10(scale));scale=unit*Math.ceil(scale/unit)
 minY=Math.floor(minY/scale)*scale;maxY=Math.ceil(maxY/scale)*scale
 const X=x=>x0+(x-minX)/(maxX-minX)*(x1-x0),Y=y=>y1-(y-minY)/(maxY-minY)*(y1-y0)
 let html='<svg class="chart" viewBox="0 0 '+w+' '+h+'"><text x="2" y="14">'+ylabel+'</text>';
 for(let i=0;i<=Math.round((maxY-minY)/scale)&&i<10;i++){const v=minY+i*scale;html+='<path d="M'+x0+' '+Y(v)+'H'+x1+'" stroke="var(--border)"/><text x="'+(x0-10)+'" y="'+(Y(v)+4)+'" text-anchor="end">'+Number(v.toPrecision(4))+'</text>'}
 const n=w<470?4:8
 for(let j=0;j<=n;j++){let t=j/n;html+='<text text-anchor="middle" x="'+(x0+t*(x1-x0))+'" y="211">'+num(minX+t*(maxX-minX))+'</text>'}
 html+='<text x="'+w/2+'" y="231" text-anchor="middle">'+xlabel+'</text>'
 for(let {data,color} of series){
  const path=data.map(([x,y])=>X(x)+','+Y(y)).join(' L')
  if(series.length===1)html+='<path d="M'+path+'L'+X(data.at(-1)[0])+' '+y1+'H'+x0+'Z" fill="var(--trace)" opacity=".045"/>'
  html+='<path d="M'+path+'" fill="none" stroke="'+color+'" stroke-width="2.6" stroke-linejoin="round"/>'
 }
 if(fc&&fc<maxX)html+='<path d="M'+X(fc)+' '+y0+'V'+y1+'" stroke="var(--g3)" stroke-dasharray="4 4"/><text class="hint" x="'+Math.max(x0+35,Math.min(x1-32,X(fc)))+'" y="17" text-anchor="middle">Step-out</text>'
 if(selected)html+='<circle cx="'+X(selected.frequency)+'" cy="'+Y(selected.speed)+'" r="6" fill="var(--trace)" stroke="white" stroke-width="2.5"/>'
 el.style.position='relative';el.innerHTML=html+'</svg><span id="tip" hidden></span>'
 el.onpointermove=e=>{const x=e.clientX-el.getBoundingClientRect().left,val=minX+(x-x0)*(maxX-minX)/(x1-x0),d=series[0].data.reduce((a,b)=>Math.abs(a[0]-val)<Math.abs(b[0]-val)?a:b);$('tip').hidden=false;$('tip').textContent=num(d[0])+' · '+num(d[1]);$('tip').style.left=Math.max(0,Math.min(w-108,x-40))+'px';$('tip').style.top='35px'}
 el.onpointerleave=()=>{if($('tip'))$('tip').hidden=true}
}
function slider(k,s,f,labels=fields){
 const [label,a,b,step,u]=labels[k]
 const el=document.createElement('div');el.className='param'
 el.innerHTML='<div class="between"><label for="val-'+k+'">'+label+'</label><span class="number"><input id="val-'+k+'" type="number" min="'+a+'" max="'+b+'" step="'+step+'" value="'+s[k]+'">'+u+'</span></div><input aria-label="'+label+'" type="range" min="'+a+'" max="'+b+'" step="'+step+'" value="'+s[k]+'"><small><span>'+a+'</span><span>'+b+'</span></small>'
 const [box,bar]=el.querySelectorAll('input')
 const update=()=>{bar.style.setProperty('--pc',100*(bar.value-a)/(b-a)+'%');box.value=bar.value;s[k]=+bar.value}
 update();bar.oninput=()=>{update();f()};box.onchange=()=>{bar.value=box.value||s[k];update();f()}
 return el
}
const runTitle=()=>params.frequency+' Hz · '+params.field+' mT · '+params.viscosity+' mPa·s'
function guide(){
 dialog('Helical swimmer model','<p>A rotating magnetic field drives a helix through a viscous fluid. Change the drive frequency and look for the speed peak. Above the step-out frequency the swimmer slips behind the field.</p><h3>Model and units</h3><p>Low-Reynolds-number resistive force theory with axial force balance and an overdamped magnetic phase model. The steady rotation rate is f below step-out and f − √(f² − fᶜ²) above. Net speed equals rotation rate × advance per turn, minus opposing flow.</p><h3>Fixed assumptions</h3><p>Transverse moment 4 × 10⁻¹³ A m², wire radius 0.62 µm and sphere-equivalent head radius 4.8 µm. Local parallel drag is 2πμ / [ln(2p/a) − 0.5] and normal drag is 4πμ / [ln(2p/a) + 0.5]. The pitch is p and wire radius is a.</p><h3>Limits</h3><p>Unbounded Newtonian fluid with no walls, collisions, inertia or Brownian forcing. The camera follows the body. Tracers illustrate motion and the head is schematic. Distance integrates steady speed since the last input change. This is an exploratory model without hardware validation.</p><div class="actions"><a href="/tools/Research">Explore research sources</a></div>')
}
function studio(viewport){
 $page.innerHTML=head('Helical microswimmer','Magnetic propulsion in a viscous fluid',btn('model',BookOpen,'Model guide')+btn('save',Save,'Save run','primary'))+
 '<div class="lab"><div class="stack"><div class="panel"><div id="scene" class="viewer"><canvas class="ocean"></canvas><canvas class="mesh" title="Drag to rotate the view"></canvas><div class="hud between"><div class="row"><span class="status">Simulating</span><span class="sep"></span><span class="mono clock">0.00 s</span><span class="mono travel"></span></div><div class="actions">'+bare('flow',Waves,'Toggle streamlines')+bare('fit',Focus,'Reset view')+bare('full',Maximize,'Full screen')+'</div></div><div class="between controls"><div class="row">'+bare('play',Pause,'Pause simulation')+bare('reset',RotateCcw,'Restart simulation')+'<select aria-label="Playback speed" id="speed"><option value=".02">0.02×</option><option value=".05">0.05×</option><option value=".1" selected>0.1×</option><option value=".25">0.25×</option><option value="1">1×</option></select></div><div class="scale"><span></span><i></i></div><div class="row">'+bare('out',Minus,'Zoom out')+bare('in',Plus,'Zoom in')+'</div></div></div><div class="metrics" id="metrics"></div></div><div class="panel pad chartcard"><div class="between"><h2>Frequency response</h2>'+bare('csv',Download,'Download response CSV')+'</div><div id="chart"></div></div></div><div class="stack"><div class="panel params"><div class="between"><h2>Parameters</h2>'+bare('defaults',RotateCcw,'Reset parameters')+'</div><div class="tabs"><button id="drive" class="chosen">Actuation</button><button id="geometry">Geometry</button></div><div id="inputs"></div>'+link('/sweep',Grid2X2,'Parameter sweep','wide')+'</div><div class="panel pad"><div class="between"><h3>Rotation regime</h3><span id="regime" class="tag"></span></div><p id="remark" class="desc"></p></div></div></div>'
 const view=viewport($('scene'));let timeout,seq=0,tab=0;
 const renderChart=()=>chart('chart',[{color:'var(--trace)',data:sim.curve.map(d=>[d.frequency,d.speed])}],'Drive frequency (Hz)','Speed (µm/s)',sim.metrics,sim.metrics.stepout)
 const render=data=>{
  sim=data;view.update(sim);const m=sim.metrics;
  $('metrics').innerHTML=[[Gauge,'Net speed',m.speed,'µm/s','blue'],[RefreshCw,'Rotation rate',m.rate,'Hz','teal'],[Activity,'Step-out',m.stepout,'Hz','violet']].map(([ic,label,v,u,cls])=>'<div class="metric"><div class="row"><span class="'+cls+'">'+icon(ic,17)+'</span>'+label+'</div><div class="value">'+fmt(v)+' <span>'+u+'</span></div></div>').join('')
  const slip=params.frequency>m.stepout;
  $('regime').className='tag'+(slip?' warn':'');$('regime').textContent=!m.rate?'Stationary':slip?'Slipping':'Synchronous'
  $('remark').textContent=!m.rate?'No driven rotation. Any motion comes from the imposed flow.':slip?'The swimmer cannot keep up with the field. Reduce frequency or increase field strength.':'The swimmer follows the field with '+fmt(m.advance,2)+' µm of forward travel per turn before opposing flow.'
  renderChart()
 }
 const update=()=>{
  render(solve({...params}));clearTimeout(timeout);const token=++seq
  timeout=setTimeout(async()=>{try{const r=await api('solve',params);if(seq===token)sim=r}catch{toast('Showing a local calculation. Reconnect to save.')}},170)
 }
 function inputs(n){tab=n;$('drive').className=n?'':'chosen';$('geometry').className=n?'chosen':'';$('inputs').replaceChildren(...(n?['pitch','radius','turns']:['frequency','field','viscosity','flow']).map(k=>slider(k,params,update)))}
 inputs(0);update()
 $('drive').onclick=()=>inputs(0);$('geometry').onclick=()=>inputs(1)
 $('defaults').onclick=()=>{params={...defaults};inputs(tab);update()}
 $('save').onclick=()=>save('run',runTitle(),{settings:params})
 $('model').onclick=guide
 $('csv').onclick=()=>download('response.csv',curveCSV(sim))
 $('play').classList.add('play');$('flow').classList.add('on')
 for(let id of ['fit','flow','play','reset','in','out'])$(id).onclick=()=>{
  const running=view.control(id)
  if(id==='flow')$('flow').classList.toggle('on')
  if(id==='play'){
   $('play').innerHTML=icon(running?Pause:Play);$('play').title=running?'Pause simulation':'Resume simulation';$('play').setAttribute('aria-label',$('play').title)
   let l=document.querySelector('.status');l.textContent=running?'Simulating':'Paused';l.classList.toggle('paused',!running)
  }
 }
 $('full').onclick=()=>document.fullscreenElement?document.exitFullscreen():$('scene').requestFullscreen()
 $('speed').onchange=e=>view.control(+e.target.value)
 const ro=new ResizeObserver(renderChart);ro.observe($('chart').parentElement)
 cleanup=()=>{clearTimeout(timeout);seq++;view.dispose();ro.disconnect()}
}
function curveCSV(sim){return ['frequency_hz,net_speed_um_s,rotation_hz,step_out_hz,torque_aN_m',...sim.curve.map(d=>[d.frequency,d.speed,d.rate,d.stepout,d.torque].join(','))].join('\n')}
async function route(){
 const v=++version;if(touring&&location.pathname!=='/tools/Workbench'){touring=false;if(demo)present()}cleanup();cleanup=()=>{};modal.close();window.scrollTo(0,0)
 if(location.pathname!=='/'&&location.pathname.endsWith('/'))history.replaceState({},'',location.pathname.replace(/\/+$/,'')+location.search)
 const path=location.pathname,part=path.split('/')[2];active=path==='/workbench'?'Lab3D':path.startsWith('/tools/')&&Object.hasOwn(instruments,part)?part:'';
 closeMenu();planNav();pageStyles(path)
 const area=/^\/(robots|components)(\/|$)/.test(path)?'/robots':/^\/(papers|replication|design-study|track-benchmark|swarm-study|datasets|tools\/(Data|Feed|Study|Archive|Research))$/.test(path)?'/research':/^\/(projects|notebook|experiments|revisions)$/.test(path)?'/my-lab':'/tools'
 for(const link of document.querySelectorAll('#studioLinks a,.toolnav .mine')){
  if(link.pathname===area)link.setAttribute('aria-current','location')
  else link.removeAttribute('aria-current')
 }
 document.body.classList.toggle('benchview',active==='Lab3D')
 const isLibrary=path==='/'||/^\/(robots|components|transport|physics)(\/|$)/.test(path)
 const highlight=path.startsWith('/robots')?'/':path.startsWith('/components/')?'/components':active==='Lab3D'?'/workbench':active&&!nav.some(x=>x[0]===path)?'/tools':path
 $('where').textContent=isLibrary?(matches().find(a=>a[1]===path)?.[0]||nav.find(a=>a[0]===highlight)?.[2]):active?instruments[active][0]:nav.find(a=>a[0]===highlight)?.[2]||'Simulator'
 try{
  const history=JSON.parse(localStorage.getItem('mm-recent')||'[]')
  localStorage.setItem('mm-recent',JSON.stringify([path,...history.filter(p=>p!==path)].slice(0,5)))
 }catch{}
 document.title=$('where').textContent+' · MicroMotion'
 $page.hidden=!!active;$('tools').hidden=!active
 for(let [k,f] of frames){f.hidden=k!==active;send(k,'active',k===active)}
 $page.innerHTML='<div class="shimmer listload" aria-label="Loading"><i></i><i></i><i></i><i></i><i></i><i></i></div>'
 try{
  const extensions={resilience:()=>import('./resilience.js').then(m=>m.resiliencePage),
   identify:()=>import('./identify.js').then(m=>m.identifyPage),
   paired:()=>import('./paired.js').then(m=>m.pairedPage),
   'design-study':()=>import('./design-study.js').then(m=>m.designStudyPage),
   loop:()=>import('./loop.js').then(m=>m.loopPage),
   servo:()=>import('./servo.js').then(m=>m.servoPage),
   replication:()=>import('./replication.js').then(m=>m.replicationPage),
   match:()=>import('./match.js').then(m=>m.matchPage),
   tolerances:()=>import('./tolerances.js').then(m=>m.tolerancePage),
   compliance:()=>import('./compliance.js').then(m=>m.compliancePage),
   impact:()=>import('./impact.js').then(m=>m.impactPage),
   acceptance:()=>import('./acceptance.js').then(m=>m.acceptancePage),
   projects:()=>import('./projects.js').then(m=>m.projectsPage),
   adaptive:()=>import('./adaptive.js').then(m=>m.adaptivePage),
   twin:()=>import('./twin.js').then(m=>m.twinPage),
   'track-benchmark':()=>import('./track-benchmark.js').then(m=>m.trackBenchmarkPage),
   'trajectory-fit':()=>import('./track-page.js').then(m=>m.trackPage),
   forecast:()=>import('./forecast.js').then(m=>m.forecastPage)}
  if(Object.hasOwn(extensions,path.slice(1))&&!['/trajectory-fit','/forecast','/track-benchmark'].includes(path)){const render=await extensions[path.slice(1)]();if(v!==version)return;cleanup=render({root:$page,download,save,go,toast,api,session})||(()=>{});return}
  if(['builder','map','optimize','validate','revisions'].includes(path.slice(1))){const {studioPage}=await import('./studio.js');if(v!==version)return;cleanup=studioPage({root:$page,icon,save,go,toast,download,api})||(()=>{});return}
  if(['/arena','/policy','/campaigns','/swarm-study'].includes(path)){const {openArena}=await import('./arena.js');if(v!==version)return;cleanup=openArena({root:$page,icon,save,go,toast,download});return}
  if(['/trajectory-fit','/forecast','/track-benchmark'].includes(path)){
   const [tracks,render]=await Promise.all([api('tracks'),extensions[path.slice(1)]()])
   if(v===version)cleanup=render({root:$page,tracks,download,save,go,toast})||(()=>{})
   return
  }
  if(isLibrary){cleanup=catalog({root:$page,icon,save,go,toast,download})||(()=>{});return}
  const query=new URLSearchParams(location.search)
  if(active==='Lab3D'&&Object.hasOwn(families,query.get('family'))){
   const family=query.get('family')
   const settings={family,mode:query.get('mode')}
   for(const [key,value] of query)if(['field','frequency','viscosity','pitch','radius','flow','amplitude'].includes(key)&&Number.isFinite(+value))settings[key]=+value
   setFamily(family,settings)
  }
  if(active){await openTool(active);return}

  if(path==='/simulator'){
   for(const [k,v] of query)if(Object.hasOwn(fields,k)&&+v>=fields[k][1]&&+v<=fields[k][2])params[k]=+v
   const {viewport}=await import('/assembly.js')
   if(v===version)studio(viewport)
   return
  }
  if(['/experiments','/notebook','/compare','/datasets'].includes(path))await sync();if(version!==v)return
  switch(path){
   case '/tools':directory();break;
   case '/design':designPage();break;
   case '/sweep':await sweepLab(v);break;
   case '/experiments':historyPage(false);break;
   case '/notebook':historyPage(true);break;
   case '/compare':await compare(v);break;
   case '/datasets':await datasets(v);break;
   case '/motion':motion();break;
   case '/papers':await papers(v);break;
   default:$page.innerHTML=empty('Page unavailable','Check this address or return to the simulator.',link('/simulator',Box,'Simulator'))
  }
 }catch(e){if(v===version)$page.innerHTML=empty('Could not load this view',esc(e.message),link('/simulator',Box,'Simulator'));console.error(e)}
}
function go(url){if(isFront(new URL(url,location.href).pathname)){location.assign(url);return}history.pushState({},'',url);route()}
document.addEventListener('click',e=>{
 const item=e.target.closest('tr:has([data-open]),article.paper')
 if(item&&!e.target.closest('a,button,input,select')&&!window.getSelection()?.toString()){item.querySelector('[data-open],a')?.click();return}
 const a=e.target.closest('a');if(a&&!isFront(a.pathname)&&a.origin===location.origin&&!a.target&&!a.download&&!e.ctrlKey&&!e.metaKey&&a.protocol!=='blob:'){e.preventDefault();go(a.pathname+a.search+a.hash)}
 if(!e.target.closest('#menu,#studioLinks'))closeMenu()
})

$('find').onclick=()=>{
 if(modal.open)return
 dialog('Find tools and trials','<input id="quick" type="search" placeholder="Search tools, families, faults and saved trials" aria-label="Search the workbench"><div class="searchlist" id="matches"></div>')
 const pages=studioPages.filter(([path])=>!nav.some(([url])=>url===path))
  .map(([path,name,description])=>[ChartSpline,name,()=>go(path),path+' '+description])
 const entries=[...pages,[ChartSpline,'Bench overlay',()=>go('/tools/Workbench?view=overlay')],[Waves,'Pneumatic sequencer',()=>go('/tools/Workbench?view=actuator')],[Play,'Guided tour',()=>go('/tools/Workbench?view=tour')],...matches().map(([n,url])=>[Component,n,()=>go(url)]),...nav.filter(a=>a[1]).map(([url,i,n])=>[i,n,()=>go(url)]),...Object.entries(instruments).filter(([k])=>!nav.some(t=>t[0]==='/tools/'+k)).map(([k,[n,d,i]])=>[i,n,()=>go('/tools/'+k)]),...Object.entries(families).map(([k,n])=>[Orbit,'Robot · '+n,()=>loadFamily(k)]),...Object.entries(faults).map(([k,n])=>[Activity,'Fault · '+n,()=>{if(['friction','spasm'].includes(k))setFamily('capsule');transfer('Lab3D',{kind:'fault',key:k})}]),...records.map(r=>[BookMarked,'Trial · '+r.title,()=>showRecord(r.id)])]
 $('quick').oninput=()=>{
  $('matches').replaceChildren()
  const q=$('quick').value.trim().toLowerCase(),terms=q.split(/\s+/)
  const found=entries.filter(([,name,,hint=''])=>{
   const text=(name+' '+hint).toLowerCase()
   return terms.every(term=>text.includes(term))
  }).sort((a,b)=>Number(b[1].toLowerCase().startsWith(q))-Number(a[1].toLowerCase().startsWith(q)))
  for(let [i,n,action] of found){
   let b=document.createElement('button');b.innerHTML=icon(i)+esc(n);b.onclick=()=>{modal.close();action()};$('matches').append(b)
  }
  if($('quick').value.trim()){
   const b=document.createElement('button')
   b.textContent='Parse experiment · '+$('quick').value
   b.onclick=()=>{const query=$('quick').value.slice(0,400);modal.close();transfer('Workbench',{kind:'parseCommand',query})}
   $('matches').append(b)
  }
 }
 const navigate=e=>{
  if(e.isComposing||modal.open===false)return
  if(e.key==='Enter'&&e.target===$('quick')){e.preventDefault();$('matches').firstElementChild?.click()}
  if(!['ArrowDown','ArrowUp'].includes(e.key))return
  e.preventDefault()
  const rows=Array.from($('matches').children),i=rows.indexOf(e.target)
  const next=e.key==='ArrowDown'?i+1:i<0?rows.length-1:i-1
  ;(rows[next]||$('quick')).focus()
 }
 $('quick').onkeydown=$('matches').onkeydown=navigate
 $('quick').oninput();$('quick').focus()
}
let touring=false
function tourKey(key){
 frames.get('Workbench')?.contentWindow.postMessage({kind:'tourKey',key},'*')
}
document.addEventListener('keydown',e=>{
 const free=!e.repeat&&!modal.open&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&!/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)
 if(free&&active==='Workbench'&&(['F','f'].includes(e.key)||touring&&['Escape','ArrowRight','ArrowLeft'].includes(e.key))){
  e.preventDefault();tourKey(e.key);return
 }
 if(free&&!demo&&['/','/workbench'].includes(location.pathname)&&e.key.toLowerCase()==='f'){go('/tools/Workbench?view=tour');return}
 if(!e.repeat&&!modal.open&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&!/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)&&(e.key.toLowerCase()==='f'||demo&&e.key==='Escape'))present();if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'&&!e.repeat){e.preventDefault();if(modal.open&&$('quick'))modal.close();else $('find').click()}})
$('guide').onclick=()=>dialog('Using MicroMotion','<p>Press F in the workbench or in Experiment studio for the 90-second tour. Use the arrow keys to step and Escape to exit. In other instruments F switches presentation mode. Use the sun icon for light mode. Start with a simulated trial in 3D lab. Send virtual measurements to Video tracker, then to Data bench or Fault injection.</p><h3>Simulation</h3><p>Change the magnetic drive and geometry in Simulator. Use Parameter sweep to test 1,620 drive combinations and Design search to explore geometry with uncertain field strength, flow and viscosity. Save two runs to compare their frequency responses.</p><h3>Working with data</h3><p>Use Datasets for trajectories and Motion lab for fault tests. All tools includes the video tracker and original experiments. Videos are processed locally. Sign in to keep records across devices. Guest records stay in this browser profile, separate from signed-in records. Export them before clearing browser storage or using a shared device. Unsaved controls and tool states reset on reload.</p><h3>Scope</h3><p>Educational models and published data for prototype planning. These tools have no clinical or device validation. Press Ctrl or ⌘ + K to find a tool.</p><div class="actions">'+link('/tools',Layers,'All tools')+link('/notebook',NotebookPen,'Trial vault')+'</div>')
function network(){
 const offline=navigator.onLine===false
 $('network').className=offline?'warn':''
 $('network').textContent=offline?'Offline':''
}
window.addEventListener('online',network);window.addEventListener('offline',network)
function style(){
 document.documentElement.dataset.theme=theme
 document.querySelectorAll('meta[name="theme-color"]').forEach(el=>{el.content=theme==='light'?'#ffffff':'#000000'})
 $('theme').setAttribute('aria-label',theme==='dark'?'Switch to light mode':'Switch to dark mode')
 $('theme').innerHTML=icon(theme==='dark'?Sun:Moon)
 $('theme').title=theme==='dark'?'Light mode':'Dark mode'
 preferences()
}
$('theme').onclick=()=>{theme=theme==='dark'?'light':'dark';const current=new URL(location.href)
 if(current.searchParams.has('theme')){current.searchParams.delete('theme');history.replaceState({},'',current)}
 try{localStorage.setItem('lab-theme',theme)}catch{}style()}
function present(){
 if(touring&&demo){tourKey('Escape');return}
 demo=!demo
 document.body.classList.toggle('present',demo)
 if(active)frames.get(active)?.contentWindow.postMessage({kind:'demo',value:demo},'*')
}
$('present').innerHTML=icon(Expand);$('present').onclick=$('leave').onclick=present
style()
session=api('session')
async function entry(){
 if(location.hash.startsWith('#trial=')){
  try{
   if(location.pathname==='/tools/Workbench'&&(await readShare(location.hash)).module!=='Workbench')return route()
   const {module,settings}=await readShare(location.hash)
   if(!Object.hasOwn(instruments,module))throw Error('Unknown instrument.')
   restore={module,shared:settings}
   history.replaceState({},'','/tools/'+module+location.hash)
   toast('Opening shared controls. Measurements stay private.')
  }catch(e){toast(e.message)}
 }
 route()
}
window.onhashchange=entry;window.onpopstate=entry

async function sweepLab(v){
 const r=await api('sweep',params);if(v!==version)return;
 $page.innerHTML=head('Parameter sweep','1,620 combinations of field strength and frequency',btn('export',Download,'CSV')+btn('log',Save,'Save sweep','primary'))+
 '<div class="lab"><div class="panel pad"><div class="between"><h2>Net swimming speed</h2><span class="sub">µm/s</span></div><p class="desc">Choose a cell to inspect the operating point.</p><canvas class="heat" id="heat"></canvas><div class="between sub"><span id="lo"></span><div style="background:linear-gradient(90deg,#13255c,#2256c6,#079bb7,#51e5bf,#fff3af);height:10px;width:70%;border-radius:6px"></div><span id="hi"></span></div></div><div class="stack"><div class="panel pad"><h2>Selected setting</h2><div id="point"></div><div id="tune"></div><div class="actions">'+btn('opt',Focus,'Fastest')+btn('use',Box,'Simulate','primary')+'</div></div><div class="panel pad"><h3>Fixed conditions</h3><p class="desc">'+Object.keys(params).slice(2).map(k=>fields[k][0]+' · '+params[k]+' '+fields[k][4]).join('<br>')+'</p><p class="desc">The fastest sampled setting maximises model speed alone. Heating and hardware limits are outside this model.</p></div></div></div>'
 const c=$('heat'),ctx=c.getContext('2d'),flat=r.cells.flat(),lo=Math.min(...flat),hi=Math.max(...flat)
 $('lo').textContent=fmt(lo);$('hi').textContent=fmt(hi)
 let point={frequency:r.best.frequency,field:r.best.field}
 function draw(){
  let w=c.clientWidth,h=c.clientHeight;c.width=w*2;c.height=h*2;ctx.scale(2,2)
  const dx=(w-59)/81,dy=(h-63)/20
  ctx.fillStyle='#5d6d88';ctx.font='12px Inter, sans-serif';ctx.fillText('Field (mT)',0,17);ctx.textAlign='center'
  for(let i=0;i<=80;i+=w<430?20:10)ctx.fillText(i,42+dx*(i+.5),h-19)
  ctx.fillText('Frequency (Hz)',w/2,h-3)
  const colors=[[19,37,92],[34,86,198],[7,155,183],[81,229,191],[255,243,175]]
  r.cells.forEach((row,y)=>{
   ctx.fillStyle='#5d6d88';if(!(y%2))ctx.fillText(y+1,20,23+(19.5-y)*dy+5)
   row.forEach((x,i)=>{let k=(x-lo)/(hi-lo)*4,j=Math.min(3,Math.floor(k))
    ctx.fillStyle='rgb('+colors[j].map((z,t)=>Math.round(z+(colors[j+1][t]-z)*(k-j))).join(',')+')'
    ctx.fillRect(42+dx*i,23+(19-y)*dy,dx+.4,dy+.2)
   })
  })
  ctx.beginPath();ctx.arc(42+dx*(point.frequency+.5),23+dy*(20.5-point.field),7,0,Math.PI*2);ctx.strokeStyle='#0a1b39';ctx.lineWidth=4;ctx.stroke();ctx.lineWidth=2;ctx.strokeStyle='white';ctx.stroke()
  $('point').innerHTML='<div class="big">'+fmt(r.cells[point.field-1][point.frequency])+' µm/s</div><p class="desc">'+point.frequency+' Hz · '+point.field+' mT</p>'
 }
 function tune(){$('tune').className='split';$('tune').replaceChildren(...['frequency','field'].map(k=>slider(k,point,draw,{frequency:fields.frequency,field:['Magnetic field',1,20,1,'mT']})));draw()}
 c.onclick=e=>{point.frequency=Math.max(0,Math.min(80,Math.floor((e.offsetX-42)*81/(c.clientWidth-59))));point.field=Math.max(1,Math.min(20,20-Math.floor((e.offsetY-23)*20/(c.clientHeight-63))));tune()}
 $('opt').onclick=()=>{point={frequency:r.best.frequency,field:r.best.field};tune()}
 $('use').onclick=()=>{params={...params,...point};go('/simulator')}
 $('log').onclick=()=>save('sweep','Sweep · '+params.viscosity+' mPa·s',{settings:params},'Selected '+point.frequency+' Hz at '+point.field+' mT.')
 $('export').onclick=()=>download('sweep.csv',['field_mT,frequency_hz,speed_um_s',...r.cells.flatMap((row,y)=>row.map((speed,f)=>[y+1,f,speed].join(',')))].join('\n'))
 const ro=new ResizeObserver(draw);ro.observe(c);cleanup=()=>ro.disconnect();tune()
}
async function showRecord(id){
 const r=await api('records/'+id),p=r.payload
 const bench=r.kind==='snapshot'&&['SwarmBench','ForecastBench','DesignBench','ComponentBench','SolverBench','ParticleBench'].includes(p.module)
 const restoreRun=bench||r.kind==='project'||['run','sweep','study','design'].includes(r.kind)||r.kind==='snapshot'&&Object.hasOwn(instruments,p.module)
 let details=r.kind==='note'?(p.linked&&records.find(a=>a.id===p.linked)?btn('linked',BookMarked,'Open linked record'):''):r.kind==='paper'?'<a href="'+esc(core.safePaperUrl(p.url)||'#')+'" target="_blank" rel="noopener">Europe PMC record</a>':r.kind==='dataset'?'<p>'+p.samples.length+' samples · '+fmt(p.samples.at(-1)[0]-p.samples[0][0],2)+' s</p>'+btn('track',Activity,'View trajectory'):'<pre>'+esc(JSON.stringify(r.kind==='snapshot'?{instrument:p.module,source:p.state?.source,scope:p.state?.scope,settings:p.state?.settings,results:p.state?.results}:r.kind==='design'?{options:p.options,feasible:p.feasible,proposed:p.suggested}:r.kind==='run'?{settings:p.settings,metrics:p.metrics}:r.kind==='sweep'?{settings:p.settings,best:p.best}:r.kind==='study'?{settings:p.settings,rates:p.rates}:p,null,2))+'</pre>'
 dialog(r.title,'<small>'+esc(r.kind)+' · '+when(r.created)+'</small><p class="long" style="white-space:pre-wrap;margin:12px 0">'+esc(r.notes)+'</p>'+details+'<div class="actions">'+(restoreRun?btn('restore',RotateCcw,r.kind==='project'?'Restore local copy':'Reopen','primary'):'')+(r.kind==='snapshot'?btn('shareCfg',Bookmark,'Share settings'):'')+btn('edit',PenLine,'Edit')+btn('json',Download,'JSON')+btn('outCSV',Table2,'CSV')+btn('outMD',FileText,'Markdown')+btn('outPDF',FileText,'Print / PDF')+bare('remove',Trash2,'Delete record')+'</div>')
 if($('shareCfg'))$('shareCfg').onclick=async()=>{
  const url=location.origin+(bench?benchLink(p.state.settings):'/tools/'+p.module+await share(p))
  dialog('Share settings','<p>This link opens the instrument with compatible controls. Trial data, files and notes stay out of the link. Use JSON for a full record.</p><input class="wide" readonly id="shareUrl" aria-label="Settings URL">'+btn('copyCfg',Bookmark,'Copy link'))
  $('shareUrl').value=url;$('shareUrl').select()
  $('copyCfg').onclick=async()=>{try{await navigator.clipboard.writeText(url);toast('Link copied')}catch{$('shareUrl').select();toast('Select and copy the URL')}}
 }
 if($('restore'))$('restore').onclick=()=>{
  if(r.kind==='project')return go('/projects?backup='+encodeURIComponent(id))
  if(bench)return go(benchLink(p.state.settings))
  if(r.kind==='snapshot'){restore={module:p.module,state:p.state};go('/tools/'+p.module)}
  else if(r.kind==='design'){params={...p.settings};designSettings={...p.options};go('/design')}
  else if(r.kind==='study'){testConfig={...p.settings};go('/motion')}
  else{params={...p.settings};go(r.kind==='run'?'/simulator':'/sweep')}
 }
 if($('linked'))$('linked').onclick=()=>showRecord(p.linked)
 if($('track'))$('track').onclick=()=>trackView(r.title,p.samples)
 $('edit').onclick=()=>save(r.kind,r.title,p,r.notes,r.id)
 for(let [id,mode] of [['outCSV','csv'],['outMD','md'],['outPDF','pdf']])$(id).onclick=()=>report(r,mode)
 $('json').onclick=()=>download('record-'+id+'.json',JSON.stringify(r.kind==='project'?p:r,null,2))
 $('remove').onclick=()=>{
  $('remove').outerHTML='<div class="actions"><span>Delete permanently?</span>'+btn('confirm',Trash2,'Delete','err')+btn('cancelRemove',X,'Cancel')+'</div>'
  $('cancelRemove').onclick=()=>showRecord(id)
  $('cancelRemove').focus()
  $('confirm').onclick=async()=>{await api('records/'+id,{},'DELETE');modal.close();await sync();route()}
 }
}
function historyPage(all){
 const subset=records.filter(r=>all||['run','sweep','study','snapshot','design'].includes(r.kind))
 $page.innerHTML=head(all?'Trial vault':'Experiments',all?'Your saved records, observations and linked sources.':'Reopen saved settings or compare model responses.',all?link('/projects',FolderOpen,'Projects')+btn('backup',Download,'Export all')+btn('new',Plus,'New note','primary'):link('/compare',Scale,'Compare')+link('/simulator',Plus,'New run','primary'))+
 '<div class="stack"><div class="row"><input id="filter" type="search" placeholder="Search titles and notes"><select aria-label="Record type" id="kind"><option value="">All types</option>'+[...new Set(subset.map(x=>x.kind))].map(k=>'<option>'+k+'</option>').join('')+'</select></div><div id="history"></div></div>'
 if(all){
  $('new').onclick=()=>save('note','')
  $('backup').onclick=async()=>{const full=[];for(let r of records)full.push(await api('records/'+r.id));download('micromotion.json',JSON.stringify(full,null,2))}
 }
 function refresh(){
  const a=subset.filter(r=>(!$('kind').value||r.kind===$('kind').value)&&(r.title+' '+r.notes).toLowerCase().includes($('filter').value.toLowerCase()))
  $('history').innerHTML=a.length?table(['Title','Type','Speed','Saved'],a.map(r=>['<button class="bare blue long" data-open="'+r.id+'">'+esc(r.title)+'</button>','<span class="tag info">'+r.kind+'</span>',r.metrics?fmt(r.metrics.speed)+' µm/s':'—',when(r.created)])):empty(subset.length?'No matching records':'No records yet',subset.length?'Try a different search.':'Save a simulation or a tool snapshot to keep it here.',link('/simulator',Box,'Open simulator'))
 }
 $('filter').oninput=$('kind').onchange=refresh;refresh()
}
document.addEventListener('click',e=>{const id=e.target.closest('[data-open]')?.dataset.open;if(id)showRecord(id)})
async function compare(v){
 const runs=records.filter(r=>r.kind==='run')
 $page.innerHTML=head('Compare runs','Inspect two saved responses under their original conditions.',link('/simulator',Plus,'New run','primary'))
 if(runs.length<2){$page.insertAdjacentHTML('beforeend',empty('Save two simulation runs','Change the magnetic field or viscosity before saving the second run.',link('/simulator',Box,'Open simulator')));return}
 $page.insertAdjacentHTML('beforeend','<div class="stack"><div class="two">'+[0,1].map((n)=>'<select aria-label="Run '+(n+1)+'" id="sel'+n+'">'+runs.map((x,i)=>'<option value="'+x.id+'" '+(i===n?'selected':'')+'>'+esc(x.title)+' · '+x.id.slice(0,5)+'</option>').join('')+'</select>').join('')+'</div><div class="panel pad"><div class="legend" id="legend"></div><div id="chart"></div></div><div id="diff"></div></div>')
 let count=0
 async function render(){
  const k=++count
  const data=await Promise.all([0,1].map(i=>api('records/'+$('sel'+i).value)));if(v!==version||k!==count)return
  const colors=['var(--trace)','var(--g1)']
  $('legend').innerHTML=data.map((x,i)=>'<span><i style="background:'+colors[i]+'"></i>'+esc(x.title)+'</span>').join('')
  chart('chart',data.map((x,i)=>({color:colors[i],data:x.payload.curve.map(q=>[q.frequency,q.speed])})))
  const [a,b]=data.map(x=>({...x.payload.settings,...x.payload.metrics}))
  $('diff').innerHTML=table(['Quantity','A','B','B − A'],Object.entries({speed:['Net speed',0,0,0,'µm/s'],stepout:['Step-out',0,0,0,'Hz'],...fields}).map(([key,d])=>[d[0]+' ('+(d[4]||'count')+')',num(a[key]),num(b[key]),num(b[key]-a[key])]))
 }
 $('sel0').onchange=$('sel1').onchange=render;await render()
}
let testConfig={rho:.8,sigma:2,drift:0,frames:13}
function motion(){
 let generation=0
 $page.innerHTML=head('Motion lab','Can you distinguish a real stop from a frozen tracker?',link('/tools/Challenge',ScanLine,'Inject a fault')+btn('log',Save,'Save test','primary'))+
 '<div class="lab"><div class="stack"><div class="panel pad"><div class="between"><h2>Detector performance</h2><span class="tag info">Simulated faults</span></div><p class="desc">20 recorded tracks · 420 motion blocks · 13,440 paired trials per rule</p><div id="bars"></div><div id="interpret" class="split"></div></div><div class="panel pad"><h2>What the test measures</h2><p class="desc">The primary tracker stays flat. The simulated reference either follows a published microswimmer path or stays still. Both get identical camera errors. A large difference between the means of the first and last three readings flags a possible tracker freeze.</p><p class="desc">The original rule assumes independent errors. Recalibration uses the exact Gaussian threshold for the selected frame correlation. Neither accounts for drift. Results give equal weight to each file.</p><p class="desc">This extension uses analytical endpoint noise and a fixed random seed. The earlier study uses full sequences and finite calibration samples. Its estimates differ slightly.</p><div class="actions split">'+link('/datasets',Database,'Source tracks')+link('/tools/Challenge',Activity,'Original study')+btn('download',Download,'Results')+'</div></div></div><div class="panel params"><div class="between"><h2>Camera model</h2>'+bare('reset',RotateCcw,'Reset camera')+'</div><label class="field">Observation window<select id="period" class="wide">'+[7,13,25].map(n=>'<option value="'+n+'">'+(n-1)/25+' s</option>').join('')+'</select></label><div id="conditions"></div><small>Each coordinate has stationary Gaussian errors. The assumed values are adjustable and have no hardware calibration.</small></div></div>'
 const labels={rho:['Frame correlation',0,.99,.01,'ρ'],sigma:['Noise per axis',.1,10,.1,'µm'],drift:['Camera drift',-30,30,1,'µm/s']}
 let wait,result
 async function compute(){
  let k=++generation;$('log').disabled=$('download').disabled=true;clearTimeout(wait)
  wait=setTimeout(async()=>{
   const r=await api('study',testConfig);if(k!==generation)return;result=r;
   $('bars').innerHTML=r.rates.map((d,i)=>'<div class="split"><div class="between"><h3>'+(i?'Recalibrated':'Original rule')+'</h3><span class="sub">Threshold '+fmt(d.cut,2)+' µm</span></div>'+[['Freezes detected',d.detection,'var(--trace)'],['False alerts on stops',d.alerts,'var(--alert)']].map(([name,x,color])=>'<div class="between sub" style="margin-top:14px">'+name+'<b>'+pct(x)+'</b></div><div style="background:#eef2f8;border-radius:4px;overflow:hidden;margin-top:5px"><div style="height:10px;background:'+color+';width:'+x*100+'%"></div></div>').join('')+'</div>').join('')
   $('interpret').innerHTML='<h3>Effect of calibration</h3><p class="desc">Detection changes by '+fmt((r.rates[1].detection-r.rates[0].detection)*100)+' percentage points. False alerts change by '+fmt((r.rates[1].alerts-r.rates[0].alerts)*100)+' points. '+(testConfig.drift?'Drifting coordinates can make a stationary marker appear to move.':'Try adding drift to challenge the detector.')+'</p>'
   $('log').disabled=$('download').disabled=false
  },120)
 }
 $('period').value=testConfig.frames;$('period').onchange=()=>{testConfig.frames=+$('period').value;compute()}
 $('conditions').replaceChildren(...Object.keys(labels).map(k=>slider(k,testConfig,compute,labels)))
 $('reset').onclick=()=>{testConfig={rho:.8,sigma:2,drift:0,frames:13};route()}
 $('log').onclick=()=>save('study','Fault test · ρ '+testConfig.rho,{settings:testConfig})
 $('download').onclick=()=>download('detector.json',JSON.stringify(result,null,2))
 cleanup=()=>{generation++;clearTimeout(wait)};compute()
}
function trackView(title,samples){
 const [a,b]=[samples[0],samples.at(-1)],d=b[0]-a[0]
 let length=0
 samples.slice(1).forEach((p,j)=>length+=Math.hypot(p[1]-samples[j][1],p[2]-samples[j][2]))
 dialog(title,'<small>Position relative to first sample · '+samples.length+' samples over '+fmt(d,3)+' s</small><div class="legend"><span class="blue">X position</span><span class="teal">Y position</span></div><div id="chart"></div><p>Path length '+fmt(length,2)+' µm · Net displacement '+fmt(Math.hypot(b[1]-a[1],b[2]-a[2]),2)+' µm</p><p>Mean path speed '+fmt(length/d,2)+' µm/s</p><div class="actions">'+btn('bench',ChartSpline,'Analyse X in Bench','primary')+btn('csv',Download,'CSV')+'</div><small>Bench converts X to millimetres and replaces the current Bench dataset.</small>')
 chart('chart',[[1,'var(--trace)'],[2,'var(--g1)']].map(([k,color])=>({color,data:samples.map(r=>[r[0]-a[0],r[k]-a[k]])})),'Time (s)','Position (µm)')
 $('csv').onclick=()=>download('motion.csv','time_s,x_um,y_um\n'+samples.map(row=>row.join(',')).join('\n'))
 $('bench').onclick=()=>transfer('Bench',{kind:'tracks',custom:true,csv:'setting,trial,second,position_mm\n'+samples.map(([t,x])=>'Trajectory,1,'+(t-a[0])+','+((x-a[1])/1000)).join('\n')})
}
async function datasets(v){
 const data=await api('tracks');if(v!==version)return
 const user=records.filter(r=>r.kind==='dataset')
 $page.innerHTML=head('Datasets','Inspect published motion or upload a calibrated trajectory.',link('/track-benchmark',ChartNoAxesCombined,'Benchmark')+link('/trajectory-fit',ChartScatter,'Fit motion')+link('/forecast',ChartSpline,'Forecast')+link('/tools/Bench',Activity,'Data bench')+btn('import',Upload,'Import CSV','primary'))+
 '<div class="stack">'+(user.length?'<h2>My trajectories</h2>'+table(['Name','Added',''],user.map(r=>[esc(r.title),when(r.created),'<button data-open="'+r.id+'">Inspect</button>'])):'')+
 '<div class="panel pad"><div class="between"><h2>Confined microswimmers</h2><span class="tag info">CC0 · 20 tracks</span></div><p class="desc">Smita Sontakke · Figshare · <a href="https://doi.org/10.6084/m9.figshare.33424420.v2" target="_blank" rel="noopener">P2.8</a> and <a href="https://doi.org/10.6084/m9.figshare.33389575.v1" target="_blank" rel="noopener">P5</a>. Positions converted at 0.2802 µm per pixel. The fault study uses only complete 25-frame blocks. Open the earlier eight files in the trajectory explorer.</p><div class="actions split">'+link('/motion',Activity,'Motion lab')+link('/tools/Data',ChartScatter,'Trajectory explorer')+'</div></div>'+
 table(['File','Samples','Duration','Blocks',''],data.map((d,i)=>[esc(d.name),d.samples.length,fmt((d.samples.length-1)/25,2)+' s',d.blocks,'<button data-track="'+i+'">Inspect</button>']))+'</div>'
 document.querySelectorAll('[data-track]').forEach(b=>b.onclick=()=>{const d=data[b.dataset.track];trackView(d.name,d.samples)})
 $('import').onclick=()=>{
  dialog('Import an XY trajectory','<p>One track per CSV. Supply seconds and micrometres in three columns with this header. Use increasing timestamps and up to 20,000 rows. Guest files stay on this device. Signed-in trajectories are stored in your account.</p><pre>time_s,x_um,y_um\n0,0,0\n0.04,1.2,0.1</pre><label class="field">Choose CSV<input class="wide" type="file" accept=".csv" id="file"></label>'+btn('sample',Download,'Sample CSV'))
  $('sample').onclick=()=>download('example.csv','time_s,x_um,y_um\n0,0,0\n0.04,1.2,0.1\n0.08,2.3,0.5\n0.12,3,1')
  $('file').onchange=async()=>{
   const file=$('file').files[0];if(!file)return
   if(file.size>1400000)throw Error('Choose a smaller CSV.')
   const lines=(await file.text()).trim().split(/\r?\n/);if(lines.shift().replace(/\s/g,'')!=='time_s,x_um,y_um')throw Error('Use the exact headers shown.')
   const samples=lines.map(l=>l.split(',').map(x=>x.trim()?+x:NaN))
   if(samples.length<2||samples.length>20000||samples.some((r,i)=>r.length!==3||!r.every(Number.isFinite)||i&&r[0]<=samples[i-1][0]))throw Error('Check row count, numbers and time order.')
   save('dataset',file.name,{samples})
  }
 }
}
async function papers(v){
 const lib=await api('library');if(v!==version)return;
 $page.innerHTML=head('Literature','Search across robotics publications indexed by Europe PMC.',link('/research/library',Library,'Paper library')+link('/projects',FolderOpen,'Research projects')+link('/tools/Feed',Clock3,'Monitor topics')+link('/tools/Research',Library,'Research guide'))+
 '<div class="stack"><form class="panel pad stack" id="search"><div class="row"><input aria-label="Paper search" type="search" id="query" placeholder="Search titles, journals or authors" maxlength="120"><button class="primary">'+icon(Search)+'Search live</button></div><div class="between"><select id="topic" aria-label="Topic"><option value="">All topics</option>'+Object.keys(lib.topics).map(t=>'<option>'+esc(t)+'</option>').join('')+'</select><small id="count"></small></div></form><div class="stack" id="list"></div></div>'
 function draw(items,source){
  const unique=[...new Map(items.filter(x=>x.id&&x.source).map(x=>[x.source+x.id,x])).values()]
  $('count').textContent=unique.length+' papers · '+source;
  $('list').innerHTML=unique.map((r,i)=>'<article class="panel pad paper"><div style="flex:1"><small>'+esc(r.firstPublicationDate)+' · '+esc(r.journalTitle)+'</small><a href="https://europepmc.org/article/'+encodeURIComponent(r.source)+'/'+encodeURIComponent(r.id)+'" target="_blank" rel="noopener">'+esc(r.title)+'</a><p>'+esc((r.authorString||'').slice(0,215))+'</p></div>'+bare('mark'+i,Bookmark,'Save to notebook')+'</article>').join('')||empty('No matches','Try a different search or topic.')
  unique.forEach((r,i)=>$('mark'+i).onclick=()=>save('paper',r.title,{url:'https://europepmc.org/article/'+encodeURIComponent(r.source)+'/'+encodeURIComponent(r.id),doi:r.doi,authors:r.authorString},r.journalTitle||''))
 }
 let key=0
 function local(){key++;const t=$('topic').value,q=$('query').value.toLowerCase();draw((t?lib.data[t]:Object.values(lib.data).flat()).filter(r=>[r.title,r.journalTitle,r.authorString].join(' ').toLowerCase().includes(q)),'Snapshot '+lib.stamp.slice(0,10))}
 $('query').oninput=$('topic').onchange=local;local()
 $('search').onsubmit=async e=>{
  e.preventDefault();const k=++key;$('count').textContent='Searching Europe PMC…'
  try{const a=await api('papers?'+new URLSearchParams({q:$('query').value,topic:$('topic').value}));if(k===key&&v===version)draw(a.results,'Live retrieval '+when(a.stamp))}
  catch(err){if(k===key&&v===version){local();fail(err)}}
 }
}
function directory(){
 $page.innerHTML=head('All tools')+'<div class="catalog panel">'+Object.entries(instruments).map(([k,[name,d,i]])=>'<a href="/tools/'+k+'" class="catalogItem">'+icon(i,18)+'<strong>'+name+'</strong><span>'+d+'</span></a>').join('')+'</div>'
}
let pending=null
function send(name,action,value){frames.get(name)?.contentWindow?.postMessage({studio:1,action,value},'*')}
function transfer(name,data){pending={name,data};go('/tools/'+name)}
let labPreset=null
function setFamily(key,preset=null){
 if(!Object.hasOwn(families,key))return
 contextFamily=key;labPreset=preset;contextVersion++
 for(let k of ['Lab3D','Runbook','Design','Challenge','Stiffness'])if(frames.get(k)?.dataset.ready)configure(k)
}
function configure(k){
 const f=frames.get(k);if(contextVersion&&f.dataset.family!==String(contextVersion)&&['Lab3D','Runbook','Design','Challenge','Stiffness'].includes(k)){
  f.dataset.family=contextVersion;f.contentWindow.postMessage(k==='Lab3D'&&labPreset?{kind:'sharedControls',settings:labPreset}:{kind:'family',family:contextFamily},'*')
 }
}
function loadFamily(key){setFamily(key);go('/tools/Lab3D');toast(families[key]+' loaded · Planner, runbook and fault test linked')}
function ready(name){
 const f=frames.get(name)
 if(!f?.dataset.ready)return
 send(name,'active',name===active);preferences();configure(name);f.contentWindow.postMessage({kind:'demo',value:demo},'*')
 if(name==='Workbench'&&name===active&&!pending&&!restore){
  f.contentWindow.postMessage({kind:'station',view:new URLSearchParams(location.search).get('view'),fragment:location.hash},'*')
 }
 if(pending?.name===name){f.contentWindow.postMessage(pending.data,'*');pending=null}
 if(restore?.module===name){const {state,shared}=restore;restore=null
 if(shared)f.contentWindow.postMessage({kind:'sharedControls',settings:shared},'*')
 else protocol.restoreSnapshot(name,{state}).then(r=>{if(!r.ok||r.code)toast('This trial could not be reopened.')})}
}
async function openTool(name){
 if(name==='Design'&&!restore){
  const id=new URLSearchParams(location.search).get('plan')
  if(id){
   const state=plans().find(p=>p.settings.plan.id===id)
   if(state)restore={module:name,state}
   else toast('Plan unavailable on this browser. Showing a draft.')
   const next=new URL(location.href);next.searchParams.delete('plan');history.replaceState(history.state,'',next)
  }
 }
 const root=$('tools');
 if(!root.querySelector('#toolhead'))root.innerHTML='<div id="toolhead"></div><div id="waitTool" aria-label="Loading instrument" class="shimmer"><i></i><i></i><i></i><i></i><i></i><i></i></div>'
 $('waitTool').hidden=!!frames.get(name)?.dataset.ready
 $('toolhead').innerHTML=head(instruments[name][0],'',link('/tools',Layers,'All tools')+bare('expand',Maximize,'Expand tool')+btn('capture',Save,'Save snapshot','primary'))
 $('capture').setAttribute('aria-label','Save snapshot')
 $('capture').onclick=async()=>{
  if(!frames.get(name)?.dataset.ready)return toast('Loading instrument…')
  const captured=await protocol.requestSnapshot(name)
  if(active!==name)return
  if(!captured.state?.settings)return toast('No snapshot returned. Wait for the tool to finish loading.')
  if(name==='Lab3D'&&!captured.state.frames?.length)return toast('Wait for the first simulation frame.')
  save('snapshot',instruments[name][0]+(name==='Workbench'?' · '+captured.state.settings.tab:''),{module:name,state:captured.state})
 }
 $('expand').onclick=()=>frames.get(name)?.requestFullscreen()
 let frame=frames.get(name)
 if(!frame){
  if(active!==name)return
  frame=createInstrumentFrame(name,instruments[name][0],true)
  frame.onload=()=>{frame.dataset.ready=1; if(active===name)$('waitTool').hidden=true;ready(name)}
  frames.set(name,frame)
  root.append(frame)
 }else ready(name)
}
window.addEventListener('message',e=>{
 if(!e.data)return
 if(e.data.kind==='labTrace'&&e.source===frames.get('Lab3D')?.contentWindow&&active==='Logger'){frames.get('Logger').contentWindow.postMessage(e.data,'*');return}
 if(!active||e.source!==frames.get(active)?.contentWindow)return
 const a=e.data
 if(active==='Tracker'&&a.kind==='reviewTracker'){
  const sender=e.source
  protocol.requestSnapshot('Tracker').then(record=>{
   if(active!=='Tracker'||sender!==frames.get('Tracker')?.contentWindow)return
   if(!record.ok)throw Error()
   sessionStorage.setItem('mm:tracker-review',JSON.stringify({at:Date.now(),csv:auditFile(record.state)}))
   location.assign('/research/exeter/analysis?source=tracker#bench')
  }).catch(()=>toast('Transfer unavailable. Export Audit CSV and open Bench check.'))
  return
 }
 if(active==='Design'&&a.kind==='addPlan'){
  const source=e.source
  protocol.requestSnapshot('Design').then(record=>{
   if(active!=='Design'||source!==frames.get('Design')?.contentWindow)return
   try{
    if(!record.ok||a.planId!==record.state?.settings?.plan?.id)throw Error()
    addPlan(record.state)
    location.assign('/study')
   }catch{toast('Could not save the plan. Export the plan JSON to keep it.')}
  })
  return
 }
 if(active==='Lab3D'&&e.data.kind==='saveView')return $('capture').click()
 if(active==='Workbench'){
  if(a.kind==='tourState'){
   touring=a.active
   if(touring!==demo)present()
   if(!touring)history.replaceState({},'','/tools/Workbench')
  }
  if(a.kind==='stationTab'&&/^(atlas|capsule|overlay|confound|actuator|logger|lab3d|runbook)$/.test(a.view)){
   if(!touring&&!location.hash)history.replaceState({},'','/tools/Workbench?view='+a.view)
  }
  if(a.kind==='stationError')toast('Invalid shared configuration')
 }
 if(a.kind==='positions'&&['Tracker','Logger'].includes(active)){
  const rows=a.rows
  if(!Array.isArray(rows)||rows.length<3||rows.length>20000||!rows.every((r,i)=>Array.isArray(r)&&r.length===2&&r.every(Number.isFinite)&&(!i||r[0]>rows[i-1][0])))return toast('At least three increasing time samples are required.')
  transfer('Workbench',{kind:'importPositions',label:active+' · '+(a.synthetic?'synthetic':'imported')+' positions',data:{t:rows.map(r=>r[0]-rows[0][0]),x:rows.map(r=>r[1]/1000)}})
 }
 if(a.kind==='pressF'){if(location.pathname==='/workbench'&&!demo)go('/tools/Workbench?view=tour');else present()}
 if(a.kind==='palette')$('find').click()
 if(a.kind==='loadFamily'&&Object.hasOwn(families,a.family))loadFamily(a.family)
 if(a.kind==='navigate'&&Object.hasOwn(instruments,a.tool))go('/tools/'+a.tool)
 if(active==='Actuator'&&a.kind==='schedule'){setFamily('capsule');transfer('Lab3D',a)}
 if(active==='Lab3D'&&a.kind==='virtualTrack')transfer('Tracker',a)
 if(active==='Logger'&&a.kind==='requestLab'){
  if(frames.get('Lab3D'))frames.get('Lab3D').contentWindow.postMessage(a,'*')
  else frames.get('Logger').contentWindow.postMessage({kind:'labTrace',samples:[]},'*')
 }
 if(active==='Challenge'&&a.kind==='openTracker')go('/tools/Tracker')
 if(active==='Tracker'&&a.kind==='cameraLink'&&e.ports.length){
  const port=e.ports[0],lab=frames.get('Lab3D')
  if(lab?.dataset.ready)lab.contentWindow.postMessage({kind:'cameraLink'},'*',[port])
  else port.postMessage({done:true,reason:'Open a trial in the 3D lab first.'})
 }
 if(active==='Tracker'&&a.kind==='replay')transfer('Challenge',a)
 if(['Tracker','Data','Logger'].includes(active)&&a.kind==='tracks')transfer('Bench',{...a,video:active==='Tracker',custom:active==='Logger'})
 if(active==='Feed'&&a.kind==='paper'&&core.safePaperUrl(a.url))save('paper',a.title,{url:core.safePaperUrl(a.url)})
})
let designSettings={...initial}
function designPage(){
 let counter=0,delay,result,choice
 $page.innerHTML=head('Design search','Find a lower-field design that keeps up as conditions vary.',btn('logic',BookOpen,'Method')+btn('log',Save,'Save search','primary'))+
 '<div class="lab"><div class="stack"><div class="panel pad"><div class="between"><h2 id="decision">Searching geometries…</h2><span class="tag" id="found"></span></div><div id="bounds"></div><div class="actions split">'+btn('apply',Box,'Open in simulator','primary')+btn('savePoint',Save,'Save as run')+'</div></div><div class="panel pad chartcard"><div class="between"><h2>Best speed at each field</h2>'+bare('csv',Download,'Export candidate CSV')+'</div><div class="legend" style="margin-top:10px"><span><i style="background:var(--trace)"></i>Nominal</span><span><i style="background:var(--g1)"></i>Worst case</span><span><i style="background:var(--g3)"></i>Target</span></div><div id="chart"></div><div class="desc" id="explain"></div></div><div class="panel pad"><h2>Baseline conditions</h2><p class="desc">Viscosity '+params.viscosity+' mPa·s · Opposing flow '+params.flow+' µm/s. Edit these in the <a href="/simulator">simulator</a>. Highlighted candidates use the same environment.</p></div></div>'+
 '<div class="panel params"><div class="between"><h2>Requirements</h2>'+bare('reset',RotateCcw,'Reset requirements')+'</div><div id="limits" class="split"></div><small>Each uncertainty is a symmetric range around the baseline. Worst case combines the lowest field, highest viscosity and strongest opposing flow.</small></div></div><div class="stack" style="margin-top:18px"><h2>Candidate designs</h2><div id="candidates"></div></div>'
 const buttons=['log','csv','apply','savePoint']
 function pick(row){
  choice=row
  const meets=row&&row.lower>=designSettings.target
  $('apply').disabled=$('savePoint').disabled=!row
  $('found').className='tag'+(meets?'':' warn')
  $('found').textContent=meets?'Meets target':'Target unmet'
  $('decision').textContent=!row?'No synchronous design':row!==result.suggested?'Selected design':meets?'Lowest feasible field':'Highest worst-case speed'
  const stat=(a,b)=>'<div><small>'+a+'</small><h2>'+b+'</h2></div>'
  $('bounds').innerHTML=row?'<div class="split two">'+stat('Worst-case speed',fmt(row.lower,2)+' µm/s')+stat('Nominal speed',fmt(row.nominal,2)+' µm/s')+stat('Drive setting',row.settings.frequency+' Hz · '+row.settings.field+' mT')+stat('Worst-case step-out',fmt(row.worstStepout,2)+' Hz')+'</div><p class="desc">'+row.settings.turns+' turns · '+row.settings.radius+' µm radius · '+row.settings.pitch+' µm pitch · '+row.length+' µm axial length</p>':'<p class="desc">Try a stronger field, lower viscosity or a smaller reserve.</p>'
  $('bounds').insertAdjacentHTML('beforeend','<p class="desc">'+result.feasible.toLocaleString()+' of '+result.count.toLocaleString()+' settings meet the constraints. The current simulator design reaches '+fmt(result.baseline.speed,2)+' µm/s in the worst case.</p>')
  for(const b of document.querySelectorAll('[data-pick]'))b.className=result.frontier[b.dataset.pick]===row?'primary':''
 }
 function plot(){
  if(!result||!result.frontier.length){$('chart').replaceChildren();return}
  const a=result.frontier
  chart('chart',[{color:'var(--trace)',data:a.map(p=>[p.settings.field,p.nominal])},{color:'var(--g1)',data:a.map(p=>[p.settings.field,p.lower])},{color:'var(--g3)',data:[[a[0].settings.field,result.options.target],[a.at(-1).settings.field,result.options.target]]}],'Nominal field (mT)','Speed (µm/s)')
  if(a.length===1)$('chart').innerHTML='<p class="desc">Only one field level qualifies. Increase the maximum to compare more levels.</p>'
 }
 function refresh(){
  const k=++counter;clearTimeout(delay)
  buttons.forEach(b=>$(b).disabled=true);$('candidates').replaceChildren();$('found').textContent='Computing'
  delay=setTimeout(async()=>{
   const r=await api('design',{settings:params,options:designSettings})
   if(k!==counter)return
   result=r
   buttons.forEach(b=>$(b).disabled=false)
   $('candidates').innerHTML=r.frontier.length?table(['Field','Drive','Turns','Pitch','Radius','Worst case',''],r.frontier.map((p,j)=>[p.settings.field+' mT',p.settings.frequency+' Hz',p.settings.turns,p.settings.pitch+' µm',p.settings.radius+' µm',fmt(p.lower,2)+' µm/s','<button data-pick="'+j+'">Inspect</button>'])):empty('No candidates','Relax the search constraints.')
   document.querySelectorAll('[data-pick]').forEach(b=>b.onclick=()=>{pick(r.frontier[b.dataset.pick]);window.scrollTo({top:0,behavior:'smooth'})})
   $('explain').textContent='The search considers '+r.geometries+' geometries. Each point maximises worst-case speed for its field with a '+r.options.reserve+'% step-out reserve. Results are predictions within the axial model.'
   pick(r.suggested);plot()
  },140)
 }
 $('limits').replaceChildren(...Object.keys(limits).map(k=>slider(k,designSettings,refresh,limits)))
 $('apply').onclick=()=>{params={...choice.settings};go('/simulator')}
 $('savePoint').onclick=()=>save('run','Design · '+choice.settings.field+' mT · '+choice.settings.frequency+' Hz',{settings:choice.settings},'Modelled worst case '+fmt(choice.lower,2)+' µm/s under '+JSON.stringify(result.options))
 $('log').onclick=()=>save('design','Search · '+designSettings.target+' µm/s target',{settings:params,options:designSettings})
 $('csv').onclick=()=>download('designs.csv',['field_mT,frequency_hz,turns,pitch_um,radius_um,axial_length_um,nominal_um_s,worst_um_s,worst_stepout_hz',...result.frontier.map(p=>[p.settings.field,p.settings.frequency,p.settings.turns,p.settings.pitch,p.settings.radius,p.length,p.nominal,p.lower,p.worstStepout].join(','))].join('\n'))
 $('logic').onclick=()=>dialog('How the search works','<p>Search integer field strengths from 1 mT up to the cap and frequencies from 1 to 80 Hz. Use 2–6 turns, pitches of 9–20 µm in 1 µm steps and radii of 1.5–5 µm in 0.5 µm steps. Axial length is turns × pitch plus a 22 µm head.</p><h3>Why one corner is sufficient</h3><p>In this axial model the step-out frequency increases with field strength and decreases with viscosity. Advance per synchronous turn is independent of viscosity. The smallest field and largest viscosity give the lowest step-out limit. The highest opposing flow gives the lowest synchronous speed.</p><h3>Search and ranking</h3><p>At each geometry and field we count the integer drive settings in the feasible interval directly. We keep its fastest synchronous point after the reserve, then choose the lowest nominal field meeting the target. The baseline is for reference and may slip. No sampled setting is a validated hardware operating limit.</p>')
 $('reset').onclick=()=>{designSettings={...initial};route()}
 let ro=new ResizeObserver(plot);ro.observe($('chart').parentElement)
 cleanup=()=>{counter++;clearTimeout(delay);ro.disconnect()};refresh()
}

// Initialise after the frame handoff state exists, including on deep links.
sync().catch(fail);entry()
