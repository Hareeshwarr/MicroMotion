import {pages,layouts,config,profiles,controls,geometry,geomValid,flat,link,sourceRobot,loadProfile,clamp,within} from './arena-config.js'
import {robots} from './library.js'
import {pack} from './engineering.js'
import {policyPage} from './policy.js'
import {paint} from './swarm-canvas.js'
import {studyPage} from './swarm-study.js'
import {campaignPage} from './campaigns.js'
import {Bookmark,Download,Play,Pause,RotateCcw,Undo2,Power,SlidersHorizontal} from 'lucide'
const $=id=>document.getElementById(id)
const number=x=>Number(x.toFixed(3))
const select=(list,k)=>list.map(([v,t])=>`<option value="${v}" ${k===v?'selected':''}>${t}</option>`).join('')
const drop=(key,title,list,k)=>`<label class="control15">${title}<select id="${key}">${select(list,k)}</select></label>`
const sessions=Object.keys(pages)
const modeName=c=>c.controller==='learned'?'Learned':'Flow guide'
const safeConfig=c=>({...c,events:[]})
export function openArena({root,icon,save,go,toast,download}){
 const page=location.pathname.slice(1),q=new URLSearchParams(location.search),cfg=config(q)
 root.innerHTML=`<div class="catalog12 studio14 lab15"><div class="title12"><h1>${pages[page]}</h1><div class="actions12" id="tools15"></div></div>
 <nav class="flow14" aria-label="Swarm experiments">${sessions.map(k=>`<a data-lab="${k}" ${k===page?'aria-current="page"':''}>${k==='arena'?'Arena':k==='policy'?'Training':k==='campaigns'?'Batches':'Study'}</a>`).join('')}</nav><div id="lab15"></div></div>`
 const body=$('lab15')
 const rail=Array.from(document.querySelectorAll('#navigation a')).filter(a=>sessions.includes(a.pathname.slice(1)))
 const nav=(c)=>{
  if(!body.isConnected)return
  const to=k=>link(k,k==='arena'?c:safeConfig(c))
  root.querySelectorAll('[data-lab]').forEach(el=>el.href=to(el.dataset.lab))
  rail.forEach(el=>el.href=to(el.pathname.slice(1)))
 }
 nav(cfg)
 function snapshot(c,title,results,table,extra={}){
  save('snapshot',title,{module:'SwarmBench',state:{settings:{lab:page,...flat(c),...extra},source:pages[page]+' · simulated',scope:'Seeded navigation in a 2D channel, without hardware validation.',results,table}})
 }
 const props={root:body,cfg,icon,save:snapshot,go,toast,download,q,link,nav}
 const end=({arena,policy:policyPage,campaigns:campaignPage,'swarm-study':studyPage})[page](props)
 return ()=>{if(typeof end==='function')end();rail.forEach(el=>el.href=el.pathname)}
}
function arena({root,cfg,icon,download,go,toast,save,q,nav}){
 let c=cfg,frames=[],fields=[],job,handle,dead=false,drag=null,selected=c.obs.length?0:-1
 let k=Math.floor(within(q.get('cursor'),0,400,0)),running=false,prev=0,carry=0,editing=false,busy=false,metric='contacts'
 const reduced=window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
 const opts={trails:true,flow:true,mode:'both'}
 $('tools15').innerHTML=`<button id="save15" class="primary">${icon(Bookmark,16)} Save trial</button><button id="export15">${icon(Download,16)} CSV</button>`
 root.innerHTML=`<div class="grid15"><div class="left15">
 <section class="stage15"><div class="top15"><select id="mode15" aria-label="Visible controllers"></select><div>
 <button aria-pressed="true" id="flow15">Flow</button><button aria-pressed="true" id="tails15">Trails</button><button id="edit15" aria-pressed="false">Edit layout</button></div></div>
 <div class="board15"><canvas id="view15" width="1200" height="540" aria-label="Simulated navigation in a 600 by 270 micrometre channel"></canvas><span id="busy15" role="status">Solving flow…</span></div>
 <div id="player15"><button id="play15" class="primary"></button><button aria-label="Restart replay" id="restart15">${icon(RotateCcw,16)}</button><output id="time15">0.00 s</output>
 <div id="seekBox15"><div id="ticks15"></div><input id="seek15" aria-label="Simulation frame" type="range" min="0" max="400" value="0"></div>
 <select id="rate15" aria-label="Playback rate"><option value=".25">¼×</option><option value=".5">½×</option><option value="1" selected>1×</option><option value="2">2×</option></select></div>
 <div class="tools15"><button id="loss15">${icon(Power,15)} Cut drive · 2 s</button><button id="undo15">${icon(Undo2,16)} Undo event</button><span id="events15"></span></div></section>
 <section class="panel12"><div class="line12"><h2>Paired trial</h2><select id="metric15" aria-label="Telemetry channel"><option value="contacts">Obstacle contact</option><option value="hit">Target arrivals</option><option value="meanX">Mean X · µm</option><option value="spread">RMS spread · µm</option></select></div>
 <div id="pair15"></div><div id="signal15"></div><div class="line12"><span id="diagnosis15"></span><a id="compare15">Run across seeds</a></div></section>
 <details class="model12"><summary>Methods and limitations</summary><p>600 × 270 µm channel. A depth-averaged pressure solve uses a 5 µm grid, prescribed end pressures and zero normal flux at walls. The flow setting is the speed in the empty channel. Point agents move at 50 ms intervals with diffusion, angular noise and short-range interactions. Coupling is one-way. Agents cannot displace fluid.</p>
 <p>Both groups start from the same seed. Direct steering points toward the target. The flow guide follows a clearance-weighted travel-time field and compensates for cross-flow. Learned steering uses a tabular policy trained on a coarse grid. It stays fixed after layout edits. Each captured agent remains at its first arrival.</p>
 <p>Contacts count distinct agents touching an obstacle. Moving an obstacle can project an agent onto its boundary without adding a contact. Spread includes captured agents. Drive loss leaves flow and diffusion active. Trial settings start a fresh solve. Geometry edits and power cuts modify the replay from the selected frame, replacing later events.</p><p id="residual15"></p></details>
 </div><div class="right15">
 <section id="layout15" class="panel12" hidden><h2>Layout editor</h2><p>Drag a disc or the target. Coordinates are in µm.</p>
 <label class="control15">Object<select id="shape15"></select></label>
 <div class="coords15">${['X','Y','Radius'].map((t,i)=>`<label>${t}<input type="number" id="coord15${i}" step="1"></label>`).join('')}</div>
 <div class="tools15"><button id="apply15">Apply</button><button id="add15">Add</button><button id="remove15">Remove</button></div><p>Add and remove start a new trial.</p></section>
 <div class="panel12"><div class="line12"><h2>Trial settings</h2><button id="clear15">Reset</button></div>
 ${drop('robot15','Speed source',[['custom','Custom'],...robots.filter(r=>Object.hasOwn(profiles,r.id)).map(r=>[r.id,r.name])],cfg.robot||'custom')}
 <p id="source15"></p>
 ${drop('control15','Against direct',[['guided','Flow guide'],['learned','Learned policy']],c.controller)}
 ${drop('preset15','Layout',[['current','Current geometry'],...layouts.map(([s],i)=>[String(i),s])],'current')}
 <div id="tune15"></div></div>
 <div class="refs12"><a id="train15">Train a policy</a><a href="/trajectory-fit">Fit measured motion</a><a href="/compliance">Compare compliant flow</a><a href="/tools/Live">Single-robot navigation</a><a href="/tools/Swarm">Swarm synchronisation</a><a href="/notebook">Trial vault</a></div></div></div>`
 const canvas=$('view15')
 let activeField=null
 const scene=()=>fields[frames[k]?.field]?.scene||geometry(c,k)
 const latest=()=>safeConfig(scene())
 function labels(){
  const display=sourceRobot(c)
  $('robot15').value=c.robot||'custom';$('control15').value=c.controller
  $('source15').hidden=!display
  if(display){
   const {r,v}=display
   $('source15').innerHTML=`<a href="/builder?robot=${r.id}&${new URLSearchParams(pack(v))}">Edit ${r.name.toLowerCase()}</a> · ${c.limited?'Capped at arena limits. ':''}${r.id==='tracer'?'Passive diffusion.':r.scale==='Nano'?'Fixed speed magnitude and approximate diffusion.':'Fixed speed magnitude. Diffusivity set independently.'} Position and shape are idealised.`
  }
  if(c.measured!=null&&!display){
   $('source15').hidden=false
   $('source15').innerHTML='<a href="/trajectory-fit?track='+c.measured+'&lag='+c.fitLag+'">Source trajectory</a> · Exploratory drift and scatter estimates.'
  }
  $('mode15').innerHTML=select([['both','Both groups'],['direct','Direct'],['guided',modeName(c)]],opts.mode)
  $('tune15').innerHTML=['speed','flow','diffusion','cohesion','noise','count','seed'].map(key=>{
   const [name,min,max,step,unit]=controls[key]
   return `<label class="tune15">${name}<span>${key==='seed'?'':`<output id="out15${key}">${number(c[key])} ${unit}</output>`}</span><input id="val15${key}" type="${key==='seed'?'number':'range'}" min="${min}" max="${max}" step="${step}" value="${c[key]}"></label>`
  }).join('')
  for(const el of root.querySelectorAll('.tune15 input')){
   const key=el.id.slice(5),[,lo,hi,step,unit]=controls[key]
   if(key!=='seed')el.oninput=()=>$('out15'+key).textContent=el.value+' '+unit
   el.onchange=()=>{
    const x=within(el.value,lo,hi,c[key])
    let next={...latest(),[key]:step===1?Math.round(x):x}
    if(key==='speed'||key==='diffusion')next=loadProfile(next,'custom')
    if(key==='seed')delete next.trainingSeed
    restart(next)
   }
  }
 }
 function setPlay(on){
  running=on;prev=0;carry=0;cancelAnimationFrame(handle)
  $('play15').innerHTML=icon(on?Pause:Play,16);$('play15').setAttribute('aria-label',on?'Pause':'Play')
  if(on)handle=requestAnimationFrame(loop)
 }
 function loop(now){
  if(dead||!running)return
  carry+=(prev?Math.min(300,now-prev):0)*+$('rate15').value;prev=now
  if(carry>=50){
   k=Math.min(400,k+Math.floor(carry/50));carry%=50;draw()
   if(k===400){setPlay(false);return}
  }
  handle=requestAnimationFrame(loop)
 }
 function coord(){
  const s=scene()
  if(selected>=s.obs.length)selected=-1
  $('shape15').innerHTML=select([...s.obs.map((_,i)=>[i,'Barrier '+(i+1)]),[-1,'Target']],selected)
  const p=selected<0?s.target:s.obs[selected]
  p.forEach((x,i)=>$('coord15'+i).value=x)
  $('remove15').disabled=selected<0;$('add15').disabled=s.obs.length>=6
 }
 function picture(){
  const light=document.documentElement.dataset.theme==='light'
  paint(canvas,drag?.next||scene(),drag?null:fields[frames[k]?.field]?.env,frames,k,{...opts,editing,selected,light})
 }
 function chart(){
  const max=metric==='meanX'?600:metric==='spread'?Math.max(20,...frames.flatMap(f=>[f.direct.spread,f.guided.spread])):c.count
  const lines=['direct','guided'].map((key,i)=>`<polyline class="plotline15 a${i}" points="${frames.map((f,j)=>j*1.35+','+(91-85*f[key][metric]/max).toFixed(2)).join(' ')}"/>`).join('')
  $('signal15').innerHTML=`<svg viewBox="0 0 544 116" aria-label="Paired telemetry over twenty simulated seconds"><g transform="translate(2,0)"><path d="M0 6H540M0 48H540M0 91H540" stroke="var(--border)"/>${lines}<path d="M0 0V95" id="mark15" stroke="var(--g1)"/>${[0,5,10,15,20].map(s=>`<text x="${s*27}" y="110" text-anchor="${s===0?'start':s===20?'end':'middle'}">${s} s</text>`).join('')}</g></svg>`
 }
 function draw(){
  if(!frames.length)return
  const frame=frames[k],env=fields[frame.field].env
  picture()
  $('mark15').setAttribute('transform','translate('+k*1.35+',0)')
  $('seek15').value=k;$('time15').textContent=frame.t.toFixed(2)+' s'
  const row=(name,f)=>`<div><strong>${name}</strong><output>${f.hit} / ${c.count}</output><output>${f.contacts}</output><output>${f.spread.toFixed(1)} µm</output></div>`
  $('pair15').innerHTML='<div><span>Controller</span><span>Arrived</span><span>Contact</span><span>Spread</span></div>'+row('Direct',frame.direct)+row(modeName(c),frame.guided)
  $('diagnosis15').textContent='121 × 55 cells · '+(env.converged?'Flow converged':'Check residual')+(!env.reachable?' · No route':'')
  $('residual15').textContent=env.iterations+' pressure iterations · normalised update '+env.residual.toExponential(2)
  $('events15').textContent=frame.loss?'Drive interrupted':c.events.length?c.events.length+' events':''
  $('events15').classList.toggle('warning15',frame.loss)
  if(activeField!==env){
   activeField=env
   $('train15').href=link('policy',latest());$('compare15').href=link('campaigns',latest())
   nav(latest())
   if(editing)coord()
  }
 }
 function pending(on){
  busy=on
  $('busy15').textContent='Solving flow…'
  $('busy15').hidden=!on
  for(const key of ['play15','loss15','restart15','seek15','save15','export15','edit15','undo15','apply15','add15','remove15'])$(key).disabled=on
  if(!on){coord();$('undo15').disabled=!c.events.length}
 }
 function compute(run){
  setPlay(false);job?.terminate();pending(true)
  const fail=()=>{$('busy15').textContent='Solver unavailable. Reset to retry.'}
  try{
   job=new Worker('/swarm-worker.js',{type:'module'})
   job.onmessage=({data})=>{
    if(dead||data.error){if(!dead)fail();return}
    frames=data.frames;fields=data.fields
    pending(false);chart();draw()
    $('ticks15').innerHTML=c.events.map(([frame])=>`<i style="left:${frame/4}%"></i>`).join('')
    history.replaceState({},'',link('arena',c,run?{}:{cursor:k}))
    setPlay(run&&k<400)
   }
   job.onerror=fail;job.postMessage({cfg:c,record:true})
  }catch{fail()}
 }
 function restart(next){
  c=next;k=0;$('preset15').value='current';selected=c.obs.length?0:-1;fields=[];frames=[];labels();picture();compute(!reduced&&!editing)
 }
 function applyEvent(id,item=[]){
  if(item.some(v=>!Number.isFinite(v)))return toast('Enter finite coordinates.')
  if(k===400){c=latest();k=0}
  const at=c.events.filter(e=>e[0]<=k)
  if(at.length>=16)return toast('Undo an event before adding another.')
  const test={...c,events:[...at,[k,id,...item]]}
  const s=geometry(test,k)
  if(!geomValid(s.obs,s.target))return toast('Leave clearance between objects and the channel ends.')
  c=test;compute(running||id===-2&&!reduced)
 }
 function point(e){
  const b=canvas.getBoundingClientRect()
  return [Math.round(600*(e.clientX-b.left)/b.width),Math.round(270*(e.clientY-b.top)/b.height)]
 }
 canvas.onpointerdown=e=>{
  if(busy||!frames.length)return
  const [x,y]=point(e),s=latest()
  const item=[s.target,...s.obs].findIndex(([a,b,r])=>Math.hypot(a-x,b-y)<r+6)
  if(item<0)return
  selected=item-1;coord()
  const p=selected<0?s.target:s.obs[selected]
  drag={next:s,resume:running,dx:p[0]-x,dy:p[1]-y,x,y}
  setPlay(false);canvas.setPointerCapture(e.pointerId)
 }
 canvas.onpointermove=e=>{
  if(!drag)return
  const [x,y]=point(e),s=geometry(c,k),p=selected<0?s.target:s.obs[selected],r=p[2]
  p[0]=clamp(x+drag.dx,selected<0?80+r:70+r,selected<0?600-r:595-r);p[1]=clamp(y+drag.dy,r,270-r)
  if(geomValid(s.obs,s.target)){drag.next=s;drag.changed=true;picture()}
 }
 canvas.onpointerup=()=>{
  if(!drag)return
  const {resume,next,changed}=drag;drag=null
  if(!changed){picture();setPlay(resume);return}
  setPlay(resume);applyEvent(selected,selected<0?next.target:next.obs[selected])
 }
 canvas.onpointercancel=()=>{if(drag){const on=drag.resume;drag=null;picture();setPlay(on)}}
 $('edit15').onclick=()=>{
  editing=!editing;$('layout15').hidden=!editing;$('edit15').setAttribute('aria-pressed',editing)
  if(editing)setPlay(false)
  coord();picture()
 }
 $('shape15').onchange=e=>{selected=+e.target.value;coord();picture()}
 $('apply15').onclick=()=>applyEvent(selected,[0,1,2].map(i=>Math.round(+$('coord15'+i).value)))
 $('remove15').onclick=()=>{const s=latest();s.obs=s.obs.slice();s.obs.splice(selected,1);restart(s)}
 $('add15').onclick=()=>{
  const s=geometry(c,k)
  for(let x=105;x<=555;x+=35)for(let y=35;y<=235;y+=40){
   const obs=[...s.obs,[x,y,22]]
   if(geomValid(obs,s.target)){restart({...safeConfig(s),obs});selected=obs.length-1;return}
  }
  toast('No space. Move a barrier and try again.')
 }
 $('play15').onclick=()=>{if(k===400)k=0;setPlay(!running)}
 $('restart15').onclick=()=>{k=0;draw();setPlay(true)}
 $('seek15').oninput=e=>{setPlay(false);k=+e.target.value;draw();coord()}
 $('metric15').onchange=e=>{metric=e.target.value;if(frames.length){chart();draw()}}
 $('mode15').onchange=e=>{opts.mode=e.target.value;picture()}
 for(const [id,key] of [['flow15','flow'],['tails15','trails']])$(id).onclick=()=>{opts[key]=!opts[key];$(id).setAttribute('aria-pressed',opts[key]);picture()}
 $('preset15').onchange=e=>{if(e.target.value!=='current')restart({...safeConfig(c),obs:layouts[+e.target.value][1],target:[554,135,26]})}
 $('robot15').onchange=e=>restart(loadProfile(latest(),e.target.value))
 $('control15').onchange=e=>restart({...latest(),controller:e.target.value})
 $('clear15').onclick=()=>go('/arena')
 $('loss15').onclick=()=>applyEvent(-2)
 $('undo15').onclick=()=>{c={...c,events:c.events.slice(0,-1)};compute(running)}
 const table=()=>[['second','direct_arrivals',c.controller+'_arrivals','direct_contacts',c.controller+'_contacts','direct_spread_um',c.controller+'_spread_um','power_loss'],...frames.map(({t,direct:a,guided:b,loss})=>[number(t),a.hit,b.hit,a.contacts,b.contacts,number(a.spread),number(b.spread),+loss])]
 $('save15').onclick=()=>{setPlay(false);save(c,'Swarm · '+modeName(c)+' · '+c.count+' agents',{seed:c.seed,controller:c.controller,events:c.events.length,arrived:frames.at(-1).guided.hit},table(),{cursor:k})}
 $('export15').onclick=()=>download('swarm-'+c.controller+'-'+c.seed+'.csv',table().map(r=>r.join(',')).join('\n'),'text/csv')
 const ro=new ResizeObserver(picture);ro.observe(canvas)
 const mo=typeof MutationObserver==='function'?new MutationObserver(picture):null
 mo?.observe(document.documentElement,{attributeFilter:['data-theme']})
 labels();picture();compute(!q.has('cursor')&&!reduced)
 return ()=>{dead=true;job?.terminate();ro.disconnect();mo?.disconnect();cancelAnimationFrame(handle)}
}
