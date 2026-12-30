export function connections(data,doi){
 const row=data.papers[doi]
 if(!row)return []
 return [
  ...Object.keys(data.papers).filter(d=>data.papers[d].cites.includes(doi)).map(d=>({doi:d,relation:'Cited by'})),
  ...row.cites.map(d=>({doi:d,relation:'Cites'}))
 ]
}
export function citationGraph(data,focus,records){
 const nodes=[{id:0,kind:focus.kind,label:focus.title,detail:focus.doi,doi:focus.doi}]
 const edges=[]
 for(const {doi,relation} of connections(data,focus.doi)){
  const paper=records.get(doi)
  if(!paper)continue
  const id=nodes.length
  nodes.push({id,kind:relation,label:paper.title,detail:[paper.journal,paper.year,doi].filter(Boolean).join(' · '),doi})
  edges.push({from:0,to:id,type:'citation',relation,citing:relation==='Cites'?focus.doi:doi,cited:relation==='Cites'?doi:focus.doi})
 }
 return {schema:'micromotion.graph.1',focus,mode:'citations',topics:[],nodes,edges,
  provenance:{provider:'Semantic Scholar',retrieved:data.at,scope:'Exact DOI matches within the curated library',paperId:data.papers[focus.doi]?.id??null}}
}
