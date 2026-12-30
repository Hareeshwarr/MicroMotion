import assert from 'node:assert/strict'
import {index} from './src/library-core.js'
import {refresh,snapshot} from './hosting/scholar.mjs'
import {citationGraph,connections} from './src/scholar-core.js'
import seed from './src/scholar-seed.json' with {type:'json'}
const corpus=[...index.values()].filter(r=>r.kind==='Paper').map(r=>r.doi)
assert.deepEqual(corpus,seed.dois)
assert.equal(Object.keys(seed.papers).length,44)
assert.equal(Object.values(seed.papers).flatMap(p=>p.cites).length,13)
for(const doi of corpus){
 const model=citationGraph(seed,index.get(doi),index)
 for(const {citing,cited} of model.edges){
  assert(seed.papers[citing].cites.includes(cited))
  assert(connections(seed,cited).some(c=>c.doi===citing&&c.relation==='Cited by'))
 }
}
const [a,b,c]=corpus
const item=(doi,ch)=>({externalIds:{DOI:doi.toUpperCase()},paperId:ch.repeat(40),citationCount:0,referenceCount:null,isOpenAccess:false,title:'unused'})
const rows=[item(a,'a'),item(b,'b'),item(b,'c')]
rows[0].references=[rows[1],rows[1],null,{paperId:'f'.repeat(40)}]
const fixture=snapshot([a,b,c],rows,'2026-01-01T00:00:00Z')
assert.equal(fixture.papers[c],undefined)
assert.deepEqual(fixture.papers[a],{id:'a'.repeat(40),citations:0,references:null,open:false,cites:[b]})
let calls=0
const key=crypto.randomUUID()
const send=async(url,options)=>{
 calls++
 assert.equal(new URL(url).origin,'https://api.semanticscholar.org')
 assert.equal(options.headers['x-api-key'],key)
 assert.equal(options.redirect,'error')
 assert.deepEqual(JSON.parse(options.body).ids,[a,b,c].map(d=>'DOI:'+d))
 return Response.json(rows)
}
assert.equal(await refresh(fixture,'',send),fixture)
const next=await refresh(fixture,key,send)
assert.equal(calls,1)
assert.notEqual(next,fixture)
assert(!JSON.stringify(next).includes(key))
for(const fail of [()=>new Response(null,{status:429}),()=>Response.json([]),()=>Response.json([null,null,null]),()=>new Response('invalid'),()=>{throw Error()}]){
 let n=0
 assert.equal(await refresh(fixture,key,()=>{n++;return fail()}),fixture)
 assert.equal(n,1)
}
console.log('Semantic Scholar DOI matching, graph direction, privacy, batch and fallback passed')
