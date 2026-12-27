import {inputs,knobs,experiment,frames} from './impact-core.js'
const N=x=>x==null?'—':String(+x.toPrecision(4))
const $=id=>document.getElementById(id)
const names=['Time · s','Shuttle travel · mm','Shell position · mm','Shell velocity · mm/s','Contact force · mN','Compression · µm']
const line=(name,y)=>'<div class="read14"><span>'+name+'</span><output>'+y+'</output></div>'
function chart(a,m){
 const sets=[a.linear.seq,a.progressive.seq]
 const ys=sets.flatMap(seq=>seq.map(p=>p[m]))
 const lo=Math.min(0,...ys),hi=Math.max(0,...ys),span=hi-lo||1
 const x=i=>70+i*504/frames,y=z=>230-202*(z-lo)/span
 return `<svg viewBox="0 0 600 270" role="img" aria-label="Linear and progressive stops, ${names[m]} against time">
 ${[0,.25,.5,.75,1].map(k=>`<path stroke="var(--border)" d="M70 ${230-k*202}H574M${70+504*k} 28V230"/>
 <text text-anchor="end" x="62" y="${235-k*202}">${N(lo+span*k)}</text><text text-anchor="middle" x="${70+504*k}" y="255">${400*k}</text>`).join('')}
 ${sets.map((seq,j)=>`<polyline points="${seq.map((p,i)=>x(i).toFixed(2)+','+y(p[m]).toFixed(2)).join(' ')}" fill="none" stroke-width="1.9" stroke="${j?'var(--ice)':'var(--g2)'}" stroke-dasharray="${j?'none':'5 4'}"/>`).join('')}
 <path id="impactCursor" stroke="var(--g1)" d="M0 18V233"/></svg>`
}
export function impactPage({root,download,save}){
 const q=new URLSearchParams(location.search)
 let p=inputs(q),a=experiment(p),m=[1,2,3,4,5].includes(+q.get('measure'))?+q.get('measure'):2
 let cursor=q.has('cursor')?Math.max(0,Math.min(frames,Math.round(+q.get('cursor')||0))):a.progressive.index
 let timer
 root.innerHTML=`<div class="catalog12 studio14 lab15 lab17"><div class="title12"><h1>Capsule contact</h1><div class="tools15"><button id="imCSV">Export traces</button><button class="primary" id="imSave">Save trial</button></div></div>
 <div class="grid15"><div class="left15">
 <section class="panel12"><div class="line12"><h2>Progressive stop</h2><output id="imTime"></output></div>
 <svg id="imArt" viewBox="0 0 600 195" role="img" aria-label="Axial capsule schematic showing moving shuttle and one-sided stop">
 <defs><pattern id="shaft" width="6" height="1" patternUnits="userSpaceOnUse"><path d="M0 0V1" stroke="var(--g3)" stroke-width="1.5"/></pattern></defs>
 <path stroke="var(--g3)" stroke-dasharray="7 6" d="M12 97H588"/>
 <rect x="40" y="26" width="520" height="142" rx="71" fill="none" stroke="var(--g2)" stroke-width="4"/>
 <path stroke="var(--g3)" fill="none" d="M109 37H491a60 60 0 0 1 0 120H109a60 60 0 0 1 0-120"/>
 <path d="M126 44V150" stroke="var(--g2)" stroke-width="9"/>
 <path id="imSpring" fill="none" stroke="var(--g2)" stroke-width="2.4"/>
 <g id="imMass"><rect x="-45" y="57" width="90" height="80" rx="6" fill="var(--raised)" stroke="var(--g1)" stroke-width="2"/><rect x="-29" width="58" y="58" height="78" fill="url(#shaft)"/></g>
 <rect id="imStop" x="375" y="51" width="53" height="92" rx="4" fill="var(--g3)"/><path d="M432 43V151" stroke="var(--g2)" stroke-width="7"/>
 <path d="M492 185h20m-20 -4v8m20 -8v8" stroke="var(--g2)"/><text x="519" y="190">1 mm</text></svg>
 <div class="line12"><button id="imPlay">Play</button><input id="imSeek" aria-label="Replay time" type="range" min="0" max="${frames}"><button id="imPeak">Peak load</button></div>
 <div class="tr17"><span>Shell</span><output>Force</output><output>Compression</output></div><div class="tr17" id="imData"></div>
 <div class="line12"><select id="imMeasure" aria-label="Plot response">${names.slice(1).map((t,i)=>`<option value="${i+1}">${t}</option>`).join('')}</select><span>Time · ms</span></div>
 <div id="imChart"></div><div class="key17"><span>Linear</span><span>Progressive</span></div>
 <div id="imStats"></div></section>
 <section class="panel12"><h2>Numerical checks</h2><div id="imChecks"></div>
 <p>Maximum shell position difference over 801 samples. The first check halves the 10 µs integration step. The second compares the linear stop against the event-driven capsule solver. Neither establishes physical accuracy.</p></section></div>
 <div class="right15"><section class="panel12"><div class="line12"><h2>Contact model</h2><button id="imReset">Reset</button></div>
 ${Object.entries(knobs).map(([k,[t,l,h,d]])=>`<label class="tune15">${t}<output id="iv${k}"></output><input type="range" id="ip${k}" min="${l}" max="${h}" step="${d}"></label>`).join('')}</section>
 <details class="model12" open><summary>Model limits</summary><p>Axial schematic in the shell frame. A 3 g shuttle drives a 10 g shell through a 48 N/m spring and 0.22 N·s/m damper. The stop engages after 1.5 mm. Friction opposes shell slip and can hold the shell at rest.</p>
 <p>Contact force is the positive part of kδ[1 + gain × (δ / 0.25 mm)²] + cδ̇ for compression δ above zero. Zero gain gives the linear reference. Rebound uses a separate isolated collision at 0.1 m/s. This test rig has its own parameters.</p></details>
 <div class="refs12"><a href="/tools/Capsule">Capsule dynamics</a><a href="/builder?robot=capsule">Inspect assembly</a><a href="/compliance">Compliant channel</a></div>
 </div></div></div>`
 const settings=()=>({...p,measure:m,cursor,lab:'impact'})
 function frame(store=true){
  const [t,x,shell,,load,depth]=a.progressive.seq[cursor],pos=300+x*20
  $('imTime').textContent=(1000*t).toFixed(1)+' ms'
  $('imSeek').value=cursor
  $('imMass').setAttribute('transform','translate('+pos+' 0)')
  $('imSpring').setAttribute('d',Array.from({length:26},(_,j)=>(j?'L':'M')+(126+(pos-45-126)*j/25)+' '+(97+(!j||j===25?0:j%2?-23:23))).join(''))
  $('imStop').setAttribute('x',375+depth*.02);$('imStop').setAttribute('width',Math.max(0,53-depth*.02));$('imStop').setAttribute('fill',load?'var(--ice)':'var(--g3)')
  $('imData').innerHTML='<span>'+N(shell)+' mm</span><output>'+N(load)+' mN</output><output>'+N(depth)+' µm</output>'
  $('impactCursor').setAttribute('transform','translate('+(70+504*cursor/frames)+' 0)')
  if(store)history.replaceState({},'','/impact?'+new URLSearchParams(settings()))
 }
 function stop(){clearInterval(timer);timer=null;$('imPlay').textContent='Play'}
 function render(){
  const z=a.progressive
  $('imMeasure').value=m;$('imChart').innerHTML=chart(a,m)
  $('imStats').innerHTML='<div class="tr17"><span>Response</span><output>Linear</output><output>Progressive</output></div>'+[['Travel · mm','displacement'],['Peak · mN','peak'],['Compression · µm','penetration'],['Contacts','count']].map(([t,k])=>`<div class="tr17"><span>${t}</span><output>${N(a.linear[k])}</output><output>${N(z[k])}</output></div>`).join('')
  $('imChecks').innerHTML=line('Step halving',N(a.stepError)+' µm')+line('Linear solver difference',N(a.linearError)+' µm')+line('Isolated rebound ratio',N(a.rebound))
  for(const k in knobs){$('ip'+k).value=p[k];$('iv'+k).textContent=p[k]+' '+knobs[k][5]}
  frame()
 }
 for(const k in knobs){
  $('ip'+k).oninput=e=>{$('iv'+k).textContent=e.target.value+' '+knobs[k][5]}
  $('ip'+k).onchange=e=>{stop();p[k]=+e.target.value;a=experiment(p);cursor=a.progressive.index;render()}
 }
 $('imMeasure').onchange=e=>{m=+e.target.value;render()}
 $('imPlay').onclick=()=>{
  if(timer){stop();frame();return}
  if(cursor===frames)cursor=0
  $('imPlay').textContent='Pause'
  timer=setInterval(()=>{cursor=Math.min(frames,cursor+4);if(cursor===frames)stop();frame(!timer)},30)
 }
 $('imSeek').oninput=e=>{stop();cursor=+e.target.value;frame()}
 $('imReset').onclick=()=>{stop();p=inputs(new URLSearchParams());a=experiment(p);cursor=a.progressive.index;m=2;render()}
 $('imPeak').onclick=()=>{stop();cursor=a.progressive.index;frame()}
 const table=()=>[['time_s',...['progressive','linear','half_step','reference'].flatMap(k=>['q_mm','shell_mm','v_mm_s','force_mN','compression_um'].map(t=>k+'_'+t))],...a.progressive.seq.map(([t,...z],i)=>[t,...z,...a.linear.seq[i].slice(1),...a.fine.seq[i].slice(1),...a.reference[i].slice(1)])]
 $('imCSV').onclick=()=>download('capsule-contact.csv',table().map(z=>z.join(',')).join('\n'),'text/csv')
 $('imSave').onclick=()=>save('snapshot','Capsule contact · '+p.hz+' Hz',{module:'DesignBench',state:{settings:settings(),source:'Axial contact simulation',results:{peak_mN:a.progressive.peak,travel_mm:a.progressive.displacement,step_error_um:a.stepError},table:table().map((r,i)=>i?r.map(x=>+x.toPrecision(6)):r)}})
 render()
 return stop
}
