import assert from 'node:assert/strict'
import {Script} from 'node:vm'
import {JSDOM} from './qa/optics/node_modules/jsdom/lib/api.js'
import worker from './dist/server/index.js'
import {createInstrumentFrame} from './public/instrument-frame.js'
const get=path=>worker.fetch(new Request('https://studio.invalid'+path),{})
const sw=await (await get('/sw.js')).text()
const assets=new Set(JSON.parse(sw.match(/files=(\[.*?\])/)[1]))
const tools=await (await get('/instruments/index.json')).json()
const paths=[...new Set([...assets].filter(p=>p.endsWith('.html')).concat(tools.map(([name])=>'/tools/'+name),['/workbench','/simulator','/tools']))]
const scripts=new Set()
for(const path of paths){
 const res=await get(path)
 assert.equal(res.status,200,path)
 const policy=res.headers.get('Content-Security-Policy')
 assert(policy?.includes("script-src 'self'")&&policy.includes("script-src-attr 'none'")&&!policy.includes("'unsafe-inline'"),path)
 const dom=new JSDOM(await res.text())
 const doc=dom.window.document
 for(const s of doc.scripts){
  if(s.type==="application/json"){assert(!s.src);JSON.parse(s.textContent);continue}
  const url=s.getAttribute('src')
  assert(!s.textContent.trim()&&assets.has(url),path+' external script '+url)
  scripts.add(url)
 }
 assert.equal(doc.querySelectorAll('[srcdoc]').length,0,path)
 for(const el of doc.querySelectorAll('*'))for(const attr of el.getAttributeNames())assert(!/^on[a-z]+$/.test(attr),path+' '+attr)
 dom.window.close()
}
for(const path of scripts){
 const res=await get(path)
 assert.equal(res.status,200)
 assert.match(res.headers.get('content-type'),/^text\/javascript/)
 if(path.startsWith('/instruments/'))new Script(await res.text(),{filename:path})
}
const dom=new JSDOM()
globalThis.document=dom.window.document
for(const [name] of tools){
 const frame=createInstrumentFrame(name,name)
 assert.equal(frame.getAttribute('src'),'/instruments/'+name+'.html')
 assert.equal(frame.hasAttribute('sandbox'),!['Lab3D','Logger','Workbench'].includes(name),name)
 assert(!frame.getAttribute('sandbox')?.includes('allow-same-origin'))
 assert(frame.allow.includes("camera 'none'"))
}
dom.window.close()
assert(!((await (await get('/app.js')).text()).includes('.srcdoc=')))
for(let i=1;i<=4;i++){
 assert(assets.has('/instruments/archive-'+i+'.html'))
 assert(scripts.has('/instruments/archive-'+i+'.js'))
}
console.log(paths.length+' page paths enforce the script policy with '+scripts.size+' distinct external scripts. All frame boundaries and archive entries passed.')
