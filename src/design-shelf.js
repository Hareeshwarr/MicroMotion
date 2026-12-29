import {robots,initialValues} from './library.js'
import {stock,snapshot,change,reviewDesign,parseDesign,designs,designLink,savedPrefix} from './designs.js'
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
function render(){
 let rows
 try{rows=designs(localStorage)}catch{message('Local storage unavailable.');return}
 const list=$('Shelf')
 list.replaceChildren()
 if(!rows.length)list.append(el('p','No saved designs yet. Save a revision in Robot studio or import a design.'))
 for(const {key,data,name,time} of rows){
  const r=find(data.robot),review=reviewDesign(r,data.inputs,data.slots)
  const container=el('div'),actions=el('div'),remove=el('button','Delete')
  const summary=r.name+' · '+new Date(time).toLocaleString(undefined,{dateStyle:'medium',timeStyle:'short'})
  const main=link(data,name,summary)
  if(review.alerts.length){const issue=el('small',review.alerts[0]);issue.className='rx-alert';main.children[1].append(issue)}
  const options=rows.filter(row=>row.key!==key&&row.data.robot===data.robot)
  if(options.length){
   const pick=el('select'),compare=el('a','Compare')
   pick.setAttribute('aria-label','Baseline for '+name)
   for(const row of options)pick.append(el('option',row.name+' · '+new Date(row.time).toLocaleTimeString()))
   const set=()=>{compare.href=designLink(data,options[pick.selectedIndex].data)}
   pick.onchange=set;set()
   actions.append(el('span','Against'),pick,compare)
  }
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
  actions.append(remove);container.append(main,actions);list.append(container)
 }
}
$('Import').onclick=()=>$('File').click()
$('File').onchange=async()=>{
 const file=$('File').files[0];if(!file)return
 $('File').value=''
 if(file.size>65536)return message('Choose a design JSON file under 64 KB.')
 let data
 try{data=parseDesign(JSON.parse(await file.text()))}
 catch{return message('Invalid design. Choose a JSON export from Robot studio.')}
 try{
  const name=file.name.replace(/\.json$/i,'').trim().slice(0,80)||find(data.robot).name
  localStorage.setItem(savedPrefix+crypto.randomUUID(),JSON.stringify({data,name,time:Date.now()}))
  render();message('Imported '+name+'.')
 }catch{message('Unable to save. Check browser storage.')}
}
addEventListener('storage',e=>{if(!e.key||e.key.startsWith(savedPrefix))render()})
addEventListener('pageshow',render)
render()
