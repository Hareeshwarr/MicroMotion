const el=id=>document.getElementById(id),all=selector=>Array.from(document.querySelectorAll(selector))
const query=new URLSearchParams(location.search)
el('theme').onclick=()=>{
 const root=document.documentElement
 root.dataset.theme=root.dataset.theme==='dark'?'light':'dark'
 try{localStorage.setItem('lab-theme',root.dataset.theme)}catch{}
}
const menu=show=>{
 el('menu').setAttribute('aria-expanded',show)
 el('nav').classList.toggle('open',show)
}
el('menu').onclick=()=>menu(!el('nav').classList.contains('open'))
document.addEventListener('click',e=>{if(!e.target.closest('header'))menu(false)})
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
async function search(){
 const index=await entries(),q=term.value.trim().toLowerCase()
 const hits=index.filter(a=>a.join(' ').toLowerCase().includes(q)).sort((a,b)=>Number(b[1].toLowerCase().startsWith(q))-Number(a[1].toLowerCase().startsWith(q)))
 results.replaceChildren(...hits.map(row=>link(...row)))
 if(!hits.length)results.textContent=index.length?'No matches':'Search unavailable. Open Lab tools to browse.'
 results.scrollTop=0
}
el('search').onclick=()=>{menu(false);modal.showModal();term.focus();term.select();search()}
el('close').onclick=()=>modal.close()
modal.onclick=e=>{if(e.target===modal)modal.close()}
term.oninput=search
modal.onkeydown=e=>{
 const a=all('#results a'),idx=a.indexOf(document.activeElement)
 if(e.key==='Enter'&&idx<0){e.preventDefault();a[0]?.click()}
 if(['ArrowDown','ArrowUp'].includes(e.key)){e.preventDefault();(a[idx+(e.key==='ArrowDown'?1:-1)]||term).focus()}
}
document.addEventListener('keydown',e=>{
 if(e.key==='Escape')menu(false)
 if(e.key.toLowerCase()==='k'&&(e.ctrlKey||e.metaKey)){e.preventDefault();if(modal.open)modal.close();else el('search').click()}
})
let slide=0
const slides=all('.spot article')
all('.pager button').forEach((b,i)=>b.onclick=()=>{
 slide=(slide+(i?1:-1)+slides.length)%slides.length
 slides.forEach((s,j)=>s.hidden=j!==slide)
 document.querySelector('.pager b').textContent=String(slide+1).padStart(2,'0')
})
if(slides.length&&location.hash.startsWith('#trial='))location.replace('/tools/Workbench'+location.hash)
if(el('filter')){
 const input=el('filter'),scale=el('scale'),items=all(scale?'.model':'.block .item')
 input.value=query.get('q')||''
 if(scale)scale.value=['Micro','Nano','Milli'].includes(query.get('scale'))?query.get('scale'):''
 function filter(){
  const text=input.value.trim().toLowerCase()
  for(const a of items)a.hidden=!!((scale?.value&&a.dataset.scale!==scale.value)||![...a.children].map(t=>t.textContent).join(' ').toLowerCase().includes(text))
  for(const block of all('.block'))block.hidden=!block.querySelector('.item:not([hidden])')
  el('empty').hidden=items.some(a=>!a.hidden)
  if(!scale)document.querySelector('.cards').hidden=!!text
  else{
   const list=query.get('layout')==='list'
   document.querySelector('.models').classList.toggle('aslist',list)
   el('grid').setAttribute('aria-pressed',!list);el('list').setAttribute('aria-pressed',list)
  }
  for(const [k,v] of [['q',input.value],['scale',scale?.value]])v?query.set(k,v):query.delete(k)
  history.replaceState(null,'',location.pathname+(query.size?'?'+query:''))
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
 fetch('/api/session').then(r=>r.json()).then(({signedIn})=>{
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
