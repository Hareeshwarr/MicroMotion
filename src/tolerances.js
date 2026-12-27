import {study,spec,encode,robotFor,sizes,pass} from './tolerance-core.js'
import {robots} from './library.js'
import {pack} from './engineering.js'
const $=id=>document.getElementById(id)
const N=x=>String(+x.toPrecision(4))
const pct=x=>(x*100).toFixed(1)+'%'
const opt=(v,t,k)=>'<option value="'+v+'" '+(k===v?'selected':'')+'>'+t+'</option>'
const control=(t,el)=>'<label class="control15">'+t+el+'</label>'
function plot(a,s,unit){
 const low=s.target-s.band,high=s.target+s.band
 let min=Math.min(...a.y,...a.z),max=Math.max(...a.y,...a.z)
 const span=Math.max(max-min,s.band*.5,Number.EPSILON)
 min-=span*.06;max+=span*.06
 const x=v=>Math.min(592,Math.max(8,8+584*(v-min)/(max-min)))
 const bins=values=>{
  const b=Array(56).fill(0)
  for(const v of values)b[Math.min(55,Math.floor(56*(v-min)/(max-min)))]++
  return b
 }
 const A=bins(a.y),B=bins(a.z),top=Math.max(...A,...B),w=584/56
 const y=n=>224-194*n/top
 const tick=(v,f)=>'<text x="'+v+'" y="250" text-anchor="'+f+'">'+N(min+(v-8)/584*(max-min))+'</text>'
 return `<svg viewBox="0 0 600 262" role="img" aria-label="Histogram of ${s.n} paired model outputs in ${unit||'model units'}. Shading indicates accepted range.">
 <rect x="${x(low)}" y="10" width="${x(high)-x(low)}" height="214" fill="var(--ice)" opacity=".09"/>
 ${[0,.25,.5,.75,1].map(k=>`<path d="M8 ${y(top*k)}h584" stroke="var(--border)"/>`).join('')}
 ${A.map((c,i)=>`<rect x="${8+i*w}" y="${y(c)}" width="${w-1}" height="${224-y(c)}" fill="var(--g2)" opacity=".5"/>`).join('')}
 <path d="M8 224${B.map(c=>'V'+y(c)+'h'+w).join('')}V224" fill="none" stroke="var(--ice)" stroke-width="2.2"/>
 ${[low,high].filter(v=>v>=min&&v<=max).map(v=>`<path d="M${x(v)} 10v214" stroke="var(--ice)" stroke-dasharray="5 5" />`).join('')}
 ${tick(8,'start')+tick(300,'middle')+tick(592,'end')}
 ${A.map((c,i)=>`<rect x="${8+i*w}" y="8" width="${w}" height="216" fill="transparent"><title>${N(min+(i+.5)*(max-min)/56)} ${unit} · ${c} initial · ${B[i]} proposed</title></rect>`).join('')}</svg>`
}
export function tolerancePage({root,download,go,save}){
 const s=spec(new URLSearchParams(location.search)),r=robotFor(s.robot),p=r.parts[s.output],unit=p.unit
 const label=(t,u)=>t+(u?' · '+u:'')
 const input=(k,x,min,max,step='any')=>'<input type="number" name="'+k+'" min="'+min+'" max="'+max+'" value="'+x+'" required step="'+step+'">'
 const picks=r.inputs.map(([k,u],j)=>label(k,u)).map((name,j)=>control(name,input('tol'+j,s.tolerances[j],0,50))).join('')
 root.innerHTML=`<div class="catalog12 studio14 lab15 lab17"><div class="title12"><h1>Tolerance analysis</h1><div class="tools15"><select aria-label="Robot" id="tr17">${robots.map(m=>opt(m.id,m.name,s.robot)).join('')}</select><button id="save17" disabled>Save trial</button></div></div>
 <div class="grid15"><div class="left15">
 <section class="panel12"><div class="line12"><h2>${label(p.out,unit)}</h2><span id="n17"></span></div>
 <div id="dist17"></div><div class="key17"><span>Initial</span><span>Proposed</span><span>Target range</span></div><div id="stats17" aria-live="polite"></div></section>
 <section class="panel12"><div class="line12"><h2>Sources of variation</h2><span>Total effect</span></div><div id="effects17"></div>
 <p>Higher values mean the input contributes more to output variance, including interactions.</p></section>
 <details class="model12"><summary>Assumptions and calculation</summary><p>${r.model}</p><p>Independent uniform draws within each relative tolerance, truncated to the model domain. Zero stays fixed. Bead counts round to the nearest integer. The search halves up to the selected number of tolerances. Every subset is scored on the same 512 samples by in-range fraction, then target RMSE.</p><p>A fresh sample compares both plans using paired random draws. The reported standard error covers sampling noise in the difference. Jansen total-effect indices use the initial plan with independent single-column replacements. Estimates can exceed one or overlap. Constant outputs have no defined index.</p><p>Target shading is clipped to the visible axis. Simulation only. Repeated tuning against these results can bias your estimate. Change the seed for a fresh check.</p></details>
 </div><div class="right15"><form class="panel12" id="form17"><h2>Specification</h2>
 ${control('Response','<select id="out17">'+r.parts.map((a,i)=>opt(i,a.out,s.output)).join('')+'</select>')}
 ${control(label('Target',unit),input('target',s.target,-1e10,1e10))}
 ${control(label('Allow ±',unit),input('band',s.band,1e-14,1e10))}
 ${control('Tighten up to','<select name="budget">'+Array.from({length:s.v.length+1},(_,i)=>opt(i,i+' input'+(i===1?'':'s'),s.budget)).join('')+'</select>')}
 <details open><summary>Input tolerances · ±%</summary>${picks}</details>
 <details><summary>Sampling</summary>${control('Pairs','<select name="n">'+sizes.map(k=>opt(k,k,s.n)).join('')+'</select>')}${control('Seed',input('seed',s.seed,0,4294967295,1))}</details>
 <button class="primary" id="run17">Run analysis</button><p id="state17" role="status"></p></form>
 <section class="panel12" id="action17" hidden></section>
 <div class="refs12"><a id="edit17">Edit nominal design</a><a id="optim17">Optimise settings</a><a href="/match">Match a target speed</a></div></div></div></div>`
 let worker,dead=false,seq=0
 const settings=()=>encode(s)
 const dest=page=>'/'+page+'?'+new URLSearchParams(settings())
 $('tr17').onchange=e=>go('/tolerances?robot='+e.target.value)
 $('out17').onchange=e=>go('/tolerances?'+new URLSearchParams({...pack(s.v),robot:s.robot,output:e.target.value}))
 $('edit17').href=dest('builder')
 function done(a,id){
  if(dead||seq!==id)return
  $('state17').textContent=''
  $('n17').textContent=s.n.toLocaleString('en')+' pairs · simulated'
  $('dist17').innerHTML=plot(a,s,unit)
  const row=(l,b,c)=>'<div class="tr17"><span>'+l+'</span><output>'+b+'</output><output>'+c+'</output></div>'
  const quant=t=>N(t.p05)+' – '+N(t.p95)
  const delta=(a.delta>0?'+':'')+(100*a.delta).toFixed(2)
  $('stats17').innerHTML=row('In range',pct(a.before.rate),pct(a.after.rate))+row('5th – 95th',quant(a.before),quant(a.after))+row('Target RMSE',N(a.before.rms),N(a.after.rms))+
   '<p>'+delta+' percentage points (SE '+(a.se*100).toFixed(2)+'). '+a.gain+' entered the range and '+a.loss+' left it.</p>'
  const names=r.inputs.map(z=>z[0])
  const plan=names.map((t,i)=>a.mask>>i&1?t+' ±'+s.tolerances[i]/2+'%':'').filter(Boolean)
  const levels=a.indices.map((v,i)=>({v,i})).sort((a,b)=>b.v-a.v)
  $('effects17').innerHTML=levels.map(({v,i})=>`<div class="effect17"><span>${names[i]}</span><span><i style="width:${Math.min(100,v*100)}%"></i></span><output>${v==null?'—':v.toFixed(3)}</output></div>`).join('')
  const proposal=plan.join(' · ')||'Keep current tolerances'
  const block=$('action17');block.hidden=false
  block.innerHTML=`<h2>Proposed change</h2><p>${proposal}</p>${a.delta<=0?'<p>No measured gain in simulated yield on this sample.</p>':''}<div class="tools15"><a class="button primary" href="${dest('acceptance')}">Check on bench</a><button id="csv17">Paired CSV</button></div><p>Nominal ${N(a.nominal)} ${unit} · target ${N(s.target-s.band)} to ${N(s.target+s.band)} ${unit}</p><a href="${dest('adaptive')}">Plan the next test</a>`
  $('csv17').onclick=()=>download(r.id+'-paired.csv',[[...['pair','seed'],...names.map(k=>'initial '+k),...names.map(k=>'proposed '+k),'initial '+label(p.out,unit),'proposed '+label(p.out,unit),'initial_pass','proposed_pass','target','half_width'],...a.y.map((y,i)=>[i+1,s.seed,...a.inputs[i],...a.changed[i],y,a.z[i],+pass(y,s),+pass(a.z[i],s),s.target,s.band])].map(row=>row.join(',')).join('\n'),'text/csv')
  $('save17').disabled=false
  $('save17').onclick=()=>save('snapshot',r.name+' · tolerances',{module:'DesignBench',state:{settings:{...settings(),lab:'tolerances'},source:r.name+' · simulated',scope:r.model,results:{proposal,initial:a.before,proposed:a.after,delta:a.delta,se:a.se},table:[['Input','Unit','Nominal','Initial ±%','Proposed ±%','Total effect'],...r.inputs.map(([t,u],i)=>[t,u,s.v[i],s.tolerances[i],s.tolerances[i]/(a.mask>>i&1?2:1),a.indices[i]])]}})
 }
 function run(){
  const id=++seq
  $('state17').textContent='Computing paired trials…'
  $('save17').disabled=true;$('action17').hidden=true
  $('optim17').href=dest('optimize')+'&optMode=target&optValue='+s.target+'&optOutput='+s.output
  history.replaceState({},'',dest('tolerances'))
  const fallback=()=>{if(!dead&&id===seq)done(study(s),id)}
  try{
   worker?.terminate();worker=new Worker('/tolerance-worker.js',{type:'module'})
   worker.onmessage=e=>{if(seq!==id||dead)return;worker.terminate();done(e.data,id)}
   worker.onerror=e=>{e.preventDefault();fallback()}
   worker.postMessage(s)
  }catch{fallback()}
 }
 $('form17').oninput=()=>{++seq;worker?.terminate();$('state17').textContent='Run to apply changes.';$('save17').disabled=true;$('action17').hidden=true}
 $('form17').onsubmit=e=>{
  e.preventDefault()
  const params=new URLSearchParams(settings())
  for(const input of $('form17').querySelectorAll('[name]'))params.set(input.name,input.value)
  Object.assign(s,spec(params));run()
 }
 run()
 return ()=>{dead=true;worker?.terminate()}
}
