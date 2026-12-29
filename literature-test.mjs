import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {collection,watchUpdate,matches,fromPMC} from './src/library-core.js'
import {examples} from './src/paper-core.js'
import {crossrefSearch} from './src/world-api.js'
import {projectURL,projectStore,newProject,projectBundle} from './src/projects.js'
const records=collection(JSON.parse(readFileSync('instruments/feed.json')))
for(const doi of Object.keys(examples)){
 const r=records.get(doi)
 assert.equal(r.doi,doi)
 assert(matches(r,doi,''))
 const url='/research/experiment?doi='+encodeURIComponent(doi)
 assert.equal(projectURL(url),url)
 for(const suffix of ['&url=other','?extra=1','#run=1'])assert.equal(projectURL(url+suffix),null)
}
assert.equal(fromPMC({source:'../',id:'1',title:'Invalid'}),null)
const baseline=watchUpdate({seen:[],stamp:''},[{key:'first'}],'a')
assert.deepEqual(baseline.fresh,[])
const second=watchUpdate(baseline,[{key:'second'},{key:'first'},{key:'second'}],'b')
assert.deepEqual(second.fresh,['second'])
assert.deepEqual(watchUpdate(second,[{key:'first'}],'c').fresh,[])
const db=new Map()
const store=projectStore({getItem:k=>db.get(k),setItem:(k,v)=>db.set(k,v)})
const p={...newProject('Sampling'),id:'demo'}
p.items.push({title:'Drive',detail:'Test',kind:'trial',annotation:'',url:'/research/experiment',local:'run',localRun:{mode:'sampling',parameters:{hz:300,fps:240},notes:'private note'}})
store.write(p)
assert.equal(store.read('demo').items[0].localRun.notes,'private note')
assert(!projectBundle(store.read('demo')).includes('private note'))
const ref=await crossrefSearch(new URL('https://lab.invalid/?topic=Capsule+robotics'),async u=>{
 assert.equal(new URL(u).hostname,'api.crossref.org')
 return Response.json({message:{items:['Capsule robot','Drone capsule robot','Space capsule','Capsule robot'].map(title=>({DOI:'10.1234/example',title:[title]}))}})
})
assert.deepEqual(ref.records.map(r=>r.title),['Capsule robot'])
console.log(records.size+' local records, curated methods, watch baselines and private inputs passed.')
