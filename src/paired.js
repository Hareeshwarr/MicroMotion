import {replicates,plan,sheet,readSheet,transfer,example,groups,analyse} from './paired-core.js'
import {settings as simulator} from './resilience-core.js'
const $=key=>document.getElementById('pr19'+key)
const N=x=>x==null?'—':String(+x.toPrecision(4))
const sign=x=>x==null?'—':(x>0?'+':'')+N(x)
const interval=a=>a.interval?a.interval.map(sign).join(' to '):'Unavailable'
const metric=(label,value)=>`<div class="prMetric"><span>${label}</span><output>${value}</output></div>`
const source={demo:'Synthetic example',csv:'Imported CSV · unverified',sim:'Simulated · controller test'}
const line=(x,y,u,v,c='var(--border)')=>`<path d="M${x} ${y}L${u} ${v}" stroke="${c}"/>`
function plot(a,w){
 const left=84,right=w-14
 const D=a.differences,range=Math.max(...D.map(Math.abs),1e-12)*1.07
 const y=d=>107-88*d/range,x=i=>left+(i+.5)*(right-left)/a.n
 const tick=(x,y,t,anchor='end')=>`<text x="${x}" y="${y}" text-anchor="${anchor}">${t}</text>`
 const ticks=[-range,-range/2,0,range/2,range].map(d=>line(left,y(d),right,y(d),d?'var(--border)':'var(--g3)')+tick(left-8,y(d)+4,N(d))).join('')
 const dots=D.map((d,i)=>`<path d="M${x(i)} 107V${y(d)}" stroke="${d>0?'var(--ice)':'var(--g2)'}" opacity=".65"/><circle cx="${x(i)}" cy="${y(d)}" r="${Math.min(3.2,Math.max(1.3,(right-left)/a.n*.3))}" fill="${d>0?'var(--ice)':'var(--g2)'}"/>`).join('')
 const marks=a.n>1?tick(left,219,'1','start')+tick(right,219,a.n):''
 return `<svg viewBox="0 0 ${w} 227" role="img" aria-label="Error reduction per pair in millimetres. Values above zero favour Robust.">
 ${ticks+dots+marks}${tick((left+right)/2,219,'Pair','middle')}
 <g id="pr19cursor">${line(0,10,0,198,'var(--g3)')}<circle id="pr19dot" r="5" stroke="var(--g1)" stroke-width="2" fill="var(--bg)"/></g></svg>`
}
function histogram(a,w){
 if(!a.boot.length)return ''
 const peak=a.boot.at(-1),base=a.boot[0],pad=Math.max((peak-base)*.04,Math.abs(base)*1e-5,1e-12)
 const lo=base-pad,hi=peak+pad,W=w-18
 const x=d=>9+(d-lo)*W/(hi-lo),bars=Array(48).fill(0)
 a.boot.forEach(d=>bars[Math.min(47,Math.floor((x(d)-9)*48/W))]++)
 const top=Math.max(...bars),[l,h]=a.interval
 return `<svg viewBox="0 0 ${w} 125" role="img" aria-label="Bootstrap distribution of mean error reduction. Central 95 percent shaded.">
 <rect x="${x(l)}" width="${Math.max(1,x(h)-x(l))}" y="4" height="95" fill="var(--ice)" opacity=".1"/>
 ${bars.map((count,i)=>`<rect x="${9+i*W/48}" y="${99-count*87/top}" width="${W/48-1}" height="${count*87/top}" fill="var(--ice)" opacity=".68"/>`).join('')}
 ${lo<0&&hi>0?line(x(0),5,x(0),100,'var(--g1)'):''}
 ${line(9,99,w-9,99)}
 <text x="8" y="119">${N(lo)}</text><text x="${w-8}" y="119" text-anchor="end">${N(hi)}</text></svg>`
}
export function pairedPage({root,download,save,go}){
 const q=new URLSearchParams(location.search)
 const integer=(key,lo,hi,fallback)=>q.get(key)?.trim()&&Number.isInteger(+q.get(key))&&+q.get(key)>=lo&&+q.get(key)<=hi?+q.get(key):fallback
 let seed=integer('seed',0,4294967295,8388),count=integer('planned',2,1024,24)
 let rows=example(seed),kind='demo',filter=-1,subset,summary,sets,idx=0,width=680,dead=false
 let back='/resilience',issue=q.get('demo')==='0'?'Reimport the original CSV or transfer the simulation again. Showing a synthetic example.':''
 if(q.get('transfer')==='1'){
  try{
   const data=JSON.parse(sessionStorage.getItem('mm.paired.19'))
   rows=transfer(data);kind='sim'
   const origin=simulator(new URLSearchParams(data.settings))
   seed=origin.seed
   back+='?'+new URLSearchParams(origin)
  }catch{issue='The simulated batch is unavailable. Showing a synthetic example.'}
 }
 root.innerHTML=`<div class="catalog12 studio14 lab15 pr19">
 <div class="title12"><h1>Paired trials</h1><div class="tools15"><button id="pr19report">Export report</button><button class="primary" id="pr19import">Import CSV</button><input hidden type="file" accept=".csv,text/csv" id="pr19file"></div></div>
 <div id="pr19error" role="alert"></div>
 <div class="grid15"><div class="left15"><section class="panel12">
 <div class="line12"><h2>RMSE reduction · mm</h2><span id="pr19origin"></span></div>
 <p id="pr19caption"></p><div id="pr19plot"></div>
 <div class="prBar"><output id="pr19id"></output><input type="range" id="pr19slider" min="0" step="1" aria-label="Inspect pair"><output id="pr19label"></output></div>
 <div id="pr19point"></div>
 </section>
 <section class="panel12"><div class="line12"><h2>Mean reduction · mm</h2><span>95% bootstrap interval</span></div>
 <div id="pr19estimate"></div><div id="pr19hist"></div><p id="pr19uncert"></p>
 </section>
 <section class="panel12"><h2>Order comparison</h2><div id="pr19order"></div></section>
 <details class="model12"><summary>Methods and limits</summary>
 <p>Each pair contains two tracking RMSE values in millimetres from the same condition. Positive differences favour Robust. A pair is one independent experimental unit. Repeated samples of the same run or correlated trials overstate precision.</p>
 <p>We resample whole pairs with replacement within each condition, keeping group sizes fixed. The central 95% of 4,096 resampled means gives a percentile interval conditional on this mix. This estimate is exploratory, especially with small samples or little variability.</p>
 <p>The exact two-sided sign test compares win and loss counts against independent fair signs within each condition. Exact ties are removed. It tests the direction of change, separate from the mean reduction. Results are unadjusted for comparisons across conditions.</p>
 <p>The example uses 36 generated pairs with constructed differences. Simulated results describe model scenarios. Imported CSV values are supplied by the user. Order gaps can reflect drift or differences in the condition mix. They do not establish causation.</p>
 </details></div>
 <div class="right15"><section class="panel12"><h2>Tracking error · mm</h2><div id="pr19stats"></div></section>
 <section class="panel12"><h2>Conditions</h2><div id="pr19groups"></div><p>Choose a row to inspect that subset.</p></section>
 <section class="panel12"><h2>Randomised run sheet</h2><form id="pr19form">
 <label class="control15">Pairs<input id="pr19count" type="number" required min="2" max="1024" value="${count}"></label>
 <label class="control15">Plan seed<input id="pr19seed" type="number" required min="0" max="4294967295" value="${seed}"></label>
 <label class="prCopy"><input id="pr19copy" type="checkbox">Match current conditions</label>
 <button id="pr19blank">Download blank CSV</button></form>
 <p>Each row is one matched pair. Follow the first-controller column and fill both labelled RMSE cells in mm. Keep the pair numbers in sequence.</p>
 <p>Imported values stay in this tab.</p><button id="pr19reset">Load synthetic example</button></section>
 <div class="refs12"><a id="pr19back">Controller testing</a><a href="/servo">Shuttle control</a></div></div></div></div>`
 $('back').href=back;$('error').textContent=issue
 function seek(i){
  idx=i
  const r=subset[i],d=summary.differences[i]
  $('slider').value=i;$('id').textContent='Pair '+r.id;$('label').textContent=r.condition+(r.first?' · '+r.first+' first':'')
  $('point').innerHTML=metric('Nominal',N(r.nominal))+metric('Robust',N(r.robust))+metric('Reduction',sign(d))
  const range=Math.max(...summary.differences.map(Math.abs),1e-12)*1.07
  $('cursor').setAttribute('transform','translate('+(84+(i+.5)*(width-98)/summary.n)+' 0)')
  $('dot').setAttribute('cy',107-88*d/range)
 }
 function draw(){
  width=Math.max(315,Math.min(860,$('plot').clientWidth||660))
  $('plot').innerHTML=plot(summary,width);$('hist').innerHTML=histogram(summary,width);seek(idx)
 }
 function show(next=-1){
  filter=next
  sets=groups(rows);subset=filter<0?rows:sets[filter].rows
  summary=analyse(subset,seed)
  const {n,wins,losses,ties,nominal,robust,effect,ab,ba,p,orderGap,small}=summary
  idx=summary.differences.reduce((k,x,i,a)=>x<a[k]?i:k,0)
  $('origin').textContent=source[kind]
  $('caption').textContent=(filter<0?'All conditions':sets[filter].label)+' · '+n+' pairs. Positive values favour Robust.'
  $('slider').max=n-1
  $('estimate').innerHTML=metric('Mean',sign(effect))+metric('Interval',interval(summary))
  $('uncert').textContent=(!summary.interval?'The interval needs at least two pairs per condition.':small?'Small condition samples limit precision.':'4,096 resamples within conditions · seed '+seed+'.')
  $('stats').innerHTML=metric('Nominal mean',N(nominal))+metric('Robust mean',N(robust))+metric('Wins / losses / ties',[wins,losses,ties].join(' / '))+metric('Sign test · p',p==null?'All tied':p<.0001?'&lt;0.0001':N(p))
  $('order').innerHTML=ab.n+ba.n===n?metric('Nominal first · '+ab.n,sign(ab.effect))+metric('Robust first · '+ba.n,sign(ba.effect))+metric('Difference · mm',sign(orderGap))+'<p>Mean reductions by run order. The gap subtracts Robust-first from Nominal-first.</p>':'<p>Simulated pairs share a scenario. They have no physical run order.</p>'
  const row=(label,values,i,d)=>`<button data-index="${i}" aria-pressed="${i===filter}"><span>${label}</span><span>${values.length}</span><output>${sign(d)}</output></button>`
  $('groups').innerHTML='<div><span>Condition</span><span>Pairs</span><span>Mean Δ</span></div>'+row('All',rows,-1,analyseMean(rows))+sets.map((g,i)=>row(g.label,g.rows,i,g.effect)).join('')
  $('copy').onchange()
  draw()
 }
 function analyseMean(all){return all.reduce((v,r)=>v+(r.nominal-r.robust),0)/all.length}
 $('groups').onclick=e=>{
  const b=e.target.closest('button')
  if(!b)return
  const i=+b.dataset.index;show(i);$('groups').querySelector('[aria-pressed=true]').focus({preventScroll:true})
  if(innerWidth<=940)$('caption').scrollIntoView({block:'center'})
 }
 $('slider').oninput=e=>seek(+e.target.value)
 $('plot').onpointerdown=e=>{
  const rect=$('plot').getBoundingClientRect()
  seek(Math.min(summary.n-1,Math.max(0,Math.floor(((e.clientX-rect.left)*width/rect.width-84)/(width-98)*summary.n))))
 }
 $('copy').onchange=()=>{
  const checked=$('copy').checked
  $('count').disabled=checked;$('count').value=checked?rows.length:count
 }
 $('count').onchange=()=>{if($('count').validity.valid)count=+$('count').value}
 $('form').onsubmit=e=>{
  e.preventDefault()
  const labels=$('copy').checked?rows.map(r=>r.condition):null
  download('paired-plan-'+$('seed').value+'.csv',sheet(plan(+$('count').value,+$('seed').value,labels)),'text/csv')
 }
 $('reset').onclick=()=>go('/paired')
 $('import').onclick=()=>$('file').click()
 $('file').onchange=async e=>{
  const f=e.target.files[0]
  if(!f)return
  e.target.value=''
  try{
   if(f.size>250000)throw Error('Choose a CSV under 250 kB.')
   const parsed=readSheet(await f.text());if(dead)return
   rows=parsed;kind='csv';$('error').textContent='';show()
  }catch(e){if(!dead)$('error').textContent=e.message+' Existing results are unchanged.'}
 }
 $('report').onclick=()=>{
  const a=summary
  const lines=['# Paired tracking error','',source[kind]+' · '+(filter<0?'All conditions':sets[filter].label)+' · '+a.n+' pairs',
   '','Nominal mean RMSE · '+N(a.nominal)+' mm','Robust mean RMSE · '+N(a.robust)+' mm',
   'Mean reduction (nominal minus robust) · '+sign(a.effect)+' mm','95% stratified bootstrap interval · '+interval(a)+' mm',
   'Robust wins / losses / ties · '+[a.wins,a.losses,a.ties].join(' / '),'Exact two-sided sign test · p = '+N(a.p),
   'Mean reduction difference by order (Nominal first minus Robust first) · '+(a.orderGap==null?'Unavailable':sign(a.orderGap)+' mm'),
   '', 'Independent matched pairs assumed. Ties excluded from the sign test. Intervals use '+replicates+' percentile bootstrap draws, fixed condition sizes and seed '+seed+'. Condition comparisons are exploratory.',
   '', 'Condition | Pairs | Mean reduction (mm)','---|---:|---:',...groups(subset).map(g=>[g.label,g.rows.length,sign(g.effect)].join(' | '))]
  download('paired-'+kind+'.md',lines.join('\n'),'text/markdown')
 }
 show()
 const ro=new ResizeObserver(()=>{if(!dead&&width!==Math.max(315,Math.min(860,$('plot').clientWidth||660)))draw()})
 ro.observe($('plot'))
 return ()=>{dead=true;ro.disconnect()}
}
