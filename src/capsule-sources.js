export async function sources(request=fetch){
 const query='("capsule robot" OR "robotic capsule" OR "vibro-impact capsule")'
 const urls=[
 'https://www.ebi.ac.uk/europepmc/webservices/rest/search?'+new URLSearchParams({query,format:'json',pageSize:12,sort:'FIRST_PDATE_D desc'}),
 'https://api.datacite.org/dois?'+new URLSearchParams({query:'titles.title:'+query,'resource-type-id':'dataset','page[size]':8,sort:'-created'})
 ]
 const feeds=await Promise.allSettled(urls.map(async(url,i)=>{
 const res=await request(url,{signal:AbortSignal.timeout(8000)})
 if(!res.ok)throw Error()
 const d=await res.json()
 const rows=i?d.data.map(r=>[r.id,r.attributes.titles[0]?.title]):d.resultList.result.map(r=>[r.doi,r.title])
 return rows.filter(([doi,title])=>/^10\.\d{4,9}\/\S+$/i.test(doi)&&typeof title==='string').map(([doi,title])=>({kind:i?'Dataset':'Paper',doi,title:title.slice(0,400)}))
 }))
 return {stamp:new Date().toISOString(),status:feeds.map((r,i)=>(i?'DataCite':'Europe PMC')+' '+(r.value?.length??'unavailable')),records:feeds.flatMap(r=>r.value||[])}
}
