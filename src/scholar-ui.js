import seed from './scholar-seed.json' with {type:'json'}
import {el,link} from './world-ui.js'
import {connections} from './scholar-core.js'
export let scholar=seed
export const stamp=()=>new Date(scholar.at).toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'})

export async function checkSnapshot(update){
 if(!__MM_PORTABLE__||!navigator.onLine)return
 let next
 try{
  const res=await fetch('/scholar-current.json',{signal:AbortSignal.timeout(4500)})
  if(!res.ok)return
  next=await res.json()
  if(!(Date.parse(next.at)>Date.parse(seed.at)))return
  if(!Object.keys(seed.papers).every(d=>next.papers[d]))return
  for(const [doi,p] of Object.entries(next.papers)){
   if(!seed.dois.includes(doi)||!(/^[a-f0-9]{40}$/).test(p.id)||!Array.isArray(p.cites)||
    !p.cites.every(d=>seed.dois.includes(d)&&next.papers[d])||
    ![p.references,p.citations].every(n=>n===null||Number.isSafeInteger(n)&&n>=0))return
  }
 }catch{return}
 scholar=next
 update()
}

export function scholarPanel(doi,showMap=true){
 const p=scholar.papers[doi]
 const box=el('section',null,'s2-panel')
 const source=link('Semantic Scholar ↗',p?'https://www.semanticscholar.org/paper/'+p.id:'https://www.semanticscholar.org/search?q='+encodeURIComponent(doi))
 source.target='_blank';source.rel='noopener noreferrer'
 const head=el('div')
 head.append(source,el('span',p?stamp():'Search by DOI'))
 box.append(head)
 if(!p)return box
 const dl=el('dl')
 for(const [label,value] of [['Citations',p.citations],['References',p.references],['Open access',p.open===true?'Yes':p.open===false?'No':null]]){
  const group=el('div')
  group.append(el('dt',label),el('dd',value?.toLocaleString('en-GB')??'—'))
  dl.append(group)
 }
 box.append(dl)
 const n=connections(scholar,doi).length
 if(showMap&&n){
  const a=link('Explore '+n+' citation '+(n===1?'link':'links')+' in this library →','/research/graph?mode=citations&doi='+encodeURIComponent(doi))
  a.className='s2-map'
  box.append(a)
 }
 return box
}
