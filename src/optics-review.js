import {reportHTML} from './optical-report.js'
import {snapshot,replay,annotation} from './optical-project.js'
import {readClip} from './optic-ui.js'
import {$,el,link,download} from './world-ui.js'
import {scope,num,meters,lines,button} from './scope.js'
const select=$('orSelect'),slider=$('orFrame'),message=t=>{$('orMsg').textContent=t}
const fragment=new URLSearchParams(location.hash.slice(1))
const inbound={id:fragment.get('review'),invite:fragment.get('key')}
let project,calc,local,imported,online=false,busy=false,token=0
function current(){
 const clip=readClip()
 if(!clip)return
 const get=key=>JSON.parse(sessionStorage.getItem(key)||'null')
 const calibration=get('mm.scale'),match=calibration?.id===clip.id
 const option=name=>{const o=get(name);return match&&o?.key===JSON.stringify(calibration)?o:null}
 const rules=get('mm.event.rules')
 const data=snapshot({clip,rules:rules?.id===clip.id?rules.options:null,calibration:match?calibration:null,errors:option('mm.budget')?.p,config:option('mm.sync')?.config})
 const draft=get('mm.draft')
 return {snapshot:data,title:draft?.id===clip.id?draft.title:'Optical run '+clip.id.slice(0,8),notes:draft?.id===clip.id?draft.notes:[]}
}
function remember(){
 if(project===local)try{sessionStorage.setItem('mm.draft',JSON.stringify({id:local.snapshot.clip.id,title:local.title,notes:local.notes}))}catch{message('Cannot store draft. Download the review to keep notes.')}
}
async function api(body){
 const r=await fetch('/api/optical-projects',body?{method:'POST',headers:{'X-Motion':'1','Content-Type':'application/json'},body:JSON.stringify(body)}:{cache:'no-store'})
 if(r.status===401)throw Error('Sign in to review shared projects.')
 if(!r.headers.get('content-type')?.includes('application/json'))throw Error('Open the hosted site for collaboration.')
 const data=await r.json()
 if(!r.ok)throw Error(data.error||'Project unavailable.')
 return data
}
function ensureOption(text,id){
 if(![...select.options].some(o=>o.value===id))select.add(new Option(text,id))
}
function displayFrame(){
 const c=project.snapshot.clip,i=+slider.value,[t,x,y]=c.rows[i]
 $('orPosition').textContent='Frame '+(i+1)+' · '+num(t)+' s · '+(x==null?'Marker missing':'('+num(x)+', '+num(y)+') px')
 const {path}=calc,xx=path.map(r=>r[1]),lo=Math.min(...xx),hi=Math.max(...xx)
 const series=[{points:path.map(([a,b])=>[a,b]),dots:true,color:'var(--signal)'},{points:[[t,lo],[t,hi===lo?lo+1:hi]],dash:'4 3'}]
 scope('orPlot',series,'Time (s) · displacement in '+calc.units,'Recorded displacement with selected time',[c.rows[0][0],c.rows.at(-1)[0]])
}
function notes(){
 const a=project.notes
 $('orCount').textContent=a.filter(x=>!x.closed).length+' open · '+a.length+' notes'
 $('orNotes').replaceChildren(...a.map((n,i)=>{
  const row=el('article'),jump=button('',()=>{slider.value=n.frame;displayFrame();slider.focus()})
  jump.className='op-jump'+(n.closed?' op-done':'')
  const time=project.snapshot.clip.rows[n.frame][0]
  jump.append(el('small',num(time)+' s · '+n.role+(n.closed?' · Resolved':'')),el('span',n.text))
  row.append(jump)
  if(!project.id||project.mine)row.append(button(n.closed?'Reopen':'Resolve',()=>{
   if(project.id)mutate('resolve',{note:n.id})
   else{a[i].closed=!a[i].closed;remember();notes()}
  }))
  return row
 }))
}
function actions(){
 const box=$('orControls');box.replaceChildren()
 if(!online||!project)return
 const group=el('div',null,'aq-actions')
 box.append(group)
 if(!project.id){
  group.append(button('Save private cloud copy',()=>mutate('create',{snapshot:project.snapshot,title:project.title,notes:project.notes})))
  return
 }
 group.append(button('Refresh',()=>mutate('open')))
 if(!project.mine)return
 if(project.invite){
  const input=el('input');input.readOnly=true
  input.value=location.origin+'/optics/review#'+new URLSearchParams({review:project.id,key:project.invite})
  input.setAttribute('aria-label','Review link');box.append(input)
  group.append(button('Copy review link',async()=>{
   try{await navigator.clipboard.writeText(input.value);message('Review link copied.')}catch{input.select();message('Copy the selected link.')}
  }),button('Revoke link',()=>mutate('revoke')))
 }else group.append(button('Enable review link',()=>mutate('enable')))
 const del=button('Delete project',()=>{
  if(del.textContent==='Confirm deletion')mutate('delete')
  else{del.textContent='Confirm deletion';del.onblur=()=>del.textContent='Delete project'}
 })
 group.append(del)
}
function render(data,frame=0){
 const result=data?replay(data.snapshot):null
 project=data;calc=result
 $('orArea').hidden=$('orActive').hidden=!data;$('orEmpty').hidden=!!data
 $('orAccess').textContent=data?.id?(data.mine?'Owner':'Reviewer')+' · r'+data.revision:'Local'
 $('orTitle').textContent=data?.title||'Recording'
 $('opOrigin').textContent=data?(data.snapshot.clip.synthetic?'Synthetic':'Video · unverified'):''
 actions()
 if(!data)return
 $('orName').value=data.title;$('orName').disabled=!!data.id
 const {path,estimate,comparison,units}=result
 const c=data.snapshot.clip
 slider.max=c.rows.length-1;slider.value=frame
 meters('orStats',[['Travel',num(path.at(-1)[1])+' '+units],['Tracked',path.length+'/'+c.rows.length],['Duration',num(c.rows.at(-1)[0]-c.rows[0][0])+' s']])
 const details=[]
 if(estimate)details.push(['95% modelled range',estimate.interval.map(num).join(' to ')+' mm'])
 if(comparison)details.push(['Model lag',num(comparison.dt*1000)+' ms'],['Held-out RMSE',num(comparison.test)+' mm'])
 lines('orDetails',details);displayFrame();notes()
}
async function mutate(action,extra={}){
 if(busy||!project)return
 busy=true;select.disabled=true;$('orFile').disabled=true;message('Saving…')
 try{
  const {id,revision}=project
  const data=await api({id,revision,invite:inbound.invite,action,...extra})
  if(data.deleted){
   select.querySelector('option[value="'+id+'"]')?.remove()
   select.value='tab';render(local);message('Cloud project deleted.');return
  }
  if(action==='create'){ensureOption(data.title,data.id);select.value=data.id}
  render(data,+slider.value)
  if(action==='comment')$('orText').value=''
  message(action==='open'?'Up to date.':'Saved.')
 }catch(e){message(e.message)}finally{busy=false;select.disabled=false;$('orFile').disabled=false}
}
async function openChoice(){
 const id=++token,k=select.value
 $('orText').value='';message('');render(null)
 try{
  if(k==='tab'||k==='file'){render(k==='tab'?local:imported);return}
  if(!online)throw Error('Sign in, then check access to this review.')
  const data=await api({action:'open',id:k,invite:inbound.invite})
  if(id===token)render(data)
 }catch(e){if(id===token)message(e.message)}
}
async function connect(){
 const box=$('orAuth')
 if(typeof __MM_PORTABLE__!=='undefined'&&__MM_PORTABLE__){
  box.replaceChildren(el('span','Local review · Export a copy to share your work.','aq-note'))
  actions()
  return
 }
 try{
  const data=await api()
  if(!Array.isArray(data.list))throw Error()
  online=true
  for(const r of data.list)ensureOption(r.title+' · '+r.created.slice(0,10),r.id)
  box.replaceChildren(el('span','Signed in','aq-note'))
  if(select.value===inbound.id)await openChoice()
  else actions()
 }catch{
  const login=link('Sign in ↗','/signin-with-chatgpt');login.target='_blank';login.rel='noopener'
  box.replaceChildren(login,button('Check access',connect))
  message('Cloud access requires sign-in on the hosted site.')
 }
}
$('orForm').onsubmit=e=>{
 e.preventDefault()
 if(busy||!project)return
 try{
  const note=annotation({frame:+slider.value,text:$('orText').value},project.snapshot)
  if(project.notes.length>=150)throw Error('This review has reached 150 notes.')
  if(project.id)mutate('comment',note)
  else{
   project.notes.push({...note,role:'Local',closed:false});$('orText').value='';remember();notes()
  }
 }catch(e){message(e.message)}
}
$('orName').oninput=e=>{if(project&&!project.id){project.title=e.target.value;$('orTitle').textContent=project.title;remember()}}
$('orReport').onclick=()=>download('motion-review.html',reportHTML(project),'text/html')
$('orExport').onclick=()=>{
 const {title,snapshot,notes}=project
 download('optical-review.json',JSON.stringify({schema:'mm.review.1',title,snapshot,notes}))
}
$('orFile').onchange=async e=>{
 const f=e.target.files[0]
 if(!f||busy)return
 const id=++token
 try{
  if(f.size>2000000)throw Error('Use a review under 2 MB.')
  const r=JSON.parse(await f.text())
  if(id!==token||busy)return
  if(r.schema!=='mm.review.1'||!Array.isArray(r.notes)||r.notes.length>150)throw Error('Use a MicroMotion review JSON.')
  const snap=snapshot(r.snapshot)
  const data={title:String(r.title).slice(0,100),snapshot:snap,notes:r.notes.map(n=>({...annotation(n,snap),closed:!!n.closed,role:'Imported'}))}
  replay(snap);imported=data;ensureOption('Imported review','file');select.value='file';openChoice()
 }catch(e){message(e.message)}
 e.target.value=''
}
select.onchange=openChoice
slider.oninput=displayFrame
window.addEventListener('resize',()=>{if(project)displayFrame()})
try{local=current()}catch(e){message(e.message)}
if(/^[a-f0-9-]{36}$/.test(inbound.id||'')){
 ensureOption('Shared review',inbound.id);select.value=inbound.id
}
openChoice().then(()=>{
 const q=new URLSearchParams(location.search),i=Number(q.get('frame'))
 if(project&&project===local&&q.get('recording')===project.snapshot.clip.id&&Number.isInteger(i)&&i>=0&&i<project.snapshot.clip.rows.length){
  slider.value=i;displayFrame()
  $('orText').value=(q.get('prompt')||'').slice(0,200)
 }
});connect()
