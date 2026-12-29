import {newProject,projectStore} from './projects.js'
import {el,link} from './world-ui.js'
import {cleanDOI} from './graph-core.js'

export const experimentLink=doi=>'/research/experiment'+(cleanDOI(doi)?'?doi='+encodeURIComponent(cleanDOI(doi)):'')
export function projectAction(host,source,getRun){
 const pick=el('select'),save=el('button',getRun?'Save run':'Add to project'),feedback=el('p')
 feedback.setAttribute('role','status')
 pick.setAttribute('aria-label','Destination project')
 pick.add(new Option('New project',''))
 save.type='button'
 const line=el('div',null,'rl-actions')
 line.append(pick,save);host.replaceChildren(line,feedback)
 try{
  const store=projectStore(localStorage)
  for(const p of store.list())pick.add(new Option(p.name,p.id))
  if(getRun){
   const recent=sessionStorage.getItem('mm:source:'+source.doi)
   if([...pick.options].some(o=>o.value===recent))pick.value=recent
  }
  save.onclick=()=>{
   try{
    const p=pick.value?store.read(pick.value):{...newProject(source.title.slice(0,90)),id:crypto.randomUUID()}
    if(!pick.value&&source.topic)p.topic=source.topic
    const url=source.doi?experimentLink(source.doi):source.pmc
    if(url&&!p.items.some(r=>r.url===url&&r.kind!=='trial')){
     p.items.push({kind:source.doi?'tool':'paper',title:source.title.slice(0,800),url,
      detail:source.doi?'Source · '+source.doi:'Europe PMC',annotation:''})
    }
    if(getRun){
     const run=getRun()
     if(!run)throw Error('Complete the comparison first.')
     p.items.push({kind:'trial',url:experimentLink(source.doi),title:run.label,
      detail:'Comparison · '+run.created.slice(0,10),annotation:'',local:crypto.randomUUID(),localRun:run})
    }
    const saved=store.write(p)
    if(!pick.value)pick.add(new Option(saved.name,saved.id))
    pick.value=saved.id
    try{sessionStorage.setItem('mm:source:'+source.doi,saved.id)}catch{}
    feedback.replaceChildren('Saved. ',link('Open project →','/projects?project='+encodeURIComponent(saved.id)))
   }catch(e){feedback.textContent=e.message}
  }
 }catch{save.disabled=true;feedback.textContent='Local projects are unavailable in this browser.'}
 return save
}
