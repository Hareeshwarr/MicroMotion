import seed from './world-seed.json'
import {$,el,link,lookup} from './world-ui.js'
function row(r){
 const box=el('div',null,'wr-record')
 box.append(el('small',[r.year,r.topic,r.authors.slice(0,2).join(', ')+(r.authors.length>2?' et al.':'')].filter(Boolean).join(' · ')),link(r.title+' ↗','https://doi.org/'+r.doi))
 const route=link('Explore connections →','/research/graph?doi='+encodeURIComponent(r.doi));route.className='wFollow';box.append(route)
 return box
}
const query=new URLSearchParams(location.search)
const requested=seed.find(r=>r.doi===query.get('doi')&&(!query.get('site')||r.name===query.get('site')))
let active=requested?.name||seed[0].name
function profile(name,preferred=''){
 active=name
 $('wPlace').value=name
 const records=selected().filter(r=>r.name===name).sort((a,b)=>Number(b.doi===preferred)-Number(a.doi===preferred)||b.year-a.year)
 const r=records[0]
 $('wInfo').replaceChildren(el('small',r.city+' · '+r.country),el('h2',r.name),...records.map(row))
 for(const b of document.querySelectorAll('.wr-pin'))b.setAttribute('aria-pressed',String(b.title===name))
 history.replaceState(null,'','?'+new URLSearchParams({doi:r.doi,site:name,topic:$('wTopic').value}))
 $('wInfo').scrollTop=0
}
function selected(){return seed.filter(r=>$('wTopic').value==='All'||r.topic===$('wTopic').value)}
function map(preferred){
 const rows=selected(),sites=new Map(rows.map(r=>[r.name,r]))
 $('wCount').textContent=sites.size+' institutions · '+new Set(rows.map(r=>r.doi)).size+' papers'
 $('wPlace').replaceChildren()
 $('wChart').replaceChildren($('wLand'))
 for(const [name,r] of [...sites].sort(([a],[b])=>a.localeCompare(b))){
  const b=el('button',null,'wr-pin')
  b.title=name;b.setAttribute('aria-label',name)
  b.style.left=(540+r.lon*3)/10.8+'%';b.style.top=(255-r.lat*3)/5.1+'%'
  b.onclick=()=>profile(name)
  $('wChart').append(b);$('wPlace').add(new Option(name,name))
 }
 profile(sites.has(active)?active:rows[0].name,preferred)
}
let generation=0,timer
function show(data){
 const {counts,records,stamp,query}=data
 const max=Math.max(1,...counts.map(c=>c.count||0))
 $('wBars').replaceChildren(...counts.map(({year,count})=>{
  const d=el('div',count??'—'),bar=el('i')
  bar.style.height=(count||0)/max*102+'px'
  d.append(bar,el('span',year));return d
 }))
 $('wResults').replaceChildren(...records.map(row))
 $('wQuery').textContent=query
 $('wNote').textContent='Europe PMC · '+stamp.slice(0,16).replace('T',' ')+' UTC · '+records.length+' recent unique DOIs'+(counts.some(c=>c.count===null)?' · Some counts unavailable':'')
}
function params(){return {topic:$('wTopic').value,q:$('wTerm').value.trim()}}
function reset(){
 generation++
 for(const id of ['wBars','wResults','wQuery'])$(id).replaceChildren()
 $('wNote').textContent='Refresh to count worldwide matches in Europe PMC.'
 try{const cached=JSON.parse(localStorage.getItem('mm.world.2'));if(cached?.key===JSON.stringify(params())){show(cached);$('wNote').append(' · Cached')}}catch{}
}
async function refresh(){
 const p=params(),g=++generation
 $('wNote').textContent='Checking Europe PMC…'
 const [a,b]=await Promise.allSettled([lookup(p),lookup({...p,kind:'trend'})])
 if(g!==generation)return
 if(!a.value&&!b.value?.counts.some(c=>c.count!=null)){reset();$('wNote').append(' · Index unavailable');return}
 const data={...b.value,...a.value,counts:b.value?.counts||[],records:a.value?.records||[],key:JSON.stringify(p)}
 show(data)
 if(!a.value||!b.value)$('wNote').append(' · Partial results')
 else try{localStorage.setItem('mm.world.2',JSON.stringify(data))}catch{}
}
if([...$('wTopic').options].some(x=>x.value===query.get('topic')))$('wTopic').value=query.get('topic')
$('wTopic').onchange=()=>{map();reset()}
$('wPlace').onchange=e=>profile(e.target.value)
$('wTerm').oninput=reset
$('wSearch').onsubmit=e=>{e.preventDefault();refresh()}
$('wAuto').onchange=e=>{clearInterval(timer);if(e.target.checked){refresh();timer=setInterval(()=>{if(!document.hidden)refresh()},900000)}}
map(requested?.doi);reset()
