const $=id=>document.getElementById('hub'+id),query=$('Query'),type=$('Type')
const groups=[...document.querySelectorAll('.hub-group')]
const normalize=s=>s.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^\p{L}\d]+/gu,' ').trim()
const index=[...document.querySelectorAll('.hub-run,#hub .item,.hub-paper')].map(el=>{
 const group=el.closest('[data-group]'),kind=group.dataset.group
 const heading=kind==='paper'?'paper':kind==='ready'?'experiment ready to run':group.querySelector('h2').textContent
 const text=normalize([el.dataset.key||'',heading,...[...el.querySelectorAll('strong,span')].map(c=>c.textContent)].join(' '))
 return {el,kind,text}
})
const count=(n,s)=>n+' '+s+(n===1?'':'s')
let limit,showAll
function render(){
 const terms=normalize(query.value.replace(/^\s*https?:\/\/(?:dx\.)?doi\.org\//i,'')).split(' ')
 let records=0,tools=0,runs=0
 const filtered=!!(query.value||type.value)
 $('Note').hidden=filtered||showAll||limit>3
 for(const {el,kind,text} of index){
  const hit=(!type.value||type.value===kind)&&terms.every(t=>text.includes(t))
  if(hit){
   if(kind==='paper')records++
   else if(kind==='ready')runs++
   else tools++
  }
  el.hidden=!hit||(kind==='paper'?records>limit:kind==='ready'?(!filtered&&runs>3):!showAll&&tools>7)
 }
 for(const g of groups)g.hidden=!g.querySelector('.item:not([hidden])')
 $('Groups').hidden=!tools
 $('Ready').hidden=!runs
 $('All').hidden=filtered||runs<=3
 $('Tools').hidden=showAll||tools<=7
 $('Papers').hidden=!records
 $('More').hidden=records<=limit
 $('More').textContent='Show '+Math.max(0,Math.min(8,records-limit))+' more papers'
 $('Empty').hidden=!!(records+tools+runs)
 $('Library').href='/research/library'+(query.value?'?'+new URLSearchParams({q:query.value}):'')
 $('Count').textContent=[[runs,'experiment'],[tools,'tool'],[records,'paper']].filter(([n])=>n).map(([n,s])=>count(n,s)).join(' · ')||'No results'
 $('Clear').hidden=!filtered&&!showAll&&limit===3
}
function restore(){
 const p=new URLSearchParams(location.search)
 query.value=(p.get('q')||'').slice(0,120)
 type.value=p.get('collection')||''
 if(type.selectedIndex===-1)type.value=''
 const filtered=!!(type.value||query.value)
 showAll=filtered||p.get('tools')==='all'
 const size=Number(p.get('papers'))
 limit=Number.isInteger(size)&&size>0&&size<=index.length?size:filtered?8:3
 render()
}
function update(reset=false){
 const u=new URL(location.href)
 if(reset){
  showAll=!!(query.value||type.value)
  limit=showAll?8:3
  u.searchParams.delete('tools')
  u.searchParams.delete('papers')
 }else{
  if(showAll&&!type.value&&!query.value)u.searchParams.set('tools','all')
  if(limit>8)u.searchParams.set('papers',limit)
 }
 for(const [k,v] of [['q',query.value],['collection',type.value]])v?u.searchParams.set(k,v):u.searchParams.delete(k)
 history.replaceState(history.state,'',u)
 render()
}
query.oninput=type.onchange=()=>update(true)
$('Clear').onclick=()=>{type.value=query.value='';update(true);query.focus()}
$('Tools').onclick=()=>{
 showAll=true;update()
 document.querySelectorAll('.hub-group .item:not([hidden])')[7]?.focus()
}
$('More').onclick=()=>{
 const previous=document.querySelectorAll('.hub-paper:not([hidden])').length
 limit+=8;update();document.querySelectorAll('.hub-paper:not([hidden])')[previous]?.firstElementChild.focus()
}
document.addEventListener('keydown',event=>{
 if(event.isComposing||event.metaKey||event.altKey||event.shiftKey||document.querySelector('dialog[open]'))return
 const target=event.target
 if(event.key==='/'&&event.ctrlKey){
  event.preventDefault();query.focus();query.select()
 }else if(!event.ctrlKey&&target===query&&(event.key==='ArrowDown'||event.key==='Enter')){
  const first=$('Results').querySelector('.hub-run:not([hidden]),.item:not([hidden]),.hub-paper:not([hidden]) a')
  if(first){event.preventDefault();first.focus()}
 }
})
window.addEventListener('pageshow',restore)
window.addEventListener('popstate',restore)
restore()

// Keep the plot on a fixed 2.5 units per micrometre so time never changes the scale.
const paths=[...$('Note').querySelectorAll('[data-points]')].map(g=>({g,points:JSON.parse(g.dataset.points)}))
function showTrack(){
 const active=$('Track').selectedIndex,frame=Number($('Frame').value)
 paths.forEach(({g,points},i)=>{
  const selected=i===active
  const d=points.slice(0,frame+1).map(([,x,y])=>[150+2.5*x,54-2.5*y])
  const [x,y]=d.at(-1),marker=g.querySelector('circle')
  g.classList.toggle('selected',selected)
  g.querySelector('path').setAttribute('d','M'+d.join(' '))
  marker.setAttribute('cx',x)
  marker.setAttribute('cy',y)
  marker.setAttribute('r',selected?3:1.7)
  if(selected){
   const [time,dx,dy]=points[frame]
   $('Time').textContent=time.toFixed(2)+' s'
   $('Frame').setAttribute('aria-valuetext',$('Time').textContent)
   $('Distance').textContent=Math.hypot(dx,dy).toFixed(2)+' µm'
   $('Inspect').href='/research/trajectories?track='+$('Track').value+'&stride=2&lag='+frame
   g.parentNode.append(g)
  }
 })
}
$('Track').onchange=$('Frame').oninput=showTrack
window.addEventListener('pageshow',showTrack)
showTrack()
