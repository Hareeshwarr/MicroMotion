import {events,criteria,labels} from './optical-events.js'
import {readClip,banner,need,fail} from './optic-ui.js'
import {num,scope,meters,button} from './scope.js'
import {$,link,el,download} from './world-ui.js'
const explain={
 stop:'Compare the raw video and an independent measurement. A frozen tracker and a true stop can look identical.',
 target:'Check visibility and marker identity on both sides of this gap.',
 gap:'Compare media timestamps with a hardware clock or the original frame log.',
 'check failed':'Compare A, B and C against the first frame. A displaced marker or perspective change can invalidate the correction.'
}
function main(){
 const c=readClip()
 if(!c)return need('Choose a recording or start the synthetic fault study.','/optics/video?case=pause','Track example')
 banner(c)
 const rows=c.rows,t0=rows[0][0],t1=rows.at(-1)[0],span=t1-t0
 const fields=['oeRadius','oeDwell','oeGap']
 let data,selected=0
 $('oeOrigin').textContent=c.motion?{pair:'Two references',shift:'Translation',raw:'Camera coordinates'}[c.motion.method]:'Camera coordinates'
 function choose(i){
  selected=i
  const e=data.issues[i],a=e?Math.max(0,e.i-12):0,b=e?Math.min(rows.length-1,e.j+12):rows.length-1
  const points=rows.slice(a,b+1).filter(v=>v[1]!=null).map(([t,x])=>[t,x])
  const box=$('oeDetail');box.replaceChildren()
  const series=[{points,dots:true,color:'var(--signal)'}]
  if(e){
   const ys=points.map(p=>p[1])
   const min=Math.min(...ys),max=Math.max(...ys)
   if(ys.length)for(const time of new Set([e.start,e.end]))series.push({points:[[time,min],[time,max===min?min+1:max]],dash:'4 3'})
   const q=new URLSearchParams({recording:c.id,frame:e.i,prompt:labels[e.kind]+' · frames '+(e.i+1)+'–'+(e.j+1)+'. '})
   box.append(el('small','Frames '+(e.i+1)+'–'+(e.j+1)),el('h2',labels[e.kind]),el('p',explain[e.kind]||'Inspect the reference markers. Verify that they are fixed and clearly visible.'),link('Review this frame →','/optics/review?'+q))
  }else box.append(el('p','No events under these rules. This does not verify the recording.'))
  for(const b of $('oeList').children)b.setAttribute('aria-pressed',String(b.dataset.i===String(i)))
  if(points.length)scope('oePlot',series,'Time (s) · horizontal position in px','Samples around event',[rows[a][0],rows[b][0]])
  else $('oePlot').textContent='No accepted positions in this interval.'
 }
 function run(){
  for(const id of ['oeStats','oeBar','oePlot','oeList','oeDetail','opStatus'])$(id).replaceChildren()
  $('oeExport').disabled=true;data=null
  try{
   const [radius,dwell,gap]=fields.map(k=>$(k).valueAsNumber)
   data=events(c,{radius,dwell,gap})
   const {issues,accepted,n,dt}=data
   meters('oeStats',[['Duration',num(span)+' s'],['Accepted',accepted+'/'+n],['Intervals',issues.length]])
   issues.forEach((e,i)=>{
    const mark=el('i',null,e.kind==='stop'?'oe-pause':'oe-lost')
    mark.title=labels[e.kind]
    mark.style.left=100*(e.start-t0)/span+'%'
    mark.style.width=100*Math.max(dt,e.end-e.start)/span+'%'
    $('oeBar').append(mark)
    const row=button('',()=>choose(i))
    row.dataset.i=i
    row.append(el('span',labels[e.kind]),el('span',num(e.start)+' – '+num(e.end)+' s  ›'))
    $('oeList').append(row)
   })
   choose(0);$('oeExport').disabled=false
   try{sessionStorage.setItem('mm.event.rules',JSON.stringify({id:c.id,options:data.options}))}catch{}
  }catch(e){fail(e)}
 }
 fields.forEach(k=>$(k).oninput=run)
 try{
  const saved=JSON.parse(sessionStorage.getItem('mm.event.rules'))
  if(saved?.id===c.id)fields.forEach((k,j)=>$(k).value=saved.options[Object.keys(criteria)[j]])
 }catch{}
 $('oeReset').onclick=()=>{fields.forEach((k,j)=>$(k).value=Object.values(criteria)[j]);run()}
 $('oeExport').onclick=()=>download('events.csv',['kind,start_frame,end_frame,start_s,end_s,spread_px,dwell_s,gap_multiple,source',...data.issues.map(e=>[e.kind,e.i+1,e.j+1,e.start,e.end,...Object.values(data.options),c.synthetic?'simulated':'local'].join(','))].join('\n'),'text/csv')
 window.addEventListener('resize',()=>{if(data)choose(selected)})
 run()
}
try{main()}catch(e){fail(e)}
