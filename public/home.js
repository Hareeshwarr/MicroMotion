import {plans,wallRecord,planKey,wallKey} from './study-store.js'
const resume=document.querySelector('.hm-choices a[href="/my-lab"]')
function refreshStudy(){
 const hasStudy=plans().length>0||!!wallRecord()
 resume.href=hasStudy?'/study':'/my-lab'
 resume.querySelector('strong').textContent=hasStudy?'Resume study':'My lab'
 resume.querySelector('span').textContent=hasStudy?'Review notes and export results':'Open saved trials and projects'
}
refreshStudy()
window.addEventListener('pageshow',e=>{if(e.persisted)refreshStudy()})
window.addEventListener('storage',e=>{if(!e.key||[planKey,wallKey].includes(e.key))refreshStudy()})
const studies=Array.from(document.querySelectorAll('.hm-study'))
let current=0
function change(by){
 studies[current].hidden=true
 current=(current+by+studies.length)%studies.length
 studies[current].hidden=false
 document.getElementById('studyPosition').textContent=[current+1,studies.length].map(v=>String(v).padStart(2,'0')).join(' / ')
}
document.getElementById('previousStudy').onclick=()=>change(-1)
document.getElementById('nextStudy').onclick=()=>change(1)
document.querySelector('.hm-nav').onkeydown=e=>{
 if(['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();change(e.key==='ArrowLeft'?-1:1)}
}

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
