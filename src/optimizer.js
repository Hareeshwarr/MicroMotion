import {coefficients, defaults} from '../model.js'

const sizes=[128,512,2048], modes=['max','min','target'], repeats=32
const clamp=(x,l,h)=>Math.min(h,Math.max(l,x))
const n=x=>Number(x.toPrecision(4)).toString()
const rng=seed=>()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/2**32}
const stepval=(v,[,,a,b,d])=>+clamp(a+Math.round((v-a)/d)*d,a,b).toFixed(7)
const inside=(x,[,,lo,hi])=>x>=lo&&x<=hi
const heading=(s,u)=>s+(u?' ('+u+')':'')
const defaultsByRobot={helix:[0,1,3,4],capsule:[0,1,3],tracer:[0,1],janus:[1,2],biohybrid:[1,2],chain:[0,1,2,3],gripper:[1,2],catheter:[0,1,3],roller:[0,1,4],acoustic:[0,1],light:[0,1],electric:[0,2]}
export function recipe(robot,values,q=new URLSearchParams()){
 const input=robot.inputs, read=(key,fallback,pass)=>q.has(key)&&q.get(key).trim()&&Number.isFinite(+q.get(key))&&pass(+q.get(key))?+q.get(key):fallback
 const base=input.map((a,i)=>read('optBase'+i,values[i],x=>inside(x,a)&&(!(robot.id==='chain'&&i===2)||Number.isInteger(x))))
 const output=read('optOutput',0,x=>x===0||x===1)
 const mask=read('optMask',defaultsByRobot[robot.id].reduce((m,i)=>m|(1<<i),0),x=>Number.isInteger(x)&&x>0&&x<(1<<input.length))
 const bounds=input.map((a,i)=>{
  const pair=['optLo','optHi'].map((k,j)=>read(k+i,a[2+j],x=>inside(x,a)&&stepval(x,a)===x))
  return pair[0]<=pair[1]?pair:a.slice(2,4)
 })
 return {base,output,mask,bounds,mode:modes.includes(q.get('optMode'))?q.get('optMode'):'max',
  target:read('optValue',Number(robot.solve(base)[output].toPrecision(4)),x=>Math.abs(x)<=1e10),
  spread:read('optSpread',5,x=>x>=0&&x<=50),budget:read('optBudget',512,x=>sizes.includes(x)),
  seed:read('optSeed',8388,x=>Number.isInteger(x)&&x>=0&&x<2**32)}
}
export function encodeRecipe(s,rank){
 const obj={optSeed:s.seed,optMode:s.mode,optValue:s.target,optOutput:s.output,optBudget:s.budget,optSpread:s.spread,optRank:rank,optMask:s.mask}
 s.base.forEach((b,i)=>Object.assign(obj,{['optBase'+i]:b,['optLo'+i]:s.bounds[i][0],['optHi'+i]:s.bounds[i][1]}))
 return obj
}
// Evaluate just the operating point, avoiding full response curves in the inner loop.
export function evaluate(robot,v,index){
 if(robot.id!=='helix')return robot.solve(v)[index]
 const [f,field,viscosity,pitch,radius]=v
 const {stepout:k,advance}=coefficients({...defaults,frequency:f,field,viscosity,pitch,radius,flow:0})
 return index?k:advance*(f<=k?f:k*k/(f+Math.sqrt(f*f-k*k)))
}
export function search(robot,s){
 const {seed,budget,mode,output,bounds,mask,spread,base,target}=s
 const fields=robot.inputs, random=rng(seed), noise=rng(seed^0x855108), seen=new Set(), rows=[]
 const draws=Array.from({length:repeats},()=>fields.map(()=>1+(noise()*2-1)*spread/100))
 const quality=y=>mode==='max'?-y:mode==='min'?y:Math.abs(y-target)
 function assess(v){
  const nominal=evaluate(robot,v,output)
  const ys=draws.map(d=>evaluate(robot,v.map((x,i)=>{
   const field=fields[i],z=clamp(x*d[i],field[2],field[3])
   return robot.id==='chain'&&i===2?Math.round(z):z
  }),output)).sort((a,b)=>a-b)
  const low=ys[3],high=ys[28]
  const score=mode==='max'?low:mode==='min'?high:ys.map(quality).sort((a,b)=>a-b)[28]
  const cost=100*Math.sqrt(v.reduce((acc,x,i)=>acc+((x-base[i])/(fields[i][3]-fields[i][2]))**2,0)/fields.length)
  return {v,nominal,low,high,score,cost,loss:mode==='max'?-score:score,front:false}
 }
 const compare=(a,b)=>a.loss-b.loss||a.cost-b.cost
 const snap=(x,i)=>mask&(1<<i)?stepval(clamp(x,...bounds[i]),fields[i]):base[i]
 function add(v){
  if(rows.length>=budget)return
  const values=v.map(snap),id=values.join()
  if(seen.has(id))return
  seen.add(id)
  rows.push(assess(values))
 }
 const free=fields.map((f,i)=>i).filter(i=>(mask&(1<<i))&&bounds[i][1]>bounds[i][0])
 const baseline=assess(base)
 if(fields.every((_,i)=>!(mask&(1<<i))||base[i]>=bounds[i][0]&&base[i]<=bounds[i][1])){
  seen.add(base.join());rows.push({...baseline})
 }
 const counts=free.map(i=>Math.round((bounds[i][1]-bounds[i][0])/fields[i][4])+1)
 const combos=counts.reduce((a,b)=>a*b,1)
 if(combos<=budget){
  for(let k=0;k<combos;k++){
   const v=base.slice();let t=k
   free.forEach((i,j)=>{v[i]=bounds[i][0]+(t%counts[j])*fields[i][4];t=Math.floor(t/counts[j])})
   add(v)
  }
 }else{
  add(base)
  for(let k=0;k<2**free.length;k++){
   const v=base.slice()
   free.forEach((i,j)=>{v[i]=bounds[i][k>>j&1]})
   add(v)
  }
  // Latin hypercube with a separate permutation per free parameter.
  const count=Math.floor((budget-rows.length)*.72)
  const samples=Array.from({length:count},()=>base.slice())
  for(const i of free){
   const order=Array.from({length:count},(_,j)=>j)
   for(let j=count-1;j>0;j--){const k=Math.floor(random()*(j+1));[order[j],order[k]]=[order[k],order[j]]}
   const [lo,hi]=bounds[i]
   samples.forEach((v,j)=>v[i]=lo+(hi-lo)*(order[j]+random())/count)
  }
  samples.forEach(add)
  // Poll the score leaders at shrinking grid radii and refill unoccupied bins.
  for(const scale of [.12,.035,.01]){
   const top=rows.slice().sort(compare).slice(0,Math.max(1,Math.ceil(budget/(24*free.length))))
   for(const r of top)for(const i of free)for(const sign of [-1,1]){
    const v=r.v.slice()
    v[i]+=sign*Math.max(fields[i][4],scale*(bounds[i][1]-bounds[i][0]))
    add(v)
   }
  }
  for(let j=0;j<budget*8&&rows.length<budget;j++)add(bounds.map(([a,b])=>a+(b-a)*random()))
 }
 rows.sort(compare)
 let min=Infinity
 rows.forEach((r,i)=>{r.rank=i+1;if(r.cost<min){r.front=true;min=r.cost}})
 return {baseline,rows}
}
function chart(rows,baseline,selected,title){
 const ys=rows.map(r=>r.score).concat(baseline.score)
 const a=Math.min(...ys),range=Math.max(...ys)-a||1,w=Math.max(1,...rows.map(r=>r.cost))
 const X=c=>83+480*c/w,Y=y=>245-208*(y-a)/range
 const frontier=rows.filter(r=>r.front)
 let g='<svg viewBox="0 0 600 308" role="img" aria-label="'+title+' versus input change. Select a point or use the ranking below."><text x="5" y="15">'+title+'</text>'
 for(let i=0;i<=4;i++){
  const y=a+range*i/4,x=w*i/4
  g+='<path class="rules" d="M83 '+Y(y)+'H563 M'+X(x)+' 37V245"/><text text-anchor="end" x="76" y="'+(Y(y)+4)+'">'+n(y)+'</text><text text-anchor="middle" x="'+X(x)+'" y="266">'+n(x)+'</text>'
 }
 for(const r of rows)g+='<circle cx="'+X(r.cost)+'" cy="'+Y(r.score)+'" r="2.5"/>'
 g+='<polyline points="'+frontier.map(r=>X(r.cost)+','+Y(r.score)).join(' ')+'"/>'
 for(const r of frontier)g+='<circle class="edge" cx="'+X(r.cost)+'" cy="'+Y(r.score)+'" r="3"/>'
 g+='<path class="base" d="M83 '+(Y(baseline.score)-6)+'l6 6 -6 6 -6 -6Z"/><circle class="mark" cx="'+X(selected.cost)+'" cy="'+Y(selected.score)+'" r="7"/>'
 g+='<text x="323" y="297" text-anchor="middle">Change from baseline (%)</text></svg>'
 return {html:g,pick(x,y){
  let chosen=selected,min=Infinity
  for(const r of rows){
   const d=Math.hypot(X(r.cost)-x,Y(r.score)-y)
   if(d<min){chosen=r;min=d}
  }
  return chosen
 }}
}
export function optimize({root,robot:r,values,save,link,download,set,go}){
 const q=new URLSearchParams(location.search),fields=r.inputs
 const initial=recipe(r,values,q)
 const options=(items,val)=>items.map(([v,label])=>`<option value="${v}" ${val===v?'selected':''}>${label}</option>`).join('')
 const $=key=>root.querySelector('#op-'+key)
 const unit=(x,u)=>n(x)+(u?' '+u:'')
 let s=initial,rows,baseline,picked,pg=0,filter=false
 root.innerHTML=`<div class="opt14">
 <form class="panel12" id="op-controls">
 <div class="line12"><h2>Search settings</h2><button type="button" id="op-reset">Reset</button></div>
 <label>Response<select id="op-output">${options(r.parts.map((p,i)=>[i,heading(p.out,p.unit)]),s.output)}</select></label>
 <label>Goal<select id="op-mode">${options([['max','Maximise'],['min','Minimise'],['target','Match target']],s.mode)}</select></label>
 <label id="op-targetRow">Target<input required type="number" id="op-target" min="-10000000000" max="10000000000" value="${s.target}" step="any"></label>
 <div class="bound14"><span>Vary</span><span>Min</span><span>Max</span></div>
 ${fields.map(([name,u,lo,hi,step],i)=>`<div class="bound14">
 <label><input type="checkbox" id="op-f${i}" ${s.mask&(1<<i)?'checked':''}><span>${name}<small>${unit(s.base[i],u)}</small></span></label>
 ${['min','max'].map((label,j)=>`<input type="number" required min="${lo}" max="${hi}" step="${step}" id="op-b${i}-${j}" aria-label="${label} ${heading(name,u)}" value="${s.bounds[i][j]}">`).join('')}</div>`).join('')}
 <label>Variation (±%)<input type="number" required min="0" max="50" step="any" id="op-spread" value="${s.spread}"></label>
 <label>Candidate limit<select id="op-budget">${options(sizes.map(v=>[v,v]),s.budget)}</select></label>
 <label>Seed<input required type="number" min="0" max="4294967295" id="op-seed" value="${s.seed}"></label>
 <div role="status" id="op-warning"></div>
 <button class="primary" type="submit">Run search</button>
 </form>
 <div class="searchResults14" id="op-results">
 <div class="panel12">
 <div class="line12"><h2>Design trade-offs</h2><span id="op-count" aria-live="polite"></span></div>
 <div id="op-map"></div>
 <div class="legend14"><span>◇ Baseline</span><span>● Pareto frontier</span><span>◯ Selected</span></div>
 <div id="op-choice" aria-live="polite"></div>
 </div>
 <div class="panel12">
 <div class="line12"><h2>Ranking</h2><select aria-label="Filter ranking" id="op-filter"><option>All designs</option><option>Pareto only</option></select></div>
 <div id="op-list"></div>
 <div class="line12"><button id="op-prev">Previous</button><span id="op-page"></span><button id="op-next">Next</button></div>
 <div class="line12"><button id="op-csv">Export CSV</button><button id="op-json">Study JSON</button></div>
 </div>
 <details class="model12"><summary>Method and limitations</summary>
 <p>Checked parameters vary over the chosen bounds. Smaller grids are enumerated. Larger grids start with boundary points, a seeded Latin hypercube and local steps around the leading designs. Limits apply to nominal values. A search can miss the global optimum.</p>
 <p>Each design faces the same 32 independent draws. All inputs, including fixed ones, vary uniformly by the selected percentage of their nominal values. Values clip to model limits. Bead counts round to integers. These assumptions are illustrative.</p>
 <p>Maximisation uses the fourth lowest response, minimisation the fourth highest. Target matching uses the fourth highest absolute error. P10 and P90 denote these sample quantiles. Change is the root mean square of input differences divided by each input’s full model range, across all inputs. A Pareto point trades off this change against the goal. Equal points share a single representative.</p>
 <p>${r.model} The component model does not check fabrication feasibility or hardware safety.</p></details>
 </div></div>`
 function constraints(){
  const enabled=$('mode').value==='target'
  $('targetRow').hidden=!enabled;$('target').disabled=!enabled
  fields.forEach((_,i)=>{
   for(let j=0;j<2;j++)$('b'+i+'-'+j).disabled=!$('f'+i).checked
  })
 }
 function form(){
  constraints()
  let mask=0
  const bounds=fields.map((f,i)=>{
   if(!$('f'+i).checked)return f.slice(2,4)
   mask|=1<<i
   return [+$('b'+i+'-0').value,+$('b'+i+'-1').value]
  })
  const bad=bounds.findIndex(([a,b])=>a>b)
  if(!mask||bad>=0){$('warning').textContent=!mask?'Select at least one variable.':fields[bad][0]+' minimum exceeds maximum.';return}
  return {base:initial.base,bounds,mask,output:+$('output').value,mode:$('mode').value,
  target:$('target').disabled?initial.target:+$('target').value,budget:+$('budget').value,seed:+$('seed').value,spread:+$('spread').value}
 }
 const metric=()=>s.mode==='target'?'P90 error':s.mode==='min'?'P90':'P10'
 const ranked=()=>filter?rows.filter(row=>row.front):rows
 const count=8
 function list(){
  const arr=ranked(),pages=Math.ceil(arr.length/count)
  pg=clamp(pg,0,pages-1)
  $('list').innerHTML=`<div class="row14"><span>Rank</span><span>Nominal</span><span>${metric()}</span><span>Change</span></div>`+
  arr.slice(pg*count,(pg+1)*count).map(row=>`<button class="row14" aria-pressed="${row===picked}" data-rank="${row.rank}"><span>${row.rank}</span><span>${n(row.nominal)}</span><span>${n(row.score)}</span><span>${n(row.cost)}%</span></button>`).join('')
  $('prev').disabled=!pg;$('next').disabled=pg>=pages-1
  $('page').textContent=(pg+1)+' / '+pages
 }
 function choose(row,focus=false){
  picked=row
  const part=r.parts[s.output],obj=heading(part.out,part.unit),label=metric()
  const graph=chart(rows,baseline,picked,label+' · '+obj)
  $('map').innerHTML=graph.html
  $('map').onclick=e=>{
   const rect=$('map').querySelector('svg').getBoundingClientRect()
   const pt=graph.pick((e.clientX-rect.left)*600/rect.width,(e.clientY-rect.top)*308/rect.height)
   if(!pt.front){filter=false;$('filter').selectedIndex=0}
   choose(pt)
  }
  const comparison=(title,from,to)=>`<div class="compare14"><span>${title}</span><output>${n(from)}</output><output>${n(to)}</output></div>`
  $('choice').innerHTML=`<div class="compare14"><h2>Design ${row.rank}</h2><span>Baseline</span><span>Selected</span></div>
  ${comparison(label+' · '+obj,baseline.score,row.score)}
  ${comparison('Nominal · '+obj,baseline.nominal,row.nominal)}
  ${fields.map(([t,u],i)=>comparison(heading(t,u),s.base[i],row.v[i])).join('')}
  <div class="actions12">
  <a class="button primary" id="op-build">Open in builder</a>
  <a class="button" id="op-audit">Tolerances</a><a class="button" id="op-test">Calibrate</a>
  <button id="op-save">Save trial</button></div>`
  document.getElementById('op-audit').href=link('tolerances',row.v,{output:s.output,spread:s.spread,...(s.mode==='target'?{target:s.target}:{})})
  $('build').href=link('builder',row.v);$('test').href=link('validate',row.v)
  $('save').onclick=()=>save(row.v,r.name+' · Design '+row.rank,{response:part.out,nominal:row.nominal,score:row.score,p10:row.low,p90:row.high,change:row.cost},encodeRecipe(s,row.rank))
  pg=Math.floor(ranked().indexOf(row)/count);list()
  if(focus)$('list').querySelector('[aria-pressed=true]')?.focus({preventScroll:true})
  set(row.v,encodeRecipe(s,row.rank))
 }
 function run(rank){
  const next=form()
  if(!next)return
  s=next;({baseline,rows}=search(r,s));filter=false;$('filter').selectedIndex=0
  $('warning').textContent=''
  $('count').textContent=rows.length+' designs · '+(repeats*rows.length).toLocaleString('en')+' trials'
  choose(rows[rank-1]||rows[0])
 }
 $('controls').oninput=()=>{constraints();$('warning').textContent='Run search to update the results.'}
 $('controls').onsubmit=e=>{e.preventDefault();run(1);if(!$('warning').textContent&&window.innerWidth<=1000)$('results').scrollIntoView({block:'start'})}
 $('reset').onclick=()=>{go(link('optimize',initial.base))}
 $('list').onclick=e=>{const item=e.target.closest('[data-rank]');if(item)choose(rows[+item.dataset.rank-1],true)}
 $('filter').onchange=()=>{filter=$('filter').selectedIndex===1;pg=0;list()}
 $('prev').onclick=()=>{pg--;list()};$('next').onclick=()=>{pg++;list()}
 $('csv').onclick=()=>{
  const p=r.parts[s.output],title=heading(p.out,p.unit)
  const columns=['rank','pareto','change_pct','nominal '+title,'p10 '+title,'p90 '+title,metric()+' '+title,...fields.map(([t,u])=>heading(t,u))]
  download(r.id+'-designs.csv',[columns.join(','),...rows.map(v=>[v.rank,+v.front,v.cost,v.nominal,v.low,v.high,v.score,...v.v].join(','))].join('\n'),'text/csv')
 }
 $('json').onclick=()=>download(r.id+'-study.json',JSON.stringify({schema:'robust-search/1',robot:r.id,model:r.model,inputs:fields,output:r.parts[s.output],recipe:s,repeats,selected:picked.rank,baseline,rows},null,2),'application/json')
 run(+q.get('optRank'))
}

