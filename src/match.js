import {robots,initialValues} from './library.js'
import {profiles,fromDesign} from './arena-config.js'
import {pack,levels} from './engineering.js'

// Only outputs with forward speed units are comparable. In particular,
// exclude the passive tracer, whose output is a diffusion coefficient.
const variable={
 helix:[0,1],roller:[0,4],acoustic:[0,1],light:[0,1],
 janus:[1,2],chain:[0,1],electric:[0,1],biohybrid:[1,2]
}
const active=robots.filter(r=>Object.hasOwn(variable,r.id))
const trials=1024,screen=96
const controls=[
 ['target','Target · µm/s',1e-10,1e9,32],
 ['band','Band ± µm/s',1e-10,1e9,3],
 ['spread','Inputs ± %',0,50,5],
 ['viscosity','Viscosity · mPa·s',.5,10,2.5],
 ['seed','Seed',1,4294967295,8388]
]
const valid=(x,a,b)=>x!==null&&String(x).trim()!==''&&Number.isFinite(+x)&&+x>=a&&+x<=b
export const readMatch=q=>Object.fromEntries(controls.map(([key,,a,b,d])=>{
 const x=q.get(key)
 return [key,valid(x,a,b)&&(key!=='seed'||Number.isInteger(+x))?+x:d]
}))
function uniform(seed,count){
 let s=seed>>>0
 function draw(){
  s=(s+0x6D2B79F5)>>>0
  let a=Math.imul(s^(s>>>15),s|1)
  a^=a+Math.imul(a^(a>>>7),a|61)
  return ((a^(a>>>14))>>>0)/4294967296
 }
 return Array.from({length:count},()=>Array.from({length:5},draw))
}
// Draw directly inside each intersected interval to avoid probability
// accumulating at parameter limits. Bead count is the only integer input.
export function vary(r,v,spread,u){
 return v.map((z,i)=>{
  const d=Math.abs(z)*spread/100,lo=Math.max(r.inputs[i][2],z-d),hi=Math.min(r.inputs[i][3],z+d)
  const value=lo+u[i]*(hi-lo)
  return r.id==='chain'&&i===2?Math.round(value):value
 })
}
const rank=(a,b)=>b.hits-a.hits||a.rmse-b.rmse||a.change-b.change
function compareOne(r,{target,band,spread,viscosity,seed}){
 const [a,b]=variable[r.id],output=profiles[r.id],v=initialValues(r)
 const viscosityIndex=r.inputs.findIndex(f=>f[0]==='Viscosity')
 if(viscosityIndex>=0)v[viscosityIndex]=viscosity
 const response=x=>r.solve(x)[output]
 const candidates=[v.slice()]
 const first=levels(r.inputs[a],1000),second=levels(r.inputs[b],32)
 // Across the second control, preserve distinct ways to achieve the same speed.
 // For a non-monotone drive (step-out), retain a nearest point on either side.
 for(const y of second){
  const w=v.slice()
  w[b]=y
  let best=[Infinity,Infinity],points=[]
  for(const x of first){
   w[a]=x
   const outputs=r.solve(w),error=Math.abs(outputs[output]-target)
   const branch=Number((r.id==='helix'||r.id==='roller')&&x>outputs[1])
   if(error<best[branch]){best[branch]=error;points[branch]=w.slice()}
  }
  candidates.push(...points.filter(Boolean))
 }
 const train=uniform(seed,screen)
 const test=uniform(seed^0x428a2f98,trials)
 const score=(values,draws)=>{
  let hits=0,sum=0
  const samples=draws.map(u=>{
   const speed=response(vary(r,values,spread,u)),err=speed-target
   hits+=Number(speed>=target-band&&speed<=target+band)
   sum+=err*err
   return speed
  })
  return {hits,rmse:Math.sqrt(sum/draws.length),samples}
 }
 const shortlist=candidates.map(values=>{
  const change=[a,b].reduce((s,i)=>s+((values[i]-v[i])/(r.inputs[i][3]-r.inputs[i][2]))**2,0)
  return {values,change,...score(values,train)}
 }).sort(rank)
 const {values,hits,rmse,change}=shortlist[0]
 const held=score(values,test)
 held.samples.sort((x,y)=>x-y)
 const q=p=>held.samples[Math.ceil(p*trials)-1]
 return {r,output,values,hits,rmse,change,nominal:response(values),held,lo:q(.05),median:q(.5),hi:q(.95),free:[a,b],count:first.length*second.length}
}
export function matchRobots(s){
 if(!controls.every(([k,,a,b])=>typeof s[k]==='number'&&valid(s[k],a,b))||!Number.isInteger(s.seed))throw Error('Check the search limits.')
 // Display order is fixed on the screen set. Test samples never decide the rank.
 return active.map(r=>compareOne(r,s)).sort(rank)
}
export function matchLinks(item,s){
 const {r,values,output}=item,design={robot:r.id,...pack(values)}
 const {target,band,spread,seed}=s
 return {
  builder:'/builder?'+new URLSearchParams(design),
  tolerances:'/tolerances?'+new URLSearchParams({...design,output,target,band,spread,seed:(seed^0x70E1384B)>>>0}),
  arena:item.nominal>0&&item.nominal<=180?fromDesign(r,values):null
 }
}
export function matchTable(rows,s){
 const fields=Array.from({length:5},(_,i)=>['name_'+i,'value_'+i,'unit_'+i]).flat()
 return [['robot','rank','target_um_s','band_um_s','variation_pct','viscosity_mPa_s','seed','output_index','search_input_a','search_input_b','nominal_um_s','screen_hits','screen_n','test_hits','test_n','test_rmse_um_s','test_p05_um_s','test_median_um_s','test_p95_um_s',...fields],
 ...rows.map(({r,output,values,free,nominal,hits,held,lo,median,hi},i)=>[r.id,i+1,s.target,s.band,s.spread,s.viscosity,s.seed,output,...free,nominal,hits,screen,held.hits,trials,held.rmse,lo,median,hi,
 ...Array.from({length:5},(_,j)=>r.inputs[j]?[r.inputs[j][0],values[j],r.inputs[j][1]]:['','','']).flat()])]
}

