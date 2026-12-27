import {layouts,defaultConfig,within} from './arena-config.js'
import {paint} from './swarm-canvas.js'
const $=id=>document.getElementById(id)
const flows=[-20,-10,0,12,20],labels=['Direct','Guided','Learned']
const fmt=n=>Number(n.toFixed(2))
const seq=Array.from({length:8},(_,i)=>8388+i*9941)
const metricNames=['Arrived · %','Contact · %','Time · s']
export function parseResults(csv){
 const rows=csv.trim().split(/\r?\n/).slice(1).map(line=>{
  const [course,flow,seed,label,hits,contacts,time]=line.split(',')
  return {layout:layouts.findIndex(([n])=>course===n),flow:+flow,seed:+seed,label,hits:+hits,contacts:+contacts,time:+time}
 })
 const seen=new Set()
 for(const row of rows){
  const {layout,flow,seed,label,hits,contacts,time}=row
  if(layout<0||!flows.includes(flow)||!seq.includes(seed)||!labels.includes(label)||![hits,contacts].every(x=>x>=0&&x<=72&&Number.isInteger(x))||!(time>=0&&time<=20.001))throw Error('Invalid reference result.')
  seen.add([layout,flow,seed,label].join())
 }
 if(seen.size!==480||rows.length!==480)throw Error('Incomplete reference set.')
 return rows
}
export function groupMetrics(rows){
 return labels.map(label=>{
  const a=rows.filter(r=>r.label===label)
  const avg=k=>a.reduce((s,r)=>s+r[k],0)/a.length
  return [100*avg('hits')/72,100*avg('contacts')/72,avg('time')]
 })
}
export function studyPage({root,q,link,download}){
 let rows,csv,metric=[0,1,2].includes(+q.get('score'))&&q.has('score')?+q.get('score'):2
 let layout=Math.trunc(within(q.get('course'),0,3,0)),flow=q.has('current')&&flows.includes(+q.get('current'))?+q.get('current'):12
 let compare=q.get('test')==='learned'?'learned':'guided'
 const data=()=>({...defaultConfig(),obs:layouts[layout][1],flow,controller:compare,trainingSeed:8388})
 const opts=(list,idx)=>list.map((s,i)=>`<option value="${i}" ${i===idx?'selected':''}>${s}</option>`).join('')
 root.innerHTML=`<div class="grid15 study15"><div class="left15">
 <section class="panel12"><div class="line12"><h2>Controller comparison</h2><select id="score15" aria-label="Metric">${opts(metricNames,metric)}</select></div>
 <p>Mean across eight seeds. Select a layout or flow speed to inspect its runs.</p>
 <div id="matrix15">Loading study…</div>
 <div id="studyKey15"><span>Direct</span><span>Flow guide</span><span>Learned</span></div>
 <p id="finding15" aria-live="polite"></p></section>
 <section class="panel12"><div class="line12"><h2>Reproduce a trial</h2><select id="test15" aria-label="Against direct"><option value="guided">Direct vs flow guide</option><option value="learned">Direct vs learned</option></select></div>
 <p id="studyHint15"></p><div id="pairs15"></div></section></div>
 <div class="right15"><section class="panel12"><h2>Selected condition</h2>
 <label class="control15">Layout<select id="course15">${opts(layouts.map(z=>z[0]),layout)}</select></label>
 <label class="control15">Flow<select id="current15">${opts(flows.map(z=>z+' µm/s'),flows.indexOf(flow))}</select></label>
 <canvas id="sample15" width="600" height="270" aria-label="Obstacle layout"></canvas>
 <div id="numbers15"></div>
 <div class="tools15"><a class="button primary" id="openStudy15">Run in arena</a><button id="downloadStudy15" disabled>All runs · CSV</button></div></section>
 <details open class="model12"><summary>Study design</summary>
 <p>480 simulated runs. Each condition compares three controllers on the same eight seeds, with 72 point agents per group. Agents in a group interact. Each seed counts as one repeat.</p>
 <p>Speed 45 µm/s, diffusivity 0.6 µm²/s, cohesion 0.35 and heading noise 0.25. The learned controller trains for 1,800 episodes per condition with seed 8388. The policy is fixed across evaluation seeds.</p>
 <p>Contact counts agents touching a barrier at least once. Time assigns 20 seconds to agents that miss the target. Low contact alone can reflect a stalled swarm. Use the arrival rate alongside time.</p>
 <p>These reference values come from the same solver as the arena. They do not establish physical performance.</p></details></div></div>`
 const repaint=()=>{if(root.isConnected)paint($('sample15'),data(),null,[],0,{flow:false,light:document.documentElement.dataset.theme==='light'})}
 const ro=new ResizeObserver(repaint);ro.observe($('sample15'))
 const mo=typeof MutationObserver==='function'?new MutationObserver(repaint):null
 mo?.observe(document.documentElement,{attributeFilter:['data-theme']})
 function show(){
  if(!rows||!root.isConnected)return
  $('current15').value=flows.indexOf(flow);$('course15').value=layout;$('test15').value=compare
  const selected=rows.filter(z=>z.layout===layout&&z.flow===flow),means=groupMetrics(selected)
  const max=metric===2?20:100
  const bars=(g,k)=>`<div class="triple15">${g.map((row,j)=>`<i style="width:${100*row[k]/max}%" title="${labels[j]} · ${fmt(row[k])}"></i>`).join('')}</div>`
  $('matrix15').innerHTML='<span>µm/s</span>'+flows.map(f=>`<button data-flow="${f}" aria-pressed="${f===flow}">${f}</button>`).join('')+layouts.map(([name],j)=>`<button data-layout="${j}" aria-pressed="${j===layout}">${name}</button>`+flows.map(f=>{
   const g=groupMetrics(rows.filter(z=>z.layout===j&&z.flow===f))
   return `<button data-at="${j},${f}" aria-pressed="${j===layout&&flow===f}" aria-label="${name}, ${f} micrometres per second. ${metricNames[metric]}: ${g.map((r,i)=>labels[i]+' '+fmt(r[metric])).join(', ')}">${bars(g,metric)}</button>`
  }).join('')).join('')
  const line=(label,items)=>`<div><span>${label}</span>${items.map(x=>`<span>${x}</span>`).join('')}</div>`
  $('numbers15').innerHTML=line('Method',['Arrive %','Touch %','Time s'])+means.map((a,j)=>line(labels[j],a.map(fmt))).join('')
  $('finding15').textContent=layouts[layout][0]+' at '+flow+' µm/s. '+labels.map((s,i)=>s+' '+fmt(means[i][metric])+(metric===2?' s':'%')).join(' · ')+'.'
  $('studyHint15').textContent=layouts[layout][0]+' · '+flow+' µm/s. Counts show arrivals out of 72, in controller order.'
  $('pairs15').innerHTML=seq.map(seed=>{
   const find=label=>selected.find(s=>s.seed===seed&&s.label===label)
   return `<a href="${link('arena',{...data(),seed},{cursor:120})}"><span>Seed ${seed}</span><span>${find('Direct').hits} vs ${find(compare==='guided'?'Guided':'Learned').hits}</span><span>Replay</span></a>`
  }).join('')
  $('openStudy15').href=link('arena',data())
  history.replaceState({},'','/swarm-study?'+new URLSearchParams({course:layout,current:flow,score:metric,test:compare}))
  repaint()
 }
 $('matrix15').onclick=e=>{
  const b=e.target.closest('button');if(!b)return
  if(b.dataset.at)[layout,flow]=b.dataset.at.split(',').map(Number)
  if(b.dataset.flow!=null)flow=+b.dataset.flow
  if(b.dataset.layout!=null)layout=+b.dataset.layout
  show()
 }
 $('score15').onchange=e=>{metric=+e.target.value;show()}
 $('test15').onchange=e=>{compare=e.target.value;show()}
 $('course15').onchange=e=>{layout=+e.target.value;show()}
 $('current15').onchange=e=>{flow=flows[+e.target.value];show()}
 fetch('/swarm-results.csv').then(res=>res.text()).then(text=>{
  if(!root.isConnected)return
  csv=text;rows=parseResults(csv)
  $('downloadStudy15').disabled=false;$('downloadStudy15').onclick=()=>download('swarm-results.csv',csv,'text/csv')
  show()
 }).catch(()=>{if(root.isConnected)$('matrix15').textContent='Results unavailable. Reload to retry.'})
 return ()=>{ro.disconnect();mo?.disconnect()}
}
