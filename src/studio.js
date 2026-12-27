import {kits} from './kits.js'
import {fromDesign,profiles} from './arena-config.js'
import {robots,initialValues,sweepPart} from './library.js'
import {plot} from './catalog.js'
import {optimize} from './optimizer.js'
import {calibrate} from './calibration.js'
import {clean,pack,range,surface,schedule,attribution,fileSpec,importSpec} from './engineering.js'
import {Bookmark,Download,RotateCcw,Upload,Box,Settings2} from 'lucide'
export const stages={builder:'Robot builder',map:'Response map',optimize:'Inverse design',validate:'Calibration',revisions:'Design history'}
const $=id=>document.getElementById(id)
const N=x=>String(+x.toPrecision(5))
const signed=x=>(x>0?'+':'')+N(x)
const u=(label,unit)=>label+(unit?' ('+unit+')':'')
const options=(list,i)=>list.map((s,k)=>`<option value="${k}" ${k===i?'selected':''}>${s}</option>`).join('')
const safe=str=>String(str).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
const unpack=(r,q,k='input')=>clean(r,r.inputs.map((_,i)=>q.get(k+i)))
const file=(name,rows,download)=>download(name+'.csv',rows.map(r=>r.join(',')).join('\n'),'text/csv')
export function studioPage({root,go,icon,download,toast,save,api}){
 const q=new URLSearchParams(location.search),stage=location.pathname.slice(1)
 const robot=robots.find(x=>x.id===q.get('robot'))||robots[0],values=unpack(robot,q)
 const href=(page,v,other={})=>page==='components'?'/components/'+robot.parts[0].key+'?'+new URLSearchParams(pack(v)):'/'+page+'?'+new URLSearchParams({robot:robot.id,...pack(v),...other})
 const tabs={builder:'Build',map:'Map',optimize:'Optimise',validate:'Calibrate',revisions:'Compare',loop:'Automate'}
 root.innerHTML=`<div class="catalog12 studio14"><div class="title12"><h1>${stages[stage]}</h1><select id="robot14" aria-label="Robot">${options(robots.map(r=>r.name),robots.indexOf(robot))}</select></div>
 <nav aria-label="Design workflow" class="flow14">${Object.keys(tabs).map(k=>`<a data-stage="${k}" ${stage===k?'aria-current="page"':''}>${tabs[k]}</a>`).join('')}</nav>
 <div id="body14"></div></div>`
 const node=$('body14')
 $('robot14').onchange=e=>go('/'+stage+'?robot='+robots[+e.target.value].id)
 const links=Array.from(document.querySelectorAll('#navigation a')).filter(a=>Object.hasOwn(stages,a.pathname.slice(1)))
 function set(v,other=null){
  if(!node.isConnected)return
  root.querySelectorAll('[data-stage]').forEach(a=>a.href=href(a.dataset.stage,v))
  links.forEach(a=>a.href=href(a.pathname.slice(1),v))
  if(other)history.replaceState({},'',href(stage,v,other))
 }
 set(values)
 function record(v,label,results,extra={}){
  const settings={robot:robot.id,stage,...pack(v),...extra}
  const table=[['Input','Value','Unit'],...robot.inputs.map(([name,unit],i)=>[name,v[i],unit]),...robot.parts.map((p,i)=>[p.out,robot.solve(v)[i],p.unit])]
  save('snapshot',label,{module:'DesignBench',state:{settings,source:robot.name+' · '+stages[stage],scope:'Model settings and estimates. Raw measurements excluded.',results,table}},robot.model)
 }
 const ctx={root:node,robot,values,icon,toast,download,link:href,save:record,go,api,q,set}
 const end=({builder,map:mapPage,optimize,validate:calibrate,revisions})[stage](ctx)
 return ()=>{if(typeof end==='function')end();links.forEach(a=>a.href=a.pathname)}
}
function builder({root,robot:r,values:v,icon,toast,download,link,save,go,set}){
 const baseline=initialValues(r)
 root.innerHTML=`<div class="bench12 layout14"><div>
 <div id="model14"><div class="meshLoad14">Loading assembly…</div></div>
 <div class="results14">${r.parts.map((p,i)=>`<a id="part14${i}"><span>${p.out}</span><output></output><small>${p.name}</small></a>`).join('')}</div>
 <details class="model12"><summary>Geometry and model limits</summary><p id="note14"></p><p>Exports use assembled coordinates, even in exploded view. Concept meshes need fabrication checks.</p><p>${r.model}</p></details></div>
 <div><div class="panel12"><div class="line12"><h2>Parameters</h2><button id="reset14" aria-label="Reset parameters">${icon(RotateCcw,16)}</button></div>
 <label class="preset17">Component presets<select id="preset17"><option value="">Choose a change</option>${kits[r.id].map(([name],i)=>`<option value="${i}">${name}</option>`).join('')}</select></label>
 <div id="controls12">${r.inputs.map(([label,unit,a,b,s],i)=>`<label>${label}<span><input type="number" aria-label="${label} ${unit}" min="${a}" max="${b}" step="${s}" value="${v[i]}"> ${unit}</span>
 <input aria-label="Adjust ${label}" type="range" min="${a}" max="${b}" step="${s}" value="${v[i]}"></label>`).join('')}</div>
 <div class="actions12 save14"><button id="save14" class="primary">${icon(Bookmark,16)} Save design</button><a class="button" id="test14">${icon(Settings2,16)} Map</a></div></div>
 <div class="imports14"><button id="export14">${icon(Download,16)} Design JSON</button><button id="import14">${icon(Upload,16)} Import</button><input id="file14" hidden type="file" accept=".json"></div>
 <div class="refs12">${Object.hasOwn(profiles,r.id)?'<a id="swarmLink">Test in swarm arena</a>':''}${r.id==='capsule'?'<a href="/impact">Study capsule contact</a>':''}<a id="designBatch">Batch design</a><a id="designTol">Analyse tolerances</a><a id="designTwin">Compare sensor data</a><a id="designGP">Plan an adaptive test</a><a id="designOpt">Optimise parameters</a><a id="designSim"></a><a href="/revisions" id="designRev">Compare saved designs</a></div></div></div>`
 let scene,disposed=false
 const fields=Array.from(root.querySelectorAll('#controls12 label'))
 function draw(){
  const outputs=r.solve(v)
  r.parts.forEach((p,i)=>{
   const a=$('part14'+i);a.href='/components/'+p.key+'?'+new URLSearchParams(pack(v))
   a.querySelector('output').textContent=N(outputs[i])+' '+p.unit
  })
  $('designBatch').href=link('compute',v);$('designTol').href=link('tolerances',v);$('designTwin').href=link('twin',v);$('designGP').href=link('adaptive',v)
  $('test14').href=link('map',v);$('designOpt').href=link('optimize',v);$('designRev').href=link('revisions',v)
  if($('swarmLink'))$('swarmLink').href=fromDesign(r,v)
  const sim=$('designSim')
  if(r.scale==='Nano'){sim.textContent='Simulate 400 particles';sim.href='/transport?'+new URLSearchParams({particle:r.id,...pack(v)})}
  else{sim.textContent='Open related 3D simulation';sim.href='/workbench?'+new URLSearchParams({family:r.family,...r.config(v)})}
  set(v,{});scene?.update(v.slice())
 }
 fields.forEach((el,i)=>{
  const [entry,slider]=el.querySelectorAll('input')
  function change(x){
   v[i]=clean(r,v.map((a,j)=>j===i?x:a))[i]
   slider.value=entry.value=v[i];draw()
  }
  slider.oninput=()=>change(+slider.value)
  entry.onchange=()=>{const [,,lo,hi]=r.inputs[i];if(!entry.value||!Number.isFinite(+entry.value)||+entry.value<lo||+entry.value>hi){entry.value=v[i];return toast('Enter a value from '+lo+' to '+hi)}change(+entry.value)}
  entry.onkeydown=e=>{if(e.key==='Enter')entry.blur()}
 })
 $('preset17').onchange=e=>{
  if(e.target.value==='')return
  const [label,change]=kits[r.id][+e.target.value]
  Object.assign(v,change)
  fields.forEach((el,i)=>el.querySelectorAll('input').forEach(input=>input.value=v[i]))
  e.target.value='';draw();toast(label+' applied')
 }
 $('reset14').onclick=()=>{fields.forEach((el,i)=>{v[i]=baseline[i];el.querySelectorAll('input').forEach(x=>x.value=v[i])});draw()}
 $('save14').onclick=()=>save(v,r.name+' · design',r.solve(v))
 $('export14').onclick=()=>download(r.id+'-design.json',JSON.stringify(fileSpec(r,v),null,2),'application/json')
 $('import14').onclick=()=>$('file14').click()
 $('file14').onchange=async e=>{
  const f=e.target.files[0];e.target.value=''
  if(!f)return
  try{
   if(f.size>50000)throw Error('Choose a design JSON under 50 KB.')
   const spec=importSpec(robots,JSON.parse(await f.text()))
   if(!disposed)go('/builder?'+new URLSearchParams({robot:spec.robot,...pack(spec.values)}))
  }catch(err){toast(err instanceof SyntaxError?'Invalid JSON.':err.message)}
 }
 draw()
 import('/assembly.js').then(({mountAssembly,assemblyNote})=>{
  if(disposed)return
  $('note14').textContent=assemblyNote(r)
  scene=mountAssembly($('model14'),r,v.slice(),toast)
 }).catch(()=>{if(!disposed)$('model14').innerHTML='<div class="meshLoad14">Assembly unavailable. Reload to retry.</div>'})
 return ()=>{disposed=true;scene?.destroy()}
}

