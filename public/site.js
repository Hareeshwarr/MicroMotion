const el=id=>document.getElementById(id),all=selector=>Array.from(document.querySelectorAll(selector))
const query=new URLSearchParams(location.search)
function describeTheme(){
 const next=document.documentElement.dataset.theme==='dark'?'Ink on white':'Carbon'
 const button=el('theme')
 button.title='Switch to '+next
 button.setAttribute('aria-label',button.title)
}
describeTheme()
el('theme').onclick=()=>{
 const root=document.documentElement
 root.dataset.theme=root.dataset.theme==='dark'?'light':'dark'
 describeTheme()
 if(query.has('theme')){
  const current=new URL(location.href)
  current.searchParams.delete('theme');query.delete('theme')
  history.replaceState(history.state,'',current)
 }
 try{localStorage.setItem('lab-theme',root.dataset.theme)}catch{}
}
const curtain=document.createElement('div')
curtain.id='menuCurtain'
curtain.hidden=true
el('nav').closest('header').append(curtain)
const menu=show=>{
 curtain.hidden=!show
 el('menu').setAttribute('aria-expanded',show)
 el('nav').classList.toggle('open',show)
 if(show)el('nav').querySelector('a')?.focus()
 else if(el('nav').contains(document.activeElement))el('menu').focus()
}
el('menu').onclick=()=>menu(!el('nav').classList.contains('open'))
el('nav').addEventListener('click',event=>{
 if(event.target.closest('a')&&el('nav').classList.contains('open'))menu(false)
})
el('nav').addEventListener('keydown',event=>{
 if(event.altKey||event.metaKey||event.ctrlKey||event.shiftKey)return
 const links=all('#nav a').filter(a=>a.getClientRects().length)
 const index=links.indexOf(event.target)
 if(index===-1)return
 const keys={Home:0,End:links.length-1,ArrowUp:(index-1+links.length)%links.length,ArrowDown:(index+1)%links.length}
 if(Object.hasOwn(keys,event.key)){
  event.preventDefault()
  links[keys[event.key]].focus()
 }
})
window.addEventListener('resize',()=>{
 if(!curtain.hidden&&!el('menu').getClientRects().length)menu(false)
})
const leaveMenu=e=>{
 if(el('nav').classList.contains('open')&&!e.target.closest('#nav,#menu'))menu(false)
}
document.addEventListener('click',leaveMenu)
document.addEventListener('focusin',leaveMenu)
let directory
const entries=()=>directory??=fetch('/directory.json').then(r=>r.json()).catch(()=>{directory=null;return []})
function link(path,name,desc){
 const a=document.createElement('a')
 a.href=path;a.className='item'
 const title=document.createElement('strong'),d=document.createElement('span')
 title.textContent=name;d.textContent=desc
 a.append(title,d)
 return a
}
const modal=el('palette'),term=el('term'),results=el('results')
// Each word may match a different field, e.g. 'Exeter fault' or 'camera timing'.
const words=text=>text.toLowerCase().replace(/[^a-z0-9µ]+/g,' ').split(' ').filter(t=>t&&!['a','an','the','my','to','how','do','i','from','with'].includes(t))
const aliases={'/research/graph':'citation graph cited by references semantic scholar map','/research/library':'semantic scholar articles papers citations literature publications bookmarks','/research/world':'observatory labs world map','/robots/explorer':'robot studio assembly parts build configure','/projects':'projects files saved experiments','/research/exeter/analysis':'bench check compare recording residuals audit','/tools/Tracker':'track measure marker video recording import footage position motion mp4','/tools/Design':'plan trial run sheet randomise design test experiment schedule','/tools/Logger':'connect log record serial board sensor telemetry','/tools/Bench':'csv data analyse analyze repeatability','/optics/signals':'check camera freeze frozen signal fault','/research/exeter/transit':'wall capsule compare four runs motion','/robots':'explore browse robot families','/tools/Workbench':'overlay compare simulation measurement','/research/sources':'find citations publications papers datasets'}
const searchable=(url,text)=>[url,text,aliases[url]].join(' ').toLowerCase()
const matches=(data,terms)=>terms.every(term=>data.includes(term))
const shortcuts=[
 ['/tools/Design','Plan a trial'],
 ['/tools/Tracker','Track a marker'],
 ['/research/exeter/analysis#bench','Bench check','Compare a Tracker or Logger recording with a model.'],
 ['/robots/explorer','Robot studio'],
 ['/robots/inverse','Inverse design'],
 ['/research/library','Paper library'],
 ['/projects','Projects'],
 ['/tools/all','All tools']
]
const hint=el('search').querySelector('kbd')
if(hint&&!/Mac|iPhone|iPad/.test(navigator.platform))hint.dataset.key='Ctrl K'
function lookup(index,q){
 if(!q)return shortcuts
 const terms=words(q)
 if(!terms.length)terms.push(q)
 const score=([path,title])=>{
  const name=title.toLowerCase()
  if((path==='/tools/Tracker'&&q==='measure a video')||(path==='/tools/Design'&&q==='plan a trial'))return 6
  if(name===q)return 5
  if(name.startsWith(q))return 4
  if(matches(name,terms))return 3
  if(matches(aliases[path]||'',terms))return 2
  return 1
 }
 const bench=shortcuts[2]
 return [bench,...index].filter(row=>matches(searchable(row[0],row.join(' ')),terms))
  .sort((a,b)=>score(b)-score(a))
}
const views=el('searchViews'),erase=el('eraseTerm')
const sections={research:'Research',robots:'Robots',guides:'Guide',investigations:'Study',projects:'Projects',tools:'Tool',optics:'Optics',validation:'Validation',labs:'Lab',bench:'Bench'}
const pickSection=path=>sections[path.split(/[/?#]/)[1]]||'Workspace'
let generation=0,pendingKey='',view='quick'
function result([path,name,description],query){
 const row=link(path,name,query?description||'':'')
 const label=document.createElement('em')
 label.textContent=name===pickSection(path)?'':pickSection(path)
 row.append(label)
 return row
}
function choose(next){
 view=next
 term.value=''
 term.focus()
 return search()
}
for(const b of views.querySelectorAll('button'))b.onclick=()=>choose(b.dataset.view)
erase.onclick=()=>choose('quick')
async function search(){
 const order=++generation
 pendingKey=''
 results.inert=true
 results.setAttribute('aria-busy','true')
 const q=term.value.trim().toLowerCase()
 erase.hidden=!term.value
 views.hidden=!!q
 if(q)view='quick'
 for(const b of views.querySelectorAll('button'))b.setAttribute('aria-pressed',String(b.dataset.view===view))
 const count=el('result-count')
 count.classList.remove('sr-only')
 const saved=view==='quick'?[]:[...new Set(paths(view==='recent'?'mm-recent':pinsKey))]
 if((q||saved.length)&&!directory)count.textContent='Loading directory…'
 const index=q||saved.length?await entries():[]
 if(order!==generation||!modal.open)return
 const hits=view==='quick'?lookup(index,q):saved.map(path=>index.find(r=>r[0]===path)).filter(Boolean)
 results.replaceChildren(...hits.map(row=>result(row,q)))
 results.inert=false
 results.setAttribute('aria-busy','false')
 count.classList.toggle('sr-only',!q)
 count.textContent=!q?(view==='quick'?'Quick actions':hits.length+' '+(view==='recent'?'recent tools':'favourites')):hits.length?hits.length+' result'+(hits.length===1?'':'s'):index.length?'No matches':'Search unavailable'
 results.dataset.matches=String(hits.length)
 if(!hits.length){
  const reason=q?'':saved.length&&!index.length?'Directory unavailable.':view==='recent'?'Tools you open will appear here.':'Select the star beside a tool to save it here.'
  results.append(link('/tools/all','Browse all tools',reason))
 }
 results.scrollTop=0
 if(hits.length&&document.activeElement===term&&pendingKey){
  if(pendingKey==='Enter')results.firstElementChild.click()
  else (pendingKey==='ArrowDown'?results.firstElementChild:results.lastElementChild).focus()
 }
}
el('search').onclick=()=>{menu(false);modal.showModal();choose('quick')}
el('close').onclick=()=>modal.close()
modal.onclick=e=>{if(e.target===modal)modal.close()}
term.oninput=search
modal.onkeydown=e=>{
 const a=all('#results a'),idx=a.indexOf(document.activeElement)
 if(e.isComposing)return
 if(idx>=0&&!e.altKey&&!e.metaKey&&!e.ctrlKey&&(e.key==='Backspace'||e.key.length===1&&e.key!==' ')){
  e.preventDefault()
  term.focus()
  term.value=e.key==='Backspace'?term.value.slice(0,-1):term.value+e.key
  search()
  return
 }
 if(e.target===term&&results.inert&&['ArrowDown','ArrowUp','Enter'].includes(e.key)){
  pendingKey=e.key;e.preventDefault();return
 }
 if(e.key==='Enter'&&e.target===term){e.preventDefault();if(Number(results.dataset.matches)>0)a[0]?.click()}
 if((idx>=0||e.target===term)&&['ArrowDown','ArrowUp'].includes(e.key)){
  e.preventDefault()
  const next=e.key==='ArrowDown'?idx+1:idx===-1?a.length-1:idx-1
  ;(a[next]||term).focus()
 }
}
document.addEventListener('keydown',e=>{
 if(e.key==='Escape'&&el('nav').classList.contains('open'))menu(false)
 if(!e.repeat&&e.key.toLowerCase()==='k'&&(e.ctrlKey||e.metaKey)){e.preventDefault();if(modal.open)modal.close();else el('search').click()}
})
let slide=0
const slides=all('.spot article')
all('.pager button').forEach((b,i)=>b.onclick=()=>{
 slide=(slide+(i?1:-1)+slides.length)%slides.length
 slides.forEach((s,j)=>s.hidden=j!==slide)
 document.querySelector('.pager b').textContent=String(slide+1).padStart(2,'0')
})
if(['/','/workspace'].includes(location.pathname)&&location.hash.startsWith('#trial='))location.replace('/tools/Workbench'+location.hash)
const routes=all('.tool-switch [data-route]')
if(routes.length){
 const select=button=>{
  for(const route of routes){
   route.setAttribute('aria-pressed',route===button)
   el(route.getAttribute('aria-controls')).hidden=route!==button
  }
 }
 for(const button of routes)button.onclick=()=>{
  select(button)
  const url=new URL(location.href)
  url.searchParams.set('area',button.dataset.route)
  history.replaceState(history.state,'',url)
 }
 select(routes.find(b=>b.dataset.route===query.get('area'))||routes[0])
}
const pinsKey='mm-favourites'
let updateDirectory
if(el('filter')){
 const input=el('filter'),scale=el('scale'),items=all(scale?'.model':'.block .item')
 input.value=query.get('q')||''
 if(scale)scale.value=['Micro','Nano','Milli'].includes(query.get('scale'))?query.get('scale'):''
 const groups=all('.tool-links [data-group]'),star=el('starredOnly')
 let group=groups.find(b=>b.dataset.group===query.get('group'))?.dataset.group||''
 let starred=!!star&&(query.get('group')==='saved'||query.get('saved')==='1')
 const rows=items.map(a=>[a,a.closest('[data-category]')?.dataset.category,searchable(a.getAttribute('href'),[...a.children].map(t=>t.textContent).join(' '))])
 function filter(){
  const terms=words(input.value),saved=new Set(starred?paths(pinsKey):[])
  let count=0
  const relevant=new Set()
  for(const [a,category,text] of rows){
   const eligible=matches(text,terms)&&(!scale||!scale.value||a.dataset.scale===scale.value)&&(!starred||saved.has(a.getAttribute('href')))
   if(eligible)relevant.add(category)
   a.hidden=!eligible||!!group&&group!==category
   if(!a.hidden)count++
  }
  for(const block of all('.block'))block.hidden=!block.querySelector('.item:not([hidden])')
  el('empty').hidden=count>0
  if(star){
   for(const b of groups){
    b.setAttribute('aria-pressed',b.dataset.group===group)
    b.hidden=!!b.dataset.group&&!relevant.has(b.dataset.group)&&b.dataset.group!==group
   }
   document.querySelector('.tool-links').hidden=!group&&relevant.size<2
   star.setAttribute('aria-pressed',starred)
   el('tool-count').textContent=count+(count===1?' tool':' tools')
   el('resetTools').hidden=!input.value&&!starred&&!group
   el('empty').textContent=starred&&!saved.size?'No favourites yet. Reset and select a star beside any tool.':'No tools match. Try fewer words or reset the filters.'
   group?query.set('group',group):query.delete('group')
   starred?query.set('saved','1'):query.delete('saved')
  }
  if(scale){
   const list=query.get('layout')==='list'
   document.querySelector('.models').classList.toggle('aslist',list)
   el('grid').setAttribute('aria-pressed',!list);el('list').setAttribute('aria-pressed',list)
  }
  for(const [k,v] of [['q',input.value],['scale',scale?.value]])v?query.set(k,v):query.delete(k)
  history.replaceState(history.state,'',location.pathname+(query.size?'?'+query:'')+location.hash)
 }
 if(star){
  updateDirectory=filter
  for(const b of groups)b.onclick=()=>{group=b.dataset.group;filter()}
  star.onclick=()=>{starred=!starred;filter()}
  el('resetTools').onclick=()=>{input.value='';starred=false;group='';filter();input.focus()}
 }
 input.oninput=filter
 if(scale){scale.onchange=filter;for(const mode of ['grid','list'])el(mode).onclick=()=>{query.set('layout',mode);filter()}}
 filter()
}
async function myLab(){
 const index=await entries()
 let recent=[]
 try{recent=JSON.parse(localStorage.getItem('mm-recent')||'[]').map(p=>index.find(r=>r[0]===p)).filter(Boolean)}catch{}
 if(recent.length){
  document.querySelector('#recent .list').append(...recent.map(row=>link(...row)))
  el('recent').hidden=false
 }
 el('clear').onclick=()=>{try{localStorage.removeItem('mm-recent')}catch{}el('recent').hidden=true}
 const install=el('install'),msg=el('message')
 if(['localhost','127.0.0.1'].includes(location.hostname)){install.hidden=true;msg.textContent='Running from the local package.';return}
 fetch('/api/session').then(r=>r.json()).then(({signedIn,localOnly})=>{
  if(localOnly||!el('account'))return
  const a=el('account')
  a.href=signedIn?'/signout-with-chatgpt':'/signin-with-chatgpt'
  a.textContent=signedIn?'Sign out':'Sign in with ChatGPT';a.hidden=false
 }).catch(()=>{})
 if(!('serviceWorker' in navigator)){install.disabled=true;msg.textContent='Offline installation is unavailable in this browser.';return}
 const ready=()=>{install.textContent='Check for updates';msg.textContent='Offline lab installed on this device.'}
 install.onclick=async()=>{
  install.disabled=true;msg.textContent='Downloading models, instruments and sample data…'
  try{
   const reg=await navigator.serviceWorker.register('/sw.js')
   if(reg.active&&!reg.installing)await reg.update()
   const sw=reg.installing||reg.waiting
   if(sw)await new Promise((resolve,reject)=>{
    function update(){
     if(sw.state==='activated')resolve()
     if(sw.state==='redundant')reject()
    }
    sw.addEventListener('statechange',update);update()
   })
   await navigator.serviceWorker.ready;ready()
  }catch{msg.textContent='Update failed. Check your connection and available storage, then try again.'}
  finally{install.disabled=false}
 }
 try{if((await navigator.serviceWorker.getRegistration())?.active)ready()}catch{}
}
if(el('install'))myLab()

function paths(key){
 try{const values=JSON.parse(localStorage.getItem(key)||'[]');return Array.isArray(values)?values.filter(v=>typeof v==='string'):[]}catch{return []}
}
if(el('directory')){
 const buttons=[]
 const refresh=()=>{
  const saved=new Set(paths(pinsKey))
  for(const update of buttons)update(saved)
  updateDirectory?.()
 }
 for(const item of all('#directory .item')){
  const wrap=document.createElement('div'),pin=document.createElement('button')
  const path=item.getAttribute('href'),title=item.querySelector('strong').textContent
  wrap.className='pin-row'
  item.replaceWith(wrap);wrap.append(item,pin)
  pin.className='pin'
  pin.setAttribute('aria-label','Favourite '+title)
  pin.innerHTML='<svg width="18" height="18" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.5" fill="none" aria-hidden="true"><path stroke-linejoin="round" d="M12 2.8l3 6.1 6.8 1-4.9 4.8 1.2 6.7-6.1-3.2-6.1 3.2 1.2-6.7-4.9-4.8 6.8-1Z"/></svg>'
  const update=saved=>{
   const on=saved.has(path)
   pin.setAttribute('aria-pressed',on)
   pin.title=on?'Remove from favourites':'Add to favourites'
  }
  buttons.push(update)
  pin.onclick=()=>{
   const saved=paths(pinsKey),on=saved.includes(path)
   try{
    localStorage.setItem(pinsKey,JSON.stringify(on?saved.filter(p=>p!==path):[path,...saved]))
    el('pinStatus').textContent=title+(on?' removed from favourites':' added to favourites on this browser')
    refresh()
    if(item.hidden)el('starredOnly').focus()
   }catch{el('pinStatus').className='';el('pinStatus').textContent='Browser storage unavailable. Favourites could not be saved.'}
  }
 }
 refresh()
 window.addEventListener('pageshow',e=>{if(e.persisted)refresh()})
 window.addEventListener('storage',e=>{if(!e.key||e.key===pinsKey)refresh()})
}
if(el('recentTools')){
 const resumeTools=async()=>{
  const data=paths(pinsKey).length||paths('mm-recent').length?await entries():[]
  for(const [key,id] of [[pinsKey,'savedTools'],['mm-recent','recentTools']]){
   if(!el(id))continue
   const items=[...new Set(paths(key))].map(p=>data.find(d=>d[0]===p)).filter(Boolean).slice(0,key===pinsKey?6:3)
   el(id).hidden=!items.length
   el(id).querySelector('.list').replaceChildren(...items.map(row=>link(...row)))
  }
 }
 window.addEventListener('storage',e=>{if(!e.key||[pinsKey,'mm-recent'].includes(e.key))resumeTools()})
 resumeTools();window.addEventListener('pageshow',e=>{if(e.persisted)resumeTools()})
}
if(el('foldDesk')){
 const fold=el('foldDesk'),root=document.documentElement
 const update=()=>fold.setAttribute('aria-expanded',String(root.dataset.rail!=='narrow'))
 update()
 fold.onclick=()=>{
  root.dataset.rail=root.dataset.rail==='narrow'?'wide':'narrow'
  update()
  try{localStorage.setItem('mm:rail',root.dataset.rail)}catch{}
 }
}
