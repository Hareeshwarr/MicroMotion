import {transportPage} from './transport.js'
import {robots,components,initialValues,sweepPart} from './library.js'
import {rigs,ranges} from './benchmark.js'
import {ChevronRight,ArrowUpRight,ArrowLeft,Search,LayoutGrid,Rows3,RotateCcw,Bookmark,Download,Play,Scale,Box,ChevronDown,Check,ArrowRight,Settings2} from 'lucide'
const $=id=>document.getElementById(id)
const n=x=>x===0?'0':Math.abs(x)<.001||Math.abs(x)>1e5?x.toExponential(2):String(Number(x.toPrecision(4)))
const group=(name,unit)=>unit?name+' ('+unit+')':name
const id=r=>'MM–'+String(robots.indexOf(r)+1).padStart(2,'0')
const img=r=>'<div class="visual '+r.id+'">'+(r.id==='capsule'?'<div class="casePic"><img alt="" src="/case.webp"><img alt="" src="/piston.webp"></div>':'<img width="840" height="456" alt="" src="/models/'+r.id+'.webp">')+'</div>'
export const matches=()=>[...robots.map(r=>[r.name,'/robots/'+r.id]),...components.map(p=>[p.name+' · '+p.robot.name,'/components/'+p.key])]
export const benchLink=s=>['resilience','paired','identify','loop','servo','replication','arena','policy','campaigns','trajectory-fit','match','tolerances','compliance','acceptance','adaptive','impact','track-benchmark'].includes(s.lab)?'/'+s.lab+'?'+new URLSearchParams(s):Object.hasOwn(s,'track')&&Object.hasOwn(s,'steps')?'/forecast?'+new URLSearchParams(s):['builder','map','optimize','validate','revisions','acceptance'].includes(s.stage)?'/'+s.stage+'?'+new URLSearchParams(s):s.particle?'/transport?'+new URLSearchParams(s):s.rig?'/physics?'+new URLSearchParams(s):'/components/'+encodeURIComponent(s.component)+'?'+new URLSearchParams(s)
const settings=(v,extra)=>Object.assign(Object.fromEntries(v.map((x,i)=>['input'+i,x])),extra)
const read=(q,limits,defaults)=>defaults.map((val,i)=>{
 const raw=q.get('input'+i),x=Number(raw),[,,a,b]=limits[i]
 return raw&&Number.isFinite(x)&&x>=a&&x<=b?x:val
})
export function plot(lines,xUnit,yUnit,marker){
 const X=lines[0][1].map(row=>row[0]),Y=lines.flatMap(l=>l[1].map(row=>row[1]))
 const a=Math.min(...X),b=Math.max(...X),c=Math.min(0,...Y),d=Math.max(0,...Y)||(+!c)
 const y=t=>173-(t-c)/(d-c)*147,x=t=>65+((t-a)/(b-a))*494
 let str=`<svg viewBox="0 0 580 215" role="img" aria-label="${yUnit} against ${xUnit}"><text x="8" y="13">${yUnit}</text>`
 for(let i=0;i<=4;i++){
  const h=c+(d-c)*i/4,k=a+(b-a)*i/4
  str+=`<path class="gridline" d="M65 ${y(h)}H559 M${x(k)} 26V173"/><text x="56" y="${y(h)+4}" text-anchor="end">${n(h)}</text><text x="${x(k)}" text-anchor="middle" y="191">${n(k)}</text>`
 }
 lines.forEach(([label,row],i)=>{str+=`<polyline class="series s${i}" points="${row.map(([u,v])=>x(u).toFixed(2)+','+y(v).toFixed(2)).join(' ')}"/>`})
 if(marker)str+=`<line class="cursor" x1="${x(marker[0])}" x2="${x(marker[0])}" y1="26" y2="173"/><circle cx="${x(marker[0])}" cy="${y(marker[1])}" r="4"/>`
 return str+`<text x="310" y="211" text-anchor="middle">${xUnit}</text></svg>`
}
function sliders(fields,v,onChange){
 const box=$('controls12')
 box.innerHTML=fields.map(([title,u,a,b,step],i)=>`<label>${title}<output></output><input type="range" min="${a}" max="${b}" step="${step}" value="${v[i]}"></label>`).join('')
 box.querySelectorAll('input').forEach((input,i)=>{
  const update=()=>{const u=fields[i][1];input.previousElementSibling.textContent=n(v[i])+' '+u;input.setAttribute('aria-valuetext',n(v[i])+' '+u)}
  input.oninput=()=>{v[i]=+input.value;update();onChange(i)}
  update()
 })
}
export function catalog({root,icon,go,save,download,toast}){
 const [section,slug]=location.pathname.slice(1).split('/'),q=new URLSearchParams(location.search)
 const base=location.pathname
 const I=(ic,s=16)=>icon(ic,s),act=(key,ic,t,style='')=>`<button id="${key}" class="${style}">${I(ic)}${t}</button>`
 const crumb=(href,t)=>`<a class="back" href="${href}">${I(ArrowLeft)}${t}</a>`
 const swap=s=>history.replaceState({},'',base+'?'+new URLSearchParams(s))
 const paint=s=>root.innerHTML='<div class="catalog12">'+s+'</div>'
 const tab=(name,url,on)=>`<a href="${url}" ${on?'aria-current="page"':''}>${name}</a>`
 const tiles=(r)=>`<a class="specimen" href="/robots/${r.id}"><div class="index12">${id(r)}<span>${r.scale} / ${r.size}</span></div>${img(r)}<div class="caption12"><div><strong>${r.name}</strong><small>${r.drive}</small></div>${I(ArrowUpRight,18)}</div></a>`
 function library(parts){
  const scale=['Nano','Micro','Milli'].includes(q.get('scale'))?q.get('scale'):'All'
  const list=parts||q.get('layout')==='list'
  const path=parts?'/components':'/robots'
  const url=(s,l)=>path+'?scale='+s+'&layout='+(l?'list':'grid')
  const subset=robots.filter(r=>scale==='All'||r.scale===scale)
  paint(`<div class="title12"><h1>${parts?'Component tests':'Robot library'}</h1>
  <div class="actions12">${parts?'':'<a class="button" href="/loop">Automated design</a><a class="button" href="/resilience">Fault testing</a>'}<a class="jump12" href="${parts?'/physics':'/components'}">${parts?'Compare solvers':'Component tests'}</a><a class="button primary" href="/builder">${I(Box)}Robot builder</a></div></div>
  <div class="filters12"><nav>${['All','Nano','Micro','Milli'].map(s=>tab((s==='All'?'All scales':s),url(s,list),s===scale)).join('')}</nav>
  <div class="actions12"><label class="search12">${I(Search)}<input id="filter12" type="search" aria-label="Filter library" placeholder="Filter ${parts?'components':'robots'}"></label>
  ${parts?'':tab(I(LayoutGrid)+'<span class="vis12">Grid</span>',url(scale,false),!list)+tab(I(Rows3)+'<span class="vis12">List</span>',url(scale,true),list)}</div></div>
  <div id="library12" class="${list?'rows12':'tiles12'}"></div><p id="none12" hidden>No matches. Try a different name or scale.</p>
  <div class="foot12">Concept illustrations · Nominal dimensions · Educational models</div>`)
  const render=()=>{
   const search=$('filter12').value.toLowerCase().trim(),arr=subset.filter(r=>(r.name+' '+r.drive+' '+r.scale+' '+r.parts.map(p=>p.name).join(' ')).toLowerCase().includes(search))
   $('library12').innerHTML=arr.map(r=>parts?r.parts.filter(p=>(r.name+' '+r.drive+' '+r.scale+' '+p.name).toLowerCase().includes(search)).map(p=>`<a href="/components/${p.key}">${img(r)}<strong>${p.name}</strong><span>${r.name}</span><span>${p.out}</span>${I(ChevronRight)}</a>`).join(''):list?`<a href="/robots/${r.id}">${img(r)}<strong>${r.name}</strong><span>${r.drive}</span><span class="mono">${r.size}</span>${I(ChevronRight)}</a>`:tiles(r)).join('')
   $('none12').hidden=!!$('library12').children.length
  }
  $('filter12').oninput=render;render()
 }
 if(section==='transport')return transportPage({r:robots.find(x=>x.scale==='Nano'&&x.id===q.get('particle'))||robots.find(x=>x.id==='tracer'),q,sliders,read,settings,paint,tab,robots,act,swap,save,download,n,Play,Bookmark,Download,RotateCcw})
 if(!slug&&section!=='physics'){library(section==='components');return}
 if(section==='physics')return physics()
 const item=components.find(p=>p.key===slug&&section==='components')
 const r=item?.robot||robots.find(r=>section==='robots'&&r.id===slug)
 if(!r){paint(crumb('/robots','Robot library')+'<h1>Unknown model</h1>');return}
 let p=item||components.find(x=>x.robot===r),v=read(q,r.inputs,initialValues(r)),pinned
 let axis=q.has('axis')&&r.inputs[+q.get('axis')]?+q.get('axis'):p.input
 if(q.has('base0'))pinned=read(new URLSearchParams([...q].map(([k,a])=>[k.replace(/^base/,'input'),a])),r.inputs,initialValues(r))
 const getState=()=>settings(v,{axis,component:p.key,...(pinned?Object.fromEntries(pinned.map((x,i)=>['base'+i,x])):{})})
 const show=x=>'/components/'+x.key+'?'+new URLSearchParams(settings(v,{}))
 const rig=Object.hasOwn(rigs,r.id)
 const transportUrl=()=>'/transport?'+new URLSearchParams(settings(v,{particle:r.id}))
 const launch=()=>r.scale==='Nano'?transportUrl():r.family?'/workbench?'+new URLSearchParams({family:r.family,...r.config(v)}):'/tools/Nano'
 const view=()=>`<div class="figure12"><div class="index12">${id(r)}<span>${r.scale} / ${r.size}</span></div>${img(r)}<div class="note12">${r.drive} · Concept illustration</div></div>`
 const header=`${crumb(item?'/robots/'+r.id:'/robots',item?r.name:'Robot library')}<div class="title12"><h1>${item?p.name:r.name}</h1><div class="actions12"><a class="button" id="exploreModel" href="/robots/explorer">Explore in 3D</a>${act('snapshot12',Bookmark,'Save trial')}<a class="button" id="effectsLink" href="/research/sensitivity">Sensitivity</a><a class="button" id="auto18" href="/loop">Automated design</a><a id="build14" class="button" href="/builder">${I(Box)}Edit design</a><a class="primary" id="launch12" href="${launch()}">${I(Play)}${r.scale==='Nano'?'Simulate particles':'3D workbench'}</a></div></div>`
 paint(header+`<div class="bench12"><div>
 ${!item?view():''}<div class="parts12">${r.parts.map((x,i)=>`<a href="${show(x)}" data-part="${i}" ${x.key===p.key?'aria-current="page"':''}><small>0${i+1}</small><div><strong>${x.name}</strong><span>${x.out}</span></div><output id="metric12${i}"></output>${I(ChevronRight)}</a>`).join('')}</div>
 <div class="panel12"><div class="line12"><h2>${p.out}</h2>${act('export12',Download,'CSV')}</div><p>${p.info}</p>
 <div class="plot12" id="plot12"></div>
 <div class="line12"><label>Sweep <select id="axis12">${r.inputs.map(([label],i)=>`<option value="${i}">${label}</option>`).join('')}</select></label>${act('pin12',Scale,'Pin baseline')}</div>
 <div id="delta12"></div></div>
 <details class="model12" open><summary>Model and assumptions</summary><p>${r.model}</p><p>Illustrative estimates without hardware validation. Dimensions are nominal.</p></details>
 </div><div>${item?view():''}<div class="panel12">
 <div class="line12"><h2>Parameters</h2><button aria-label="Reset parameters" title="Reset parameters" id="reset12">${I(RotateCcw)}</button></div><div id="controls12"></div>
 <p>${r.scale==='Nano'?'Particle simulation uses these settings for 400 seeded trajectories.':r.family?'3D handoff · '+(Object.keys(r.config(v)).join(', ')||'family only')+' only. Other inputs apply to this bench.':'Nano lab opens a separate diffusion experiment.'}</p>
 </div><div class="refs12">
 ${rig?`<a id="rig12" href="/physics?rig=${r.id}">Compare solvers ${I(ArrowRight)}</a>`:''}
 ${r.id==='helix'?'<a id="rft12" href="/simulator">Helical simulator '+I(ArrowRight)+'</a>':''}
 ${r.scale==='Nano'?'<a href="/tools/Nano">Diffusion presets '+I(ArrowRight)+'</a>':''}
 ${r.id==='janus'?'<a id="analogue12" href="/workbench?family=janus">3D microscale analogue '+I(ArrowRight)+'</a>':''}
 <a href="/tools/Design">Experiment planner ${I(ArrowRight)}</a>
 <a href="/tools/Tracker">Video tracker ${I(ArrowRight)}</a>
 <a href="/notebook">Trial vault ${I(ArrowRight)}</a></div></div></div>`)
 const fields=()=>[group(...r.inputs[axis]),...r.parts.map(a=>group(a.out,a.unit))]
 const series=()=>sweepPart(p,v,axis)
 function update(){
  const result=r.solve(v),rows=series()
  r.parts.forEach((x,i)=>{$('metric12'+i).textContent=n(result[i])+' '+x.unit;root.querySelector('[data-part="'+i+'"]').href=show(x)})
  $('launch12').href=launch()
  $('exploreModel').href='/robots/explorer?'+new URLSearchParams(settings(v,{robot:r.id}))
  $('effectsLink').href='/research/sensitivity?'+new URLSearchParams(settings(v,{robot:r.id,output:p.index}))
  $('auto18').href='/loop?'+new URLSearchParams(settings(v,{robot:r.id,output:p.index}))
  $('build14').href='/builder?'+new URLSearchParams(settings(v,{robot:r.id}))
  if(r.id==='janus')$('analogue12').href='/workbench?'+new URLSearchParams({family:r.family,...r.config(v)})
  if(r.id==='capsule')$('rig12').href='/physics?'+new URLSearchParams(settings(v,{rig:r.id}))
  if(r.id==='helix')$('rft12').href='/simulator?'+new URLSearchParams(r.config(v))
  const line=rows=>rows.map(d=>[d[0],d[p.index+1]])
  const traces=[['Current',line(rows)]]
  if(pinned)traces.push(['Baseline',line(sweepPart(p,pinned,axis))])
  $('plot12').innerHTML=plot(traces,fields()[0],fields()[p.index+1],[v[axis],result[p.index]])
  $('pin12').textContent=pinned?'Clear baseline':'Pin baseline'
  const prior=pinned?r.solve(pinned)[p.index]:0
  $('delta12').textContent=pinned?'Dashed baseline '+n(prior)+' '+p.unit+'   /   Δ '+n(result[p.index]-prior)+' '+p.unit:''
  $('axis12').value=axis
 }
 function changed(){update();swap(getState())}
 const init=()=>sliders(r.inputs,v,changed)
 init();update()
 $('reset12').onclick=()=>{v=initialValues(r);axis=p.input;pinned=null;init();changed()}
 $('axis12').onchange=e=>{axis=+e.target.value;changed()}
 $('pin12').onclick=()=>{pinned=pinned?null:v.slice();changed()}
 $('export12').onclick=()=>download(p.key+'.csv',[fields(),...series()].map(a=>a.join(',')).join('\n'))
 $('snapshot12').onclick=()=>save('snapshot',p.name+' · '+n(r.solve(v)[p.index])+' '+p.unit,{module:'ComponentBench',state:{settings:getState(),source:r.name+' · component estimate',results:r.solve(v),table:[fields(),...series()]}},r.model)

 function physics(){
  const key=Object.hasOwn(rigs,q.get('rig'))?q.get('rig'):'capsule',rig=rigs[key],robot=robots.find(r=>r.id===key)
  const values=read(q,ranges,rig.slice(1))
  let hz=[5000,10000,20000].includes(+q.get('hz'))?+q.get('hz'):10000
  const state=()=>settings(values,{rig:key,hz})
  let worker,result,series,observed,mode='travel',timeout
  paint(`<div class="title12"><h1>Solver comparison</h1><div class="actions12">${act('save12',Bookmark,'Save trial')}${act('run12',Play,'Run test','primary')}</div></div>
  <nav class="rigs12">${Object.entries(rigs).map(([k,r])=>tab(r[0],'/physics?rig='+k,k===key)).join('')}</nav>
  <div class="bench12"><div>
  <div class="panel12"><div class="line12"><h2>Axial response</h2><select aria-label="Chart" id="chart12"><option value="travel">Displacement</option><option value="error">Solver error</option></select></div>
  <div id="legend12"></div><div class="plot12" id="plot12"></div>
  <div id="status12" role="status">Choose a rig and run the test.</div>
  <div class="line12"><span>1 second · 1,001 samples</span><div class="actions12">${act('csv12',Download,'CSV')}${act('xml12',Download,'MJCF')}</div></div></div>
  <div id="scores12"></div>
  <details class="model12"><summary>Compare measured displacement</summary><p>CSV with a header, then time in seconds and displacement in mm. Use increasing times between 0 and 1 s, zeroed at rest. The file stays in this tab.</p><input type="file" id="measured12" accept=".csv,text/csv"><p id="error12"></p></details>
  <details class="model12" open><summary>Methods and limits</summary><p>Each preset isolates one compliant axis, driven from rest by a sinusoidal force. MuJoCo uses a sliding joint with stiffness and damping. Rapier uses a constrained body with a spring force updated each step. Their integration schemes differ.</p><p>Reference · Independent RK4 at four times the selected rate. RMSE uses every solver step. The plot samples at 1 kHz. This test excludes collision, flow, tissue and gravity. Solver agreement alone cannot validate a prototype.</p>
  <a href="/mujoco.txt" target="_blank">MuJoCo licence ↗</a> · <a href="/rapier.txt" target="_blank">Rapier licence ↗</a></details></div>
  <div><a class="figure12" href="/robots/${key}">${img(robot)}<div class="note12">${robot.name} ↗</div></a><div class="panel12"><div class="line12"><h2>Rig settings</h2><button id="reset12" aria-label="Reset rig">${I(RotateCcw)}</button></div><div id="controls12"></div><label class="line12">Solver rate<select id="hz12">${[5000,10000,20000].map(x=>`<option value="${x}">${x/1000} kHz</option>`).join('')}</select></label></div></div></div>`)
  const table=()=>[['time_s','mujoco_mm','rapier_mm','reference_mm'],...result.rows]
  const setBusy=busy=>{
   $('run12').disabled=busy
   for(const k of ['save12','xml12','csv12','chart12'])$(k).disabled=!result
  }
  function draw(){
   if(!result)return
   const {rows,natural,peak,rmse,version}=result,err=mode==='error'
   series=['MuJoCo','Rapier','Reference'].slice(0,err?2:3).map((label,i)=>[label,rows.map(a=>[a[0],a[i+1]-(err?a[3]:0)])])
   if(observed&&!err)series.push(['Measured',observed])
   $('legend12').innerHTML=series.map(([l],i)=>`<span class="sw12 s${i}">${l}</span>`).join('')
   $('plot12').innerHTML=plot(series,'Time (s)',err?'Error (mm)':'Displacement (mm)')
   $('status12').textContent='MuJoCo '+version+' × Rapier 3D · '+hz.toLocaleString()+' steps per solver'
   const stats=[['Natural frequency',n(natural)+' Hz'],['Peak reference travel',n(peak)+' mm'],['MuJoCo vs reference · RMSE',n(rmse[0]*1000)+' µm'],['Rapier vs reference · RMSE',n(rmse[1]*1000)+' µm'],['Engine difference · RMSE',n(rmse[2]*1000)+' µm']]
   if(observed)for(let i of [1,2]){
    const err=observed.reduce((s,[t,y])=>{const pos=t*1000,k=Math.min(999,Math.floor(pos));return s+(rows[k][i]+(rows[k+1][i]-rows[k][i])*(pos-k)-y)**2},0)
    stats.push([(i===1?'MuJoCo':'Rapier')+' vs measured · RMSE',n(Math.sqrt(err/observed.length))+' mm'])
   }
   $('scores12').innerHTML=stats.map(([l,x])=>`<div class="line12">${l}<output>${x}</output></div>`).join('')
  }
  function stop(){clearTimeout(timeout);worker?.terminate();worker=null}
  function invalidate(msg){
   stop();result=null;setBusy(false);$('status12').textContent=msg
   for(const element of ['legend12','plot12','scores12'])$(element).replaceChildren()
  }
  function change(){invalidate('Settings changed. Run the test again.');swap(state())}
  sliders(ranges,values,change)
  $('hz12').value=hz;$('hz12').onchange=e=>{hz=+e.target.value;change()}
  $('reset12').onclick=()=>go('/physics?rig='+key)
  $('chart12').onchange=e=>{mode=e.target.value;draw()}
  $('save12').onclick=()=>save('snapshot',rig[0]+' · '+hz/1000+' kHz',{module:'SolverBench',state:{settings:state(),source:'Simulated axial response',results:result.rmse,table:table()}},'Solver RMSE in mm against a 4× RK4 reference. Measured traces excluded.')
  $('csv12').onclick=()=>download(key+'-comparison.csv',table().map(row=>row.join(',')).join('\n'))
  $('xml12').onclick=()=>download(key+'.xml',result.xml)
  $('measured12').onchange=async e=>{
   const file=e.target.files[0];if(!file)return
   const note=$('error12')
   try{
    if(file.size>500000)throw Error()
    const data=(await file.text()).trim().split(/\r?\n/).slice(1).map(line=>line.split(',').slice(0,2).map(x=>x.trim()?Number(x):NaN))
    if(data.length<2||data.length>10001||data.some(([t,y],i)=>!Number.isFinite(t)||!Number.isFinite(y)||Math.abs(y)>10000||t<0||t>1||i&&t<=data[i-1][0]))throw Error()
    observed=data;note.textContent=data.length+' samples · linear interpolation at measured times. '
    const clear=document.createElement('button');clear.textContent='Remove';note.append(clear)
    clear.onclick=()=>{observed=null;note.textContent='';e.target.value='';draw()}
   }catch{observed=null;note.textContent='Check units, time order and row count (2–10,001).'}
   if(note.isConnected)draw()
  }
  function run(){
   invalidate('Loading MuJoCo and Rapier…');setBusy(true)
   try{
    const w=worker=new Worker('/physics.js',{type:'module'})
    timeout=setTimeout(()=>invalidate('Solver timed out. Check the connection and retry.'),45000)
    w.onerror=()=>{if(worker===w)invalidate('Worker unavailable. Check WebAssembly support and retry.')}
    w.onmessage=({data})=>{
     if(worker!==w)return
     if(data.type==='ready')$('status12').textContent='Solving both trajectories…'
     if(data.type==='error')invalidate(data.message)
     if(data.type==='comparison'){stop();result=data.result;setBusy(false);draw()}
    }
    w.postMessage({type:'benchmark',values,hz})
   }catch(e){invalidate(e.message)}
  }
  $('run12').onclick=run
  run()
  return stop
 }
}