const axisDefaults={helix:[0,1],capsule:[3,1],gripper:[0,2],janus:[0,2],catheter:[0,2],tracer:[0,1],roller:[0,1],acoustic:[0,1],chain:[0,2],light:[0,1],biohybrid:[0,2],electric:[0,1]}
function mapPage({root,robot:r,values:v,icon,download,link,save,q,set}){
 const params=r.inputs.map(f=>u(...f)),outs=r.parts.map(p=>u(p.out,p.unit))
 const get=(k,n,d)=>q.has(k)&&Number.isInteger(+q.get(k))&&+q.get(k)>=0&&+q.get(k)<n?+q.get(k):d
 let x=get('mapX',params.length,axisDefaults[r.id][0]),y=get('mapY',params.length,axisDefaults[r.id][1]),o=get('mapOut',2,0),grid
 if(y===x)y=(x+1)%params.length
 const seed=get('mapSeed',10000,8388),reps=[1,2,3,5].includes(+q.get('mapReps'))?+q.get('mapReps'):3
 root.innerHTML=`<div class="bench12 layout14"><div>
 <div class="panel12 map14">
 <div class="line12"><h2>Predicted response</h2><button id="gridCSV">${icon(Download,16)} CSV</button></div>
 <div id="vertical14"></div>
 <div class="plate14"><div id="ticks14"></div><div class="chart14"><canvas id="surface14" tabindex="0" aria-label="Response map. Use arrow keys or select a point."></canvas><i id="cross14"></i></div></div>
 <div class="axis14" id="axis14"></div><div id="horizontal14"></div>
 <div class="scale14" id="scale14"></div></div>
 <div class="panel12"><div class="line12"><h2>Bench run sheet</h2><a id="fit14">Open calibration</a></div>
 <p id="protocol14"></p>
 <div class="line12"><label>Seed <input type="number" id="mapSeed" min="0" max="9999" step="1" value="${seed}"></label>
 <label>Repeats <select id="mapReps">${[1,2,3,5].map(n=>`<option ${n===reps?'selected':''}>${n}</option>`).join('')}</select></label>
 <button id="sheet14">${icon(Download,16)} Run sheet</button></div></div>
 </div><div>
 <div class="panel12"><h2>Map settings</h2>
 ${[['Output','measure14',outs,o],['X axis','x14',params,x],['Y axis','y14',params,y]].map(([t,k,a,i])=>`<label class="select14">${t}<select id="${k}">${options(a,i)}</select></label>`).join('')}
 <div class="line12"><button id="min14">Minimum</button><button id="max14">Maximum</button></div></div>
 <div class="panel12"><h2>Selected point</h2><div id="point14" aria-live="polite"></div><div class="actions12 save14">
 <a id="adopt14" class="button primary">Edit design</a><button id="pin14">Save point</button></div></div>
 <details class="model12"><summary>Model and sampling</summary><p>${r.model}</p><p id="sampling14"></p></details>
 </div></div>`
 const canvas=$('surface14')
 let a,b
 const near=(arr,x)=>arr.reduce((i,z,j)=>Math.abs(z-x)<Math.abs(arr[i]-x)?j:i,0)
 const settings=()=>({mapX:x,mapY:y,mapOut:o,mapSeed:Math.min(9999,Math.max(0,Math.round(+$('mapSeed').value||0))),mapReps:+$('mapReps').value})
 const color=t=>{
  const ramps=[[11,14,19],[31,57,82],[63,106,142],[131,182,211],[240,250,254]]
  const u=4*t,i=Math.max(0,Math.min(3,Math.floor(u)))
  return 'rgb('+ramps[i].map((n,k)=>Math.round(n+(ramps[i+1][k]-n)*(u-i))).join(',')+')'
 }
 function choose(i,j){
  const {xs,ys,rows}=grid
  a=Math.max(0,Math.min(xs.length-1,i));b=Math.max(0,Math.min(ys.length-1,j))
  const {p,z}=rows[b*xs.length+a]
  $('cross14').style.left=(a+.5)/xs.length*100+'%';$('cross14').style.top=(1-(b+.5)/ys.length)*100+'%'
  const lines=[...r.inputs.map(([name,unit],k)=>[name,unit,p[k]]),...r.parts.map((part,k)=>[part.out,part.unit,z[k]])]
  $('point14').innerHTML=lines.map(([name,unit,w],k)=>`<div class="read14"><span>${name}</span><output>${N(w)} ${unit}</output></div>`).join('')
  $('adopt14').href=link('builder',p)
  $('fit14').href=link('validate',p,{vAxis:x,vFit:y,vOut:o})
  $('protocol14').textContent=schedule(r.inputs[x],0,+$('mapReps').value).length+' randomised trials. Sweep '+params[x]+' in column x. Enter '+outs[o]+' in y. Keep the other inputs at the selected values. Import the completed sheet in Calibration.'
  $('pin14').onclick=()=>save(p,r.name+' · '+N(z[o])+' '+r.parts[o].unit,{prediction:z},settings())
  set(p,settings())
 }
 function generate(){
  grid=surface(r,v,x,y,o)
  const {xs,ys,lo,hi,rows}=grid
  canvas.width=xs.length;canvas.height=ys.length
  const c=canvas.getContext('2d')
  for(const {i,j,z} of rows){
   c.fillStyle=color((z[o]-lo)/(hi-lo||1))
   c.fillRect(i,ys.length-j-1,1,1)
  }
  const ticks=arr=>range(5).map(i=>`<span>${N(arr[Math.round(i*(arr.length-1)/4)])}</span>`).join('')
  $('axis14').innerHTML=ticks(xs);$('ticks14').innerHTML=ticks(ys.slice().reverse())
  $('vertical14').textContent=params[y];$('horizontal14').textContent=params[x]
  $('scale14').innerHTML=`<output>${N(lo)}</output><div>${range(48).map(k=>`<i style="background:${color(hi===lo?0:k/47)}"></i>`).join('')}</div><output>${N(hi)} ${r.parts[o].unit}</output>`
  $('sampling14').textContent=xs.length+' × '+ys.length+' discrete model settings. The selection snaps to a sampled point. Extrema refer to this grid only. Equal values select the first match.'
  choose(near(xs,v[x]),near(ys,v[y]))
 }
 function pick(e){
  const rect=canvas.getBoundingClientRect()
  choose(Math.floor((e.clientX-rect.left)/rect.width*grid.xs.length),grid.ys.length-1-Math.floor((e.clientY-rect.top)/rect.height*grid.ys.length))
 }
 canvas.onpointerdown=e=>{canvas.setPointerCapture?.(e.pointerId);pick(e)}
 canvas.onpointermove=e=>{if(e.buttons===1)pick(e)}
 canvas.onkeydown=e=>{
  const step=({ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,1],ArrowDown:[0,-1]})[e.key]
  if(step){e.preventDefault();choose(a+step[0],b+step[1])}
 }
 $('min14').onclick=()=>choose(grid.low.i,grid.low.j);$('max14').onclick=()=>choose(grid.best.i,grid.best.j)
 for(const id of ['x14','y14','measure14'])$(id).onchange=()=>{
  v.splice(0,v.length,...grid.rows[b*grid.xs.length+a].p)
  if(id==='x14'&&+$('x14').value===y)$('y14').value=x
  if(id==='y14'&&+$('y14').value===x)$('x14').value=y
  x=+$('x14').value;y=+$('y14').value;o=+$('measure14').value;generate()
 }
 $('gridCSV').onclick=()=>file(r.id+'-map',[[...params,...outs],...grid.rows.map(row=>[...row.p,...row.z])],download)
 $('mapSeed').onchange=$('mapReps').onchange=()=>{$('mapSeed').value=settings().mapSeed;choose(a,b)}
 $('sheet14').onclick=()=>{
  const p=grid.rows[b*grid.xs.length+a].p,rep=settings().mapReps,seed=settings().mapSeed
  const fixed=params.filter((_,i)=>i!==x)
  file(r.id+'-run-sheet-'+seed,[['x','y','repeat','order','seed','input','measurement',...fixed],...schedule(r.inputs[x],seed,rep).map((row,k)=>[...row,k+1,seed,params[x],outs[o],...p.filter((_,i)=>i!==x)])],download)
 }
 generate()
}


