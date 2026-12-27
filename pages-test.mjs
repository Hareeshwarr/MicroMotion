import assert from 'node:assert/strict'
import vm from 'node:vm'
import site from './dist/server/index.js'
import docs,{searchIndex} from './site/pages.mjs'
const origin='https://test.invalid'
const get=async url=>{
 const r=await site.fetch(new Request(new URL(url,origin)),{})
 assert.equal(r.status,200,url)
 return r.text()
}
const links=new Set(searchIndex.map(x=>x[0]))
const titles=new Set()
for(const path of Object.keys(docs)){
 const html=await get(path)
 assert.equal(html,docs[path])
 assert(!html.includes('/app.js'))
 titles.add(html.match(/<title>(.*?)<\/title>/)[1])
 for(const m of html.matchAll(/(?:href|src)="(\/[^"]*)"/g))links.add(m[1])
}
assert.equal(titles.size,Object.keys(docs).length)
for(const url of links){
 const page=await get(url)
 if(!url.includes('.')&&!Object.hasOwn(docs,url.split(/[?#]/)[0]))assert(page.includes('src="/app.js"'),url)
}
const listeners={}
class ServiceWorkerGlobalScope{}
const self=Object.assign(new ServiceWorkerGlobalScope(),{location:{origin},addEventListener:(k,cb)=>listeners[k]=cb})
const sw=await get('/sw.js'),files=JSON.parse(sw.match(/files=(\[.*?\])/)[1])
vm.runInNewContext(sw,{ServiceWorkerGlobalScope,self,URL,caches:{open:async()=>({match:key=>files.includes(key)?key:null})}})
for(const url of [...Object.keys(docs),'/builder','/resilience','/tools/Tracker','/robots/capsule']){
 let response
 listeners.fetch({request:{url:origin+url+'?test=1',mode:'navigate'},respondWith:r=>response=r})
 const key=await response
 assert(key,url)
 assert.equal(await get(key),docs[url]||await get('/studio.html'),url)
}
console.log(titles.size,'unique documents,',links.size,'destinations and offline routes verified')
