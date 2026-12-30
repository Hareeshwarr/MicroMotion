import {attachDesign,projectPicker,savedMessage,designPath,projectHash} from './design-project.js'
import {section,vectorSlice} from './sections.js'
import {parts,change,labelFor,reviewDesign,snapshot,savedPrefix,designLink} from './designs.js'
import {exportGeometry} from './assembly.js'
const $=name=>document.getElementById('rx'+name)
const fmt=n=>String(+n.toPrecision(5))
function element(tag,text){
 const e=document.createElement(tag)
 e.textContent=text
 return e
}
function options(control,items,value){
 const key=JSON.stringify(items)
 if(control.dataset.key!==key){
  control.replaceChildren(...items.map(([text,val,disabled])=>{
   const option=element('option',text)
   option.value=val;option.disabled=!!disabled;return option
  }))
  control.dataset.key=key
 }
 control.value=value
}
function effect(r,i,s){
 const part=parts[r.id][i]
 const hint=part.values?'Variant sets '+r.inputs[part.axis][0].toLowerCase()+'. ':''
 if(r.id==='capsule'&&i===2)return hint+'Density changes shuttle length at fixed mass.'
 if(r.id==='capsule'&&i===1)return hint+'Wire diameter adjusts to the target rate.'
 if(r.id==='capsule'&&i===3)return 'The bumper sets the clearance before impact. Finish only.'
 if(r.id==='gripper'&&i===1)return hint+'Material sets Young’s modulus.'
 return hint+(part.values?'Material changes finish only.':'Shape and finish only. Model inputs stay fixed.')
}
function measure(r,v,s,i){
 const spec=parts[r.id][i]
 if(spec.values)return r.inputs[spec.axis][0]+' · '+v[spec.axis]+' '+r.inputs[spec.axis][1]
 return effect(r,i,s)
}
export function designControls(state,rebuild,choose,saveView){
 let preferred=new URLSearchParams(location.hash?.slice(1)).get('project')||''
 const designsLink=document.querySelector('#rx .rx-open')
 if(preferred)designsLink.href=designPath(preferred)
 const panels=['Response','Parts','Slice']
 let current='Response',sliceFrame,previous,activePanel
 const tabs=Array.from(document.querySelectorAll('#rx [data-panel]'))
 for(const b of tabs)b.onclick=()=>{
  current=b.dataset.panel
  for(const key of panels)$(key).hidden=key!==current
  for(const t of tabs)t.setAttribute('aria-pressed',String(t===b))
  refresh()
 }
 const status=msg=>{$('Status').textContent=msg}
 function swap(key,val){
  const {robot,v,slots,selected}=state()
  const spec=parts[robot.id][selected]
  change(robot,v,slots,selected,key,val)
  const axis=key==='variant'?spec.axis:robot.id==='gripper'&&selected===1?3:undefined
  if(axis!==undefined)$('Axis').value=String(axis)
  rebuild();saveView()
 }
 $('Variant').onchange=e=>swap('variant',Number(e.target.value))
 $('Material').onchange=e=>swap('material',e.target.value)
 $('ResetParts').onclick=()=>$('Default').click()
 function drawing(exporting=false){
  const {model}=state(),axis=Number($('Plane').value),depth=Number($('Depth').value)
  // Section the assembled design independently of isolate and explode settings.
  const root=model.clone()
  root.children.forEach(g=>{g.visible=true;g.position.set(0,0,0)})
  const cut=section(root,axis,depth)
  $('DepthVal').textContent=depth+'%'
  return vectorSlice(cut,model.userData.unit,axis,exporting?'#151518':'currentColor')
 }
 function draw(){
  cancelAnimationFrame(sliceFrame)
  sliceFrame=requestAnimationFrame(()=>{$('Drawing').innerHTML=drawing()})
 }
 $('Plane').onchange=$('Depth').oninput=draw
 function refresh(){
  const {robot:r,slots:s,v,selected:i,model,baseline}=state()
  const part=parts[r.id][i],slot=s[i],review=reviewDesign(r,v,s)
  const variants=part.options.map((title,k)=>[title,k])
  if(slot.variant===-1)variants.unshift([labelFor(r,i,slot,v),-1,true])
  const materials=part.materials.map(m=>[m,m])
  if(slot.material==='Custom')materials.unshift(['Custom · '+v[3]+' GPa','Custom',true])
  options($('Variant'),variants,slot.variant)
  options($('Material'),materials,slot.material)
  $('Effect').textContent=effect(r,i,slot)
  $('Warning').hidden=!review.alerts.length
  $('Warning').textContent=review.alerts.join(' ')
  const pinned=baseline?reviewDesign(r,baseline.inputs,baseline.slots):null
  $('Measurements').replaceChildren(...review.metrics.map(({label,n,unit},k)=>{
   const row=element('div',label)
   const delta=pinned?n-pinned.metrics[k].n:0
   row.append(element('output',fmt(n)+' '+unit+(delta?' ('+(delta>0?'+':'')+fmt(delta)+')':'')))
   return row
  }))
  $('Method').textContent=review.note
  $('Check').querySelector('h2').textContent=review.metrics.length?'Design checks':'Model scope'
  if(current==='Parts'){
   $('Bill').replaceChildren(...model.children.map((group,k)=>{
    const b=element('button','')
    b.append(element('strong',group.name),element('span',labelFor(r,k,s[k],v)),element('span',s[k].material),element('span','›'))
    b.setAttribute('aria-pressed',String(k===i))
    b.onclick=()=>{choose(k);$('Variant').focus()}
    return b
   }))
   $('Units').textContent='STL coordinates in '+model.userData.unit+' · GLB in metres. Display separation and isolation are excluded. Concept meshes may overlap and are not fabrication drawings.'
  }
  if(current==='Slice')draw()
  const signature=designLink(snapshot(r,v,s))
  $('Inverse').href=signature.replace('/robots/explorer?', '/robots/inverse?')+projectHash(preferred)
  if(previous!==signature){
   status('');previous=signature
   if(activePanel&&activePanel!==r.id)closeSave()
  }
 }
 function closeSave(){
  $('SaveForm').hidden=true;$('Save').setAttribute('aria-expanded','false')
  activePanel=null
 }
 $('Save').onclick=()=>{
  if(!$('SaveForm').hidden){closeSave();return}
  const {robot}=state()
  activePanel=robot.id
  $('SaveForm').hidden=false;$('Save').setAttribute('aria-expanded','true')
  $('Name').value=robot.name
  $('ProjectName').value=robot.name+' study'
  try{projectPicker($('Dest'),$('ProjectName'),preferred)}
  catch{
   $('Dest').replaceChildren(new Option('This device only','local'))
   $('ProjectName').required=false;$('ProjectName').closest('label').hidden=true
   status('Projects unavailable. You can still export JSON.')
  }
  $('Name').select()
 }
 $('Cancel').onclick=()=>{closeSave();$('Save').focus()}
 $('SaveForm').onsubmit=e=>{
  e.preventDefault()
  const {robot,v,slots,baseline}=state(),name=$('Name').value.trim()
  if(!name){status('Enter a revision name.');return}
  try{
   const data=snapshot(robot,v,slots)
   const target=$('Dest').value
   if(target!=='local'){
    const result=attachDesign(localStorage,target==='new'?'':target.slice(3),$('ProjectName').value,name,data,baseline)
    preferred=result.project.id
    $('Inverse').hash=projectHash(preferred)
    designsLink.href=designPath(preferred)
    closeSave();savedMessage($('Status'),result);$('Save').focus()
    history.replaceState(history.state,'',location.pathname+location.search+projectHash(preferred))
    return
   }
   localStorage.setItem(savedPrefix+crypto.randomUUID(),JSON.stringify({data,name,baseline,time:Date.now()}))
   closeSave();status('Saved on this device. ')
   const link=element('a','Open designs →');link.href='/robots/designs';$('Status').append(link)
   $('Save').focus()
  }catch(e){status(e.name==='Error'?e.message:'Storage unavailable. Export the design as JSON instead.')}
 }
 $('Export').onclick=async()=>{
  const {model,robot:r,v,slots:s}=state(),format=$('Format').value
  const meta=snapshot(r,v,s),checks=reviewDesign(r,v,s)
  let content,type='application/octet-stream'
  $('Export').disabled=true
  try{
   if(format==='json'){
    content=JSON.stringify({...meta,baseline:state().baseline,checks,units:r.inputs.map(a=>a[1]),scope:'Concept geometry and analytical estimates. No hardware validation.'},null,2)
    type='application/json'
   }else if(format==='csv'){
    const row=cells=>cells.map(t=>'"'+String(t).replaceAll('"','""')+'"').join(',')
    content=[row(['Robot','Part','Variant','Material','Effect','Checks']),...model.children.map((g,i)=>row([r.name,g.name,labelFor(r,i,s[i],v),s[i].material,measure(r,v,s,i),checks.alerts.join(' ')]))].join('\r\n')+'\r\n'
    type='text/csv'
   }else if(format==='svg'){content=drawing(true);type='image/svg+xml'}
   else content=await exportGeometry(model,format)
   const link=document.createElement('a');link.href=URL.createObjectURL(new Blob([content],{type}))
   link.download='micromotion-'+r.id+'.'+format;link.click()
   setTimeout(()=>URL.revokeObjectURL(link.href),2000)
   status(format==='stl'?'STL coordinates in '+model.userData.unit+'. Concept mesh only.':format==='glb'?'GLB exported in metres. Concept mesh only.':'Exported '+format.toUpperCase()+'.')
  }catch{status('Export failed. Save your revision and try another format.')}
  finally{$('Export').disabled=false}
 }
 return refresh
}
