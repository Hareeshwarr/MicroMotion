import {plans,wallRecord,planKey,wallKey} from './study-store.js'
const resume=document.querySelector('.hm-choices a[href="/my-lab"]')
function refreshStudy(){
 const hasStudy=plans().length>0||!!wallRecord()
 resume.href=hasStudy?'/study':'/my-lab'
 resume.querySelector('strong').textContent=hasStudy?'Resume study':'My lab'
 resume.querySelector('span').textContent=hasStudy?'Review notes and export results':'Saved trials and projects'
}
refreshStudy()
window.addEventListener('pageshow',e=>{if(e.persisted)refreshStudy()})
window.addEventListener('storage',e=>{if(!e.key||[planKey,wallKey].includes(e.key))refreshStudy()})
const studies=Array.from(document.querySelectorAll('.hm-study'))
const picker=document.getElementById('pickStudy')
const selected=()=>studies.findIndex(el=>el.dataset.study===new URLSearchParams(window.location.search).get('study'))
let current=0
function change(by,remember=true){
 studies[current].hidden=true
 current=(current+by+studies.length)%studies.length
 studies[current].hidden=false
 picker.selectedIndex=current
 document.getElementById('studyPosition').textContent=[current+1,studies.length].map(v=>String(v).padStart(2,'0')).join(' / ')
 if(remember){
  const url=new URL(window.location.href)
  url.searchParams.set('study',picker.value)
  window.history.replaceState(window.history.state,'',url)
 }
}
picker.onchange=()=>change(picker.selectedIndex-current)
document.getElementById('previousStudy').onclick=()=>change(-1)
document.getElementById('nextStudy').onclick=()=>change(1)
document.querySelector('.hm-nav').onkeydown=e=>{
 if(e.target!==picker&&['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();change(e.key==='ArrowLeft'?-1:1)}
}
if(selected()>0)change(selected(),false)

// A saved step is tied to its original protocol, never inferred from opening a tool.
function progress(){
 let records
 try{records=JSON.parse(localStorage.getItem('micromotion-protocols-v1'))}catch{}
 for(const [i,card] of studies.entries()){
  const slug=card.dataset.study,link=card.querySelector('.outline')
  const steps=Array.from({length:Number(card.dataset.steps)},(_,j)=>records?.[slug]?.[j])
  const count=steps.filter(step=>step?.done).length
  const started=count||steps.some(step=>step?.note||step?.result)
  const next=steps.findIndex(step=>!step?.done)
  link.href='/investigations/'+slug+(started&&next!==-1?'#step-'+next:'')
  link.textContent=next===-1?'Review protocol':started?'Resume step '+(next+1):'View protocol'
  const option=picker.options[i]
  option.dataset.base||=option.textContent
  option.textContent=option.dataset.base+(started?' · '+count+'/'+steps.length+' done':'')
 }
}
progress()
window.addEventListener('pageshow',e=>{if(e.persisted)progress()})
window.addEventListener('storage',e=>{if(!e.key||e.key==='micromotion-protocols-v1')progress()})

const filters=document.querySelectorAll('.hm-sizes button')
const models=document.querySelectorAll('.hm-shelf a')
for(const filter of filters)filter.onclick=()=>{
 for(const button of filters)button.setAttribute('aria-pressed',String(button===filter))
 for(const model of models)model.hidden=filter===filters[0]?!model.hasAttribute('data-featured'):model.dataset.size!==filter.textContent
}

// The page can paint while this module and its dependencies are still in flight.
for(const control of document.querySelectorAll('.hm-nav :disabled,.hm-sizes :disabled'))control.disabled=false

// Only read local project headers. Never fetch project data on the public page.
const projectPrefix='micromotion.project.v1:'
function recentProjects(){
 const panel=document.getElementById('localProjects'),projects=[]
 try{
  for(let i=0;i<localStorage.length;i++){
   const key=localStorage.key(i)
   if(!key?.startsWith(projectPrefix))continue
   const id=key.slice(projectPrefix.length)
   if(!/^[a-zA-Z0-9_-]{1,80}$/.test(id))continue
   try{
    const {name,modified,items}=JSON.parse(localStorage.getItem(key))
    const time=Date.parse(modified)
    if(typeof name==='string'&&name.trim()&&Number.isFinite(time)&&Array.isArray(items))projects.push({id,name,time})
   }catch{}
  }
 }catch{}
 const date=new Intl.DateTimeFormat(undefined,{month:'short',day:'numeric',year:'numeric'})
 panel.querySelector('.hm-library').replaceChildren(...projects.sort((a,b)=>b.time-a.time).slice(0,3).map(p=>{
  const link=document.createElement('a'),title=document.createElement('strong'),stamp=document.createElement('span')
  link.className='item';link.href='/projects?project='+encodeURIComponent(p.id)
  title.textContent=p.name;stamp.textContent=date.format(p.time);link.append(title,stamp)
  return link
 }))
 panel.hidden=!projects.length
}
recentProjects()
window.addEventListener('pageshow',e=>{if(e.persisted)recentProjects()})
window.addEventListener('storage',e=>{if(!e.key||e.key.startsWith(projectPrefix))recentProjects()})

function researchUpdates(){
 const link=document.getElementById('researchUpdates')
 link.hidden=true
 try{
  const {watches}=JSON.parse(localStorage.getItem('mm:library:2')||'{}')
  if(!watches?.length)return
  const n=new Set(watches.flatMap(w=>w.fresh)).size
  link.textContent=(n?n+' new research record'+(n===1?'':'s')+' · ':'')+'Review followed searches →'
  link.hidden=false
 }catch{}
}
researchUpdates()
window.addEventListener('pageshow',researchUpdates)
window.addEventListener('storage',e=>{if(!e.key||e.key==='mm:library:2')researchUpdates()})
