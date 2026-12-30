import {attachDesign,projects,projectPicker,projectDesigns,projectPath,designPath,projectHash,savedMessage} from './design-project.js'
import {robots,initialValues} from './library.js'
import {stock,snapshot,change,reviewDesign,readRevision,designs,designLink,savedPrefix} from './designs.js'
const $=k=>document.getElementById('rx'+k)
function el(tag,text=''){
 const a=document.createElement(tag);a.textContent=text;return a
}
const find=id=>robots.find(r=>r.id===id)
function link(data,title,summary,base){
 const a=el('a'),text=el('span'),img=el('img')
 a.href=designLink(data,base)
 img.alt='';img.width=90;img.height=52;img.src='/models/'+data.robot+'.webp'
 text.append(el('strong',title),el('small',summary))
 a.append(img,text,el('span','›'))
 return a
}
for(const [id,i,key,value,title] of [
 ['capsule',2,'material','Brass','Shuttle clearance · Tungsten vs brass'],
 ['gripper',1,'material','Titanium','Flexure force · Aluminium vs titanium'],
 ['helix',0,'variant',1,'Swimmer speed · 13 vs 18 µm pitch']
]){
 const r=find(id),v=initialValues(r),s=stock(id),original=snapshot(r,v,s)
 change(r,v,s,i,key,value)
 $('Examples').append(link(snapshot(r,v,s),title,r.name,original))
}
const message=t=>$('Status').textContent=t
const selected=()=>new URLSearchParams(location.search).get('project')||''
let pending
function select(id){
 history.replaceState(history.state,'',id?designPath(id):'/robots/designs')
 message('');render()
}
$('Collection').onchange=e=>select(e.target.value)
$('Cancel').onclick=()=>{
 $('Attach').hidden=true
 pending?.button.focus()
 pending=null
}
function attach(row,button){
 try{
  $('ProjectName').value=find(row.data.robot).name+' study'
  projectPicker($('Dest'),$('ProjectName'),'',false)
  pending={row,button}
  $('Title').textContent='Add “'+row.name+'” to a project'
  $('Attach').hidden=false
  $('Dest').focus()
  $('Attach').scrollIntoView({block:'center'})
 }catch{message('Could not load local projects.')}
}
$('Attach').onsubmit=e=>{
 e.preventDefault()
 if(!pending)return
 const {name,data,baseline}=pending.row
 try{
  const id=$('Dest').value
  const result=attachDesign(localStorage,id==='new'?'':id.slice(3),$('ProjectName').value,name,data,baseline)
  select(result.project.id)
  savedMessage($('Status'),result)
  $('Project').focus()
 }catch(err){message(err.message)}
}
function render(){
 $('Attach').hidden=true;pending=null
 let rows,collections=[]
 try{rows=designs(localStorage)}catch{message('Local storage unavailable.');return}
 try{collections=projects()}catch{message('Local projects unavailable. Showing standalone designs.')}
 const active=collections.find(p=>p.id===selected()),id=active?.id||''
 if(!active&&selected())message('Project unavailable in this browser. Showing standalone designs.')
 const group=el('optgroup')
 group.label='Projects on this device'
 for(const p of collections)group.append(new Option(p.name,p.id))
 $('Collection').replaceChildren(new Option('Standalone designs',''),...(collections.length?[group]:[]))
 $('Collection').value=id
 $('Project').hidden=!active
 $('New').href='/robots/explorer'+projectHash(id)
 $('Info').textContent=active?'Project designs travel with the project bundle. Open the project to annotate or detach a design.':'Saved in this browser. Add a design to a project to include it in project exports and sync.'
 if(active){
  $('Project').href=projectPath(id)
  rows=projectDesigns(active).reverse()
 }
 const list=$('Shelf')
 list.replaceChildren()
 if(!rows.length)list.append(el('p',active?'This project has no designs. Create a design or add one from Standalone designs.':'No saved designs yet. Save a revision in Robot studio or import a design.'))
 for(const row of rows){
  const {key,data,name,time,baseline}=row
  const r=find(data.robot),review=reviewDesign(r,data.inputs,data.slots)
  const container=el('div'),actions=el('div')
  const summary=[r.name,baseline?'Includes baseline':'',time?new Date(time).toLocaleString(undefined,{dateStyle:'medium',timeStyle:'short'}):''].filter(Boolean).join(' · ')
  const main=link(data,name,summary,baseline)
  main.href+=projectHash(id)
  if(row.annotation)main.children[1].append(el('small',row.annotation))
  if(review.alerts.length){const issue=el('small',review.alerts[0]);issue.className='rx-alert';main.children[1].append(issue)}
  const options=rows.filter(other=>other.key!==key&&other.data.robot===data.robot)
  if(options.length){
   const pick=el('select'),compare=el('a','Compare'),pair=el('div')
   pair.className='rx-pair'
   pick.setAttribute('aria-label','Baseline for '+name)
   for(const o of options)pick.append(el('option',o.name+(o.time?' · '+new Date(o.time).toLocaleTimeString():'')))
   const set=()=>{compare.href=designLink(data,options[pick.selectedIndex].data)+projectHash(id)}
   pick.onchange=set;set()
   pair.append(el('span','Against'),pick,compare)
   actions.append(pair)
  }
  if(!active){
   const add=el('button','Add to project'),remove=el('button','Delete')
   add.onclick=()=>attach(row,add)
   remove.setAttribute('aria-label','Delete '+name)
   remove.onclick=()=>{
    const yes=el('button','Confirm delete'),cancel=el('button','Cancel')
    cancel.onclick=()=>{actions.replaceChildren(...prior);remove.focus()}
    yes.onclick=()=>{
     try{localStorage.removeItem(key);render();message('Deleted '+name+'.');$('Import').focus()}
     catch{message('Unable to remove this revision.')}
    }
    const prior=[...actions.children]
    actions.replaceChildren(yes,cancel);cancel.focus()
   }
   actions.append(add,remove)
  }
  container.append(main)
  if(actions.childElementCount)container.append(actions)
  list.append(container)
 }
}
$('Import').onclick=()=>$('File').click()
$('File').onchange=async()=>{
 const file=$('File').files[0];if(!file)return
 $('File').value=''
 if(file.size>65536)return message('Choose a design JSON file under 64 KB.')
 let revision
 try{
  const parsed=JSON.parse(await file.text())
  revision=readRevision(parsed,parsed.baseline)
 }catch{return message('Invalid design. Choose a JSON export from Robot studio.')}
 try{
  const name=file.name.replace(/\.json$/i,'').trim().slice(0,80)||find(revision.data.robot).name
  localStorage.setItem(savedPrefix+crypto.randomUUID(),JSON.stringify({...revision,name,time:Date.now()}))
  select('');message('Imported '+name+'.')
 }catch{message('Unable to save. Check browser storage.')}
}
addEventListener('storage',e=>{if(!e.key||e.key.startsWith(savedPrefix)||e.key.startsWith('micromotion.project.v1:'))render()})
addEventListener('pageshow',render)
render()
