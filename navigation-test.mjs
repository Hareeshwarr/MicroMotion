import assert from 'node:assert/strict'
import docs,{searchIndex,studioNav} from './site/pages.mjs'
const directory=JSON.parse(studioNav.match(/id="studioPages">([^<]+)<\/script>/)[1])
const index=new Set(searchIndex.map(([url])=>url))
assert.equal(index.size,searchIndex.length,'No duplicate directory entries')
assert.deepEqual(directory.map(([p])=>p).sort(),Object.keys(docs).sort(),'Studio and page routes must stay aligned')
for(const [path,html] of Object.entries(docs)){
 assert(index.has(path),'Searchable '+path)
 assert.match(html,/href="#main-content">Skip to content/)
 assert.match(html,/<main [^>]*id="main-content" tabindex="-1"/)
 assert.match(html,/<dialog id="palette" aria-label="Search MicroMotion"/)
 if(/^\/(optics|bench)\//.test(path)||path==='/optics'){
  assert.match(html,/<a href="\/tools"[^>]*aria-current="page"/,path)
  assert(docs['/labs/testing'].includes('href="'+path+'"'),path+' missing from bench testing')
 }
}
console.log(directory.length,'studio page routes and',index.size,'directory entries verified')
