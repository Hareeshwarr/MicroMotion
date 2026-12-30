import {projectStore,newProject} from './projects.js'
import {designLink,readDesignLink,readRevision,parts,reviewDesign} from './designs.js'
import {robots} from './library.js'

export function designItem(title,data,baseline){
 const revision=readRevision(data,baseline)
 const r=robots.find(r=>r.id===revision.data.robot)
 const {inputs,slots}=revision.data
 const check=reviewDesign(r,inputs,slots)
 const changed=revision.baseline?slots.flatMap(({variant,material},i)=>{
  const b=revision.baseline.slots[i]
  return b.variant!==variant||b.material!==material?[parts[r.id][i].name]:[]
 }):[]
 const summary=[r.name,revision.baseline?'Comparison':'Design',changed.join(', '),check.alerts[0]].filter(Boolean)
 if(!title.trim())throw Error('Choose a design name.')
 return {title:title.trim().slice(0,80),kind:'tool',detail:summary.join(' · ').slice(0,240),
  url:designLink(revision.data,revision.baseline),annotation:''}
}

export function projectDesigns(project){
 return project.items.flatMap((item,index)=>{
  const revision=readDesignLink(item.url)
  return revision?[{...revision,key:index,name:item.title,annotation:item.annotation}]:[]
 })
}

export function attachDesign(storage,id,projectName,name,data,baseline){
 const item=designItem(name,data,baseline)
 const store=projectStore(storage)
 const p=id?store.read(id):{...newProject(projectName),id:crypto.randomUUID()}
 if(!id&&data.robot!=='capsule'){
  p.topic=['helix','roller','chain'].includes(data.robot)?'Magnetic control':
   ['janus','tracer','biohybrid'].includes(data.robot)?'Nano & biohybrid':'Micro & milli'
 }
 if(p.items.some(i=>i.url===item.url))return {project:p,duplicate:true}
 p.items.push(item)
 return {project:store.write(p),duplicate:false}
}

export function projects(){
 return projectStore(localStorage).list()
}
export const projectPath=id=>'/projects?project='+encodeURIComponent(id)
export const designPath=id=>'/robots/designs?project='+encodeURIComponent(id)
export const projectHash=id=>id?'#project='+encodeURIComponent(id):''

export function projectPicker(pick,name,preferred='',includeLocal=true){
 const group=document.createElement('optgroup')
 group.label='Projects on this device'
 const choices=projects()
 for(const p of choices)group.append(new Option(p.name,'id:'+p.id))
 pick.replaceChildren(...(includeLocal?[new Option('This device only','local')]:[]),new Option('New project','new'))
 if(choices.length)pick.append(group)
 if(choices.some(p=>p.id===preferred))pick.value='id:'+preferred
 else if(!includeLocal&&choices.length)pick.value='id:'+choices[0].id
 pick.onchange=()=>{
  name.closest('label').hidden=pick.value!=='new'
  name.required=pick.value==='new'
 }
 pick.onchange()
}

export function savedMessage(status,result){
 const {project,duplicate}=result
 const link=document.createElement('a')
 link.href=projectPath(project.id)
 link.textContent='Open project →'
 status.replaceChildren((duplicate?'Already in ':'Saved locally to ')+project.name+'. ',link)
 if(typeof __MM_PORTABLE__!=='undefined'&&__MM_PORTABLE__){
  const sync=document.createElement('a')
  sync.href='/sync'
  sync.textContent='Project sync ↗'
  status.append(' · ',sync)
 }
}
