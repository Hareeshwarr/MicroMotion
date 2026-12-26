import assert from 'node:assert/strict'
import {Script} from 'node:vm'
import fs from 'node:fs'
import site from './dist/server/index.js'
import {stats} from './src/report.js'
const fetchPage=async(path,init)=>site.fetch(new Request('https://micromotion.invalid'+path,init),{})
const text=async path=>{const r=await fetchPage(path);assert.equal(r.status,200,path);return r.text()}
const list=JSON.parse(await text('/instruments/index.json'))
assert.equal(list.length,20)
const sw=await text('/sw.js'),assets=JSON.parse(sw.match(/files=(\[.*?\])/)[1])
assert(!assets.some(p=>p.includes('session')||p.includes('records')))
for(const file of assets)await text(file)
for(const file of ['/bridge.js','/sw.js','/physics.js','/lab.js'])new Script(await text(file))
for(const [name] of list){
 const route='/instruments/'+name+'.html'
 assert(assets.includes(route))
 const doc=await text(route)
 const js=[...doc.matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/g)]
 for(const [,attrs,code] of js){
  const src=attrs.match(/src="([^"]+)"/)?.[1]
  if(src)await text(src)
  else if(!attrs.includes('application/json')&&!attrs.includes('type="module"'))new Script(code,{filename:name})
 }
 assert(!/interview preparation|generated for interview/i.test(doc))
 if(name!=='Lab3D')assert(doc.includes('window.restore')&&doc.includes('window.snapshot'),name)
}
assert.equal((await fetchPage('/tools/')).status,308)
assert.equal((await fetchPage('/favicon.ico')).status,200)
assert(!(await text('/app.js')).includes('10.1146/annurev.fluid.40.111406.102134'))
const offline=await import('data:text/javascript;base64,'+Buffer.from(await text('/offline.js')).toString('base64'))
const d={rho:.8,frames:13,drift:0,sigma:2}
const server=await (await fetchPage('/api/study',{method:'POST',headers:{'X-Motion':'1','Content-type':'application/json'},body:JSON.stringify(d)})).json()
assert.deepEqual(offline.compute('study',d),server)
assert(stats([1,2,3,4,99]).includes('1 outside'))
console.log(list.length+' instrument scripts, '+assets.length+' cached URLs, offline study equivalence, trial statistics and routing passed.')
