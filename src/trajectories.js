import {exportLog} from './mcap-export.js'
import {offerEvidence} from './investigations.js'
import {readXY} from './track-fit.js'
import {cohort,profile,table} from './trajectories-core.js'
const $=k=>document.getElementById('pl'+k),fmt=v=>v==null?'—':String(+v.toPrecision(4))
let tracks=[],active,data,row,timer,local,version=0
const canonical=()=>active!==local
const fields=['Form','Play','Export','Raw','Bundle','Mcap']
function draw(key){
 const c=$(key),w=c.clientWidth,h=c.clientHeight,k=Math.min(2,devicePixelRatio),ctx=c.getContext('2d')
 if(!w||!h)return
 c.width=w*k;c.height=h*k;ctx.scale(k,k)
 const ink=getComputedStyle(c).color,blue=getComputedStyle($('Legend')).color
 function line(pts,color,alpha=1,l=1.6){
  ctx.strokeStyle=color;ctx.lineWidth=l;ctx.globalAlpha=alpha;ctx.beginPath()
  pts.forEach(([x,y],i)=>ctx[i?'lineTo':'moveTo'](x,y));ctx.stroke();ctx.globalAlpha=1
 }
 function dot(x,y,r,color){ctx.fillStyle=color;ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill()}
 ctx.font='11px Geist,monospace';ctx.fillStyle=ink
 if(key==='Path'){
  let x0=Infinity,y0=Infinity,x1=-Infinity,y1=-Infinity
  const p=active.samples
  for(const [,x,y] of p){x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y)}
  const scale=Math.max((x1-x0)/(w-36),(y1-y0)/(h-64),1e-10)
  const points=p.map(([,x,y])=>[w/2+(x-(x0+x1)/2)/scale,h/2-8-(y-(y0+y1)/2)/scale])
  const i=+$('Start').value,j=i+row.lag
  for(let x=20;x<w;x+=36)line([[x,0],[x,h-22]],ink,.06,1)
  for(let y=10;y<h-22;y+=36)line([[0,y],[w,y]],ink,.06,1)
  line(points,ink,.53)
  line(points.slice(i,j+1),blue,1,2.5)
  line([points[i],points[j]],ink)
  dot(...points[i],4,ink);dot(...points[j],4,blue)
  const bar=10**Math.floor(Math.log10(w*scale*.36))
  line([[14,h-11],[14+bar/scale,h-11]],ink,1,2)
  ctx.fillStyle=ink;ctx.fillText(fmt(bar)+' µm',22+bar/scale,h-7)
  $('Frame').textContent=fmt(p[i][0])+' → '+fmt(p[j][0])+' s'
  return
 }
 const log=Math.log10
 const vals=data.rows.flatMap(r=>[r.full.value,r.thin?.value]).filter(v=>v>0)
 if(!vals.length){ctx.fillText('No displacement at these lags.',16,h/2);c.onclick=null;return}
 const l=Math.floor(log(Math.min(...vals))),r=Math.max(l+1,Math.ceil(log(Math.max(...vals))))
 const X=x=>56+log(x)*(w-80)/log(data.max),Y=y=>h-42-(log(y)-l)/(r-l)*(h-62)
 for(let j=l;j<=r;j+=Math.ceil((r-l)/5)){
  const y=Y(10**j);line([[56,y],[w-24,y]],ink,.14,1)
  ctx.fillText('10^'+j,5,y+4)
 }
 for(const lag of [...new Set([1,Math.round(Math.sqrt(data.max)),data.max])]){
  ctx.textAlign='center';ctx.fillText(fmt(lag*data.dt)+' s',Math.min(w-36,X(lag)),h-14)
 }
 const xx=X(row.lag)
 line([[xx,10],[xx,h-42]],ink,.45,1)
 for(const [k,col] of [['full',ink],['thin',blue]]){
  let prev=null
  for(const a of data.rows){
   if(!a[k])continue
   if(a[k].value<=0){prev=null;continue}
   const pos=[X(a.lag),Y(a[k].value)]
   if(prev)line([prev,pos],col,.9,k==='full'?2:1)
   if(k==='thin'||!prev||a===row)dot(...pos,a===row?4:2,col)
   prev=pos
  }
 }
 c.onclick=e=>{
  $('Lag').value=Math.round(data.max**((e.offsetX-56)/(w-80))/data.stride)
  changeLag()
 }
}
function showCohort(){
 $('Bars').replaceChildren()
 if(!canonical()){$('Groups').textContent='Choose a published file for matched-lag comparison.';return}
 const a=cohort(tracks,row.lag),max=Math.max(...a.map(r=>r.value))
 const groups=[...new Set(a.map(r=>r.group))].map(group=>{
  const v=a.filter(r=>r.group===group).map(r=>r.value).sort((a,b)=>a-b)
  const m=(v[Math.floor(v.length/2)]+v[Math.floor((v.length-1)/2)])/2
  return group+' · '+v.length+' files · median '+fmt(m)+' µm²'
 })
 $('Groups').textContent=groups.join('  /  ')+' at '+fmt(row.time)+' s. Each bar opens one eligible file.'
 for(const r of a){
  const b=document.createElement('button'),idx=tracks.findIndex(t=>t.name===r.name)
  const bar=document.createElement('span');bar.style.height=100*r.value/(max||1)+'%'
  b.append(bar,String(idx+1).padStart(2,'0'))
  b.title=r.name+' · '+fmt(r.value)+' µm²'
  b.setAttribute('aria-label',b.title);b.setAttribute('aria-pressed',active.name===r.name)
  b.onclick=()=>{$('Track').value=idx;select(tracks[idx]);$('Track').scrollIntoView({block:'center'})}
  $('Bars').append(b)
 }
}
function stop(){clearInterval(timer);timer=null;$('Play').textContent='Play'}
function changeLag(){
 stop()
 row=data.rows[(+$('Lag').value)*data.stride-1]
 $('LagText').textContent=fmt(row.time)+' s'
 $('Start').max=active.samples.length-1-row.lag
 $('Stats').innerHTML=[['Full MSD · µm²',fmt(row.full.value)],['Thinned · µm²',fmt(row.thin.value)],['Pair counts',row.full.n+' / '+row.thin.n],['Local slope',fmt(row.alpha)]].map(([label,v])=>'<div><small>'+label+'</small><strong>'+v+'</strong></div>').join('')
 const delta=row.full.value?(row.thin.value/row.full.value-1)*100:null
 $('Insight').textContent=(delta===null?'All pairs return to the same position.':('At '+fmt(row.time)+' s, thinning changes MSD by '+fmt(delta)+'%.'))+' The local slope uses the full trace from '+fmt(row.range[0])+' to '+fmt(row.range[1])+' s.'
 $('Legend').textContent='● Every '+data.stride+' frames'
 offerEvidence('plInsight',(canonical()?active.name:'Local XY input')+' · stride '+data.stride+' · '+$('Insight').textContent+' Full MSD '+fmt(row.full.value)+' µm².')
 draw('Path');draw('Chart');showCohort()
 if(canonical()){
 const q=new URLSearchParams({track:tracks.indexOf(active),stride:data.stride,lag:row.lag})
 history.replaceState(null,'','?'+q)
 }else history.replaceState(null,'',location.pathname)
}
function select(track,lag=row?.lag||16){
 active=track
 data=profile(active.samples,+$('Stride').value)
 fields.forEach(k=>$(k).disabled=false)
 $('Lag').max=data.max/data.stride;$('Lag').value=Math.round(lag/data.stride)
 $('Start').value=0
 $('Length').textContent=active.samples.length+' samples'
 $('Status').textContent=canonical()?'Smita Sontakke · Figshare CC0 · 25 fps · 0.2802 µm/px':'Local file · '+active.name+' · '+fmt(1/data.dt)+' samples/s'
 document.querySelector('#pathsLab a[href^="/trajectory-fit"]').href='/trajectory-fit'+(canonical()?'?track='+tracks.indexOf(active):'')
 changeLag()
}
$('Start').oninput=()=>{stop();draw('Path')}
$('Lag').oninput=changeLag
$('Track').onchange=()=>{version++;select(tracks[$('Track').value]||local)}
$('Stride').onchange=()=>select(active)
$('Play').onclick=()=>{
 if(timer)return stop()
 $('Play').textContent='Pause'
 if(+$('Start').value>=+$('Start').max)$('Start').value=0
 timer=setInterval(()=>{
  $('Start').value=+$('Start').value+Math.ceil($('Start').max/180)
  draw('Path');if(+$('Start').value>=+$('Start').max)stop()
 },50)
}
$('Import').onclick=()=>$('File').click()
$('File').onchange=async()=>{
 const f=$('File').files[0];if(!f)return
 const v=++version;$('File').value=''
 try{
  if(f.size>1600000)throw Error('Use a file no larger than 1.6 MB.')
  const samples=readXY(await f.text())
  if(v!==version)return
  local={name:f.name,samples}
  if(!$('Track').querySelector('[value="local"]'))$('Track').add(new Option('Local CSV','local'))
  $('Track').value='local';select(local)
 }catch(e){if(v===version)$('Status').textContent=e.message+' Previous results remain unchanged.'}
}
function save(name,body){
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob([body],{type:name.endsWith('.csv')?'text/csv':'application/json'}))
 a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000)
}
$('Export').onclick=()=>save('lag-profile.csv',table(data))
$('Mcap').onclick=()=>exportLog($('Mcap'),[{topic:'trajectory',fields:['time_s','x_um','y_um'],rows:active.samples}],{source:canonical()?'Smita Sontakke · Figshare CC0 · '+active.name:'Local unverified XY',lagFrames:row.lag,stride:data.stride})
$('Raw').onclick=()=>save('positions.csv',['time_s,x_um,y_um',...active.samples.map(p=>p.join(','))].join('\n'))
$('Bundle').onclick=()=>save('trajectory-study.json',JSON.stringify({schema:'micromotion.msd.v1',track:active,source:canonical()?'Smita Sontakke · CC0 · Figshare':'Local CSV',lagFrames:row.lag,analysis:data},null,2))
const redraw=()=>{if(row){draw('Path');draw('Chart')}}
new ResizeObserver(redraw).observe($('Path'))
new MutationObserver(redraw).observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']})
fetch('/api/tracks').then(r=>r.json()).then(list=>{
 if(!Array.isArray(list)||!list.length)throw Error()
 tracks=list
 tracks.forEach((t,i)=>$('Track').add(new Option(String(i+1).padStart(2,'0')+' · '+t.name,String(i))))
 if(active)return
 const q=new URLSearchParams(location.search)
 const idx=tracks[+q.get('track')]?+q.get('track'):0
 if([2,4,8].includes(+q.get('stride')))$('Stride').value=q.get('stride')
 $('Track').value=idx;select(tracks[idx],+q.get('lag')||16)
}).catch(()=>{if(!active)$('Status').textContent='Published tracks unavailable. Import a regular XY file to continue.'})
