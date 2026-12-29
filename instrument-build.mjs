// Convert the original standalone lab instruments to first-party script assets.
// Keep script order and classic-script scope. The HTML and all dependencies
// enter the same release manifest before service worker hashing.
import {Script} from 'node:vm'
import assert from 'node:assert/strict'

function separate(routes, name, html) {
 const url='/instruments/'+name+'.js'
 let count=0
 const output=html.replace(/<script>([\s\S]*?)<\/script>/gi,(_,code)=>{
  assert(!Object.hasOwn(routes,url),'Duplicate instrument asset '+url)
  new Script(code,{filename:url})
  routes[url]=[code,'text/javascript;charset=utf-8']
  count++
  return '<script src="'+url+'"></script>'
 })
 assert.equal(count,1,name+' needs one classic script')
 return output
}

function archivePages(routes,html){
 const start=html.indexOf('modules=[')+'modules='.length
 const end=html.indexOf(',$=id=>document.getElementById',start)
 assert(start>7&&end>start,'Archive page index missing')
 const pages=JSON.parse(html.slice(start,end))
 assert.equal(pages.length,4)
 const urls=pages.map((page,i)=>{
  // Explicit associations keep the output preceding each slider from
  // consuming the implicit label. Each capsule panel has its own subheading.
  if(i===0)page=page.replace(/<label>(<span class="row">[^<]+<output id="(\w+)Out">)/g,'<label for="$2">$1')
  if(i===2)page=page.replace(/<h1>([^<]+)<\/h1>/g,'<h2 class="panel-title">$1</h2>')
   .replace('h1{','.panel-title{')
   .replace(/<main([^>]*)>/,'<main$1><h1 style="position:absolute;clip-path:inset(50%);width:1px;height:1px;overflow:hidden">Capsule experiments</h1>')
  const name='archive-'+(i+1)
  const url='/instruments/'+name+'.html'
  routes[url]=[separate(routes,name,page),'text/html;charset=utf-8']
  return url
 })
 const source=html.slice(0,start)+JSON.stringify(urls)+html.slice(end)
 assert(source.includes("box.srcdoc=i?modules[i-1]:''"))
 return source.replace("box.srcdoc=i?modules[i-1]:''","box.src=i?modules[i-1]:'about:blank'")
}

export function instrumentPage(routes,name,html){
 assert(/^[A-Za-z0-9]+$/.test(name))
 const bridge='<script src="/bridge.js" data-instrument="'+name+'"></script>'
 if(name==='Archive')html=archivePages(routes,html)
 if(name==='Workbench'){
  const marker="<script>window.__MM_MODULE__='Workbench'</script><script src=\"/bridge.js\"></script>"
  assert(html.includes(marker))
  return html.replace(marker,bridge)
 }
 if(name!=='Lab3D')html=separate(routes,name,html)
 // Lab3D and Logger initialise their own runtime before attaching the bridge.
 if(['Lab3D','Logger'].includes(name))return html.replace('</body>',bridge+'</body>')
 return html.replace('<script ',bridge+'<script ')
}
