import {cleanDOI,indexRecords} from './graph-core.js'
import seed from './world-seed.json' with {type:'json'}
import catalog from './research-catalog.json' with {type:'json'}
export const topics=['Capsule robotics','Magnetic control','Swarm robotics','Micro & milli','Nano & biohybrid']
export const index=indexRecords(seed,catalog)
export function fromPMC(p,topic=''){
 if(!p||typeof p.title!=='string'||!p.title.trim()||![p.source,p.id].every(x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,64}$/.test(x))||p.source.length>16)return null
 const doi=cleanDOI(p.doi)
 return {key:doi||p.source+'/'+p.id,doi,title:p.title.trim().slice(0,800),kind:'Paper',origin:'Europe PMC',
  authors:[String(p.authorString||'').slice(0,600)],year:String(p.firstPublicationDate||p.pubYear||'').slice(0,4),
  journal:String(p.journalTitle||'').slice(0,110),topics:topic?[topic]:[],
  pmc:'https://europepmc.org/article/'+p.source+'/'+p.id}
}
export function subject(r){
 const text=[r.title,...(r.sites||[]).map(s=>s.topic)].join(' ')
 if(/capsul|colon|gastrointestinal|intestinal|vibro.impact/i.test(text))return topics[0]
 if(/swarm/i.test(text))return topics[2]
 if(/magnet|helic/i.test(text))return topics[1]
 if(/nano|biohybrid/i.test(text))return topics[4]
 return topics[3]
}
export function merge(base,rows){
 for(const r of rows){
  if(!r)continue
  const old=base.get(r.key)
  base.set(r.key,old?{...r,...old,topics:[...new Set([...old.topics,...r.topics])]}:r)
 }
 return base
}
export function collection(feed){
 const base=new Map()
 for(const r of index.values())merge(base,[{...r,key:r.doi,topics:[subject(r)]}])
 for(const t of topics)merge(base,(feed?.data?.[t]||[]).map(r=>fromPMC(r,t)))
 return base
}
export function matches(r,q,topic){
 const hay=[r.title,r.doi,r.journal,...r.authors,...(r.sites||[]).map(s=>s.name)].join(' ').toLowerCase()
 return (!topic||r.topics.includes(topic))&&q.toLowerCase().trim().split(/\s+/).every(term=>hay.includes(term))
}
export function watchUpdate(w,records,stamp){
 const keys=[...new Set(records.map(r=>r.key))]
 const seen=new Set(w.seen)
 const fresh=w.stamp?keys.filter(k=>!seen.has(k)):[]
 return {...w,stamp,fresh,seen:[...new Set([...keys,...w.seen])].slice(0,500),keys}
}
