import assert from 'node:assert/strict'
import {world,doiKey} from './src/world-api.js'
import {graph,indexRecords,cleanDOI} from './src/graph-core.js'
import {examples,extract,run,convert} from './src/paper-core.js'
import seed from './src/world-seed.json' with {type:'json'}
import catalog from './src/research-catalog.json' with {type:'json'}
import tracks from './instruments/motion.json' with {type:'json'}
const library=indexRecords(seed,catalog)
assert.equal(library.size,48)
for(const id of Object.keys(examples))assert(library.has(id))
for(const r of library.values()){
 assert.equal(doiKey(r.doi),r.doi)
 for(const mode of ['related','tools','all','metadata']){
  const m=graph(r,library,catalog,mode)
  assert.equal(m.nodes.length,m.edges.length+1)
  for(const e of m.edges){assert(m.nodes[e.to].label);if(mode==='metadata')assert.equal(e.type,'metadata')}
 }
}
for(const bad of ['javascript:bad','http://malicious.invalid','10.1111/../../x'])assert(!doiKey(bad)&&!cleanDOI(bad))
const fake=async url=>{assert.equal(new URL(url).hostname,'www.ebi.ac.uk');return Response.json({hitCount:42})}
const trend=await world(new URL('https://local/?kind=trend&topic=Magnetic'),fake)
assert.equal(trend.counts.length,6)
assert(trend.counts.every(c=>c.count===42))
const parsed=extract('at 3.2 kHz and −2.6 µm/s, 1e2 ms, 50% and 300 fps.')
assert.equal(parsed.length,5)
assert.equal(convert(parsed[0],'Hz'),3200)
assert.equal(convert(parsed[2],'s'),.1)
assert.equal(convert(parsed[3],'Hz'),null)
assert.equal(run('sampling',{hz:300,fps:240}).observed,60)
assert.equal(run('sampling',{hz:300,fps:800}).observed,300)
assert(Math.abs(run('mobility',{steps:2048}).observed-.17209143957)<1e-9)
assert.equal(run('capsule',{condition:0,rows:'36,10\n38,10\n37,10\n35,10\n39,10'}).observed,3.7)
assert.throws(()=>run('capsule',{condition:0,rows:'1,0'}))
assert.equal(run('speed',{duration:10,travel:-10,target:0}).percent,null)
for(const t of tracks)for(const stride of [2,4,8])for(const lag of [8,16,24,32]){
 const r=run('track',{lag,stride},t)
 assert(r.full.n>r.thin.n&&r.baseline>=0&&r.observed>=0)
}
console.log('Verified DOI handling, graph integrity, trends, conversions, comparisons and 240 trajectory cases.')
let calls=[]
const data=await world(new URL('https://local/?kind=dataset&q=microrobot'),async url=>{
 calls.push(new URL(url).searchParams.get('page[size]'))
 if(calls.length===1)throw Error('timeout')
 return Response.json({data:[{id:'10.1111/test',attributes:{titles:[{title:'Example dataset'}],types:{resourceTypeGeneral:'Dataset'}}}]})
})
assert.deepEqual(calls,['10','4'])
assert.equal(data.records[0].kind,'dataset')
const mockPaper=async()=>Response.json({resultList:{result:[
 {doi:'10.1234/Duplicate',title:'Title'},
 {doi:'https://doi.org/10.1234/duplicate',title:'Copy'},
 {doi:'10.1234/empty',title:' <i></i> '},null
]}})
const globalIndex=await world(new URL('https://local/?topic=All'),mockPaper)
assert.deepEqual(globalIndex.records.map(r=>r.doi),['10.1234/duplicate'])
for(const term of ['nanomotor*','micropropeller*','"vibro-impact capsule"','"capsule robots"'])assert(globalIndex.query.includes('TITLE:'+term))
const mixedSearch=await world(new URL('https://local/?kind=dataset'),async()=>Response.json({data:[
 null,{id:'10.1234/no-attributes'},...['Dataset','Dataset','Software'].map(kind=>({id:'10.1234/'+kind,attributes:{titles:[{title:'Title'}],types:{resourceTypeGeneral:kind}}}))
]}))
assert.deepEqual(mixedSearch.records.map(r=>r.doi),['10.1234/dataset'])
console.log('Unique DOI lists, topic coverage and dataset filtering passed')
const failover=await world(new URL('https://local/?kind=dataset&q=microswimmer'),async(url,init)=>{
 if(url.startsWith('https://api.datacite.org/'))throw Error('timeout')
 assert.equal(url,'https://api.figshare.com/v2/articles/search')
 assert.deepEqual(JSON.parse(init.body),{search_for:'microswimmer',item_type:3,page_size:15})
 const row={doi:'10.6084/m9.figshare.33424420.v2',defined_type_name:'dataset',title:'Soft microchannel',published_date:'2026-02-03'}
 return Response.json([row,row,{...row,doi:'bad'},{...row,doi:'10.1234/paper',defined_type_name:'journal contribution'}])
})
assert.equal(failover.provider,'Figshare')
assert.deepEqual(failover.records.map(r=>[r.kind,r.year,r.doi]),[['dataset',2026,'10.6084/m9.figshare.33424420.v2']])
