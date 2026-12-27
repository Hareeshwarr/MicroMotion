// Direct multi-horizon ridge regression of displacement from increments.
// Shared coefficients across x and y preserve rotations, with no intercept.
const lags=8
const vec=n=>Array(n).fill(0)
function features(p,i,d){return vec(lags).map((_,k)=>p[i-k][d]-p[i-k-1][d])}
const dot=(a,b)=>a.reduce((s,x,j)=>s+x*b[j],0)
function statistics({samples:p},h){
 const m=vec(lags).map(()=>vec(lags+1))
 for(let i=lags;i<p.length-h;i++)for(let d=1;d<=2;d++){
  const x=features(p,i,d);x.push(p[i+h][d]-p[i][d])
  for(let j=0;j<lags;j++)for(let k=0;k<=lags;k++)m[j][k]+=x[j]*x[k]
 }
 return m
}
function fit(stats,test,excluded){
 const m=vec(lags).map(()=>vec(lags+1))
 stats.forEach((s,i)=>{if(i!==test&&!excluded?.has(i))s.forEach((row,j)=>row.forEach((x,k)=>m[j][k]+=x))})
 const lambda=Math.max(1e-8,.01*m.reduce((s,r,j)=>s+r[j],0)/lags)
 m.forEach((row,i)=>row[i]+=lambda)
 // The regularised normal equations are positive definite.
 for(let i=0;i<lags;i++){
  const f=m[i][i];m[i]=m[i].map(v=>v/f)
  for(let j=0;j<lags;j++)if(i!==j){
   const d=m[j][i]
   m[j]=m[j].map((v,k)=>v-d*m[i][k])
  }
 }
 return {weights:m.map(a=>a[lags]),lambda}
}
export function forecast(tracks,h,byGroup=false){
 if(byGroup&&new Set(tracks.map(t=>t.group)).size<2)throw Error('At least two groups needed.')
 if(![1,5,10,25].includes(h)||tracks.length<2||tracks.some(t=>t.samples.length<=lags+h))throw Error('Forecast requires at least two regularly sampled tracks.')
 const stats=tracks.map(t=>statistics(t,h))
 return tracks.map(({name,group,samples:p},t)=>{
  const {weights,lambda}=fit(stats,t,byGroup?new Set(tracks.flatMap((z,i)=>z.group===group?[i]:[])):null)
  const windows=[],sums=[0,0,0]
  for(let i=lags;i<p.length-h;i++){
   const [time,x,y]=p[i],target=p[i+h].slice(1),origin=[x,y]
   const points=[origin,origin.map((c,k)=>c+h*(c-p[i-4][k+1])/4),origin.map((c,k)=>c+dot(weights,features(p,i,k+1)))]
   const errors=points.map(([a,b],k)=>{
    const e=Math.hypot(a-target[0],b-target[1])
    sums[k]+=e*e
    return e
   })
   windows.push({time,i,target,points,errors})
  }
  return {name,group,weights,lambda,windows,rmse:sums.map(x=>Math.sqrt(x/windows.length))}
 })
}
export const meanScores=rows=>rows[0].rmse.map((_,i)=>rows.reduce((s,row)=>s+row.rmse[i],0)/rows.length)
const labels=['Stationary','Last velocity','Ridge model']
const $=id=>document.getElementById(id)
const N=v=>Number(v.toPrecision(4))
function trace(p,w,h){
 const track=p.slice(w.i-16<0?0:w.i-16,w.i+h+1).map(x=>x.slice(1))
 const all=track.concat(w.points)
 const limits=[0,1].map(d=>{const vs=all.map(q=>q[d]);return [Math.min(...vs),Math.max(...vs)]})
 const scale=Math.max(.001,(limits[0][1]-limits[0][0])/474,(limits[1][1]-limits[1][0])/240)
 const [x0,y0]=limits.map(([a,b])=>(a+b)/2)
 const x=a=>300+(a-x0)/scale,y=b=>155-(b-y0)/scale
 const pair=([a,b])=>x(a)+','+y(b)
 const seg=(a,b)=>`<polyline fill="none" stroke="currentColor" stroke-width="2" points="${track.slice(a,b).map(pair).join(' ')}"/>`
 const line=10**Math.floor(Math.log10(scale*100)),bar=[5,2,1].map(k=>line*k).find(v=>v<=scale*100)
 const l=track.length-h-1
 return `<svg role="img" aria-label="Observed path with predicted endpoints" viewBox="0 0 600 345">
 <defs><pattern width="30" height="30" id="mmGrid" patternUnits="userSpaceOnUse"><path d="M0,30V0H30" fill="none" stroke="var(--border)"/></pattern></defs><rect width="600" height="345" fill="url(#mmGrid)"/>
 <g opacity=".52">${seg(0,l+1)}</g>${seg(l)}
 ${w.points.map((point,i)=>`<g transform="translate(${pair(point)})" stroke="${i===2?'var(--trace)':'var(--g1)'}" stroke-width="2.5" fill="var(--bg)"><title>${labels[i]}</title>${['<rect x="-5" y="-5" width="10" height="10"/>','<path d="M0 -7L7 0 0 7 -7 0Z"/>','<circle r="6"/>'][i]}</g>`).join('')}
 <g transform="translate(${pair(w.target)})" stroke="var(--g1)" stroke-width="2"><path d="M-8 -8L8 8M-8 8L8 -8"/></g>
 <path d="M22 317v5h${bar/scale}v-5" fill="none" stroke="var(--g2)" stroke-width="2"/><text x="22" y="308" font-size="17" fill="var(--g2)">${N(bar)} µm</text></svg>`
}
export function forecastPage({root,tracks,download,save}){
 const q=new URLSearchParams(location.search)
 const group=q.get("group")==="1"
 let h=[1,5,10,25].includes(+q.get('steps'))?+q.get('steps'):5
 let t=Number.isInteger(+q.get('track'))&&tracks[+q.get('track')]?+q.get('track'):0
 let j=Math.max(0,Math.floor(+q.get('window')||0)),rows
 root.innerHTML=`<div class="catalog12 studio14"><div class="title12"><h1>Motion forecast</h1><div class="actions12"><button id="fcCSV">Export errors</button><button id="fcSave" class="primary">Save benchmark</button></div></div>
 <div class="bench12"><div><section class="panel12">
 <div class="line12"><h2>Held-out trajectory</h2><select id="fcTrack" aria-label="Track">${tracks.map((r,i)=>`<option value="${i}" ${t===i?'selected':''}>${r.name}</option>`).join('')}</select></div>
 <div id="fcTrace"></div><div id="fcKey">□ Stationary　◇ Last velocity　<span>○ Ridge</span>　× Observed</div>
 <div class="line12"><label for="fcFrame">Forecast origin</label><output id="fcTime"></output></div>
 <input type="range" id="fcFrame" min="0" step="1">
 <div class="line12"><button id="fcWorst">Largest ridge error</button><button id="fcBest">Smallest ridge error</button></div>
 </section>
 <section class="panel12"><h2>Errors by track</h2><p>Endpoint RMSE in µm. Select a row to inspect its trajectory.</p><div id="fcList"></div></section></div>
 <div>
 <section class="panel12"><h2>Prediction settings</h2><label class="select14">Horizon<select id="fcH">${[1,5,10,25].map(k=>`<option value="${k}" ${k===h?'selected':''}>${40*k} ms</option>`).join('')}</select></label>
 <div id="fcResult"></div></section>
 <section class="panel12"><h2>Test method</h2><p>${group?'All files from the current group are excluded from training.':'Each track is predicted by a model trained on the other 19.'} Ridge regression uses the previous eight displacements. The velocity baseline extrapolates over the last four frames.</p>
 <p>The score is the mean of 20 per-track endpoint RMSE values. Overlapping windows are correlated. Holding out files does not establish independence between experimental conditions.</p>
 <p>Confined microswimmers · Smita Sontakke, Figshare CC0 · 25 fps. <a href="/datasets">Source data</a></p>
 <details class="model12"><summary>Fitted coefficients</summary><p id="fcWeights"></p></details></section>
 <div class="refs12"><a id="toBenchmark">Compare holdout methods</a><a id="fitTrack16" href="/trajectory-fit">Fit drift and scatter</a><a href="/motion">Motion fault study</a><a href="/tools/Tracker">Video tracker</a><a href="/notebook">Trial vault</a></div></div></div></div>`
 function display(){
  const row=rows[t],all=row.windows
  j=Math.min(j,all.length-1)
  $('fcTrack').value=t;$('fcFrame').max=all.length-1;$('fcFrame').value=j
  $('fcTime').textContent=all[j].time.toFixed(2)+' s'
  $('fcTrace').innerHTML=trace(tracks[t].samples,all[j],h)
  const scores=meanScores(rows)
  const line=(label,values)=>`<div class="score14"><span>${label}</span>${values.map(v=>`<span>${typeof v==='number'?N(v):v}</span>`).join('')}</div>`
  $('fcResult').innerHTML=`<p>Endpoint errors in µm</p>`+line('Method',['Now','Track','Mean'])+labels.map((s,k)=>line(s,[all[j].errors[k],row.rmse[k],scores[k]])).join('')+`<p>${labels[scores.indexOf(Math.min(...scores))]} has the lowest mean error at ${40*h} ms. Ridge beats both baselines on ${rows.filter(r=>r.rmse[2]<Math.min(...r.rmse.slice(0,2))).length} of 20 tracks.</p>`
  $('fcWeights').textContent='Newest first · '+row.weights.map(N).join(', ')+'. Shared X and Y weights, no intercept. Ridge penalty '+N(row.lambda)+' equals 1% of the mean diagonal of the training Gram matrix.'
  $('fitTrack16').href='/trajectory-fit?track='+t+'&lag='+h
  const s={track:t,steps:h,window:j,group:+group}
  $('toBenchmark').href='/track-benchmark?steps='+h+'&group='+Number(group)
  history.replaceState({},'','/forecast?'+new URLSearchParams(s))
  $('fcSave').onclick=()=>save('snapshot','Motion forecast · '+40*h+' ms',{module:'ForecastBench',state:{settings:s,results:{meanRMSE:scores},source:'Figshare CC0 · Smita Sontakke',table:[['Track',...labels],...rows.map(z=>[z.name,...z.rmse])]}})
  $('fcList').querySelectorAll('button').forEach((b,i)=>b.setAttribute('aria-pressed',String(t===i)))
 }
 function compute(){
  rows=forecast(tracks,h,group)
  $('fcList').innerHTML='<div><span>Track</span><span>Stationary</span><span>Velocity</span><span>Ridge</span></div>'+rows.map((z,i)=>`<button data-fc="${i}"><span>${z.name.replace('_data',' · ').replace('.txt','')}</span>${z.rmse.map(s=>`<span>${N(s)}</span>`).join('')}</button>`).join('')
  display()
 }
 $('fcList').onclick=e=>{const b=e.target.closest('button');if(b){t=+b.dataset.fc;display();$('fcTrace').scrollIntoView({block:'center'})}}
 $('fcTrack').onchange=e=>{t=+e.target.value;display()}
 $('fcH').onchange=e=>{h=+e.target.value;compute()}
 $('fcFrame').oninput=e=>{j=+e.target.value;display()}
 for(const [id,dir] of [['fcBest',-1],['fcWorst',1]])$(id).onclick=()=>{j=rows[t].windows.reduce((m,w,i,arr)=>dir*(w.errors[2]-arr[m].errors[2])>0?i:m,0);display()}
 $('fcCSV').onclick=()=>download('held-out-'+h+'-frames.csv',['track,origin_s,horizon_ms,stationary_um,velocity_um,ridge_um',...rows.flatMap(z=>z.windows.map(w=>[z.name,w.time,40*h,...w.errors].join(',')))].join('\n'),'text/csv')
 compute()
}
