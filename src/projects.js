// A project is a local research index. Trial contents and account identifiers
// never enter a bundle. Only editable text, references and public controls do.
import {readDesignLink} from './designs.js'
import {cleanDOI} from './graph-core.js'
import {benchLink} from './catalog.js'
import {config} from './trials.js'

const schema='micromotion.project/1', prefix='micromotion.project.v1:', cap=120
const routes=new Set(['resilience','paired','identify','design-study','loop','servo','replication','impact','track-benchmark','twin','adaptive','compliance','builder','map','revisions','optimize','validate','match','tolerances','acceptance','trajectory-fit','forecast','arena','policy','campaigns','swarm-study','transport','physics','datasets','tools/Tracker','tools/Bench','tools/Design','tools/Runbook','tools/Capsule'])
const experiments=['DesignBench','SwarmBench','ForecastBench','ComponentBench','SolverBench','ParticleBench']
const pmc=/^https:\/\/europepmc\.org\/article\/[A-Za-z0-9_-]{1,16}\/[A-Za-z0-9_-]{1,64}$/
const topics=['Capsule robotics','Magnetic control','Swarm robotics','Micro & milli','Nano & biohybrid']
const presets=[
 ['Blank project','',[]],
 ['Capsule bench test','Can the tracker distinguish a stalled capsule from a frozen camera?',[
  ['Plan repeated trials','/tools/Design'],['Track the marker','/tools/Tracker'],['Review anomalies','/tools/Bench'],['Check the setup','/tools/Runbook']]],
 ['Swarm control','When does guidance reduce obstacle contact at the cost of arrival time?',[
  ['Reproduce a comparison','/swarm-study'],['Edit the channel','/arena'],['Train the controller','/policy'],['Repeat across seeds','/campaigns']]],
 ['Prototype selection','Which design can maintain a target speed as parameters vary?',[
  ['Estimate drift','/trajectory-fit'],['Compare designs','/match'],['Test tolerances','/tolerances?robot=helix'],['Plan a bench check','/acceptance?robot=helix']]],
 ['Capsule reliability','How sensitive is travel to the drive and contact model?',[
  ['Inspect the shuttle','/builder?robot=capsule'],['Compare contact forces','/impact'],['Budget tolerances','/tolerances?robot=capsule'],['Collect a sweep','/twin?robot=capsule&axis=3'],['Choose another frequency','/adaptive?robot=capsule&demo=0'],['Verify the specification','/acceptance?robot=capsule']]],
 ['Automated design','Can we reduce sensitivity to manufacturing variation and still control the shuttle?',[
  ['Compare the five seeds','/design-study'],['Search for a robust design','/loop?robot=capsule'],['Test feedback with a frozen sensor','/servo?fault=freeze'],['Inspect contact','/impact'],['Review a physical test plan','/acceptance?robot=capsule']]],
 ['Forecast transfer','Does the model generalise to a different condition?',[
  ['Review the source files','/datasets'],['Hold out one track','/track-benchmark?group=0'],['Hold out a group','/track-benchmark?group=1'],['Inspect a prediction','/forecast?group=1']]],
 ['Controller robustness','How does sensor failure change tracking error on a capsule shuttle?',[
  ['Estimate the mechanics','/identify'],['Test the original controller','/servo?fault=freeze'],['Replay a sensor freeze','/resilience?fault=freeze'],['Combine a freeze with a load','/resilience?fault=combined'],['Prepare paired trials','/paired'],['Check for stiffness drift','/identify?mode=shift']]]
]
const esc=x=>String(x??'').replace(/[<>&"']/g,m=>({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;',"'":'&#39;'})[m])
const invalid=msg=>{throw Error(msg)}
const string=(s,max)=>typeof s==='string'&&s.length<=max?s:invalid('A project field is missing or too long.')
const timestamp=x=>Number.isFinite(Date.parse(x))?new Date(x).toLocaleString():''
const localId=s=>typeof s==='string'&&/^[a-zA-Z0-9_-]{1,80}$/.test(s)
const size=s=>new TextEncoder().encode(s).length
// Reject schemes, alternate hosts, encoded paths, fragments and arbitrary query
// keys. Reconstruct query strings from the same controls the vault shares.
export function projectURL(s){
 if(typeof s!=='string'||!s||s.length>4096||/[\s\\#]/.test(s))return null
 if(s.startsWith('/robots/explorer?'))return readDesignLink(s)?s:null
 if(pmc.test(s)||s==='/research/experiment')return s
 if(s.startsWith('/research/experiment?doi=')){
  const doi=cleanDOI(new URLSearchParams(s.split('?')[1]).get('doi'))
  return doi&&s==='/research/experiment?doi='+encodeURIComponent(doi)?s:null
 }
 const [path,query,...extra]=s.split('?')
 if(extra.length||path[0]!=='/'||(!routes.has(path.slice(1))&&!/^\/components\/[a-z-]{1,40}$/.test(path)))return null
 if(!query)return path
 const params=new URLSearchParams(query), cleaned=new URLSearchParams()
 const controls=publicSettings(Object.fromEntries(params))
 for(const [key,v] of params){
  if(cleaned.has(key)||controls[key]!==v||!Object.hasOwn(controls,key))return null
  cleaned.append(key,v)
 }
 return path+'?'+cleaned
}
function publicSettings(raw){
 const p=config({module:'DesignBench',state:{settings:raw}}).parameters
 // Preserve numeric values for recently added design constraints.
 for(const [key,val] of Object.entries(raw)){
  if(/^(target|band|required|planned|output|budget|spread|n|tol[0-4])$/.test(key)&&/^-?[0-9.eE+-]{1,30}$/.test(String(val))&&Number.isFinite(+val))p[key]=val
 }
 // A wall list can exceed the generic 64-character scalar limit.
 if(typeof raw.walls==='string'&&/^[0-9.,_eE+-]{0,600}$/.test(raw.walls))p.walls=raw.walls
 return p
}
export function pinRecord(r){
 const item={kind:'trial',title:string(r.title,256),detail:[String(r.kind).slice(0,20),String(r.created||'').slice(0,10)].filter(Boolean).join(' · '),url:'',annotation:''}
 if(localId(r.id))item.local=r.id
 const p=r.payload
 if(r.kind==='paper'&&pmc.test(p?.url)){item.kind='paper';item.url=p.url}
 if(r.kind==='snapshot'&&experiments.includes(p?.module)&&p.state?.settings){
  const s=publicSettings(p.state.settings)
  item.url=projectURL(benchLink(s))||''
 }
 return item
}
export function reference(paper){
 const url=projectURL('https://europepmc.org/article/'+paper?.source+'/'+paper?.id)
 if(!paper?.id||!paper.source||typeof paper.title!=='string'||!paper.title.trim()||!url)return null
 const detail=[paper.firstPublicationDate,paper.journalTitle].filter(Boolean).join(' · ').slice(0,240)
 return {kind:'paper',title:paper.title.slice(0,800),url,detail,annotation:''}
}
export function newProject(name,preset=0){
 const [,question,links]=presets[preset]
 return {name:string(name.trim(),100)||invalid('Choose a project name.'),question,notes:'',topic:topics[[0,0,2,3,0,0,3,0][preset]],
  items:links.map(([title,url])=>({kind:'tool',title,url,detail:'Workflow',annotation:''}))}
}
function checked(p,local=false){
 if(!p||!Array.isArray(p.items)||p.items.length>cap)invalid('Expected a project with up to '+cap+' references.')
 if(!topics.includes(p.topic))invalid('Unknown literature topic.')
 return {name:string(p.name,100).trim()||invalid('Choose a project name.'),question:string(p.question,800),notes:string(p.notes,20000),topic:p.topic,
  items:p.items.map(o=>{
   if(!['tool','trial','paper'].includes(o?.kind))invalid('Unknown project item.')
   const url=projectURL(o.url)
   if(o.url!==''&&!url||o.kind==='paper'&&!pmc.test(url)||o.kind==='tool'&&!url||o.kind!=='paper'&&pmc.test(url))invalid('The file contains an unsupported link.')
   const pin={kind:o.kind,url:url||'',title:string(o.title,800),detail:string(o.detail,240),annotation:string(o.annotation,2000)}
   if(local&&localId(o.local)){
    pin.local=o.local
    // Raw input rows and observations stay local, including on sync and export.
    if(o.kind==='trial'&&url?.startsWith('/research/experiment')&&o.localRun&&
      typeof o.localRun.mode==='string'&&o.localRun.parameters&&JSON.stringify(o.localRun).length<=16000)pin.localRun=o.localRun
   }
   return pin
  })}
}
export function projectBundle(p){
 const text=JSON.stringify({schema,project:checked(p)},null,2)
 if(size(text)>1500000)invalid('Bundle exceeds 1.5 MB. Remove some project items.')
 return text
}
export function readProject(text){
 if(size(text)>1500000)invalid('Import a file up to 1.5 MB.')
 let data
 try{data=JSON.parse(text)}catch{invalid('Choose a valid project JSON file.')}
 if(data?.schema!==schema)invalid('Expected a MicroMotion project bundle.')
 return checked(data.project)
}

// One key per project. Reject a stale edit from another open tab.
export function projectStore(storage){
 function read(id){
  if(!localId(id))invalid('Invalid project identifier.')
  const value=JSON.parse(storage.getItem(prefix+id))
  if(!value)invalid('Project unavailable. Reload the list.')
  return {id,version:value.version,modified:value.modified,...checked(value,true)}
 }
 function guard(p){
  const old=storage.getItem(prefix+p.id)
  if(!localId(p.id)||(old?JSON.parse(old).version:undefined)!==p.version)invalid('Project changed in another tab. Export your copy and reload.')
 }
 return {read,
  list(){
   const out=[]
   for(let i=0;i<storage.length;i++){
    const k=storage.key(i)
    if(k?.startsWith(prefix))out.push(read(k.slice(prefix.length)))
   }
   return out.sort((a,b)=>b.modified.localeCompare(a.modified))
  },
  write(p){
   guard(p)
   const updated={...checked(p,true),id:p.id,version:crypto.randomUUID(),modified:new Date().toISOString()}
   storage.setItem(prefix+p.id,JSON.stringify(updated))
   return updated
  },
  remove(p){guard(p);storage.removeItem(prefix+p.id)}
 }
}

export function projectsPage({root,api,toast,download,session}){
 let store,projects=[],current=null,items=[],records=[],lib=null,disposed=false,token=0,timer,request=0,shown=6
 root.innerHTML=`<div class="catalog12 studio14 lab15 projects17">
 <div class="title12"><h1>Research projects</h1><div class="actions12">
 ${typeof __MM_PORTABLE__!=='undefined'&&__MM_PORTABLE__?'<a class="button12" href="/sync">Project sync ↗</a>':''}
 <input type="file" accept=".json,application/json" id="pj-file" hidden>
 <button id="pj-import">Import project</button><button id="pj-new" class="primary">New project</button></div></div>
 <p id="pj-alert" role="alert"></p>
 <div id="pj-body"></div>
 </div>`
 const panel=root.querySelector('.projects17'),$=id=>panel.querySelector('#pj-'+id)
 const alert=msg=>$('alert').textContent=msg||''
 const error=e=>alert(e.name==='QuotaExceededError'?'Browser storage is full. Export this project before leaving.':e.message)
 const active=id=>!disposed&&id===token
 const option=(val,label,selected)=>`<option value="${esc(val)}" ${selected?'selected':''}>${esc(label)}</option>`
 const link=(url,label)=>`<a href="${esc(url)}" ${pmc.test(url)?'target="_blank" rel="noopener noreferrer"':''}>${label}</a>`
 const list=()=>projects.map(p=>`<button data-project="${esc(p.id)}"><span>${esc(p.name)}<small>${p.items.length} references · ${esc(timestamp(p.modified))}</small></span><span aria-hidden="true">›</span></button>`).join('')
 const wireList=()=>panel.querySelectorAll('[data-project]').forEach(b=>b.onclick=()=>open(b.dataset.project))
 function stop(){clearInterval(timer);request++;token++}
 function persist(){
  if(!current.name.trim()){alert('Choose a project name.');return false}
  try{
   const updated=store.write(current)
   current.version=updated.version;current.modified=updated.modified
   projects=[updated,...projects.filter(v=>v.id!==updated.id)]
   $('stamp').textContent='Saved locally · '+timestamp(current.modified)
   const selected=$('select').selectedOptions[0]
   if(selected)selected.textContent=updated.name
   alert('');return true
  }catch(e){$('stamp').textContent='Unsaved edits';error(e);return false}
 }
 function create(data){
  const existing=new Set(projects.map(p=>p.name))
  let name=data.name
  for(let i=2;existing.has(name);i++)name=data.name.slice(0,88)+' ('+i+')'
  const updated=store.write({...data,name,id:crypto.randomUUID()})
  projects.unshift(updated);open(updated.id)
 }
 function start(){
  stop();current=null;alert('')
  $('body').innerHTML=`<div class="grid15"><div class="left15">
  <section class="panel12"><h2>New project</h2>
  <form id="pj-form" class="pj-fields">
  <label>Starting point<select id="pj-preset">${presets.map(([n],i)=>option(i,n,i===0)).join('')}</select></label>
  <label>Project name<input id="pj-name" required maxlength="100" autocomplete="off"></label>
  <label>Research question<textarea id="pj-question" rows="3" maxlength="800"></textarea></label>
  <div id="pj-steps"></div><div class="actions12"><button class="primary">Create project</button>
  ${projects.length?'<button id="pj-cancel" type="button">Cancel</button>':''}</div></form></section>
  </div><div class="right15"><section class="panel12"><h2>On this browser</h2>
  <div class="pj-list">${list()}</div><p>Projects stay in this browser, including after sign-out. Export a copy before clearing site data.</p>
  </section><div class="refs12"><a href="/notebook">Trial vault</a><a href="/research/library">Literature</a></div></div></div>`
  wireList()
  if($('cancel'))$('cancel').onclick=()=>open(projects[0].id)
  $('preset').onchange=()=>{
   const k=+$('preset').value,[name,q,links]=presets[k]
   if(!presets.some(([,s])=>s===$('question').value)&&$('question').value.trim()){}else $('question').value=q
   if(!$('name').value.trim()||presets.some(([s])=>s===$('name').value))$('name').value=k?name:''
   $('steps').innerHTML=links.map(([t],i)=>`<div class="read14">${esc(t)}<output>${i+1}</output></div>`).join('')
  }
  $('form').onsubmit=e=>{
   e.preventDefault()
   try{create({...newProject($('name').value,+$('preset').value),question:$('question').value})}catch(e){error(e)}
  }
 }
 function open(id){
  try{current=store.read(id)}catch(e){error(e);return}
  stop();alert('');const key=token;items=[];records=[];lib=null;shown=6
  $('body').innerHTML=`<div class="line12 pj-bar">
  <select id="pj-select" aria-label="Current project">${projects.map(p=>option(p.id,p.name,p.id===id)).join('')}</select>
  <div class="actions12"><button id="pj-backup" hidden>Back up to vault</button><button id="pj-export">Export bundle</button><button id="pj-delete">Delete project</button></div></div>
  <div id="pj-choice" hidden></div>
  <div class="grid15"><div class="left15">
  <section class="panel12"><div class="line12"><h2>Research plan</h2><span id="pj-stamp">Saved locally · ${esc(timestamp(current.modified))}</span></div>
  <div class="pj-fields">
  <label>Name<input id="pj-name" maxlength="100"></label>
  <label>Research question<textarea id="pj-question" maxlength="800" rows="2"></textarea></label>
  <label>Notes<textarea id="pj-notes" maxlength="20000" rows="4"></textarea></label></div>
  <p>Projects save in this browser and stay here after sign-out. ${typeof __MM_PORTABLE__!=='undefined'&&__MM_PORTABLE__?'Use Project sync to transfer a copy.':'A vault backup is a separate copy in your account.'}</p></section>
  <section class="panel12"><div class="line12"><h2>Project references</h2><a href="/notebook">Trial vault</a></div>
  <div class="actions12"><a class="button12" href="/robots/designs?project=${encodeURIComponent(current.id)}">Project designs</a><a class="button12" href="/robots/explorer#project=${encodeURIComponent(current.id)}">New design</a></div>
  <div class="pj-attach"><select id="pj-pick" aria-label="Trial to attach" disabled><option>Loading vault…</option></select>
  <button id="pj-attach" disabled>Attach</button></div>
  <p id="pj-vaultNote">Attaching copies the title and supported public settings. Trial files and notes stay in the vault.</p>
  <div id="pj-pins"></div>
  </section>
  </div><div class="right15">
  <section class="panel12"><div class="line12"><h2>Literature watch</h2><a href="/research/library">Search</a></div>
  <label class="control15">Topic<select id="pj-topic">${topics.map(t=>option(t,t,t===current.topic)).join('')}</select></label>
  <div class="tools15"><button id="pj-refresh">Refresh</button><label class="pj-check">
  <input type="checkbox" id="pj-auto">Every 15 min</label></div>
  <p>Only the topic goes to Europe PMC. Automatic checks run while this project is open and visible.</p>
  <p id="pj-status" role="status">Loading bundled papers…</p>
  <div id="pj-papers"></div><button id="pj-more" hidden>More papers</button>
  </section></div></div>`
  for(const k of ['name','question','notes']){
   $(k).value=current[k]
   $(k).oninput=()=>{current[k]=$(k).value;persist()}
  }
  $('select').onchange=e=>open(e.target.value)
  session?.then(user=>{
   if(!user.signedIn||!active(key))return
   $('backup').hidden=false
   $('backup').onclick=()=>choice('Back up this project to your signed-in account? This includes notes, annotations and public settings. Original trial data and vault IDs are excluded. Reopen a backup from the trial vault.','Save backup',()=>{
    const bundle=JSON.parse(projectBundle(current))
    if(JSON.stringify(bundle).length>1050000)throw Error('Use a JSON export for this large project.')
    const button=$('backup')
    button.disabled=true
    api('records',{kind:'project',title:current.name,notes:'Project backup',payload:bundle}).then(()=>toast('Backup saved to trial vault')).catch(e=>{if(active(key))error(e)}).finally(()=>button.disabled=false)
   })
  })
  $('export').onclick=()=>choice('Export the research question, notes, item titles, annotations and public settings links? Original vault IDs, raw trial data and trial notes are excluded.','Download JSON',()=>{
   download('micromotion-project.json',projectBundle(current),'application/json')
  })
  $('delete').onclick=()=>choice('Delete this local project and its annotations? Original vault records will remain.','Delete project',()=>{
   store.remove(current)
   projects=projects.filter(p=>p.id!==id)
   start()
  })
  drawPins()
  $('pick').onchange=()=>$('attach').disabled=$('pick').value===''
  $('attach').onclick=async()=>{
   const rec=records[+$('pick').value]
   if(!rec||$('pick').value==='')return
   $('attach').disabled=true;$('pick').disabled=true
   try{
    const r=await api('records/'+encodeURIComponent(rec.id))
    if(active(key))pin(pinRecord(r))
   }catch{if(active(key))alert('Trial unavailable. Check access to the original record.')}
   finally{if(active(key)){$('attach').disabled=false;$('pick').disabled=false}}
  }
  api('records').then(rows=>{
   if(!active(key))return
   records=rows.filter(r=>localId(r.id)&&r.kind!=='project')
   $('pick').innerHTML=option('',records.length?'Choose a saved trial':'No saved trials',true)+records.map((r,i)=>option(i,r.title+' · '+r.kind,false)).join('')
   $('pick').disabled=!records.length
   drawPins()
  }).catch(()=>{if(active(key))$('pick').innerHTML='<option>Vault unavailable</option>'})
  $('topic').onchange=()=>{current.topic=$('topic').value;persist();request++;$('refresh').disabled=false;bundled();if($('auto').checked)refresh()}
  $('refresh').onclick=refresh
  $('auto').onchange=()=>{
   clearInterval(timer)
   if($('auto').checked){
    const check=()=>{if(active(key)&&!document.hidden&&!$('refresh').disabled)refresh()}
    check();timer=setInterval(check,900000)
   }
  }
  $('more').onclick=()=>{shown+=6;drawPapers()}
  const seq=request
  api('library').then(a=>{if(active(key)){lib=a;if(seq===request||$('status').textContent.startsWith('Bundled papers unavailable'))bundled()}})
   .catch(()=>{if(active(key)&&seq===request)bundled()})
 }
 function choice(text,action,fn){
  const el=$('choice')
  el.hidden=false
  el.innerHTML=`<p>${esc(text)}</p><div class="actions12"><button id="pj-accept">${esc(action)}</button><button id="pj-cancel">Cancel</button></div>`
  $('cancel').onclick=()=>el.hidden=true
  $('accept').onclick=()=>{try{fn();el.hidden=true}catch(e){error(e)}}
  $('cancel').focus()
 }
 function pin(item){
  if(current.items.length>=cap)return alert('Up to '+cap+' references fit in a project.')
  if(current.items.some(r=>item.local&&r.local===item.local||item.url&&r.url===item.url))return toast('Already attached')
  current.items.push(item)
  persist();drawPins();drawPapers()
 }
 function drawPins(){
  $('pins').innerHTML=current.items.map((r,i)=>{
   const hasLocal=r.local&&records.some(a=>a.id===r.local)
   const experiment=r.url.startsWith('/research/experiment')&&r.kind==='trial'
   const design=r.url.startsWith('/robots/explorer?')
   const href=design?r.url+'#project='+encodeURIComponent(current.id):r.localRun&&experiment?r.url+'#'+new URLSearchParams({project:current.id,run:r.local}):r.url
   const summary=`<span><strong>${esc(r.title)}</strong><small>${esc(r.detail)}${experiment&&!r.localRun?' · Source only':r.url&&r.kind==='trial'?' · Reopen settings':''}</small></span>`
   return `<div class="pj-item">${r.url?link(href,summary+'<span aria-hidden="true">›</span>'):'<div>'+summary+'</div>'}
    <details><summary>${r.annotation?'View annotation':'Details'}</summary>
    <label>Annotation<textarea rows="2" maxlength="2000" data-annotation="${i}"></textarea></label>
    <div class="actions12">${hasLocal?`<button data-open="${esc(r.local)}">Open original</button>`:''}
    <button data-detach="${i}">Detach</button></div></details></div>`
  }).join('')||'<p>Save a robot design, attach a vault record or pin a paper.</p>'
  panel.querySelectorAll('[data-annotation]').forEach(field=>{
   const item=current.items[+field.dataset.annotation]
   field.value=item.annotation
   field.oninput=()=>{item.annotation=field.value;persist()}
  })
  panel.querySelectorAll('[data-detach]').forEach(b=>b.onclick=()=>{
   const item=current.items[+b.dataset.detach]
   const remove=()=>{current.items=current.items.filter(r=>r!==item);persist();drawPins();drawPapers()}
   if(item.annotation){choice('Remove this reference and its annotation?','Detach',remove);$('choice').scrollIntoView?.({block:'nearest'})}
   else remove()
  })
 }
 function drawPapers(){
  $('papers').innerHTML=items.slice(0,shown).map((p,i)=>{
   const attached=current.items.some(item=>item.url===p.url)
   return `<div class="pj-item">
    ${link(p.url,'<strong>'+esc(p.title)+'</strong>')}
    <div class="line12"><span>${esc(p.detail)}</span><button data-pin="${i}" ${attached?'disabled':''}>${attached?'Pinned':'Pin'}</button></div>
    </div>`
  }).join('')
  $('more').hidden=items.length<=shown
  panel.querySelectorAll('[data-pin]').forEach(b=>b.onclick=()=>pin(items[+b.dataset.pin]))
 }
 function results(rows,status){
  items=[...new Map(rows.map(reference).filter(Boolean).map(p=>[p.url,p])).values()]
  shown=6
  $('status').textContent=status+' · '+items.length+' papers'
  drawPapers()
 }
 function bundled(reason=''){
  const rows=lib?.data?.[current.topic]
  if(Array.isArray(rows))results(rows,reason+'Bundled collection · '+String(lib.stamp).slice(0,10))
  else results([],'Bundled papers unavailable. '+reason)
 }
 async function refresh(){
  const n=++request
  $('refresh').disabled=true
  $('status').textContent='Checking Europe PMC…'
  try{
   const a=await api('papers?'+new URLSearchParams({topic:current.topic}))
   if(disposed||n!==request)return
   if(!Array.isArray(a.results))throw Error()
   results(a.results,'Europe PMC · '+timestamp(a.stamp))
  }catch{if(!disposed&&n===request)bundled('Live search unavailable. ')}
  finally{if(!disposed&&n===request)$('refresh').disabled=false}
 }
 try{
  store=projectStore(localStorage);projects=store.list()
  const q=new URLSearchParams(location.search)
  const wanted=projects.find(p=>p.id===q.get('project'))
  if(projects.length&&q.get('new')!=='1')open(wanted?.id||projects[0].id);else start()
 }catch{
  alert('Local project storage unavailable. Enable site storage and reload this page.')
  $('body').innerHTML='<div class="refs12"><a href="/notebook">Trial vault</a><a href="/research/library">Literature</a></div>'
  $('new').disabled=$('import').disabled=true
  return ()=>{}
 }
 const restore=new URLSearchParams(location.search).get('backup')
 if(restore&&localId(restore)){
  const key=token
  history.replaceState({},'','/projects')
  api('records/'+restore).then(r=>{
   if(!active(key))return
   if(r.kind!=='project')throw Error('Choose a project backup.')
   create(readProject(JSON.stringify(r.payload)));toast('Restored as a local copy')
  }).catch(e=>{if(active(key))error(e)})
 }
 $('new').onclick=()=>{start();$('name').focus()}
 $('import').onclick=()=>$('file').click()
 $('file').onchange=async e=>{
  const file=e.target.files[0],key=token
  e.target.value=''
  if(!file)return
  try{
   if(file.size>1500000)invalid('Choose a file up to 1.5 MB.')
   const data=readProject(await file.text())
   if(!active(key))return
   create(data);toast('Imported a local copy')
  }catch(e){if(active(key))error(e)}
 }
 return ()=>{disposed=true;stop()}
}
