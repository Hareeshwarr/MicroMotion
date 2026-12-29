import {offerEvidence} from './investigations.js'
import {csv,metrics,summary,validate} from './attribution-core.js'
import {settings} from './atlas-lab-core.js'
import reference from './attribution-reference.js'
const $=k=>document.getElementById('a'+k)
const set=(k,v)=>$(k).textContent=v
const fixed=v=>v.toFixed(2),signed=v=>(v>0?'+':'')+fixed(v)
const field=k=>$('Form').elements.namedItem(k)
const sliders=['surface','wave','mechanical']
let rows,config,worker,index=0,origin
for(const [id,title] of metrics)$('Metric').add(new Option(title,id))
function inspect(i){
 index=(i+rows.length)%rows.length
 const row=rows[index],p=row.p
 const values=[row.combined,row.drive,row.wall,row.idle]
 const lo=Math.min(0,...values),span=Math.max(0,...values)-lo||1
 $('Arms').innerHTML=values.map((v,n)=>'<div class="aArm">'+['Both','Drive only','Wall only','Idle'][n]+'<span><b style="left:'+100*(Math.min(v,0)-lo)/span+'%;width:'+100*Math.abs(v)/span+'%"></b></span><output>'+fixed(v)+' mm/s</output></div>').join('')
 set('Set','Set '+(index+1)+' · '+signed(row[$('Metric').value])+' mm/s')
 set('Details',params(p))
 $('Replay').href='/research/exeter/transit?'+new URLSearchParams(p)
 $('Plot').querySelectorAll('button').forEach((b,n)=>b.setAttribute('aria-pressed',String(n===index)))
}
function params(p){
 return p.f+' Hz · '+p.drive+' mN drive · '+p.k+' N/m · μ '+p.mu+' · '+p.load+' mN wall · '+p.rate+' Hz wave'
}
function update(){
 const key=$('Metric').value
 const s=summary(rows,key),nums=rows.map(r=>r[key])
 const lo=Math.floor(Math.min(...nums,0)),hi=Math.ceil(Math.max(...nums,0))||1
 const X=x=>100*(x-lo)/(hi-lo)
 set('Headline',signed(s.median)+' mm/s median')
 set('Formula',metrics.find(m=>m[0]===key)[2]+' · central 80% from '+fixed(s.q10)+' to '+fixed(s.q90)+' mm/s')
 set('Readout',s.positive+' positive · '+s.negative+' negative · '+(rows.length-s.positive-s.negative)+' near zero (±0.000001 mm/s).')
 const plot=$('Plot')
 plot.innerHTML='<svg viewBox="0 0 100 110" preserveAspectRatio="none" aria-hidden="true"><rect x="'+X(s.q10)+'" width="'+(X(s.q90)-X(s.q10))+'" height="110" fill="var(--point)" opacity=".09"/><path d="M0 108 H100 M'+X(0)+' 0V110" stroke="var(--edge)" vector-effect="non-scaling-stroke"/><line x1="'+X(s.median)+'" x2="'+X(s.median)+'" y1="0" y2="110" stroke="var(--ink)" vector-effect="non-scaling-stroke" stroke-dasharray="4 4"/></svg>'
 for(let i=0;i<=4;i++){
 const t=document.createElement('span');t.style.left=(i*25)+'%';t.textContent=+(lo+(hi-lo)*i/4).toFixed(2);plot.append(t)
 }
 const order=nums.map((_,i)=>i).sort((a,b)=>nums[a]-nums[b])
 nums.forEach((v,i)=>{
 const b=document.createElement('button')
 b.type='button';b.className='aDot'
 b.title='Set '+(i+1)+' · '+signed(v)+' mm/s';b.setAttribute('aria-label',b.title)
 b.style.left=X(v)+'%';b.style.top=(12+85*order.indexOf(i)/Math.max(1,nums.length-1))+'px'
 b.onclick=()=>inspect(i);plot.append(b)
 })
 set('Record',origin+' · '+rows.length+' of '+config.count+' sets · seed '+config.seed+' · nominal '+params(config.p)+' · friction ±'+config.surface+'% · wave ±'+config.wave+'% · mechanical ±'+config.mechanical+'%')
 offerEvidence('aRecord',[$('Headline').textContent,$('Formula').textContent,$('Record').textContent].join(' · '))
 inspect(Math.min(index,rows.length-1))
}
function fields(p){
 for(const k in p)field(k).value=Math.abs(p[k])
 field('reverse').checked=p.rate<0
}
function edits(){
 for(const k of sliders)set('-'+k,'±'+field(k).value+'%')
 if(!worker)set('Status','Inputs changed. The chart and exports still show the last study.')
}
function busy(running){
 for(const el of $('Form').querySelectorAll('input,button,select'))el.disabled=running&&el.id!=='aStop'
 $('Stop').hidden=!running
 $('Run').disabled=running
}
function example(){
 config=reference.config;rows=reference.runs;index=0;origin='Precomputed simulation'
 fields(config.p)
 for(const k of [...sliders,'seed','count'])field(k).value=config[k]
 edits()
 $('Progress').max=config.count;$('Progress').value=rows.length
 set('Status','Bundled simulation · 48 runs. Change the tolerances to test another scenario.')
 update()
}
$('Load').onclick=()=>{
 try{
 const p=JSON.parse(localStorage.getItem('ex-rig'))
 if(!p)throw Error()
 fields(settings(p));edits()
 }catch{set('Status','No saved testbed settings. Run a wall transport trial first.')}
}
$('Metric').onchange=update
$('Form').oninput=edits
$('Reset').onclick=example
$('Prev').onclick=()=>inspect(index-1)
$('Next').onclick=()=>inspect(index+1)
function finish(msg){
 worker?.terminate();worker=null;busy(false)
 if(origin==='Simulation in progress'){origin=rows.length===config.count?'Completed simulation':'Partial simulation';update()}
 set('Status',msg)
}
$('Stop').onclick=()=>finish('Stopped. Only finished sets are included.')
$('Form').onsubmit=e=>{
 e.preventDefault()
 if(worker)return
 try{
 const form=Object.fromEntries(new FormData(e.target))
 const values=Object.fromEntries(Object.keys(form).map(k=>[k,+form[k]]))
 if(field('reverse').checked)values.rate*=-1
 const next=validate({...values,p:values})
 const w=worker=new Worker('/attribution-worker.js',{type:'module'})
 busy(true)
 set('Status','Computing the first matched set. The previous chart stays visible until it finishes.')
 $('Progress').max=next.count;$('Progress').value=0
 w.onmessage=({data})=>{
 if(worker!==w)return
 if(data.error)return finish(data.error)
 if(data.done)return finish('Complete · '+4*rows.length+' simulated runs.')
 if(!rows||origin!=='Simulation in progress'){
 config=next;rows=[];index=0;origin='Simulation in progress'
 }
 rows.push(data.row);$('Progress').value=rows.length;update()
 set('Status',rows.length+' of '+config.count+' matched sets complete.')
 }
 w.onerror=()=>{if(worker===w)finish('Solver unavailable. Try the bundled example.')}
 w.postMessage(next)
 }catch(e){finish(e.message)}
}
function download(type){
 const data=type==='csv'?csv(config,rows):JSON.stringify({schema:'micromotion.attribution.1',origin,source:'Independent educational simulation',paper:'10.1002/admt.71240',speedUnit:'mm/s',durationSeconds:2,config,summaries:Object.fromEntries(metrics.map(([k])=>[k,summary(rows,k)])),rows},null,2)
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([data],{type:type==='csv'?'text/csv':'application/json'}))
 a.download='matched-'+config.seed+'.'+type;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),4000)
}
$('CSV').onclick=()=>download('csv')
$('JSON').onclick=()=>download('json')
example()
