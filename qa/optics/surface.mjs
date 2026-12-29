import {JSDOM} from 'jsdom'
import fs from 'node:fs'
import assert from 'node:assert/strict'
import w from '../../dist/server/index.js'
const origin='https://lab.invalid', fetchLocal=path=>w.fetch(new Request(new URL(path,origin)),{})
const sw=await (await fetchLocal('/sw.js')).text()
const pages=JSON.parse(sw.match(/files=(\[.*?\])/)[1]).filter(k=>k.endsWith('.html')&&k!=='/index.html')
pages.unshift('/')
const issues=[],links=new Map(),assets=new Set()

let linked=0,controls=0
for(const path of pages){
 const r=await fetchLocal(path)
 assert.equal(r.status,200,path)
 const html=await r.text()
 const dom=new JSDOM(html,{url:origin+path}),doc=dom.window.document
 const note=(type,detail)=>issues.push([path,type,detail])
 const ids=new Set()
 for(const el of doc.querySelectorAll('[id]')){
  if(ids.has(el.id))note('duplicate id',el.id)
  ids.add(el.id)
 }
 if(!doc.title)note('no title','')
 if(!doc.documentElement.lang)note('no language','')
 if(!doc.querySelector('[name=viewport]'))note('no viewport','')
 if(!doc.querySelector('main,[role=main]'))note('no main','')
 // The studio mounts its heading at runtime. Capsule shows one tab at a time.
 if(path==='/studio.html')assert(doc.querySelector('main#page')&&doc.querySelector('script[src="/app.js"]'))
 else if(path==='/instruments/Capsule.html'){
  assert.equal(doc.querySelectorAll('main > section.active h1').length,1)
  for(const panel of doc.querySelectorAll('main > section'))assert.equal(panel.querySelectorAll('h1').length,1)
 }else if(doc.querySelectorAll('h1').length!==1)note('h1 count',doc.querySelectorAll('h1').length)
 for(const el of doc.querySelectorAll('img:not([alt])'))note('alt',el.src)
 for(const el of doc.querySelectorAll('input:not([type=hidden]),select,textarea,button')){
  controls++
  if(el.getAttribute('aria-label')||el.getAttribute('title')||el.labels?.length||el.getAttribute('aria-labelledby')?.split(' ').some(x=>ids.has(x))||el.tagName==='BUTTON'&&el.textContent.trim())continue
  note('label',el.id||el.outerHTML.slice(0,100))
 }
 for(const el of doc.querySelectorAll('[src],link[rel=stylesheet],link[rel=icon],a[href]')){
  const url=new URL(el.getAttribute('src')??el.getAttribute('href'),dom.window.location.href)
  if(url.origin!==origin||url.protocol==='blob:')continue
  linked++
  if(el.tagName==='A')links.set(url.pathname,path)
  else assets.add(url.pathname)
 }

 dom.window.close()
}
for(const url of new Set([...links.keys(),...assets])){
 const r=await fetchLocal(url)
 if(r.status!==200||assets.has(url)&&r.headers.get('content-type')?.includes('text/html')&&!url.endsWith('.html'))issues.push([links.get(url),'destination',url])
}
const totals={documents:pages.length,linked,controls,targets:links.size,assets:assets.size}
const audit={totals,issues}
console.log(totals)
console.log(Object.entries(Object.groupBy(issues,([,k])=>k)).map(([k,v])=>[k,v.length]))
if(process.argv[2])fs.writeFileSync(process.argv[2],JSON.stringify(audit,null,2))
assert.deepEqual(issues,[], 'Check document structure, labels and local dependencies')