// Reconstruct the independent draw sequence in acquisition order for audit.
export function auditTable(x,s){
 const {r,output,values}=x
 return [['draw','robot',...r.inputs.map(([label,unit])=>label+(unit?' ('+unit+')':'')),'speed_um_s','target_um_s','band_um_s','in_band'],
 ...uniform(s.seed^0x428a2f98,trials).map((u,i)=>{
  const sample=vary(r,values,s.spread,u)
  const speed=r.solve(sample)[output]
  return [i+1,r.id,...sample,speed,s.target,s.band,+(speed>=s.target-s.band&&speed<=s.target+s.band)]
 })]
}

const $=id=>document.getElementById(id)
const n=x=>String(+x.toPrecision(4))
const rate=x=>(100*x/trials).toFixed(1)+'%'
const pct=x=>100*Math.min(1,Math.max(0,x))+'%'
function intervals(rows,s){
 const lower=s.target-s.band,upper=s.target+s.band
 const lo=Math.min(lower,...rows.map(x=>x.lo)),hi=Math.max(upper,...rows.map(x=>x.hi))
 const gap=(hi-lo)*.05
 const pos=z=>pct((z-lo+gap)/(hi-lo+gap*2))
 const span=(a,b)=>'left:'+pos(a)+';width:'+pct((b-a)/(hi-lo+gap*2))
 return '<div class="m-head"><span>Design</span><span>5th–95th · µm/s</span><span>Median</span><span>In band</span></div>'+
 rows.map(x=>`<button type="button" data-match="${x.r.id}" aria-controls="m-detail">
  <span>${x.r.name}</span>
  <span class="m-range" aria-label="5th to 95th percentile, ${n(x.lo)} to ${n(x.hi)} µm/s" role="img">
   <i class="m-band" style="${span(lower,upper)}"></i><i class="m-target" style="left:${pos(s.target)}"></i>
   <i class="m-whisker" style="${span(x.lo,x.hi)}"></i><i class="m-dot" style="left:${pos(x.median)}"></i>
  </span>
  <span>${n(x.median)}</span><span>${rate(x.held.hits)}</span>
 </button>`).join('')
}
function detail(x,s){
 const {r,values,nominal,free,held}=x,links=matchLinks(x,s)
 return `<h2>${r.name}</h2>
 <div class="visual"><img width="840" height="456" src="/models/${r.id}.webp" alt=""></div>
 <div class="line12">Nominal speed <output>${n(nominal)} µm/s</output></div>
 <div class="line12">Held out <output>${held.hits} / ${trials} in band</output></div>
 <div class="line12">5th–95th <output>${n(x.lo)}–${n(x.hi)} µm/s</output></div>
 <h3>Selected inputs</h3>
 ${free.map(i=>`<div class="read14"><span>${r.inputs[i][0]}</span><output>${n(values[i])} ${r.inputs[i][1]}</output></div>`).join('')}
 <div class="tools15"><a class="button primary" href="${links.tolerances}">Test tolerances</a><a href="${links.builder}">Builder</a>${links.arena?'<a href="'+links.arena+'">Arena</a>':''}</div>
 <details class="model12"><summary>Fixed inputs and assumptions</summary>
 ${r.inputs.map(([label,unit],i)=>free.includes(i)?'':`<div class="read14"><span>${label}</span><output>${n(values[i])} ${unit}</output></div>`).join('')}
 <p>${r.model}</p><p>Speed RMSE against the target is ${n(held.rmse)} µm/s on held-out draws.</p><button id="m-audit">Export test draws</button></details>`
}
export function matchPage({root,download,save}){
 const q=new URLSearchParams(location.search)
 let s=readMatch(q),selected=q.get('robot'),rows
 const source=valid(q.get('track'),0,19)&&Number.isInteger(+q.get('track'))&&[1,2,5,10,15,25,50].includes(+q.get('lag'))?{track:+q.get('track'),lag:+q.get('lag')}:{}
 const settings=()=>({...s,...source,robot:selected})
 root.innerHTML=`<div class="catalog12 studio14 lab15 match17">
 <div class="title12"><h1>Speed matching</h1><div class="actions12"><button id="m-export">Export CSV</button><button id="m-save">Save comparison</button></div></div>
 <form id="m-search">
 ${controls.map(([key,label,a,b])=>`<label>${label}<input required value="${s[key]}" type="number" min="${a}" max="${b}" step="${key==='seed'?'1':'any'}" name="${key}"></label>`).join('')}
 <button class="primary" type="submit">Compare</button></form>
 <p role="status" id="m-pending" hidden>Inputs changed. Select Compare to update results.</p>
 <div class="grid15"><div class="left15">
 <section class="panel12"><div class="line12"><h2>Simulated speeds</h2><output id="m-band"></output></div>
 <div id="m-list"></div>
 <p>Shading marks the target band. Dots show medians across 1,024 fresh draws per design. Rows follow the initial screening order.</p>
 ${source.lag?'<p><a href="/trajectory-fit?'+new URLSearchParams(source)+'">Linked track</a> · Measured drift serves only as a speed reference.</p>':''}
 </section>
 <details class="model12"><summary>Search method and limits</summary>
 <p id="m-count"></p>
 <p>The search varies two nominal inputs per robot. It checks every grid point of the first input at up to 33 levels of the second. Each level keeps the closest nominal speed per branch, separating drives above and below step-out. The default design at the selected viscosity is also eligible.</p>
 <p>For each candidate, 96 matched draws vary every input independently and uniformly within the chosen percentage, truncated to its model bounds. Bead count rounds to a whole number. The search maximises in-band count, then minimises speed RMSE and normalised design change. Each winner is checked on 1,024 new draws from a separate seed. These are simulated frequencies under assumed tolerances.</p>
 <p>The comparison uses signed forward speed. Decaying drives are evaluated at 5 s nominally. Mobility-based models can be insensitive to viscosity. Equal speeds do not imply equivalent power, control, medium compatibility or propulsion mechanisms. Designs require independent bench checks.</p></details>
 </div><div class="right15"><section class="panel12" id="m-detail" aria-live="polite"></section></div></div></div>`
 const form=$('m-search')
 function choose(id){
  const x=rows.find(x=>x.r.id===id)||rows[0]
  selected=x.r.id
  $('m-detail').innerHTML=detail(x,s)
  $('m-audit').onclick=()=>download(x.r.id+'-test-draws.csv',auditTable(x,s).map(row=>row.join(',')).join('\n'),'text/csv')
  for(const button of $('m-list').querySelectorAll('button'))button.setAttribute('aria-pressed',String(button.dataset.match===selected))
  history.replaceState({},'','/match?'+new URLSearchParams(settings()))
 }
 function render(){
  rows=matchRobots(s)
  $('m-list').innerHTML=intervals(rows,s)
  $('m-band').textContent=n(s.target)+' ± '+n(s.band)+' µm/s'
  $('m-count').textContent=rows.reduce((t,x)=>t+x.count,0).toLocaleString('en-US')+' nominal grid points across '+rows.length+' active models.'
  $('m-pending').hidden=true
  choose(selected)
 }
 $('m-list').onclick=e=>{
  const btn=e.target.closest('button')
  if(btn){
   choose(btn.dataset.match)
   if(window.matchMedia?.('(max-width:940px)').matches)$('m-detail').scrollIntoView({block:'nearest'})
  }
 }
 form.oninput=()=>{$('m-pending').hidden=false}
 form.onsubmit=e=>{
  e.preventDefault()
  s=readMatch(new URLSearchParams([...form.querySelectorAll('input')].map(input=>[input.name,input.value])))
  selected=null
  render()
 }
 $('m-export').onclick=()=>download('speed-comparison.csv',matchTable(rows,s).map(row=>row.join(',')).join('\n'),'text/csv')
 $('m-save').onclick=()=>save('snapshot','Speed matching · '+n(s.target)+' µm/s',{module:'DesignBench',state:{
  settings:{lab:'match',...settings()},source:'Eight active models · simulated',scope:'Preliminary speed comparison under uniform input variation.',
  results:rows.map(x=>({robot:x.r.id,hits:x.held.hits,draws:trials})),table:matchTable(rows,s)
 }})
 render()
}
