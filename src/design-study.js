import {robots} from './library.js'
import data from '../public/design-study.csv'
import {parameters,query} from './loop-audit.js'
const text=x=>(x>0?'+':'')+x.toFixed(2)
const pct=x=>(100*x).toFixed(1)+'%'
export function readBatch(raw){
 const lines=raw.trim().split(/\r?\n/).slice(1)
 if(!lines.length||lines.length>2400)throw Error('Choose a summary CSV with up to 2,400 runs.')
 const grouped=new Map()
 lines.forEach((line,i)=>{
  const cols=line.split(',')
  const fail=()=>{throw Error('Invalid batch summary on row '+(i+2)+'. Export again from batch.mjs.')}
  if(cols.length!==15||cols.slice(1,14).some(x=>!x.trim()||!Number.isFinite(+x)))fail()
  const r=robots.find(x=>x.id===cols[0]),[output,seed,rounds,count,evals,b,h,n,delta,lo,hi]=cols.slice(1,14).map(Number)
  const s=parameters(new URLSearchParams(cols[14].split('?')[1]))
  if(!r||s.robot!==r.id||output!==s.output||s.seed!==seed||s.rounds!==rounds||s.restarts!==count||n!==4096||!Number.isInteger(b)||!Number.isInteger(h)||Math.min(h,b)<0||Math.max(h,b)>n||Math.abs(100*(h-b)/n-delta)>1e-6||lo>delta||hi<delta||lo< -101||hi>101||!Number.isSafeInteger(evals)||evals<1)fail()
  const key=new URLSearchParams(query({...s,seed:0})).toString()
  if(!grouped.has(key))grouped.set(key,{r,output,rows:[],s})
  const group=grouped.get(key)
  if(group.rows.some(row=>row.seed===seed))fail()
  group.rows.push({seed,evals,delta,lo,hi,b:b/n,h:h/n,link:'/loop?'+new URLSearchParams(query(s))})
 })
 return [...grouped.values()].map(g=>{
  const values=g.rows.map(d=>d.delta).sort((x,y)=>x-y)
  return {...g,median:(values[Math.floor(values.length/2)]+values[Math.floor((values.length-1)/2)])/2,low:values[0],high:values.at(-1)}
 }).sort((a,b)=>b.median-a.median)
}
const $=id=>document.getElementById('batch'+id)
export function designStudyPage({root,download}){
 let current=readBatch(data),local=false,dead=false
 root.innerHTML=`<div class="catalog12 studio14 ld18"><div class="title12"><h1>Design benchmark</h1>
 <div class="actions12"><a class="button" href="/loop">Automated design</a><button id="batchcsv">Reference CSV</button><button id="batchload">Import batch</button><input type="file" accept=".csv" hidden id="batchfile"></div></div>
 <p role="status" id="batchdesc"></p>
 <div class="ld-layout"><div class="panel12">
 <div class="ld-top"><h2>Yield change</h2><select aria-label="Filter studies" id="batchfilter"><option value="all">All objectives</option><option value="stable">Every run improved</option><option value="adverse">Any regression</option></select></div>
 <p>Median change in percentage points. Each mark represents one seed on a symmetric log scale.</p>
 <div id="batchgroups"></div></div>
 <div class="ld-side"><section class="panel12" id="batchdetail"></section>
 <details class="model12"><summary>Study protocol</summary><p>The reference study uses each model’s starting response as the target with a ±10% band. Five seeds each start three 16-round searches at ±5% input variation. Each search contributes a finalist. Screening precedes a paired audit on 4,096 fresh draws.</p><p>Each seed may select a different design. A change below zero means fewer trials passed. Intervals cover simulation sampling error per comparison, without multiple-testing adjustment. The controls and model limits affect which gains are possible.</p>
 <p>Open any seed to recompute it. Import a summary CSV from the offline batch runner to inspect another study. The file stays in this tab.</p></details></div></div></div>`
 function select(i){
  const {r,output,rows,s}=current[i]
  const part=r.parts[output]
  for(const btn of $('groups').querySelectorAll('button'))btn.setAttribute('aria-pressed',String(+btn.dataset.i===i))
  $('detail').innerHTML=`<h2>${r.name}</h2><p>${part.out} · ${s.target} ± ${s.band} ${part.unit}</p>
  <p>${s.rounds} rounds · ${s.restarts} searches · ±${s.spread}% variation</p>
  <div class="ld-result"><span>Seed</span><output>Before</output><output>After</output></div>
  ${rows.map(x=>`<a href="${x.link}" class="batch-run" aria-label="Recompute seed ${x.seed}"><div class="ld-result"><span>${x.seed}</span><output>${pct(x.b)}</output><output>${pct(x.h)}</output></div><span>Δ ${text(x.delta)} pp · 95% interval [${text(x.lo)}, ${text(x.hi)}]</span></a>`).join('')}`
 }
 function show(){
  const runs=current.flatMap(g=>g.rows)
  $('desc').textContent=(local?'Imported results':'Reference simulations')+' · '+runs.length+' runs · '+runs.reduce((a,b)=>a+b.evals,0).toLocaleString('en-GB')+' candidate evaluations · '+runs.filter(x=>x.delta<0).length+' runs below baseline'
  const list=current.filter(g=>$('filter').value==='all'||($('filter').value==='stable'?g.low>0:g.low<0))
  const width=Math.log1p(Math.max(1,...runs.map(d=>Math.abs(d.delta)))*10)
  const pos=x=>50+Math.sign(x)*46*Math.log1p(10*Math.abs(x))/width
  $('groups').innerHTML=list.map(g=>`<button class="batch-group" data-i="${current.indexOf(g)}"><span>${g.r.name}<small>${g.r.parts[g.output].out}</small></span><span class="batch-track"><i style="left:${pos(g.low)}%;width:${pos(g.high)-pos(g.low)}%"></i>${g.rows.map(x=>`<b style="left:${pos(x.delta)}%"></b>`).join('')}</span><output>${text(g.median)}</output></button>`).join('')||'<p>No matching objectives.</p>'
  if(list.length)select(current.indexOf(list[0]));else $('detail').textContent='Change the objective filter.'
 }
 $('groups').onclick=e=>{const btn=e.target.closest('button');if(btn){select(+btn.dataset.i);if(innerWidth<821)$('detail').scrollIntoView({block:'start'})}}
 $('filter').onchange=show
 $('csv').onclick=()=>download('design-study.csv',data,'text/csv')
 $('load').onclick=()=>{if(!local)return $('file').click();current=readBatch(data);local=false;$('load').textContent='Import batch';$('filter').value='all';show()}
 $('file').onchange=async e=>{
  const f=e.target.files[0];e.target.value=''
  if(!f)return
  try{
   if(f.size>2e6)throw Error('Use a summary under 2 MB.')
   const value=await f.text();if(dead)return
   current=readBatch(value);local=true;$('load').textContent='Restore reference';$('filter').value='all';show()
  }catch(e){if(!dead)$('desc').textContent=e.message}
 }
 show()
 return ()=>{dead=true}
}
