// Read-only virtual instrument. The model receives measured setpoints only.
// The display never shifts or writes samples, even when a lag is detected.
import {robots} from './library.js'
import {clean,pack} from './engineering.js'

const limit=256,identity=[0,0,1,1]
const decimal=/^[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?$/
const n=x=>Number.isFinite(x)?String(+x.toPrecision(4)):'—'
const label=(name,unit)=>name+(unit?' · '+unit:'')
const valid=x=>Number.isFinite(x)&&Math.abs(x)<=1e12
const get=(q,key,min,max,otherwise)=>{
 const str=q.get(key),x=Number(str)
 return str?.trim()&&x>=min&&x<=max?x:otherwise
}
export function twinConfig(q){
 const r=robots.find(r=>r.id===q.get('robot'))||robots[0]
 const v=clean(r,r.inputs.map((_,i)=>q.get('input'+i)))
 const output=Math.floor(get(q,'output',0,1,0))
 const axis=Math.floor(get(q,'axis',0,r.inputs.length-1,r.parts[output].input))
 const nominal=r.solve(v)[output],target=get(q,'target',-1e10,1e10,nominal)
 const band=get(q,'band',1e-14,1e10,Math.abs(target)*.1||1)
 return {r,v,axis,output,target,band}
}
function model({r,v,axis,output},x){
 const u=v.slice()
 u[axis]=x
 return r.solve(u)[output]
}
export function twinScale([x1,y1,x2,y2]){
 if(![x1,y1,x2,y2].every(valid)||x1===x2||y1===y2)throw Error('Use two distinct raw values and two distinct references.')
 const gain=(y2-y1)/(x2-x1)
 if(!valid(gain)||gain===0)throw Error('The calibration slope is outside the supported range.')
 return x=>{
  const y=y1+(x-x1)*gain
  if(!valid(y))throw Error('Calibrated value outside ±10¹². Check sensor units.')
  return y
 }
}
export function twinLine(c,text,last=-Infinity){
 const [name,unit,min,max]=c.r.inputs[c.axis]
 if(text.length>256)throw Error('Rows may contain up to 256 characters.')
 const cells=text.trim().split(',').map(s=>s.trim())
 if(cells.length!==3||!cells.every(x=>decimal.test(x)&&valid(+x)))throw Error('Expected three decimal values for time_s,x,raw.')
 const [t,x,raw]=cells.map(Number)
 if(t<0||t<=last)throw Error('Time must be non-negative and strictly increasing.')
 if(x<min||x>max||(c.r.id==='chain'&&c.axis===2&&!Number.isInteger(x)))throw Error(name+' must be '+min+'–'+max+' '+unit+(name==='Bead count'?' in whole beads.':'.'))
 return [t,x,raw]
}
export function twinCSV(c,text){
 if(text.length>1e6)throw Error('CSV exceeds 1 MB.')
 const lines=text.trim().split(/\r?\n/)
 if(lines.shift()?.trim()!=='time_s,x,raw')throw Error('CSV header must be time_s,x,raw.')
 if(lines.length<2||lines.length>10000)throw Error('Use 2 to 10,000 samples.')
 let t=-Infinity
 return lines.map((line,i)=>{
  try{
   const row=twinLine(c,line,t)
   t=row[0]
   return row
  }catch(e){throw Error('Line '+(i+2)+'. '+e.message)}
 })
}
export function syntheticTwin(c){
 const [,,min,max,step]=c.r.inputs[c.axis],xs=[]
 for(let i=0;i<240;i++){
  const f=.48-.37*Math.cos(2*Math.PI*i/88)+.09*Math.sin(2*Math.PI*i/35)
  xs.push(+Math.min(max,min+Math.round((max-min)*f/step)*step).toPrecision(12))
 }
 const ys=xs.map(x=>model(c,x)),scale=Math.max(...ys.map(Math.abs))||1
 const offset=.02*scale
 const points=[offset,0,offset+scale*1.04,scale]
 let state=8388
 const rows=xs.map((x,i)=>{
  state=(Math.imul(state,1664525)+1013904223)>>>0
  return [i/10,x,offset+1.04*ys[Math.max(0,i-2)]+.014*scale*(state/4294967296-.5)]
 })
 return {rows,points}
}
export function twinStats(c,input,points=identity){
 const calibrate=twinScale(points)
 const rows=input.slice(-limit).map(([t,x,raw])=>{
  const z=model(c,x),y=calibrate(raw)
  return [t,x,raw,z,y,y-z]
 })
 const count=rows.length
 if(!count)return {rows,count,lag:null}
 const rmse=Math.sqrt(rows.reduce((s,p)=>s+p[5]**2,0)/count)
 const bias=rows.reduce((s,p)=>s+p[5],0)/count
 const hits=rows.filter(p=>p[4]>=c.target-c.band&&p[4]<=c.target+c.band).length
 let lag=null
 // Equal-length comparisons. Require adequate excitation + regular sampling.
 if(count>=24){
  const dt=(rows.at(-1)[0]-rows[0][0])/(count-1)
  const start=Math.min(12,Math.floor(count/5)),y=rows.map(p=>p[3])
  if(Math.max(...y)>Math.min(...y)&&rows.every((p,i)=>!i||Math.abs((p[0]-rows[i-1][0])/dt-1)<=.02)){
   const errors=Array.from({length:start+1},(_,k)=>{
    let sum=0
    for(let i=start;i<count;i++)sum+=(rows[i][4]-y[i-k])**2
    return Math.sqrt(sum/(count-start))
   })
   const steps=errors.indexOf(Math.min(...errors))
   lag={steps,seconds:steps*dt,improvement:errors[0]?1-errors[steps]/errors[0]:0,max:start}
  }
 }
 return {rows,count,rmse,bias,hits,lag}
}
export function twinTransfer(c,rows,source){
 return {robot:c.r.id,v:c.v,output:c.output,axis:c.axis,rows:rows.slice(-limit).map(p=>[p[1],p[4]]),source}
}
export async function serialPump(reader,emit,active){
 const decoder=new TextDecoder()
 let pending=''
 while(active()){
  const {value,done}=await reader.read()
  if(!active())break
  pending+=done?decoder.decode():decoder.decode(value,{stream:true})
  const parts=pending.split('\n')
  pending=done?'':parts.pop()
  for(const line of parts){
   if(!active())return
   const trim=line.trim()
   if(trim&&trim!=='time_s,x,raw')emit(trim)
  }
  if(pending.length>256)throw Error('Missing serial line break. Check baud rate and data format.')
  if(done)break
 }
}

function twinPlot(stats,c,width){
 const {rows}=stats
 if(!rows.length)return '<p>Waiting for a complete sample.</p>'
 const W=Math.max(260,Math.round(width)),H=W<510?305:360,L=68,R=W-10,B=H-34
 const first=rows[0][0],last=rows.at(-1)[0]
 const X=t=>L+(t-first)/(last-first||1)*(R-L)
 const y=rows.flatMap(p=>p.slice(3,5)),lo=Math.min(...y),hi=Math.max(...y)
 const margin=Math.max((hi-lo||Math.abs(hi)||1)*.12,Math.abs(hi)*1e-12,1e-20)
 const lower=lo-margin,upper=hi+margin
 const Y=z=>16+(upper-z)/(upper-lower)*(H*.55-16)
 const d=Math.max(...rows.map(p=>Math.abs(p[5])))||1
 const mid=(H*.69+B)/2,D=z=>mid-z*(B-mid)/d
 const text=(x,y,t,a='end')=>'<text x="'+x+'" y="'+y+'" text-anchor="'+a+'">'+t+'</text>'
 const grid=(h,t)=>'<path d="M'+L+' '+h+'H'+R+'" stroke="var(--border)"/>'+text(L-6,h+4,t)
 const count=W<510?2:5
 const ticks=Array.from({length:count+1},(_,i)=>{
  if(last===first&&i)return ''
  const x=L+(R-L)*i/count
  return '<path d="M'+x+' 16V'+B+'" stroke="var(--border)"/>'+text(x,B+22,n((last-first)*i/count)+(i===count?' s':''),!i?'start':i===count?'end':'middle')
 })
 const curve=(k,f,style)=>{
  const coords=rows.map(p=>X(p[0]).toFixed(2)+','+f(p[k]).toFixed(2)).join(' ')
  return '<polyline points="'+coords+'" '+style+' fill="none" stroke-width="1.8" stroke-linejoin="round"/><circle cx="'+X(last)+'" cy="'+f(rows.at(-1)[k])+'" r="3" fill="'+(k===4?'var(--ice)':'var(--g1)')+'"/>'
 }
 const a=Math.max(lower,c.target-c.band),b=Math.min(upper,c.target+c.band)
 return '<svg role="img" aria-label="Predicted and measured response over elapsed seconds with residuals" viewBox="0 0 '+W+' '+H+'">'+
 (a<b?'<rect x="'+L+'" y="'+Y(b)+'" width="'+(R-L)+'" height="'+(Y(a)-Y(b))+'" fill="var(--ice)" opacity=".085"/>':'')+
 ticks.join('')+[upper,(upper+lower)/2,lower].map(z=>grid(Y(z),n(z))).join('')+
 text(0,H*.625,'Residual','start')+grid(D(d),n(d))+grid(D(0),'0')+grid(D(-d),n(-d))+
 curve(3,Y,'stroke="var(--g1)" stroke-dasharray="5 4"')+curve(4,Y,'stroke="var(--ice)"')+curve(5,D,'stroke="var(--g2)"')+'</svg>'
}
const $=id=>document.getElementById(id)
const options=(items,key)=>items.map(([id,name])=>'<option value="'+id+'" '+(id===key?'selected':'')+'>'+name+'</option>').join('')
export function twinPage({root,download,toast,go}){
 const c=twinConfig(new URLSearchParams(location.search)),{r,v,axis,output}=c
 const inputs=r.inputs,part=r.parts[output],demo=syntheticTwin(c)
 const params={robot:r.id,...pack(v),axis,output,target:c.target,band:c.band}
 const query=p=>new URLSearchParams(p).toString()
 let source='synthetic',all=demo.rows,index=80,playing=false,cal=identity.slice()
 let disposed=false,session=null,received=0,stats,animation,timer,version=0
 const serialAvailable=!!navigator.serial?.requestPort
 root.innerHTML=`<div class="catalog12 studio14 lab15 twin17">
 <div class="title12"><h1>Sensor twin</h1><div class="actions12"><button id="tExport">Export CSV</button><button class="primary" id="tSend">Adaptive design</button></div></div>
 <div class="tConfig">
 <label>Robot<select id="tRobot">${options(robots.map(x=>[x.id,x.name]),r.id)}</select></label>
 <label>Input<select id="tAxis">${options(inputs.map(([name,unit],i)=>[i,label(name,unit)]),axis)}</select></label>
 <label>Output<select id="tOutput">${options(r.parts.map((p,i)=>[i,label(p.out,p.unit)]),output)}</select></label>
 </div>
 <div class="grid15"><div class="left15">
 <section class="panel12">
 <div class="line12"><h2 id="tSource">Synthetic replay</h2><span id="tState"></span></div>
 <div class="tLegend"><span>Model</span><span>Calibrated</span><span>${part.unit||'Unitless'}</span></div>
 <div id="tPlot"></div>
 <div class="tBar"><button id="tPlay">Play</button><button id="tReset">Restart</button><input type="range" id="tSeek" aria-label="Replay position" min="1" step="1"><output id="tTime"></output></div>
 <div class="tNumbers" id="tNumbers"></div><p id="tLag"></p></section>
 <details class="model12"><summary>Model and sampling</summary>
 <p>${r.model}</p><p>${inputs.map(([name,unit],i)=>i===axis?'':label(name+' '+n(v[i]),unit)).filter(Boolean).join(' · ')}</p>
 <p>Every row replaces ${inputs[axis][0].toLowerCase()} in the model. Residual equals calibrated output minus prediction. Shading shows the target band where visible. Time runs from the first sample in the current window. At most 256 samples are displayed, exported or passed to adaptive design.</p>
 <p>For a varying prediction and at least 24 samples within 2% of a uniform interval, the lag estimate delays the model by up to one fifth of the window or 12 samples, whichever is smaller. It minimises RMSE on the common overlap. Model error can mimic delay. Transfers preserve original timing pairs without shifts.</p></details>
 </div><div class="right15">
 <section class="panel12"><h2>Data source</h2>
 <div class="tools15"><button id="tDemo">Synthetic</button><button id="tImport">Import CSV</button><input type="file" accept=".csv,text/csv" id="tFile" hidden></div>
 <div class="tSerial"><select id="tBaud" aria-label="Serial baud rate">${options([9600,19200,38400,57600,115200,230400].map(x=>[x,x+' baud']),115200)}</select>
 <button id="tConnect">Connect</button></div>
 ${serialAvailable?'':'<p>Web Serial unavailable. Use a supported desktop browser over HTTPS or import CSV.</p>'}
 <p id="tError" role="alert"></p>
 <details><summary>Input format</summary><p>CSV header <code>time_s,x,raw</code>. Serial uses the same rows, one per line, with optional header. Read only. Use increasing seconds, ${label(inputs[axis][0],inputs[axis][1])} from ${inputs[axis][2]} to ${inputs[axis][3]}, and the raw reading. Import 2–10,000 rows up to 1 MB.</p>
 <p>Changing robot, input or output resets to synthetic data. Export first. Local files and readings stay in this tab.</p>
 <button id="tSample">Example CSV</button></details></section>
 <section class="panel12"><h2>Two-point calibration</h2><form id="tCal">
 <div class="tPoints"><span>Raw</span><span>Reference ${part.unit}</span>
 ${['Raw A','Reference A','Raw B','Reference B'].map((k,i)=>`<input type="number" required aria-label="${k}" step="any" id="tPoint${i}" min="-1e12" max="1e12">`).join('')}</div>
 <div class="tools15"><button type="submit">Apply</button><button type="button" id="tIdentity">Reset</button><button type="button" id="tKnown">Use demo points</button></div>
 <p id="tCalState"></p><p id="tCalError" role="alert"></p></form></section>
 <div class="refs12"><a href="/builder?${query(params)}">Robot builder</a><a href="/tolerances?${query(params)}">Test tolerances</a></div>
 </div></div></div>`
 function draw(){
  if(disposed)return
  const input=source==='serial'?all:all.slice(Math.max(0,index-limit),index)
  stats=twinStats(c,input,cal)
  const {rows,count,bias,lag,rmse,hits}=stats
  const last=rows.at(-1)
  $('tPlot').innerHTML=twinPlot(stats,c,$('tPlot').clientWidth||600)
  $('tSource').textContent=source==='synthetic'?'Synthetic replay':source==='csv'?'CSV replay':'Serial readings'
  $('tState').textContent=(source==='serial'?(session?'Receiving':'Stopped'):(playing?'Playing':'Paused'))+' · '+count+' of '+(source==='serial'?received:all.length)
  $('tTime').textContent=last?n(last[0])+' s':'—'
  $('tSeek').max=all.length||1
  $('tSeek').value=index||1
  $('tPlay').textContent=playing?'Pause':index===all.length?'Replay':'Play'
  $('tPlay').hidden=$('tReset').hidden=$('tSeek').hidden=source==='serial'
  $('tExport').disabled=!count
  $('tSend').disabled=!count||!!session
  $('tNumbers').innerHTML=count?[[inputs[axis][0],n(last[1])+' '+inputs[axis][1]],['Prediction',n(last[3])],['Calibrated',n(last[4])],['RMSE',n(rmse)],['Bias',n(bias)],['In band',hits+' / '+count]].map(([k,t])=>'<div>'+k+'<output>'+t+'</output></div>').join(''):''
  $('tLag').textContent='Target '+n(c.target)+' ± '+n(c.band)+' '+part.unit+' · '+(lag?'Best delay '+n(lag.seconds)+' s ('+lag.steps+' samples, '+n(100*lag.improvement)+'% lower RMSE).':'Delay unavailable for this window.')
 }
 function schedule(){
  if(!animation&&!disposed)animation=requestAnimationFrame(()=>{animation=0;draw()})
 }
 function calibrate(points){
  try{
   const convert=twinScale(points)
   all.forEach(row=>convert(row[2]))
   cal=points.slice()
   cal.forEach((z,i)=>$('tPoint'+i).value=z)
   $('tCalState').textContent='Gain '+n((cal[3]-cal[1])/(cal[2]-cal[0]))+' · '+(source==='synthetic'?'Demo includes gain, offset, noise and a two-sample delay.':'Applied to the entire window.')
   $('tCalError').textContent=''
   draw()
  }catch(e){$('tCalError').textContent=e.message}
 }
 function pause(){
  playing=false
  clearInterval(timer)
 }
 function play(){
  pause()
  if(index===all.length)index=1
  playing=true
  timer=setInterval(()=>{
   index++
   if(index>=all.length)pause()
   draw()
  },100)
  draw()
 }
 function reset(key,data,k){
  pause()
  source=key;all=data;index=k;received=0
  $('tError').textContent=''
  $('tKnown').hidden=key!=='synthetic'
  calibrate(identity)
 }
 $('tCal').onsubmit=e=>{
  e.preventDefault()
  calibrate(identity.map((_,i)=>$('tPoint'+i).value.trim()?+$('tPoint'+i).value:NaN))
 }
 $('tCal').oninput=()=>{$('tCalError').textContent='Apply to update calibration.'}
 $('tIdentity').onclick=()=>calibrate(identity)
 $('tKnown').onclick=()=>calibrate(demo.points)
 $('tPlay').onclick=()=>{if(playing){pause();draw()}else play()}
 $('tReset').onclick=()=>{pause();index=1;draw()}
 $('tSeek').oninput=e=>{pause();index=+e.target.value;draw()}
 $('tDemo').onclick=()=>{version++;reset('synthetic',demo.rows,80)}
 $('tImport').onclick=()=>$('tFile').click()
 $('tFile').onchange=async e=>{
  const f=e.target.files[0]
  if(!f)return
  e.target.value=''
  const token=++version
  try{
   if(f.size>1e6)throw Error('CSV exceeds 1 MB.')
   const text=await f.text()
   if(disposed||token!==version)return
   const rows=twinCSV(c,text)
   reset('csv',rows,rows.length)
  }catch(e){if(!disposed&&token===version)$('tError').textContent=e.message}
 }
 function config(next){go('/twin?'+query(next))}
 $('tRobot').onchange=e=>config({robot:e.target.value})
 $('tAxis').onchange=e=>config({...params,axis:e.target.value})
 $('tOutput').onchange=e=>config({robot:r.id,...pack(v),output:e.target.value})
 function csv(name,rows){download(name+'.csv',rows.map(row=>row.join(',')).join('\n'),'text/csv')}
 $('tSample').onclick=()=>csv(r.id+'-synthetic',[['time_s','x','raw'],...demo.rows])
 $('tExport').onclick=()=>{
  draw()
  csv(r.id+'-'+source+'-window',[['time_s','x','raw','predicted','calibrated','residual','source','robot','input','input_unit','output','output_unit','raw_A','ref_A','raw_B','ref_B','target','band',...inputs.map(([name])=>name)],
   ...stats.rows.map(row=>[...row,source,r.id,inputs[axis][0],inputs[axis][1],part.out,part.unit,...cal,c.target,c.band,...v])])
 }
 $('tSend').onclick=()=>{
  pause();draw()
  const key='mm-twin-rows'
  try{
   sessionStorage.removeItem(key)
   sessionStorage.setItem(key,JSON.stringify(twinTransfer(c,stats.rows,source)))
   go('/adaptive?'+query({...params,twin:1}))
  }catch{
   try{sessionStorage.removeItem(key)}catch{}
   if(!disposed)toast('Session storage unavailable. Export CSV to retain this window.')
  }
 }
 function serialUI(){
  for(const id of ['tRobot','tAxis','tOutput','tDemo','tImport','tBaud'])$(id).disabled=!!session
  $('tConnect').disabled=!serialAvailable||!!session?.stopped
  $('tBaud').disabled=!serialAvailable||!!session
  $('tConnect').textContent=session?.stopped?'Closing…':session?'Stop':'Connect'
  draw()
 }
 function stop(){
  if(session){
   session.stopped=true
   session.reader?.cancel().catch(()=>{})
   if(!disposed)serialUI()
  }
 }
 $('tConnect').onclick=async()=>{
  if(session){stop();return}
  const job={stopped:false}
  session=job;version++;pause();serialUI()
  const active=()=>!disposed&&session===job&&!job.stopped
  let port,opened=false
  try{
   port=await navigator.serial.requestPort()
   if(!active())return
   await port.open({baudRate:+$('tBaud').value})
   opened=true
   if(!active())return
   if(!port.readable)throw Error('Serial port is not readable.')
   job.reader=port.readable.getReader()
   reset('serial',[],0)
   await serialPump(job.reader,line=>{
    const row=twinLine(c,line,all.at(-1)?.[0])
    twinScale(cal)(row[2])
    all.push(row);received++
    if(all.length>limit)all.shift()
    schedule()
   },active)
  }catch(e){if(active())$('tError').textContent=e.name==='NotFoundError'?'No device selected.':e.message}
  finally{
   if(job.reader){
    try{await job.reader.cancel()}catch{}
    try{job.reader.releaseLock()}catch{}
   }
   if(opened)try{await port.close()}catch{if(active())$('tError').textContent='The port disconnected or could not close.'}
   session=null
   if(!disposed)serialUI()
  }
 }
 const resize=typeof ResizeObserver==='function'?new ResizeObserver(schedule):null
 resize?.observe($('tPlot'))
 reset('synthetic',demo.rows,80)
 serialUI()
 function cleanup(){
  disposed=true;pause();stop()
  resize?.disconnect();cancelAnimationFrame(animation)
  window.removeEventListener('pagehide',cleanup)
 }
 window.addEventListener('pagehide',cleanup)
 return cleanup
}
