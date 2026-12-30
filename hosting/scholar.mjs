// Deployment only. Never accept visitor queries or forward arbitrary upstream fields.
const endpoint='https://api.semanticscholar.org/graph/v1/paper/batch?fields=externalIds,citationCount,referenceCount,isOpenAccess,references.paperId'
const count=n=>Number.isSafeInteger(n)&&n>=0?n:null

export function snapshot(dois,rows,at){
 if(!Array.isArray(rows)||rows.length!==dois.length)throw Error('Incomplete batch')
 const papers={},ids=new Map()
 for(const [i,doi] of dois.entries()){
  const row=rows[i],id=row?.paperId
  if(!row||typeof id!=='string'||!(/^[a-f0-9]{40}$/).test(id)||ids.has(id)||
   typeof row.externalIds?.DOI!=='string'||row.externalIds.DOI.toLowerCase()!==doi)continue
  ids.set(id,doi)
  papers[doi]={id,citations:count(row.citationCount),references:count(row.referenceCount),
   open:typeof row.isOpenAccess==='boolean'?row.isOpenAccess:null,cites:[]}
 }
 for(const [i,doi] of dois.entries()){
  if(!papers[doi])continue
  const refs=rows[i].references
  if(!Array.isArray(refs))continue
  papers[doi].cites=[...new Set(refs.map(r=>ids.get(r?.paperId)).filter(d=>d&&d!==doi))]
 }
 return {at,dois,papers}
}

export async function refresh(seed,key,request=fetch){
 if(!key?.trim())return seed
 try{
  const response=await request(endpoint,{
   method:'POST',headers:{'Content-Type':'application/json','x-api-key':key.trim()},
   redirect:'error',signal:AbortSignal.timeout(12000),body:JSON.stringify({ids:seed.dois.map(d=>'DOI:'+d)})
  })
  if(!response.ok)return seed
  const next=snapshot(seed.dois,await response.json(),new Date().toISOString())
  // An incomplete provider response must not erase known papers or counts.
  for(const [doi,old] of Object.entries(seed.papers)){
   const row=next.papers[doi]
   if(!row||old.cites.length&&!row.cites.length||['citations','references','open'].some(k=>old[k]!==null&&row[k]===null))return seed
  }
  return next
 }catch{return seed}
}
