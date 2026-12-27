import {config,reference,audit,solve,exportCSV,paths,paper} from './replication-core.js'
const $=id=>document.getElementById(id)
const fmt=(n,k=4)=>Math.abs(n)<.5*10**-k?(0).toFixed(k):n.toFixed(k)
const options=list=>Object.entries(list).map(([k,t])=>'<option value="'+k+'">'+t+'</option>').join('')
const scale=(n,d=0)=>fmt(n,d)+' R'
const command=([a,b])=>(a?'Left':'Right')+((a||b)<0?' contracts':' extends')
const line=(x,y,u,v,color='var(--border)')=>`<path d="M${x} ${y} L${u} ${v}" stroke="${color}"/>`
function graphic(s,r){
 const dx=260/s.D
 const marks=Array.from({length:2*s.D+1},(_,j)=>line(60+j*dx,8,60+j*dx,j%2?15:21,'var(--g3)')).join('')
 const yMax=r.bound
 const height=v=>250-88*v/yMax
 const trace=r.frames.map((row,i)=>(i?'L':'M')+(60+560*i/(4*s.steps))+','+height(row.x)).join('')
 return `<svg viewBox="0 0 640 380" role="img" aria-label="Three spheres linked by two moving arms. The graph shows displacement of the middle sphere in radii across four strokes.">
 <defs><radialGradient id="metalRep18" cx="38%" cy="29%" r="72%"><stop stop-color="#fcfcfc"/><stop offset=".48" stop-color="#a5a6a9"/><stop offset=".86" stop-color="#46474b"/><stop offset="1" stop-color="#98999d"/></radialGradient></defs>
 ${marks}
 ${[60,320,580].map((x,i)=>`<circle cx="${x}" cy="75" r="${dx}" stroke="var(--g3)" stroke-dasharray="4 4" fill="none"/><text x="${x}" y="135">${(i-1)*s.D} R</text>`).join('')}
 <line id="rpArm" stroke="var(--g2)" stroke-width="5" y1="75" y2="75"/>
 ${[0,1,2].map(i=>`<circle id="rpBall${i}" cy="75" r="${dx}" fill="url(#metalRep18)" stroke="var(--g2)"/>`).join('')}
 ${[0,1,2,3,4].map(k=>line(60+140*k,162,60+140*k,338)).join('')}
 ${[-yMax,0,yMax].map(v=>line(60,height(v),620,height(v),v?'var(--border)':'var(--g3)')+`<text class="rpTick" x="54" y="${height(v)+6}">${v}</text>`).join('')}
 ${[1,2,3,4].map(i=>`<text x="${140*i-10}" y="370">Stroke ${i}</text>`).join('')}
 <path d="${trace}" class="plotline15"/>
 <line id="rpHair" y1="162" y2="338" stroke="var(--g2)" stroke-dasharray="3 3"/>
 <circle id="rpPoint" r="5" fill="var(--ice)"/>
 </svg>`
}
export function replicationPage({root,download,save}){
 const q=new URLSearchParams(location.search)
 let s=config(q),r,frame=Number(q.get('frame')),raf=0
 root.innerHTML=`<div class="catalog12 studio14 lab15 lab17 rep18">
 <div class="title12"><h1>Three-sphere benchmark</h1>
 <div class="tools15"><button id="rpCSV">Trajectory CSV</button><button class="primary" id="rpSave">Save trial</button></div></div>
 <div class="grid15"><div class="left15">
 <section class="panel12">
 <div class="line12"><h2>Middle sphere</h2><output id="rpInstant"></output></div>
 <div id="rpScene"></div>
 <div class="rpTransport"><button id="rpPlay">Play</button><input id="rpSlider" type="range" aria-label="Cycle position" min="0" step="1"><output id="rpProgress"></output></div>
 <div class="line12"><span id="rpStroke"></span><span>Dashed · initial positions</span></div>
 </section>
 <section class="panel12">
 <div class="line12"><h2 id="rpAuditTitle"></h2><span>Displacement · R</span></div>
 <div id="rpAudit"></div><p id="rpFinding" role="status"></p>
 </section></div>
 <div class="right15"><section class="panel12">
 <h2>Stroke sequence</h2>
 <label class="control15">Motion<select id="rpGait">${options({forward:'Published order',reverse:'Time reversed',reciprocal:'Retrace path'})}</select></label>
 <label class="control15">Rest length<select id="rpD">${options({8:'8 R',10:'10 R',12:'12 R',16:'16 R'})}</select></label>
 <label class="control15">Travel<select id="rpTravel">${options({1:'1 R',2:'2 R',3:'3 R',4:'4 R',5:'5 R'})}</select></label>
 <label class="control15">Steps per stroke<select id="rpSteps">${options({4:4,16:16,64:64,256:256})}</select></label>
 <button id="rpReset">Restore paper settings</button></section>
 <section class="panel12">
 <h2>Net travel per cycle</h2><output id="rpNet"></output>
 <p id="rpCheck"></p>
 <div id="rpCompare" aria-label="Net travel by motion"></div>
 <details open><summary>Source and method</summary>
 <p>Najafi &amp; Golestanian (2004), <a href="https://doi.org/10.1103/PhysRevE.69.062901" target="_blank" rel="noopener">Phys. Rev. E 69, 062901</a>. Values from the <a href="https://arxiv.org/pdf/cond-mat/0402070#page=3" target="_blank" rel="noopener">preprint, p. 3</a> for D = 10 R and ε = 4 R. R is one sphere radius.</p>
 <p>Each arm changes length at constant speed. The centre can drift even when the arms return to their initial lengths. Retracing the same path cancels this motion.</p>
 <p>Unbounded viscous fluid at negligible inertia. The model ignores walls, Brownian noise and rod drag. At close spacing, the far-field approximation loses accuracy.</p></details>
 <details><summary>Numerical procedure</summary>
 <p>Equations 4–7 give normalised axial mobility M with unit diagonal and off-diagonal terms 3 R / (2 d) at centre separation d. B takes the two successive position differences.</p>
 <p>At each midpoint, solve (B M Bᵀ) u = Δarms, then add M Bᵀ u to the sphere coordinates. The three forces sum to zero. Distances are normalised by radius and time by cycle duration.</p>
 <p>The comparison uses each reported stroke and the reported net independently. Only the published configuration has reference values. This checks a theoretical model, with no physical measurements.</p></details>
 </section></div></div></div>`
 const settings=()=>({...s,lab:'replication',frame})
 const sync=()=>history.replaceState({},'','/replication?'+new URLSearchParams(settings()))
 function draw(i){
  frame=i
  const {x,L,R}=r.frames[i],dx=260/s.D,c=320+x*dx
  const positions=[c-L*dx,c,c+R*dx]
  positions.forEach((v,j)=>$('rpBall'+j).setAttribute('cx',v))
  $('rpArm').setAttribute('x1',positions[0]);$('rpArm').setAttribute('x2',positions[2])
  const g=60+560*i/(4*s.steps)
  $('rpHair').setAttribute('x1',g);$('rpHair').setAttribute('x2',g)
  $('rpPoint').setAttribute('cx',g);$('rpPoint').setAttribute('cy',250-88*x/r.bound)
  $('rpSlider').value=i
  $('rpProgress').textContent=Math.round(i/(4*s.steps)*100)+'%'
  $('rpInstant').textContent=scale(x,4)
  const j=Math.max(0,Math.ceil(i/s.steps)-1)
  $('rpStroke').textContent=(j+1)+' · '+command(paths[s.gait][j])
 }
 function pause(){
  cancelAnimationFrame(raf);raf=0;$('rpPlay').textContent='Play'
 }
 function apply(initial=0){
  pause()
  r=audit(s)
  r.bound=Math.ceil(Math.max(...r.frames.map(row=>Math.abs(row.x)))*4)/4
  $('rpScene').innerHTML=graphic(s,r)
  $('rpSlider').max=s.steps*4
  $('rpD').value=s.D;$('rpTravel').value=s.stroke;$('rpGait').value=s.gait;$('rpSteps').value=s.steps
  $('rpAuditTitle').textContent=r.ref?'Published comparison':'Custom cycle'
  const cells=(row,i)=>row.slice(0,r.ref?4:2).map((v,j)=>'<span>'+(i&&j?fmt(v,j===2?2:4):v)+'</span>').join('')
  $('rpAudit').classList.toggle('custom',!r.ref)
  $('rpAudit').innerHTML=[['Stroke','Model','Paper','Gap'],...r.table.slice(1)].map((row,i)=>i>0&&i<5?`<button data-stage="${i}" title="Inspect end of stroke ${i}">${cells(row,i)}</button>`:'<div>'+cells(row,i)+'</div>').join('')
  $('rpFinding').textContent=r.ref?
   'All four strokes agree to two decimal places. The net is '+fmt(100*r.error/paper[4],2)+'% above the reported 0.16 R. The printed strokes sum to 0.18 R. The source does not resolve this discrepancy.':
   'Custom settings have no paper comparison. Restore the original sequence to check published values.'
  $('rpNet').textContent=scale(r.net,6)
  $('rpCheck').textContent='Doubling resolution changes the net by '+(r.convergence<1e-13?'less than 10⁻¹³':r.convergence.toExponential(2))+' R.'
  $('rpCompare').innerHTML=Object.entries({forward:'Published order',reverse:'Time reversed',reciprocal:'Retrace path'}).map(([key,label])=>
   `<button data-motion="${key}" aria-pressed="${key===s.gait}"><span>${label}</span><span>${scale(solve({...s,gait:key}).net,5)}</span></button>`).join('')
  draw(Number.isInteger(initial)&&initial>=0&&initial<=4*s.steps?initial:0)
  sync()
 }
 $('rpCompare').onclick=e=>{
  const btn=e.target.closest('[data-motion]')
  if(btn){s={...s,gait:btn.dataset.motion};apply();$('rpCompare').querySelector('[aria-pressed=true]').focus({preventScroll:true})}
 }
 $('rpAudit').onclick=e=>{
  const target=e.target.closest('[data-stage]')
  if(target){pause();draw(+target.dataset.stage*s.steps);sync()}
 }
 $('rpPlay').onclick=()=>{
  if(raf){pause();sync();return}
  if(frame===s.steps*4)draw(0)
  const start=performance.now(),origin=frame
  $('rpPlay').textContent='Pause'
  function tick(t){
   const i=Math.min(4*s.steps,origin+Math.floor(Math.max(0,t-start)*s.steps/1800))
   if(i!==frame)draw(i)
   if(i===4*s.steps){pause();sync()}else raf=requestAnimationFrame(tick)
  }
  raf=requestAnimationFrame(tick)
 }
 $('rpSlider').oninput=e=>{pause();draw(+e.target.value)}
 $('rpSlider').onchange=sync
 for(const id of ['rpD','rpTravel','rpGait','rpSteps'])$(id).onchange=()=>{
  s=config(new URLSearchParams({D:$('rpD').value,stroke:$('rpTravel').value,gait:$('rpGait').value,steps:$('rpSteps').value}))
  apply()
 }
 $('rpReset').onclick=()=>{s={...reference};apply()}
 $('rpCSV').onclick=()=>download('three-sphere-'+s.gait+'.csv',exportCSV(s,r),'text/csv')
 $('rpSave').onclick=()=>{
  pause();sync()
  save('snapshot','Three spheres · '+s.gait,{module:'DesignBench',state:{settings:settings(),source:'Najafi & Golestanian (2004) · arXiv:cond-mat/0402070v1 p. 3',scope:'Force-free, axial Oseen model in sphere radii. Theoretical reproduction.',results:{net:r.net,referenceGap:r.error,resolutionChange:r.convergence},table:r.table}})
 }
 apply(frame)
 return pause
}
