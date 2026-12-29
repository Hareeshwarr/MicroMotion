const $=id=>document.getElementById('hub'+id),query=$('Query'),type=$('Type')
const buttons=[...document.querySelectorAll('#hub [data-kind]')]
const groups=[...document.querySelectorAll('.hub-group')]
const normalize=s=>s.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^\p{L}\d]+/gu,' ').trim()
const index=[...document.querySelectorAll('#hub .item,.hub-paper')].map(el=>{
 const group=el.closest('[data-group]')
 const kind=group.dataset.group
 const text=normalize([el.dataset.key||'',...[...el.firstElementChild.children].map(c=>c.textContent),...[...el.children].map(c=>c.textContent),kind==='paper'?'paper':group.querySelector('h2').textContent].join(' '))
 return {el,kind,text}
})
let limit=8,showAll=false
function render(){
 const terms=normalize(query.value).split(' ')
 let records=0,tools=0
 for(const {el,kind,text} of index){
  const hit=(!type.value||type.value===kind)&&terms.every(t=>text.includes(t))
  if(hit)kind==='paper'?records++:tools++
  el.hidden=!hit||(kind==='paper'?records>limit:(!showAll&&tools>7))
 }
 for(const g of groups)g.hidden=!g.querySelector('.item:not([hidden])')
 for(const b of buttons)b.setAttribute('aria-pressed',String(b.dataset.kind===type.value))
 $('Tools').hidden=showAll||tools<=7
 $('Papers').hidden=!records
 $('More').hidden=records<=limit
 $('Empty').hidden=!!(records+tools)
 $('Count').textContent=tools+' tool'+(tools===1?'':'s')+' · '+records+' paper'+(records===1?'':'s')+' in offline index'
 $('Clear').hidden=!query.value&&!type.value
}
function restore(){
 const u=new URL(location.href)
 query.value=u.searchParams.get('q')||''
 const key=u.searchParams.get('collection')
 type.value=buttons.some(b=>b.dataset.kind===key)?key:''
 showAll=!!(type.value||query.value);limit=showAll?8:3;render()
}
function filter(){
 const u=new URL(location.href)
 for(const [k,v] of [['q',query.value],['collection',type.value]])v?u.searchParams.set(k,v):u.searchParams.delete(k)
 history.replaceState(history.state,'',u)
 showAll=!!(type.value||query.value);limit=showAll?8:3;render()
}
for(const b of buttons)b.onclick=()=>{type.value=b.dataset.kind;filter();$('Count').scrollIntoView({block:'nearest'})}
query.oninput=type.onchange=filter
$('Clear').onclick=()=>{type.value=query.value='';filter();query.focus()}
$('Tools').onclick=()=>{
 showAll=true;render()
 document.querySelectorAll('.hub-group .item:not([hidden])')[7]?.focus()
}
$('More').onclick=()=>{
 const previous=document.querySelectorAll('.hub-paper:not([hidden])').length
 limit+=8;render();document.querySelectorAll('.hub-paper:not([hidden])')[previous]?.firstElementChild.focus()
}
window.addEventListener('pageshow',restore)
restore()
