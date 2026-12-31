import feed from '../instruments/feed.json' with {type:'json'}
import {checkSnapshot,scholarPanel,scholar} from './scholar-ui.js'
import {$,el,link} from './world-ui.js'
import {collection,fromPMC,merge,matches,topics,watchUpdate} from './library-core.js'
import {reference} from './graph-core.js'
import {examples} from './paper-core.js'
import {experimentLink,projectAction} from './research-project.js'
const root=$('rl'),q=$('rlQuery'),topic=$('rlTopic'),rows=$('rlRows'),detail=$('rlDetail'),count=$('rlCount'),follow=$('rlFollow')
const params=new URLSearchParams(location.search)
const tabs=Array.from(root.querySelectorAll('[data-tab]'))
const mobile=matchMedia('(max-width:780px)')
const sort=$('rlSort'),record=$('rlRecord')
if(['year','citations'].includes(params.get('sort')))sort.value=params.get('sort')
let results=[]
const citations=r=>scholar.papers[r.doi]?.citations
const storage='mm:library:2'
let auto=false
let liveProvider=''
let db=collection(feed),bookmarks=new Set(),watches=[],live=null,loading=false,session=0,limit=10,selected=params.get('record'),message=''
let tab=tabs.some(t=>t.dataset.tab===params.get('tab'))?params.get('tab'):'all'
q.value=(params.get('q')||'').slice(0,120)
for(const t of topics)topic.add(new Option(t,t))
topic.value=topics.includes(params.get('topic'))?params.get('topic'):''
function button(label,fn){
 const b=el('button',label);b.type='button';b.onclick=fn;return b
}
function otherRecord(raw,provider,filter=topic.value){
 const r=reference(raw,provider)
 if(!r)return null
 return {...r,key:r.doi,kind:['DataCite','Figshare'].includes(provider)?'Dataset':'Paper',topics:(raw.topics||[filter]).filter(t=>topics.includes(t))}
}
function read(){
 try{
  const data=JSON.parse(localStorage.getItem(storage)||'{}')
  auto=data.auto===true
  for(const r of data.cache||[])merge(db,[['Crossref','DataCite','Figshare'].includes(r.origin)?otherRecord(r,r.origin):fromPMC(r,r.topic)])
  bookmarks=new Set((data.saved||[]).filter(k=>db.has(k)))
  watches=(data.watches||[]).filter(w=>typeof w.q==='string'&&(!w.topic||topics.includes(w.topic))&&['keys','fresh','seen'].every(k=>Array.isArray(w[k]))).slice(0,8)
 }catch{message='Saved searches could not be read.'}
}
const compact=r=>({id:r.pmc.split('/').pop(),source:r.pmc.split('/').at(-2),title:r.title,authorString:r.authors.join(', '),journalTitle:r.journal,doi:r.doi,pubYear:r.year,topic:r.topics[0]})
function persist(){
 try{
  const keys=new Set([...bookmarks,...watches.flatMap(w=>w.keys)])
  const cache=[...keys].map(k=>db.get(k)).filter(Boolean).flatMap(r=>r.pmc?[compact(r)]:['DataCite','Crossref','Figshare'].includes(r.origin)?[r]:[])
  localStorage.setItem(storage,JSON.stringify({auto,saved:[...bookmarks],watches,cache}))
  return true
 }catch{message='Storage unavailable. Changes apply to this tab only.';return false}
}
function route(push=false){
 const p=new URLSearchParams()
 for(const [key,v] of [['tab',tab==='all'?'':tab],['topic',topic.value],['q',q.value],['sort',sort.value],['record',!mobile.matches||root.dataset.detail?selected:'']])if(v)p.set(key,v)
 const url=location.pathname+(p.size?'?'+p:'')
 if(push)history.pushState({reader:true},'',url)
 else history.replaceState(root.dataset.detail?history.state:null,'',url)
}
function activeWatch(){
 return watches.find(w=>w.q.toLowerCase()===q.value.trim().toLowerCase()&&w.topic===topic.value)
}
function reset(){
 session++;loading=false;live=null;message='';selected=null;limit=10
 delete root.dataset.detail
}
function openTab(next){
 reset();tab=next
 if(tab!=='all'){q.value='';topic.value=''}
 render()
}
for(const b of tabs)b.onclick=()=>openTab(b.dataset.tab)
q.oninput=topic.onchange=()=>{reset();if(tab==='watch')tab='all';render()}
sort.onchange=()=>{selected=null;limit=10;render()}
function returnToList(){
 delete root.dataset.detail
 route()
 const active=rows.querySelector('[aria-pressed=true]')
 if(!active){q.focus();return}
 active.focus({preventScroll:true})
 const box=active.getBoundingClientRect()
 if(box.top<75||box.bottom>innerHeight)active.scrollIntoView({block:'center'})
}
$('rlBack').onclick=()=>history.state?.reader?history.back():returnToList()
addEventListener('popstate',()=>{
 const key=new URLSearchParams(location.search).get('record')
 if(history.state?.reader&&db.has(key)){
  selected=key;root.dataset.detail='true';render();showRecord()
 }else returnToList()
})
function showRecord(){
 detail.scrollTop=0
 if(mobile.matches){
  if(!detail.contains(document.activeElement))detail.focus({preventScroll:true})
  detail.scrollIntoView({block:'start'})
 }else{
  rows.querySelector('[aria-pressed=true]')?.scrollIntoView({block:'nearest'})
 }
}
function step(delta){
 const index=results.findIndex(r=>r.key===selected)+delta
 if(!results[index])return
 selected=results[index].key
 render()
 showRecord()
}
$('rlPrevious').onclick=()=>step(-1)
$('rlNext').onclick=()=>step(1)
function updatePosition(index){
 $('rlPrevious').disabled=index<=0
 $('rlNext').disabled=index>=results.length-1
 $('rlPosition').textContent=(index+1)+' / '+results.length
}
function preview(r){
 record.replaceChildren()
 detail.hidden=!r
 if(!r)return
 const index=results.findIndex(row=>row.key===r.key)
 updatePosition(index)
 const ex=examples[r.doi]
 record.append(el('small',[r.kind,r.year,r.origin].filter(Boolean).join(' · ')),el('h2',r.title))
 if(r.authors.length)record.append(el('p',r.authors.join(' · ').slice(0,260)))
 if(r.journal)record.append(el('p',r.journal))
 const ref=link(r.doi||'Europe PMC ↗',r.doi?'https://doi.org/'+r.doi:r.pmc)
 ref.className='rl-source';ref.target='_blank';ref.rel='noopener noreferrer'
 record.append(ref)
 const actions=el('div',null,'rl-actions')
 if(r.doi){
  const run=link(ex?'Run comparison →':'Set up comparison →',experimentLink(r.doi));run.className='rl-go'
  actions.append(run)
 }
 const save=button(bookmarks.has(r.key)?'Remove bookmark':'Bookmark',()=>{
  const had=bookmarks.has(r.key)
  if(had)bookmarks.delete(r.key);else bookmarks.add(r.key)
  message=had?'Bookmark removed.':'Saved on this device.'
  persist();render();(detail.querySelector('.rl-actions button')||q).focus({preventScroll:true})
 })
 actions.append(save);record.append(actions)
 if(r.kind==='Paper'&&r.doi)record.append(scholarPanel(r.doi))
 if(ex){
  const img=el('img')
  if(ex.mode==='track'||ex.mode==='capsule'){
   img.src='/models/'+(ex.mode==='track'?'janus':'capsule')+'.webp'
   img.alt='Illustrative robot concept';record.append(img)
  }
  record.append(el('h3',ex.label),el('p',ex.note))
 }
 if(r.doi){
  const links=el('div',null,'rl-actions')
  links.append(link('Research graph','/research/graph?doi='+encodeURIComponent(r.doi)))
  if(r.sites?.length)links.append(link('Locate on map','/research/world?doi='+encodeURIComponent(r.doi)))
  if(ex)links.append(link('Related tool',ex.path))
  record.append(links)
 }
 const target=el('div')
 record.append(target)
 projectAction(target,{...r,topic:r.topics[0]})
}
function watchPanel(){
 const host=$('rlWatch');host.replaceChildren();host.hidden=tab!=='watch'
 if(host.hidden)return
 host.append(el('p','Following checks up to 40 results per search when you refresh. The first check sets a baseline. Updates stay on this device.'))
 if(watches.length){
  const label=el('label'),toggle=el('input')
  toggle.type='checkbox';toggle.checked=auto
  toggle.onchange=()=>{auto=toggle.checked;persist()}
  label.append(toggle,'Check followed searches when I open the library (at most hourly)')
  host.append(label)
 }
 if(!watches.length)host.append(el('p','Choose a topic or enter a phrase, then select Follow search.'))
 for(const w of watches){
  const row=el('section')
  row.append(button([w.topic,w.q].filter(Boolean).join(' · '),()=>{
   reset();q.value=w.q;topic.value=w.topic;tab='all'
   if(w.stamp){live=w.keys;liveProvider=w.provider}
   message=w.stamp?'Last checked '+new Date(w.stamp).toLocaleString():'Refresh to set a baseline.'
   render()
  }),el('span',w.stamp?w.fresh.length+' new · '+new Date(w.stamp).toLocaleDateString():'Not checked'),
  button('Refresh',()=>refresh(w)),button('Unfollow',()=>{watches=watches.filter(x=>x!==w);persist();render()}))
  host.append(row)
 }
}
function render(keepRecord=false){
 const unseen=new Set(watches.flatMap(w=>w.fresh)).size
 root.querySelector('[data-tab="watch"]').lastChild.textContent=unseen?' Following ('+unseen+')':' Following'

 const tracking=tab==='watch',active=activeWatch()
 $('rlFetch').lastChild.textContent=tab==='data'?' Search datasets':' Search online'
 topic.disabled=tab==='data'
 watchPanel()
 for(const b of tabs)b.setAttribute('aria-pressed',String(tab===b.dataset.tab))
 $('rlFetch').disabled=loading
 follow.hidden=tracking||tab==='data'
 follow.textContent=active?'Unfollow':q.value.trim()||topic.value?'Follow search':'Follow all topics'
 const fresh=new Set((tracking?watches:active?[active]:[]).flatMap(w=>w.fresh))
 const list=live?live.map(k=>db.get(k)).filter(Boolean):[...db.values()].filter(r=>tracking?fresh.has(r.key):matches(r,q.value,topic.value)&&
  (tab==='ready'?!!examples[r.doi]:tab==='data'?r.kind==='Dataset':tab==='saved'?bookmarks.has(r.key):true))
 if(!live)list.sort((a,b)=>Number(!!examples[b.doi])-Number(!!examples[a.doi])||Number(b.year||0)-Number(a.year||0))
 if(sort.value==='year')list.sort((a,b)=>(Number(b.year)||0)-(Number(a.year)||0))
 if(sort.value==='citations')list.sort((a,b)=>(citations(b)??-1)-(citations(a)??-1))
 results=list
 if(!list.some(r=>r.key===selected)){selected=list[0]?.key;delete root.dataset.detail}
 limit=Math.max(limit,list.findIndex(r=>r.key===selected)+1)
 count.textContent=[message,list.length+(tracking?' new':live?' results':' records')].filter(Boolean).join(' · ')
 rows.replaceChildren()
 for(const r of list.slice(0,limit)){
  const b=button('',()=>{
   selected=r.key;if(mobile.matches)root.dataset.detail='true'
   for(const node of rows.children)node.setAttribute('aria-pressed',String(node===b))
   preview(r);detail.scrollTop=0;route(mobile.matches)
   if(mobile.matches)showRecord()
  })
  b.setAttribute('aria-pressed',String(r.key===selected))
  const n=citations(r)
  const label=[fresh.has(r.key)?'New':'',r.year,r.kind,examples[r.doi]?'Ready to run':'',
   n!=null?n.toLocaleString('en-GB')+(n===1?' citation':' citations'):examples[r.doi]?'':r.journal||r.topics[0],bookmarks.has(r.key)?'Saved':'']
  const icon=$(r.kind==='Paper'?'rlPaper':'rlData').content.cloneNode(true)
  b.append(icon,el('span',label.filter(Boolean).join(' · ')),el('strong',r.title))
  rows.append(b)
 }
 if(!list.length)rows.append(el('p',tracking?'No new records since the last comparison.':tab==='saved'?'No matching bookmarks.':'No matches. Try another phrase or clear the filters.'))
 $('rlMore').hidden=list.length<=limit
 if(!keepRecord){preview(db.get(selected));detail.scrollTop=0}
 else updatePosition(results.findIndex(r=>r.key===selected))
 route()
}
$('rlMore').onclick=()=>{const i=limit;limit+=10;render();rows.children[i]?.focus()}
follow.onclick=()=>{
 const w=activeWatch()
 if(w){watches=watches.filter(x=>x!==w);message='Search removed.'}
 else{
  if(watches.length>=8){count.textContent='Unfollow a search before adding a ninth.';return}
  watches.push({q:q.value.trim(),topic:topic.value,stamp:live?new Date().toISOString():'',keys:live||[],seen:live||[],fresh:[],provider:live?liveProvider:''})
  message=live?'Following. Baseline saved.':'Following. Search Europe PMC to set a baseline.'
 }
 persist();render()
}
async function retrieve(phrase,filter,dataOnly,ticket){
  const query=new URLSearchParams({q:phrase,topic:filter})
  const fetchRows=async(url,timeout)=>{
   const res=await fetch(url,{signal:AbortSignal.timeout(timeout)})
   if(!res.ok)throw Error()
   return res.json()
  }
  let provider='Europe PMC',records
  if(!dataOnly)try{
   const data=await fetchRows('/api/papers?'+query,11000)
   if(!Array.isArray(data.results))throw Error()
   records=data.results.slice(0,40).map(p=>fromPMC(p,filter))
  }catch{}
  if(ticket!==session)return
  if(!records){
   provider=dataOnly?'DataCite':'Crossref'
   if(!dataOnly&&loading)count.textContent='Europe PMC unavailable. Checking Crossref…'
   query.set('kind',dataOnly?'dataset':'literature')
   const data=await fetchRows('/api/world?'+query,dataOnly?19000:10500)
   if(ticket!==session)return
   if(!Array.isArray(data.records))throw Error()
   if(dataOnly&&data.provider==='Figshare')provider='Figshare'
   records=data.records.map(p=>otherRecord(p,provider,filter))
  }
  const found=merge(new Map(),records)
  if(records.length&&!found.size)throw Error()
  return {provider,found}
}
async function refresh(w){
 const dataOnly=tab==='data'&&!w
 reset();tab=dataOnly?'data':'all'
 if(w){q.value=w.q;topic.value=w.topic}
 const ticket=session
 loading=true;message=dataOnly?'Searching DataCite…':'Searching Europe PMC…';render()
 try{
  const response=await retrieve(q.value,topic.value,dataOnly,ticket)
  if(ticket!==session||!response)return
  const {provider,found}=response
  merge(db,found.values())
  live=[...found.keys()]
  liveProvider=provider;message=provider
  const watch=dataOnly?null:activeWatch()
  if(watch){
   const changed=watch.provider&&watch.provider!==provider
   const update=watchUpdate(changed?{...watch,stamp:'',seen:[]}:watch,[...found.values()],new Date().toISOString())
   message=provider+' · '+(watch.stamp&&!changed?update.fresh.length+' new since last check':'Baseline set')
   update.provider=provider
   Object.assign(watch,update);persist()
  }
 }catch{
  if(ticket!==session)return
  message='Live search unavailable. Showing local index.'
 }finally{if(ticket===session){loading=false;render()}}
}
$('rlForm').onsubmit=e=>{e.preventDefault();refresh()}
// Poll only on a visit with prior consent. A failed request never advances the baseline.
async function checkFollowed(){
 const ticket=session
 let updated=0,failed=0
 for(const watch of watches){
  if(ticket!==session||!auto||document.hidden||!navigator.onLine)break
  if(Date.now()-Date.parse(watch.stamp)<3600000)continue
  try{
   const response=await retrieve(watch.q,watch.topic,false,ticket)
   if(!response||ticket!==session||!auto)return
   if(!watches.includes(watch))continue
   const {found,provider}=response
   const previous=watch.provider===provider?watch:{...watch,stamp:'',seen:[]}
   merge(db,found.values())
   Object.assign(watch,watchUpdate(previous,[...found.values()],new Date().toISOString()),{provider})
   updated++
  }catch{failed++}
 }
 if((updated||failed)&&ticket===session){
  message=updated+' searches updated'+(failed?' · '+failed+' unavailable':'')
  persist()
  if(tab==='watch')render()
  else{
   const n=new Set(watches.flatMap(w=>w.fresh)).size
   root.querySelector('[data-tab="watch"]').lastChild.textContent=n?' Following ('+n+')':' Following'
  }
 }
}
if(selected&&mobile.matches)root.dataset.detail='true'
read();render()
root.removeAttribute('inert')
root.setAttribute('aria-busy','false')
checkFollowed()
checkSnapshot(()=>{
 const active=results[[...rows.children].indexOf(document.activeElement)]?.key
 const slot=record.querySelector('.s2-panel')
 if(slot&&db.get(selected)?.doi)slot.replaceWith(scholarPanel(db.get(selected).doi))
 render(true)
 if(active)rows.children[results.findIndex(r=>r.key===active)]?.focus({preventScroll:true})
})
window.addEventListener('pageshow',e=>{if(e.persisted){read();render()}})
window.addEventListener('storage',e=>{
 if(e.key===storage||!e.key){session++;loading=false;read();render()}
})
