import {setup,plan,seedDemo,demoPoint,readPairs,readSheet,robot} from './adaptive-core.js'
import {robots} from './library.js'
import {pack} from './engineering.js'
const $=id=>document.getElementById(id)
const fmt=v=>String(+v.toPrecision(4))
const opts=(a,v)=>a.map(([x,t])=>'<option value="'+x+'" '+(v===x?'selected':'')+'>'+t+'</option>').join('')
const line=(t,u)=>t+(u?' · '+u:'')
function chart(s,{points,next},rows){
 const [,,lo,hi]=robot(s).inputs[s.axis]
 const vals=[s.target,...points.flatMap(p=>[p.y,p.mean+1.96*p.sd,p.mean-1.96*p.sd]),...rows.map(r=>r[1])]
 const min=Math.min(...vals),max=Math.max(...vals)
 const X=x=>76+500*(x-lo)/(hi-lo),Y=y=>222-190*(y-min)/(max-min||1)
 const curve=(q,z=points)=>z.map(p=>X(p.x)+','+Y(q(p))).join(' ')
 const top=Math.max(...points.map(t=>t.used?0:t.score),1e-18)
 return `<svg viewBox="0 0 600 332" role="img" aria-label="Response with pointwise uncertainty, observations and expected improvement for each untested setpoint">
 ${[0,.25,.5,.75,1].map(k=>`<path stroke="var(--border)" d="M76 ${222-190*k}h500M${76+500*k} 32V298"/><text x="66" y="${227-190*k}" text-anchor="end">${fmt(min+k*(max-min))}</text><text x="${76+500*k}" y="321" text-anchor="middle">${fmt(lo+k*(hi-lo))}</text>`).join('')}
 <polygon points="${curve(a=>a.mean+1.96*a.sd)} ${curve(a=>a.mean-1.96*a.sd,points.slice().reverse())}" fill="var(--ice)" opacity=".15"/>
 <g fill="none" stroke-width="2"><polyline points="${curve(a=>a.y)}" stroke="var(--g3)" stroke-dasharray="5 4"/>
 <polyline points="${curve(a=>a.mean)}" stroke="var(--ice)"/>
 <path d="M76 ${Y(s.target)}h500" stroke="var(--g1)" stroke-width="1" stroke-dasharray="2 4"/></g>
 ${points.filter(t=>!t.used).map(t=>`<path d="M${X(t.x)} 298v-${52*t.score/top}" stroke="var(--ice)" stroke-width="${Math.min(6,400/points.length)}"/>`).join('')}
 <text x="66" y="286" text-anchor="end">EI</text>
 ${next?`<path d="M${X(next.x)} 20V298" stroke="var(--ice)" stroke-dasharray="3 3"/><circle fill="var(--bg)" stroke="var(--ice)" stroke-width="2" cx="${X(next.x)}" cy="${Y(next.mean)}" r="6"/>`:''}
 ${rows.map(([x,y])=>`<circle cx="${X(x)}" cy="${Y(y)}" r="4.5" stroke="var(--bg)" fill="var(--g1)"><title>${fmt(x)} · ${fmt(y)}</title></circle>`).join('')}</svg>`
}
export function adaptivePage({root,download,save,go,toast}){
 const q=new URLSearchParams(location.search),s=setup(q),r=robot(s)
 let rows=[],source='Bench',demo=false
 try{
  if(q.get('twin')==='1'){
   const z=JSON.parse(sessionStorage.getItem('mm-twin-rows'))
   if(!z||z.robot!==r.id||z.axis!==s.axis||z.output!==s.output||JSON.stringify(z.v)!==JSON.stringify(s.v))throw Error()
   rows=readPairs(s,z.rows);source=({synthetic:'Synthetic twin',csv:'Twin CSV',serial:'Serial twin'})[z.source]||'Twin'
   sessionStorage.removeItem('mm-twin-rows')
  }else if(!q.has('robot')||q.has('demo')){
   demo=true;source='Synthetic';rows=seedDemo(s)
   const order=q.get('demoX')||'',grid=plan(s,rows).points
   if(/^[0-9a-z]{2,40}$/.test(order)){
    for(const idx of order.match(/../g)){
     const pt=grid[parseInt(idx,36)]
     if(pt&&!rows.some(a=>a[0]===pt.x))rows.push(demoPoint(s,pt.x))
    }
   }else for(let i=0;i<Math.min(20,Number(q.get('demo'))||0);i++){const p=plan(s,rows).next;if(p)rows.push(demoPoint(s,p.x))}
  }
 }catch{toast('No matching local sensor data. Import the CSV to continue.')}
 const [name,unit,lo,hi]=r.inputs[s.axis],p=r.parts[s.output]
 const base=()=>({robot:s.robot,axis:s.axis,output:s.output,target:s.target,band:s.band,noise:s.noise,...pack(s.v)})
 const link=(page,more={})=>'/'+page+'?'+new URLSearchParams({...base(),...more})
 const dropdown=(id,label,options,value)=>'<label class="control15">'+label+'<select id="'+id+'">'+opts(options,value)+'</select></label>'
 root.innerHTML=`<div class="catalog12 studio14 lab15 lab17"><div class="title12"><h1>Adaptive experiments</h1><div class="tools15"><button id="exportGP">Export CSV</button><button id="saveGP">Save plan</button></div></div>
 <div class="grid15"><div class="left15">
 <section class="panel12"><div class="line12"><h2>${line(p.out,p.unit)}</h2><span id="sourceGP"></span></div>
 <div id="gp17"></div><div class="line12"><span>${line(name,unit)}</span><span>EI · expected improvement</span></div>
 <div class="key17"><span>Nominal</span><span>Posterior</span><span>95% model interval</span></div>
 <div id="suggestGP" aria-live="polite"></div>
 <div class="tools15"><button class="primary" id="nextGP">Simulate next test</button><button id="autoGP">Run 5 tests</button><a id="useGP">Test tolerances</a></div></section>
 <section class="panel12"><div class="line12"><h2>Observations</h2><button id="undoGP">Undo last</button></div>
 <form id="addGP"><label>${line(name,unit)}<input required id="xGP" type="number" min="${lo}" max="${hi}" step="${name==='Bead count'?1:'any'}"></label><label>${line(p.out,p.unit)}<input id="yGP" type="number" required step="any"></label><button class="primary">Record</button></form>
 <p id="errGP" role="alert"></p><div id="historyGP"></div></section>
 </div><div class="right15"><section class="panel12"><h2>Experiment</h2>
 ${dropdown('robotGP','Robot',robots.map(z=>[z.id,z.name]),r.id)}
 ${dropdown('axisGP','Vary',r.inputs.map(([t],i)=>[i,t]),s.axis)}
 ${dropdown('outputGP','Observe',r.parts.map((t,i)=>[i,t.out]),s.output)}
 <label class="control15">${line('Target',p.unit)}<input id="targetGP" type="number" min="-1e10" max="1e10" step="any" value="${s.target}"></label>
 ${dropdown('noiseGP','Noise SD',[.01,.03,.08,.15].map(x=>[x,x*100+'% of scale']),s.noise)}
 <p id="limitsGP"></p></section>
 <section class="panel12"><h2>Measurement source</h2>
 <div class="tools15"><button id="sampleGP">Example</button><button id="resetGP">Empty sheet</button><button id="importGP">Import CSV</button><input type="file" hidden id="fileGP" accept=".csv"></div>
 <p>CSV header x,y · up to 256 rows. Export before leaving. Saved plans omit local measurements.</p>
 <a id="twinGP" class="button">Open sensor twin</a></section>
 <details class="model12"><summary>Selection rule and limits</summary><p>A Gaussian process learns the difference from the nominal model. Matérn 3/2 kernel, length 16% of the input span. Prior SD is 20% of the larger of the peak absolute nominal response and target half-width. Noise is relative to the same scale.</p>
 <p>The dotted line marks the target. The shaded interval describes the latent response. EI integrates reductions in absolute target error relative to the closest observation. The first test uses the nominal curve. The open circle marks the next untested grid point.</p><p>The example adds a fixed smooth bias to the response. A good match still needs an independent test. ${r.model}</p></details></div></div></div>`
 const draw=()=>{
  const a=plan(s,rows),next=a.next
  const best=rows.length?rows.reduce((m,t)=>Math.abs(t[1]-s.target)<Math.abs(m[1]-s.target)?t:m):null
  const v=s.v.slice();if(best)v[s.axis]=best[0]
  $('sourceGP').textContent=source+' · '+rows.length+' observations'
  $('gp17').innerHTML=chart(s,a,rows)
  const row=(t,y)=>'<div class="read14"><span>'+t+'</span><output>'+y+'</output></div>'
  $('suggestGP').innerHTML=(next?row('Next · '+name,fmt(next.x)+' '+unit)+row('Predicted response',fmt(next.mean)+' '+p.unit):'<p>No further test points.</p>')+(best?row('Best absolute error',fmt(a.best)+' '+p.unit+' at '+fmt(best[0])+' '+unit):'')
  $('useGP').hidden=!best;$('useGP').href=link('tolerances',pack(v))
  $('twinGP').href=link('twin')
  $('limitsGP').textContent='Noise SD '+fmt(s.noise*a.scale)+' '+p.unit+'. Range '+lo+'–'+hi+' '+unit+'.'
  $('nextGP').hidden=$('autoGP').hidden=!demo
  $('nextGP').disabled=$('autoGP').disabled=!next||rows.length>=25
  $('undoGP').disabled=rows.length<=(demo?5:0)
  $('historyGP').innerHTML=rows.map(([x,y],i)=>`<div class="tr17"><span>Run ${i+1}</span><output>${fmt(x)} ${unit}</output><output>${fmt(y)} ${p.unit}</output></div>`).reverse().join('')
  $('addGP').hidden=demo||source==='Synthetic twin'||rows.length>=256
  $('xGP').value=next?.x??'';$('yGP').value=''
  $('exportGP').disabled=!rows.length
  const settings={...base(),...(demo?{demo:rows.length-5,demoX:rows.slice(5).map(([x])=>a.points.findIndex(t=>t.x===x).toString(36).padStart(2,'0')).join('')}:{})}
  history.replaceState({},'',link('adaptive',settings))
  $('saveGP').onclick=()=>save('snapshot',r.name+' · adaptive plan',{module:'DesignBench',state:{settings:{lab:'adaptive',...settings},source,scope:'Local observations excluded. Reimport to rebuild the posterior.',table:[['Input','Output','Target','Noise fraction'],[name,p.out,s.target,s.noise]]}})
 }
 function simulate(n){
  for(let i=0;i<n&&rows.length<25;i++){const pt=plan(s,rows).next;if(!pt)break;rows.push(demoPoint(s,pt.x))}
  draw()
 }
 $('nextGP').onclick=()=>simulate(1);$('autoGP').onclick=()=>simulate(5)
 $('undoGP').onclick=()=>{rows.pop();draw()}
 $('exportGP').onclick=()=>download(r.id+'-'+source.toLowerCase().replaceAll(' ','-')+'.csv',['x,y',...rows.map(x=>x.join(','))].join('\n'),'text/csv')
 const dirty=()=>!demo&&rows.length>0
 function replace(fn){if(dirty()&&!window.confirm('Replace local observations? Export first to keep a copy.'))return false;fn();return true}
 $('resetGP').onclick=()=>replace(()=>{demo=false;source='Bench';rows=[];draw()})
 $('sampleGP').onclick=()=>replace(()=>{demo=true;source='Synthetic';rows=seedDemo(s);draw()})
 $('robotGP').onchange=e=>{if(!replace(()=>go('/adaptive?robot='+e.target.value+(demo?'&demo=0':''))))e.target.value=s.robot}
 for(const k of ['axis','output'])$(k+'GP').onchange=e=>{
  if(!replace(()=>go('/adaptive?'+new URLSearchParams({robot:s.robot,...pack(s.v),axis:s.axis,output:s.output,[k]:e.target.value,...(demo?{demo:0}:{})}))))e.target.value=s[k]
 }
 $('targetGP').onchange=e=>{if(e.target.value&&Math.abs(+e.target.value)<=1e10)s.target=+e.target.value;else e.target.value=s.target;draw()}
 $('noiseGP').onchange=e=>{s.noise=+e.target.value;draw()}
 $('addGP').onsubmit=e=>{
  e.preventDefault()
  try{rows=readPairs(s,[...rows,[+$('xGP').value,+$('yGP').value]]);$('errGP').textContent='';draw()}catch(err){$('errGP').textContent=err.message}
 }
 $('importGP').onclick=()=>$('fileGP').click()
 const marker=$('gp17')
 $('fileGP').onchange=async e=>{
  const f=e.target.files[0];e.target.value='';if(!f)return
  try{if(f.size>1e5)throw Error('Choose a CSV under 100 KB.')
   const rr=readSheet(s,await f.text());if(marker.isConnected)replace(()=>{rows=rr;source='Local CSV';demo=false;$('errGP').textContent='';draw()})
  }catch(err){if(marker.isConnected)$('errGP').textContent=err.message}
 }
 draw()
}