function revisions({root,robot:r,values:v,q,set,link,save,download,api}){
 const base=q.has('rev0')?unpack(r,q,'rev'):initialValues(r)
 const versions=[{title:'Baseline',v:base},{title:'Current design',v}]
 let axis=r.parts[0].input,o=0
 if(q.has('revAxis')&&range(v.length).includes(+q.get('revAxis')))axis=+q.get('revAxis')
 if(q.get('revOut')==='1')o=1
 root.innerHTML=`<div class="bench12 layout14"><div>
 <div class="panel12"><div class="line12"><h2>Response curves</h2><button id="deltaCSV">Export CSV</button></div>
 <div class="pair14"><label>Design A<select id="a14"></select></label><label>Design B<select id="b14"></select></label></div>
 <div id="compare14" class="plot12"></div>
 <div class="pair14"><label>Sweep<select id="revAxis">${options(r.inputs.map(([s])=>s),axis)}</select></label><label>Output<select id="revOut">${options(r.parts.map(p=>p.out),o)}</select></label></div></div>
 <div class="panel12"><h2>What changed the prediction?</h2><p id="contribNote"></p>
 <div id="changes14"></div>
 <details class="model12"><summary>How contributions are calculated</summary><p>Each bar shows the average effect of switching that input from A to B over every possible input order (Shapley values). They add up to the predicted change, including interaction effects. These are model estimates.</p><p>${r.model}</p></details></div></div>
 <div><div class="panel12"><h2>Designs</h2><div id="difference14"></div>
 <div class="actions12 save14"><a id="edit14" class="button primary">Edit B</a><button id="record14">Save comparison</button></div></div>
 <div class="panel12"><div class="line12"><h2>Saved designs</h2><a href="/notebook">Trial vault</a></div><div id="variants14">Loading…</div></div></div></div>`
 function fill(){
  const labels=versions.map(k=>safe(k.title))
  $('a14').innerHTML=options(labels,0);$('b14').innerHTML=options(labels,1)
 }
 function draw(){
  const a=versions[+$('a14').value].v,b=versions[+$('b14').value].v
  o=+$('revOut').value;axis=+$('revAxis').value
  const part=r.parts[o],input=r.inputs[axis],outA=r.solve(a),outB=r.solve(b)
  const lines=[a,b].map((w,k)=>[k?'B':'A',sweepPart({...part,robot:r},w,axis).map(line=>[line[0],line[o+1]])])
  $('compare14').innerHTML=plot(lines,u(...input),u(part.out,part.unit))
  const header=[u(...input),'A '+u(part.out,part.unit),'B '+u(part.out,part.unit)]
  $('deltaCSV').onclick=()=>file(r.id+'-comparison',[header,...lines[0][1].map((p,i)=>[...p,lines[1][1][i][1]])],download)
  const contribution=attribution(r,a,b).map(row=>row[o]),max=Math.max(...contribution.map(Math.abs))||1
  const change=outB[o]-outA[o]
  $('contribNote').textContent=part.out+' · '+signed(change)+' '+part.unit+' from A to B. Curves vary '+input[0].toLowerCase()+' in both designs.'
  $('changes14').innerHTML=contribution.map((x,i)=>`<div class="effect14"><span>${r.inputs[i][0]}</span><div><i style="width:${50*Math.abs(x)/max}%;left:${x<0?50-50*Math.abs(x)/max:50}%"></i></div><output>${signed(x)}</output></div>`).join('')
  const row=(s,x,y)=>`<div class="diff14"><span>${s}</span><output>${x}</output><output>${y}</output></div>`
  $('difference14').innerHTML=row('Parameter','A','B')+r.inputs.map((f,i)=>row(u(...f),N(a[i]),N(b[i]))).join('')+r.parts.map((p,k)=>row(u(p.out,p.unit),N(outA[k]),N(outB[k]))).join('')
  $('edit14').href=link('builder',b)
  const extra={...pack(a,'rev'),revAxis:axis,revOut:o}
  $('record14').onclick=()=>save(b,r.name+' · comparison',{output:part.out,unit:part.unit,change,contribution},extra)
  set(b,extra)
 }
 fill();draw()
 for(const id of ['a14','b14','revAxis','revOut'])$(id).onchange=draw
 api('records').then(rows=>{
  if(!root.isConnected)return
  for(const row of rows){
   const s=row.bench
   if(!s||!(s.robot===r.id||r.parts.some(p=>p.key===s.component)))continue
   versions.push({title:row.title,date:new Date(row.created).toLocaleString(),v:clean(r,v.map((_,i)=>s['input'+i]))})
  }
  fill()
  const box=$('variants14')
  box.innerHTML=versions.length===2?'<p>Save a design or component test for this robot to compare it here.</p><a class="button" href="'+link('builder',v)+'">Open builder</a>':versions.slice(2).map((z,i)=>`<button data-version="${i+2}"><span>${safe(z.title)}<small>${safe(z.date)}</small></span>Use as B</button>`).join('')
  box.querySelectorAll('button').forEach(el=>el.onclick=()=>{$('b14').value=el.dataset.version;draw()})
 }).catch(()=>{if(root.isConnected)$('variants14').textContent='Could not read saved designs. Reload to try again.'})
}

