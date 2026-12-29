import {interaction} from './atlas-lab-core.js'
const names=['Drive + wall','Drive only','Wall only','Neither']
const mm=x=>(Math.abs(x)<.005?0:x).toFixed(2)
export const signed=x=>(x>=.005?'+':'')+mm(x)
export function compareWall(trials){
 const [both,drive,wall,neither]=trials.map(t=>t.speed)
 const settings={...trials[0].p}
 return {settings,unit:'mm/s',both,drive,wall,neither,interaction:interaction(trials),wallEffect:both-drive,source:'Simulated'}
}
export function barPositions(values){
 const left=Math.min(0,...values)
 const span=Math.max(0,...values)-left||1
 return values.map(value=>({zero:-left/span*100,start:(Math.min(value,0)-left)/span*100,width:Math.abs(value)/span*100}))
}
export function comparisonPanel($,choose,store){
 let run,previous
 const text=(key,value)=>$(key).textContent=value
 const editor=$('wallSettings'),edit=$('editWall')
 edit.onclick=()=>{
  editor.hidden=!editor.hidden
  edit.setAttribute('aria-expanded',!editor.hidden)
  edit.textContent=editor.hidden?'Edit settings':'Hide settings'
  if(!editor.hidden){
   $('param-f').focus({preventScroll:true})
   editor.scrollIntoView({block:'nearest'})
  }
 }
 $('toStudy').onclick=()=>{
  if(!run||$('toStudy').disabled)return
  if(store('mm-wall-comparison-v1',{...run,capturedAt:new Date().toISOString()}))location.assign('/study')
  else text('wallStatus','Storage unavailable. Export the traces below instead.')
 }
 const buttons=names.map((name,i)=>{
  const b=document.createElement('button')
  b.type='button'
  const label=document.createElement('span'),range=document.createElement('span'),value=document.createElement('span')
  label.textContent=name
  range.className='range'
  range.setAttribute('aria-hidden','true')
  range.append(document.createElement('i'),document.createElement('b'))
  b.append(label,range,value)
  b.onclick=()=>choose(i)
  b.disabled=true
  $('trialPicker').append(b)
  return {b,range,value}
 })
 return {
  pending(message){
   $('toStudy').disabled=true
   for(const id of ['exportCsv','exportMcap','pin'])$(id).disabled=true
   text('wallStatus',message||(run?'Updating four runs…':'Solving from rest…'))
   $('matched').dataset.pending='true'
  },
  update(trials){
   previous=run
   run=compareWall(trials)
   const {wallEffect,drive,both,wall,settings:p}=run
   const bars=barPositions(trials.map(t=>t.speed))
   buttons.forEach(({b,range,value},i)=>{
    b.disabled=false
    const bar=bars[i],speed=mm(trials[i].speed)
    b.setAttribute('aria-label','Replay '+names[i]+', '+speed+' mm/s')
    value.textContent=speed
    range.firstChild.style.left=bar.zero+'%'
    range.lastChild.style.left=bar.start+'%'
    range.lastChild.style.width=bar.width+'%'
   })
   text('wallDelta',signed(wallEffect))
   const description=p.drive===0?'Drive is off in all four runs.':p.load===0?'Wall traction is off in all four runs.':
    'At '+p.drive+' mN drive, adding wall motion '+(Math.abs(wallEffect)<.005?'changed speed by less than 0.005 mm/s.':(wallEffect>0?'raised':'lowered')+' signed speed from '+mm(drive)+' to '+mm(both)+' mm/s.')
   text('wallEffect',description+' Wall alone produced '+mm(wall)+' mm/s.')
   text('wallStatus',previous?'Change in wall effect vs last run '+signed(wallEffect-previous.wallEffect)+' mm/s':'Simulated · 2 s from rest · 500 Hz')
   $('matched').dataset.pending='false'
   for(const id of ['toStudy','exportCsv','exportMcap','pin'])$(id).disabled=false
  },
  select(i){
   buttons.forEach(({b},j)=>b.setAttribute('aria-pressed',i===j))
   if($('matched').dataset.pending==='true')$('exportMcap').disabled=true
  }
 }
}
