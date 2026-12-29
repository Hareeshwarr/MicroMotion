export function cleanDOI(input){
 if(typeof input!=='string')return ''
 const key=input.trim().replace(/^https?:\/\/(?:dx\.)?doi\.org\//i,'').toLowerCase()
 return /^10\.\d{4,9}\/[a-z0-9._;()+/:-]{1,220}$/i.test(key)&&!key.split('/').some(p=>p==='..'||p==='.')?key:''
}
const clean=(s,n=500)=>typeof s==='string'?s.trim().slice(0,n):''
export function reference(raw,origin='DOI lookup'){
 if(!raw||typeof raw!=='object')return
 const doi=cleanDOI(raw.doi)
 const title=clean(raw.title)
 if(!doi||!title)return
 const authors=(Array.isArray(raw.authors)?raw.authors:[raw.authors]).map(s=>clean(s,300)).filter(Boolean).slice(0,100)
 const year=/^\d{4}$/.test(String(raw.year))?String(raw.year):''
 return {doi,title,authors,year,origin,abstract:clean(raw.abstract,1300),kind:origin==='Dataset search'||raw.kind==='dataset'||raw.type==='dataset'?'Dataset':'Record'}
}
export function indexRecords(seed,catalog){
 const result=new Map()
 for(const item of seed){
  const r=reference(item,'Observatory')
  if(!r)continue
  const existing=result.get(r.doi)
  const site={name:clean(item.name),city:clean(item.city),country:clean(item.country),topic:clean(item.topic)}
  result.set(r.doi,{...r,kind:'Paper',sites:[...(existing?.sites||[]),site]})
 }
 for(const c of catalog){
  const doi=cleanDOI(c.url)
  if(!doi)continue
  const r=result.get(doi)||reference({title:c.title||c.name,doi,authors:c.authors,year:c.year},'Source library')
  result.set(doi,{...r,kind:c.area==='Data'?'Dataset':'Paper',catalog:c})
 }
 return result
}
const cues=[
 ['capsule',/capsul|intestinal|peristal|tissue|vibro.impact|colon\b/i,['SOFA','Simbody']],
 ['magnetism',/magnet|helic|coils?/i,['Magpylib','Python Control']],
 ['tracking',/track|trajector|microswim|microscop|motion capture/i,['Trackpy','TrackMate']],
 ['flow',/microfluid|channel|fluid|swimm|flow\b/i,['OpenPIV','Trackpy']],
 ['learning',/sensing|classification|estimat|learning|prediction/i,['scikit-learn','SALib']],
 ['fabrication',/gripp|fabricat|print|manipulat|assembly/i,['CadQuery','OpenSCAD']],
 ['control',/navigation|motion control|actuat|swarm/i,['Python Control','BoTorch']]
]
function topics(r){
 const s=[r.title,r.catalog?.summary,...(r.sites||[]).map(v=>v.topic)].join(' ')
 return cues.filter(([,pattern])=>pattern.test(s))
}
export function graph(focus,index,catalog,mode='all'){
 const known=[],ideas=[]
 const add=(nodes,kind,label,detail,extra={})=>nodes.push({kind,label,detail,...extra})
 const tagNames=topics(focus).map(t=>t[0])
 if(focus.authors.length)add(known,'Author metadata',focus.authors[0],focus.authors.join(' · '))
 for(const s of focus.sites||[])if(s.name)add(known,'Observatory entry',s.name,[s.city,s.country,s.topic].filter(Boolean).join(' · '),{location:true,site:s.name})
 if(focus.year)add(known,'Publication year',focus.year,'Year listed in the source metadata.')
 if(focus.catalog)add(known,'Catalogue licence',focus.catalog.license,'Recorded by MicroMotion. Check the source terms before reuse.')
 add(known,'Identifier',focus.doi,'Resolve this record through doi.org.')
 if(mode!=='metadata'){
  if(mode!=='tools'){
   const related=[]
   for(const r of index.values()){
    if(r.doi===focus.doi)continue
    const shared=topics(r).map(c=>c[0]).filter(x=>tagNames.includes(x))
    if(shared.length)related.push({r,shared})
   }
   related.sort((a,b)=>b.shared.length-a.shared.length||a.r.doi.localeCompare(b.r.doi))
   for(const {r,shared} of related.slice(0,mode==='related'?4:2)){
    add(ideas,'Related '+r.kind.toLowerCase(),r.title,'Shared topic tags · '+shared.join(', '),{doi:r.doi})
   }
  }
  if(mode!=='related'){
   if(focus.catalog)add(ideas,'Suggested workflow',focus.catalog.tool.split('/').at(-1).replaceAll('-',' '),focus.catalog.use,{route:focus.catalog.tool})
   const names=new Set()
   for(const [topic,,tools] of topics(focus)){
    for(const name of tools){
     if(names.has(name)||ideas.length>=4)continue
     const c=catalog.find(t=>t.name===name)
     if(!c)continue
     names.add(name)
     add(ideas,'Suggested software',name,'Matched '+topic+'. '+c.use,{url:c.url,route:c.tool})
    }
   }
  }
 }
 const nodes=[{id:0,kind:focus.kind,label:focus.title,detail:focus.abstract||focus.catalog?.summary||focus.origin,doi:focus.doi}]
 const edges=[]
 for(const [list,type] of [[known,'metadata'],[ideas,'suggestion']]){
  for(const n of list){
   const id=nodes.length
   nodes.push({...n,id});edges.push({from:0,to:id,type,relation:n.kind})
  }
 }
 return {schema:'micromotion.graph.1',focus,mode,topics:tagNames,nodes,edges}
}
