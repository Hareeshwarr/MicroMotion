import {citationGraph} from './scholar-core.js'
import {scholar,scholarPanel,checkSnapshot,stamp} from './scholar-ui.js'
import catalog from './research-catalog.json'
import seed from './world-seed.json'
import {cleanDOI,reference,indexRecords,graph} from './graph-core.js'
import {$,download,el,link,lookup} from './world-ui.js'
const records=indexRecords(seed,catalog),select=$('rgFocus'),scene=$('rgScene'),aside=$('rgInspect')
let current,model,picked=0
function options(){
 select.replaceChildren()
 for(const r of records.values())select.add(new Option((r.year||r.kind)+' · '+r.title,r.doi))
 if(current)select.value=current.doi
}
const legend=document.querySelector('#rg .rg-legend'),foot=document.querySelector('#rg .rg-foot')
const originalLegend=[...legend.children],originalFoot=foot.textContent
function focus(doi){
 current=records.get(doi);select.value=doi
 const mode=$('rgMode').value,map=mode==='citations'
 model=map?citationGraph(scholar,current,records):graph(current,records,catalog,mode)
 legend.toggleAttribute('data-map',map)
 if(map){
  const total=model.edges.length
  const label=!scholar.papers[doi]?'No matching paper in this snapshot':total?total+' library '+(total===1?'link':'links'):'No links to other papers in this library'
  legend.replaceChildren(el('span',label+' · Semantic Scholar · '+stamp()))
  foot.textContent='“Cites” lists references of the focus paper. “Cited by” lists papers that reference it. Only exact DOI matches in this library appear here. The paper counts cover the wider Semantic Scholar index.'
 }else{
  legend.replaceChildren(...originalLegend);foot.textContent=originalFoot
 }
 history.replaceState(null,'','?doi='+encodeURIComponent(doi)+(map?'&mode=citations':''))
 picked=0;draw()
}
function inspect(id){
 picked=id
 const n=model.nodes[id],doi=n.doi||current.doi
 for(const g of scene.querySelectorAll('g'))g.setAttribute('aria-pressed',String(+g.dataset.id===id))
 for(const path of scene.querySelectorAll('path'))path.classList.toggle('lit',+path.dataset.id===id)
 aside.replaceChildren(el('small',n.kind),el('h3',n.label),el('p',n.detail))
 if(id===0&&model.topics.length)aside.append(el('p','Topic matches · '+model.topics.join(', ')))
 if(n.doi&&id){
  const b=el('button','Focus this record →')
  b.onclick=()=>focus(n.doi);aside.append(b)
 }
 if(n.doi||n.kind==='Identifier')aside.append(link('Open DOI ↗','https://doi.org/'+doi))
 if(n.doi||n.kind==="Identifier")aside.append(link("Set up experiment →","/research/experiment?doi="+encodeURIComponent(doi)))
 if(n.location)aside.append(link('Locate on map →','/research/world?'+new URLSearchParams({doi,site:n.site})))
 if(n.url)aside.append(link('Software source ↗',n.url))
 if(n.route)aside.append(link('Open workspace →',n.route))
 if((n.doi||!id)&&records.get(doi)?.kind==='Paper')aside.append(scholarPanel(doi,model.mode!=='citations'))
 aside.scrollTop=0
}
function svg(tag,a,t){
 const e=document.createElementNS('http://www.w3.org/2000/svg',tag)
 for(const [k,v] of Object.entries(a))e.setAttribute(k,v)
 if(t)e.textContent=t
 return e
}
function draw(){
 const width=scene.parentElement.clientWidth||780,mobile=width<620,half=width/2
 const left=model.edges.filter(e=>e.type==='metadata'||e.relation==='Cited by'),right=model.edges.filter(e=>e.type==='suggestion'||e.relation==='Cites')
 const h=mobile?model.nodes.length*60+12:Math.max(5,left.length,right.length)*83
 const w=mobile?Math.max(110,width-42):Math.min(236,Math.floor(width*.28))
 const positions=[[mobile?10:half-w/2,mobile?6:h/2-26]]
 for(const [i,group] of [left,right].entries())group.forEach(({to},j)=>positions[to]=mobile?[32,to*60+6]:[i?width-w-12:12,(j+.5)*h/group.length-26])
 scene.replaceChildren();scene.setAttribute('viewBox',[0,0,width,h].join(' '))
 for(const {to,type} of model.edges){
  const [x,y]=positions[to],end=x<half?x+w:x,mid=(half+end)/2
  const d=mobile?'M18 56V'+(y+26)+'H32':'M'+half+' '+h/2+' C'+mid+' '+h/2+' '+mid+' '+(y+26)+' '+end+' '+(y+26)
  scene.append(svg('path',{d,'data-id':to,class:type==='suggestion'?'suggest':''}))
 }
 for(const {id,kind,label} of model.nodes){
  const [x,y]=positions[id],limit=Math.floor((w-26)/7.6)
  const short=label.length>limit?label.slice(0,limit-1)+'…':label
  const g=svg('g',{role:'button',tabindex:0,'data-id':id,'aria-label':kind.toUpperCase()+' '+short,'aria-description':label,transform:'translate('+x+' '+y+')',class:model.edges[id-1]?.type==='suggestion'?'suggest':''})
  g.append(svg('rect',{width:w,height:52,rx:7}),svg('text',{x:11,y:18,class:'rg-kind'},kind.toUpperCase()),' ',svg('text',{x:11,y:38},short))
  scene.append(g)
  for(const t of g.querySelectorAll('text'))if(t.getComputedTextLength&&t.getComputedTextLength()>w-19){t.setAttribute('textLength',w-19);t.setAttribute('lengthAdjust','spacingAndGlyphs')}
  g.onclick=()=>inspect(id)
  g.onkeydown=e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();inspect(id)}}
 }
 inspect(picked)
}
function result(r){
 const b=el('button')
 b.append(el('span',r.title),el('small',[r.year,r.doi,r.origin].filter(Boolean).join(' · ')))
 b.onclick=()=>{focus(r.doi);select.focus()}
 return b
}
function results(rows,note){
 $('rgStatus').textContent=note
 $('rgRecords').replaceChildren(...rows.map(result))
}
function merge(r){
 const old=records.get(r.doi)
 if(!old)records.set(r.doi,r)
 else if(r.abstract&&!old.abstract)records.set(r.doi,{...old,abstract:r.abstract})
 return records.get(r.doi)
}
async function search(q,initial=false){
 const doi=cleanDOI(q)
 if(doi&&records.has(doi)){focus(doi);results([current],'Found in library');return}
 const key=q.toLowerCase()
 const local=[...records.values()].filter(r=>r.kind==='Dataset'&&[r.title,r.catalog?.summary,r.catalog?.name,r.doi,...r.authors].join(' ').toLowerCase().includes(key))
 const cachedKey='mm.datasets.'+key
 if(!doi)try{
  const saved=JSON.parse(sessionStorage.getItem(cachedKey))
  if(saved?.records?.length){
   const rows=saved.records.map(r=>reference(r,'Dataset search')).filter(Boolean).map(merge)
   options();results(rows,'Cached DataCite results · '+saved.stamp.slice(0,10)+' · refreshing…')
  }
 }catch{}
 $('rgSubmit').disabled=true
 if(doi)results([],'Checking DOI registries…')
 else if(!$('rgStatus').textContent.endsWith('refreshing…'))results(local,'Local matches · checking DataCite…')
 const before=current
 try{
  const data=await lookup(doi?{doi}:{kind:'dataset',q})
  const rows=data.records.map(r=>reference(r,doi?data.provider:'Dataset search')).filter(Boolean).map(merge)
  options()
  if(!doi&&rows.length)try{sessionStorage.setItem(cachedKey,JSON.stringify(data))}catch{}
  results(rows.length?rows:local,data.provider+' · '+rows.length+' results'+(!rows.length&&local.length?' · showing local matches':''))
  if(doi&&rows.length&&before===current)focus(rows[0].doi)
  else focus(current.doi)
  if(doi&&!rows.length)throw Error()
 }catch{
  if(!doi&&$('rgStatus').textContent.endsWith('refreshing…'))$('rgStatus').textContent=$('rgStatus').textContent.replace('refreshing…','refresh unavailable')
  else results(local,'No online match available · '+local.length+' local datasets')
  if(initial){$('rgNotice').hidden=false;$('rgNotice').textContent='Could not retrieve that DOI. Showing the selected library record.'}
 }finally{$('rgSubmit').disabled=false}
}
$('rgForm').onsubmit=e=>{e.preventDefault();search($('rgQuery').value.trim())}
$('rgExport').onclick=()=>download('research-graph.json',JSON.stringify(model,null,2))
select.onchange=()=>focus(select.value)
$('rgMode').onchange=()=>focus(current.doi)
window.addEventListener('resize',draw)
options()
const doi=cleanDOI(new URLSearchParams(location.search).get('doi'))
if(new URLSearchParams(location.search).get('mode')==='citations')$('rgMode').value='citations'
focus(records.has(doi)?doi:'10.21227/tk3a-1g56')
results([...records.values()].filter(r=>r.kind==='Dataset'),'Bundled dataset references')
if(doi&&!records.has(doi))search(doi,true)

checkSnapshot(()=>{
 if(model.mode==='citations'){
  const prev=model.nodes[picked]?.doi
  focus(current.doi)
  const match=model.nodes.find(n=>n.doi===prev)
  if(match)inspect(match.id)
 }else inspect(picked)
})
