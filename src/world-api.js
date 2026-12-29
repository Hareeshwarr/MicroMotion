const plain=(s,size=300)=>String(s??'').replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').trim().slice(0,size)
export function doiKey(s){
 const v=String(s||'').trim().replace(/^https?:\/\/(?:dx\.)?doi\.org\//i,'').replace(/^doi:\s*/i,'').toLowerCase()
 return /^10\.\d{4,9}\/[-a-z0-9._;()/:+]{1,190}$/.test(v)&&!v.includes('..')?v:''
}
const product=(doi,title,year,authors,abstract='')=>{
 const id=doiKey(doi)
 title=plain(title,500)
 if(!id||!title)return null
 return {doi:id,title,year:Number(year)||null,authors:authors.filter(Boolean).slice(0,25).map(v=>plain(v,110)),abstract:plain(abstract,6000),url:'https://doi.org/'+id}
}
function unique(records){
 const ids=new Set()
 return records.filter(r=>r&&!ids.has(r.doi)&&ids.add(r.doi))
}
function dataEntry(r){
 const a=r?.attributes
 if(!a)return null
 const record=product(r.id,a.titles?.[0]?.title,a.publicationYear,(Array.isArray(a.creators)?a.creators:[]).map(v=>v?.name),a.descriptions?.[0]?.description)
 return record?{...record,kind:a.types?.resourceTypeGeneral==='Dataset'?'dataset':'record'}:null
}
const fields={
 All:'(TITLE:microrobot* OR TITLE:millirobot* OR TITLE:microswimmer* OR TITLE:"capsule robot" OR TITLE:"robotic capsule" OR TITLE:microbot* OR TITLE:nanorobot* OR TITLE:nanomotor* OR TITLE:micropropeller* OR TITLE:"capsule robots" OR TITLE:"vibro-impact capsule")',
 Capsule:'(TITLE:"capsule robot" OR TITLE:"robotic capsule" OR TITLE:"capsule robots" OR TITLE:"vibro-impact capsule")',
 Magnetic:'(TITLE:magnet* AND (TITLE:microrobot* OR TITLE:millirobot* OR TITLE:microswimmer*))',
 Soft:'(TITLE:soft AND (TITLE:microrobot* OR TITLE:millirobot* OR TITLE:microbot*))',
 Swarm:'(TITLE:swarm* AND (TITLE:microrobot* OR TITLE:microbot* OR TITLE:microswimmer* OR TITLE:nanorobot*))',
 Transport:'(TITLE:microswimmer* OR TITLE:nanomotor* OR TITLE:micropropeller*)'
}
export async function world(url,request=fetch){
 const q=url.searchParams,doi=doiKey(q.get('doi')),kind=q.get('kind')
 const term=plain(q.get('q'),80).replace(/[^\p{L}\p{N} .-]/gu,' ').trim()
 const stamp=new Date().toISOString()
 const read=async (u,timeout=8500)=>{
 const r=await request(u,{signal:AbortSignal.timeout(timeout),headers:{Accept:'application/json'}})
 if(!r.ok)throw Error('Service unavailable')
 return r.json()
 }
 const dc='https://api.datacite.org/dois',ep='https://www.ebi.ac.uk/europepmc/webservices/rest/search?'
 if(q.has('doi')){
 if(!doi)throw Error('Invalid DOI')
 try{
 const r=(await read('https://api.crossref.org/works/'+encodeURIComponent(doi))).message
 const record=product(r.DOI,r.title?.[0],r.published?.['date-parts']?.[0]?.[0],(r.author||[]).map(a=>a.name||[a.given,a.family].filter(Boolean).join(' ')),r.abstract)
 if(record?.doi===doi){
 if(!record.abstract)try{
 const pm=await read(ep+new URLSearchParams({query:'DOI:"'+doi+'"',format:'json',resultType:'core',pageSize:1}))
 const match=pm.resultList.result.find(v=>doiKey(v.doi)===doi)
 if(match?.abstractText){record.abstract=plain(match.abstractText,6000);record.abstractSource='Europe PMC'}
 }catch{}
 return {records:[record],stamp,provider:'Crossref'}
 }
 }catch{}
 const rec=dataEntry((await read(dc+'/'+doi)).data)
 return {records:rec?.doi===doi?[rec]:[],stamp,provider:'DataCite'}
 }
 if(kind==='literature')return crossrefSearch(url,request)
 if(kind==='dataset'){
 const page=size=>read(dc+'?'+new URLSearchParams({query:'titles.title:('+(term?'"'+term+'"':'microrobot* OR microswimmer*')+')','resource-type-id':'dataset','page[size]':size,sort:'-created'}),3000)
 try{
  const d=await page(10).catch(()=>page(4))
  const records=unique(d.data.map(dataEntry).filter(r=>r?.kind==='dataset'))
  return {records,stamp,provider:'DataCite'}
 }catch{
  // Figshare item_type 3 is a dataset. Keep only records with a resolvable DOI format.
  const response=await request('https://api.figshare.com/v2/articles/search',{
   method:'POST',signal:AbortSignal.timeout(8000),headers:{'Content-Type':'application/json',Accept:'application/json'},
   body:JSON.stringify({search_for:term||'microswimmer',item_type:3,page_size:15})
  })
  if(!response.ok)throw Error('Dataset providers unavailable')
  const data=await response.json()
  const records=unique(data.filter(r=>r?.defined_type_name==='dataset').map(r=>{
   const rec=product(r.doi,r.title,String(r.published_date||'').slice(0,4),[])
   return rec?{...rec,kind:'dataset'}:null
  }).filter(Boolean))
  return {records,stamp,provider:'Figshare'}
 }
 }
 const topic=Object.hasOwn(fields,q.get('topic'))?q.get('topic'):'All'
 const query=fields[topic]+(term?' AND "'+term+'"':'')
 if(kind==='trend'){
 const last=+stamp.slice(0,4)-1
 const counts=await Promise.all(Array.from({length:6},async(_,i)=>{
 const year=last-5+i
 try{
 const result=await read(ep+new URLSearchParams({query:query+' AND PUB_YEAR:'+year,format:'json',pageSize:1,resultType:'idlist'}))
 return {year,count:Number.isInteger(result.hitCount)?result.hitCount:null}
 }catch{return {year,count:null}}
 }))
 return {stamp,counts,query}
 }
 const d=await read(ep+new URLSearchParams({query,format:'json',pageSize:40,sort:'FIRST_PDATE_D desc'}))
 const records=unique(d.resultList.result.map(r=>r&&product(r.doi,r.title,r.pubYear,String(r.authorString||'').split(', '))))
 return {records,stamp,provider:'Europe PMC',query}
}

// Crossref uses ranked title matches. Apply a subject check before displaying results.
const subjects={
 'Capsule robotics':['capsule robot',/capsul/i],
 'Magnetic control':['magnetic microrobot',/magnet|helic/i],
 'Swarm robotics':['microrobot swarm',/swarm/i],
 'Micro & milli':['microrobot',/micro|milli/i],
 'Nano & biohybrid':['nanorobot',/nano|biohybrid/i]
}
export async function crossrefSearch(url,request=fetch){
 const key=url.searchParams.get('topic')
 const [hint,filter]=Object.hasOwn(subjects,key)?subjects[key]:['microrobot',/./]
 const words=plain(url.searchParams.get('q'),120)
 const args=new URLSearchParams({'query.title':hint,rows:60,select:'DOI,title,author,published,container-title'})
 if(words)args.set('query.bibliographic',words)
 const response=await request('https://api.crossref.org/works?'+args,{signal:AbortSignal.timeout(8500),headers:{Accept:'application/json'}})
 if(!response.ok)throw Error('Crossref unavailable')
 const {message}=await response.json()
 const records=unique(message.items.map(item=>{
  const title=plain(item.title?.[0])
  if(!filter.test(title)||!/(?:micro|milli|nano)[ -]?(?:robot|bot|swimmer|motor|gripper|spinner)|(?:robot.{0,40}capsule|capsule.{0,40}robot)|vibro.impact capsule/i.test(title)||/symani|alzheimer|telesurg|aerial|drone/i.test(title))return null
  const rec=product(item.DOI,title,item.published?.['date-parts']?.[0]?.[0],(item.author||[]).map(a=>[a.given,a.family].filter(Boolean).join(' ')))
  if(!rec)return null
  const text=[title,rec.doi,...rec.authors].join(' ').toLowerCase()
  return words.toLowerCase().split(/\s+/).every(w=>text.includes(w))?rec:null
 }).filter(Boolean)).sort((a,b)=>b.year-a.year).slice(0,40)
 return {records,stamp:new Date().toISOString(),provider:'Crossref'}
}
