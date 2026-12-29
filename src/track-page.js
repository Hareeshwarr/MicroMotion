import {fitTrack,allowedLags,readXY} from './track-fit.js'
import {defaultConfig,link} from './arena-config.js'
const $=id=>document.getElementById(id)
const n=x=>x==null?'—':String(+x.toPrecision(4))
const fields=['lag','dt','speed','D','vx','vy','n','m','residual','baseline','rho']
const table=rows=>[['step_frames','step_s','drift_um_s','effective_D_um2_s','vx_um_s','vy_um_s','fit_count','test_count','test_RMSE_um','stationary_RMSE_um','lag1_residual'],...rows.map(a=>fields.map(k=>a[k]))]
function chart(p,a){
 const sampled=p.filter((_,i)=>i%a.lag===0)
 const q=sampled.slice(a.n)
 const center=q.map(([t])=>[t,q[0][1]+(t-q[0][0])*a.vx,q[0][2]+(t-q[0][0])*a.vy])
 const end=center.at(-1),radius=Math.sqrt(4*a.D*(end[0]-q[0][0]))
 const extent=d=>{
  const v=sampled.map(row=>row[d])
  return [Math.min(...v,end[d]-radius),Math.max(...v,end[d]+radius)]
 }
 const [l,r]=extent(1),[b,t]=extent(2),s=Math.max(.000001,(r-l)/530,(t-b)/226)
 const X=x=>300+(x-(l+r)/2)/s,Y=y=>136-(y-(t+b)/2)/s
 const path=(v,key)=>`<polyline class="${key}" points="${v.map(([,x,y])=>X(x).toFixed(2)+','+Y(y).toFixed(2)).join(' ')}"/>`
 const bar=10**Math.floor(Math.log10(s*120)),size=[5,2,1].map(k=>bar*k).find(x=>x<=s*120)
 return `<svg viewBox="0 0 600 306" role="img" aria-label="Measured track and drift extrapolation after the split">
 <defs><pattern id="tiles16" width="30" height="30" patternUnits="userSpaceOnUse"><path d="M0 30V0H30" fill="none" stroke="var(--border)"/></pattern></defs><rect width="600" height="306" fill="url(#tiles16)"/>
 <g stroke-width="2.6" fill="none" stroke="var(--g2)" stroke-linejoin="round">${path(sampled.slice(0,a.n+1),'training16')}${path(q,'observed16')}${path(center,'model16')}</g>
 <circle cx="${X(q[0][1])}" cy="${Y(q[0][2])}" r="5" fill="var(--g1)"/>
 <circle cx="${X(end[1])}" cy="${Y(end[2])}" r="${radius/s}" fill="none" stroke="var(--g3)" stroke-width="1.5"/>
 <path d="M22 281v5h${size/s}v-5" fill="none" stroke="var(--g1)" stroke-width="2"/><text x="22" y="270" fill="var(--g2)" font-size="16">${n(size)} µm</text></svg>`
}
export function trackPage({root,tracks,download,save}){
 const q=new URLSearchParams(location.search)
 let index=Number.isInteger(+q.get('track'))&&tracks[+q.get('track')]?+q.get('track'):0
 let lag=+q.get('lag')||5,custom=null
 root.innerHTML=`<div class="catalog12 studio14 lab15"><div class="title12"><h1>Trajectory fit</h1><div class="actions12"><button id="raw16">Export fit</button><button class="primary" id="save16">Save fit</button></div></div>
 <div class="grid15 fit16"><div class="left15">
 <section class="panel12"><div class="line12"><h2>Constant drift</h2><span id="meta16"></span></div><div id="canvas16"></div>
 <div class="legend16"><span>Training</span><span>Held out</span><span>Extrapolated</span></div>
 <p>White dot marks the split. The circle shows the predicted root mean square spread around the extrapolated endpoint.</p>
 <div id="scores16"></div><div id="warning16"></div></section>
 <section class="panel12"><h2>Time scale sensitivity</h2><p>Compare drift speed and effective diffusivity at different sampling intervals. Select a row to refit.</p><div id="levels16"></div></section>
 </div><div class="right15"><section class="panel12"><h2>Measurements</h2>
 <label class="control15">Track<select id="track16">${tracks.map((z,i)=>`<option value="${i}">${z.name}</option>`).join('')}</select></label>
 <label class="control15">Interval<select id="lag16"></select></label>
 <div class="tools15"><button id="upload16">Import XY</button><button id="sample16">Example CSV</button><input type="file" accept=".csv,text/csv" id="open16" hidden></div>
 <p role="alert" id="error16"></p><p id="source16"></p><details><summary>CSV format</summary><p>Use the header time_s,x_um,y_um with 40 to 20,000 regularly spaced measurements. Files stay in this tab.</p></details></section>
 <section class="panel12"><h2>Arena inputs</h2><div id="settings16"></div>
 <p>The arena uses drift magnitude as propulsion and scatter as isotropic diffusion. It resets background flow, heading noise and cohesion to zero. Steering changes the direction.</p><div class="tools15"><a class="button primary" id="arena16">Test in arena</a><a id="batch16">Run batch</a></div></section>
 <details class="model12"><summary>Method and limits</summary><p>The first 70% of non-overlapping displacements estimate mean drift. The sum of the two sample variances divided by four times the interval gives effective diffusivity. Measurement noise, turns and confinement can all contribute.</p><p>Test errors use one step from each measured origin. The dashed curve instead shows cumulative extrapolation from the split. The scatter circle assumes independent increments. A lag-one residual correlation above 0.3 in magnitude or a twofold discrepancy in scatter triggers a heuristic warning. Changing lag after seeing results makes this an exploratory test.</p></details>
 <div class="refs12"><a id="msdLink" href="/research/trajectories">Analyse displacement</a><a href="/datasets">Published trajectories</a><a id="match16">Match drift speed</a><a href="/track-benchmark">Forecast benchmark</a><a id="forecast16">Compare learned forecasts</a></div></div></div></div>`
 function show(){
  const p=custom||tracks[index].samples,lags=allowedLags(p)
  if(!lags.includes(lag))lag=lags.at(-1)
  const rows=lags.map(k=>fitTrack(p,k)),a=rows.find(v=>v.lag===lag)
  $('track16').value=custom?'-1':String(index)
  $('lag16').innerHTML=rows.map(z=>`<option value="${z.lag}" ${z===a?'selected':''}>${n(z.dt)} s</option>`).join('')
  $('source16').textContent=custom?'Local file · no upload':'Smita Sontakke · Figshare CC0 · 25 fps'
  $('meta16').textContent=a.n+' training steps · '+a.m+' held out'
  $('canvas16').innerHTML=chart(p,a)
  const line=(k,v)=>`<div class="read14"><span>${k}</span><output>${v}</output></div>`
  $('scores16').innerHTML=line('Held-out step RMSE',n(a.residual)+' µm')+line('Stationary RMSE',n(a.baseline)+' µm')+line('Residual correlation',n(a.rho))
  $('settings16').innerHTML=line('Drift speed',n(a.speed)+' µm/s')+line('Effective D',n(a.D)+' µm²/s')
  const alerts=[...a.alerts]
  if(a.exceeds)alerts.push('Arena limits exceeded. Maximums are 180 µm/s and 35 µm²/s.')
  $('warning16').textContent=alerts.join(' ');$('warning16').hidden=!alerts.length
  $('levels16').innerHTML='<div><span>Step · s</span><span>µm/s</span><span>D · µm²/s</span><span>RMSE · µm</span></div>'+rows.map(z=>`<button data-lag="${z.lag}" aria-pressed="${z===a}">${[z.dt,z.speed,z.D,z.residual].map(x=>`<span>${n(x)}</span>`).join('')}</button>`).join('')
  const cfg={...defaultConfig(),speed:a.speed,diffusion:a.D,flow:0,cohesion:0,noise:0}
  const extra=custom?{}:{measured:index,fitLag:lag}
  $('arena16').hidden=$('batch16').hidden=a.exceeds
  $('arena16').href=link('arena',cfg,extra);$('batch16').href=link('campaigns',cfg)
  $('match16').hidden=a.speed<1e-10||a.speed>1e9
  $('match16').href='/match?'+new URLSearchParams({target:+a.speed.toPrecision(7),band:Math.max(1e-10,+(.1*a.speed).toPrecision(5)),...(custom?{}:{track:index,lag})})
  $('msdLink').hidden=!!custom;$('msdLink').href='/research/trajectories?track='+index
  $('forecast16').hidden=!!custom;$('forecast16').href='/forecast?track='+index+'&steps='+([1,5,10,25].includes(lag)?lag:5)
  $('raw16').onclick=()=>download('fit-by-interval.csv',table(rows).map(r=>r.join(',')).join('\n'),'text/csv')
  $('save16').disabled=!!custom;$('save16').title=custom?'Export your local results as CSV. Raw data stays in this tab.':'Save and reopen this published track'
  const settings={track:index,lag,lab:'trajectory-fit'}
  $('save16').onclick=()=>save('snapshot','Trajectory fit · '+tracks[index].name,{module:'SwarmBench',state:{settings,source:'Figshare CC0 · Smita Sontakke',results:a,table:table(rows)}})
  history.replaceState({},'','/trajectory-fit'+(custom?'':'?track='+index+'&lag='+lag))
 }
 $('levels16').onclick=e=>{const btn=e.target.closest('button');if(btn){lag=+btn.dataset.lag;show()}}
 $('track16').onchange=e=>{
  const next=+e.target.value
  if(next===-1)return
  index=next;custom=null;$('track16').querySelector('[value="-1"]')?.remove()
  $('error16').textContent='';show()
 }
 $('lag16').onchange=e=>{lag=+e.target.value;show()}
 $('upload16').onclick=()=>$('open16').click()
 $('sample16').onclick=()=>download('published-example.csv',['time_s,x_um,y_um',...tracks[index].samples.map(a=>a.join(','))].join('\n'),'text/csv')
 $('open16').onchange=async e=>{
  const f=e.target.files[0];if(!f)return
  e.target.value=''
  try{
   if(f.size>1600000)throw Error('The CSV must be smaller than 1.6 MB.')
   const positions=readXY(await f.text());if(!root.isConnected)return
   custom=positions
   if(!$('track16').querySelector('[value="-1"]'))$('track16').insertAdjacentHTML('beforeend','<option value="-1">Local CSV</option>')
   $('error16').textContent='';show()
  }catch(err){if(root.isConnected)$('error16').textContent=err.message}
 }
 show()
}
