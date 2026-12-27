import {forecast,meanScores} from './forecast.js'

export const horizons=[1,5,10,25]
const reps=4000,seed=8388
const methods=['Stationary','Last velocity','Ridge']
const fmt=x=>String(+x.toPrecision(4))
const signed=x=>(x>0?'+':'')+fmt(x)
const percent=x=>x===null?'—':signed(100*x)+'%'
const avg=a=>a.reduce((s,v)=>s+v,0)/a.length

// One draw represents an entire file, never an overlapping time window.
// Use the same resampling indices for every forecast horizon and baseline.
export function paired(scores,baseline){
 if(![0,1].includes(baseline)||scores.length===0)throw Error('Choose a baseline and at least one track.')
 const delta=scores.map(s=>s.rmse[baseline]-s.rmse[2]),mean=avg(delta)
 const reference=avg(scores.map(s=>s.rmse[baseline]))
 let state=seed
 const samples=[]
 for(let k=0;k<reps;k++){
  let sum=0
  for(let j=0;j<delta.length;j++){
   state=(Math.imul(1664525,state)+1013904223)>>>0
   sum+=delta[Math.floor(state*delta.length/4294967296)]
  }
  samples.push(sum/delta.length)
 }
 samples.sort((a,b)=>a-b)
 const pct=f=>samples[Math.ceil(reps*f)-1]
 return {mean,change:reference?mean/reference:null,wins:delta.filter(x=>x>0).length,
  ties:delta.filter(x=>x===0).length,n:delta.length,low:pct(.025),high:pct(.975)}
}
export function benchmarkHorizon(tracks,steps,group=false){
 const scores=forecast(tracks,steps,group).map((row,i)=>{
  const {windows,name,rmse,weights,lambda}=row
  const worst=windows.reduce((w,p,j)=>p.errors[2]>windows[w].errors[2]?j:w,0)
  const train=group?tracks.filter(x=>x.group!==row.group).length:tracks.length-1
  return {i,name,group:row.group,rmse,weights,lambda,train,n:windows.length,worst,peak:windows[worst].errors[2]}
 })
 const buckets=Array.from(new Set(scores.map(r=>r.group))).map(label=>{
  const subset=scores.filter(r=>r.group===label)
  return {label,n:subset.length,mean:meanScores(subset)}
 })
 return {steps,group,scores,buckets,mean:meanScores(scores),both:scores.filter(r=>r.rmse[2]<Math.min(r.rmse[0],r.rmse[1])).length,comparisons:[paired(scores,0),paired(scores,1)]}
}
export function benchmarkTable(items){
 return [['holdout','horizon_ms','track','group','training_tracks','windows','stationary_rmse_um','velocity_rmse_um','ridge_rmse_um','gain_vs_stationary_um','gain_vs_velocity_um','worst_ridge_um','worst_origin_frame','lambda',...Array.from({length:8},(_,i)=>'weight_'+(i+1))],
 ...items.flatMap(item=>item.scores.map(r=>[item.group?'group':'track',item.steps*40,r.name,r.group,r.train,r.n,...r.rmse,r.rmse[0]-r.rmse[2],r.rmse[1]-r.rmse[2],r.peak,r.worst+8,r.lambda,...r.weights]))]
}
export function benchmarkSummary(items){
 return [['holdout','horizon_ms','baseline','tracks','baseline_mean_um','ridge_mean_um','mean_gain_um','low_um','high_um','wins','ties','beats_both','seed','resamples'],
 ...items.flatMap(item=>item.comparisons.map((p,k)=>[item.group?'group':'track',item.steps*40,methods[k],p.n,item.mean[k],item.mean[2],p.mean,p.low,p.high,p.wins,p.ties,item.both,seed,reps]))]
}
export function trackBenchmarkPage({root,tracks,download,save}){
 const q=new URLSearchParams(location.search)
 let h=horizons.includes(+q.get('steps'))?+q.get('steps'):5
 const $=id=>document.getElementById(id)
 root.innerHTML=`<div class="catalog12 studio14 lab15 lab17"><div class="title12"><h1>Forecast benchmark</h1><div class="tools15"><button id="bmCSV">Track CSV</button><button id="bmSummary">Summary CSV</button><button id="bmSave" class="primary">Save benchmark</button></div></div>
 <div class="grid15"><div class="left15"><section class="panel12"><div class="line12"><h2>Reduction in endpoint RMSE</h2><span>µm · 95% bootstrap interval</span></div>
 <div id="bmPlot"></div><p id="bmText"></p></section>
 <section class="panel12"><div class="line12"><h2>Errors by track</h2><span id="bmUnits"></span></div><p>Open a row at the largest prediction error for that track.</p><div id="bmTable"></div></section></div>
 <div class="right15"><section class="panel12"><h2>Evaluation</h2>
 <label class="control15">Hold out<select id="bmGroup"><option value="0">One track</option><option value="1">Entire group</option></select></label>
 <label class="control15">Reference<select id="bmBase"><option value="0">Stationary</option><option value="1">Last velocity</option></select></label>
 <div id="bmScores"></div></section>
 <section class="panel12"><h2>Model check</h2><p id="bmInsight"></p><p>Ridge regression uses eight previous steps. Each fit excludes the test file or every file with the same group label.</p>
 <details><summary>Sampling assumptions</summary><p>4,000 paired resamples of per-track scores, seed 8388. All tracks carry equal weight. The interval describes this set of errors. Training sets overlap and tracks may be related, so it can understate uncertainty for another experiment.</p></details>
 <p>Smita Sontakke · Figshare CC0 · 25 fps. This is an independent analysis of published tracks.</p></section>
 <div class="refs12"><a href="/datasets">Source tracks</a><a href="/trajectory-fit">Fit a trajectory</a></div></div></div></div>`
 $('bmGroup').value=q.get('group')==='1'?'1':'0'
 $('bmBase').value=q.get('baseline')==='0'?'0':'1'
 const cache=new Map()
 const csv=(name,table)=>download(name+'.csv',table.map(row=>row.join(',')).join('\n'),'text/csv')
 function draw(){
  const group=+$('bmGroup').value,baseline=+$('bmBase').value
  if(!cache.has(group))cache.set(group,horizons.map(k=>benchmarkHorizon(tracks,k,!!group)))
  const all=cache.get(group),a=all.find(t=>t.steps===h),b=a.comparisons[baseline]
  const bound=Math.max(...all.flatMap(t=>[Math.abs(t.comparisons[baseline].low),Math.abs(t.comparisons[baseline].high)]),1e-8)
  const pos=x=>50+48*x/bound
  $('bmPlot').innerHTML=all.map(t=>{
   const z=t.comparisons[baseline]
   return `<button aria-pressed="${t===a}" data-ms="${t.steps}" title="Interval ${signed(z.low)} to ${signed(z.high)} µm"><span>${t.steps*40} ms</span><span class="whisk17"><i style="left:${pos(z.low)}%;width:${pos(z.high)-pos(z.low)}%"></i><b style="left:${pos(z.mean)}%"></b></span><output>${signed(z.mean)}</output></button>`
  }).join('')
  $('bmText').textContent='Positive values favour ridge. At '+h*40+' ms the mean gain is '+signed(b.mean)+' µm ('+signed(b.low)+' to '+signed(b.high)+').'
  const cols=r=>r.map(x=>'<span>'+x+'</span>').join('')
  $('bmTable').innerHTML='<div>'+cols(['Track','Base','Ridge','Gain'])+'</div>'+a.scores.map(t=>`<a href="/forecast?track=${t.i}&steps=${h}&window=${t.worst}&group=${group}">${cols([t.name.replace('_data',' · ').replace('.txt',''),fmt(t.rmse[baseline]),fmt(t.rmse[2]),signed(t.rmse[baseline]-t.rmse[2])])}</a>`).join('')
  $('bmUnits').textContent=h*40+' ms · µm'
  $('bmScores').innerHTML=methods.map((m,i)=>`<div class="read14"><span>${m}</span><output>${fmt(a.mean[i])} µm</output></div>`).join('')
  $('bmInsight').textContent='Ridge beats '+methods[baseline].toLowerCase()+' on '+b.wins+' of '+b.n+' tracks and both baselines on '+a.both+'.'
  const settings={lab:'track-benchmark',steps:h,group,baseline}
  history.replaceState({},'','/track-benchmark?'+new URLSearchParams(settings))
  $('bmCSV').onclick=()=>csv('forecast-by-track',benchmarkTable(all))
  $('bmSummary').onclick=()=>csv('forecast-summary',benchmarkSummary(all))
  $('bmSave').onclick=()=>save('snapshot','Forecast comparison · '+40*h+' ms',{module:'ForecastBench',state:{settings,source:'Figshare CC0 · Smita Sontakke',results:b,table:benchmarkSummary(all)}})
 }
 $('bmGroup').onchange=$('bmBase').onchange=draw
 $('bmPlot').onclick=e=>{const t=e.target.closest('[data-ms]');if(t){h=+t.dataset.ms;draw()}}
 draw()
}
