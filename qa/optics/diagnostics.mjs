import {JSDOM} from 'jsdom'
import assert from 'node:assert/strict'
import worker from '../../dist/server/index.js'
import seed from '../../src/world-seed.json' with {type:'json'}
const base='https://lab.invalid'
const get=async path=>(await worker.fetch(new Request(base+path),{})).text()
const seedDOI=seed.find(r=>r.name===seed[0].name&&r.year<seed[0].year)
const {window:w}=new JSDOM(await get('/research/world'),{url:base+'/research/world?doi='+seedDOI.doi})
Object.assign(globalThis,{window:w,document:w.document,Option:w.Option,history:w.history,location:w.location,localStorage:w.localStorage})
await import('data:text/javascript;base64,'+Buffer.from(await get('/world.js')).toString('base64'))
assert.equal(new URLSearchParams(w.location.search).get('doi'),seedDOI.doi)
assert.equal(w.document.querySelector('#wInfo a').href,'https://doi.org/'+seedDOI.doi)
for(const option of w.document.querySelector('#wTopic').options){
 w.document.querySelector('#wTopic').value=option.value
 w.document.querySelector('#wTopic').onchange()
 assert(w.document.querySelector('#wInfo a'))
 assert.equal(w.document.querySelectorAll('.wr-pin[aria-pressed=true]').length,1)
}
w.close()

// Check route wiring without pretending the DOM simulator can measure screen layout.
const js=await get('/layout-check.js')
const html=await get('/layout-check.html')
const pane=new JSDOM(html,{url:base+'/layout-check.html?view=signals',runScripts:'outside-only'})
const {views,sizes}=pane.window.eval(js.slice(0,js.indexOf("$('target').value=view;"))+';({views,sizes})')
assert.deepEqual([...pane.window.document.querySelector('#target').options].map(o=>o.value),Object.keys(views))
assert(sizes.some(([x,y])=>x===390&&y===844))
assert(sizes.some(([x,y])=>x===1440&&y===900))
for(const [key,[route,ready]] of Object.entries(views)){
 const doc=new JSDOM(await get(route))
 const d=doc.window.document
 if(key==='rig'){
  assert(d.getElementById('tools'))
  assert(d.querySelector('header .wordmark[href="/"]'))
  const rig=new JSDOM(await get('/instruments/Lab3D.html'))
  for(const id of ['mDrive','mPosition','mVelocity','distance','velocity','play','family','scope','reading','speed'])
   assert(rig.window.document.getElementById(id),id)
  rig.window.close()
 }
 else{
  assert(d.getElementById('search'),route)
  assert(d.querySelector(ready.split(' ')[0]),route)
 }
 doc.window.close()
}
pane.window.close()
console.log('Selected research DOI, topic changes, diagnostic page configuration and route wiring passed')
