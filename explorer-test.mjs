import assert from 'node:assert/strict'
import {JSDOM} from './qa/optics/node_modules/jsdom/lib/api.js'
import html from './site/explorer.mjs'
import {robots,initialValues} from './src/library.js'
import {buildAssembly} from './src/assembly.js'
import {start,linksFor,recipe} from './src/explorer.js'

let components=0
for(const r of robots){
 const v=initialValues(r),links=linksFor(r,v)
 const url=new URL(links.run,'https://lab.invalid')
 assert.equal(url.pathname,r.scale==='Nano'?'/transport':'/workbench')
 assert.equal(url.searchParams.get(r.scale==='Nano'?'particle':'family'),r.scale==='Nano'?r.id:r.family)
 assert(!links.run.includes('undefined'))
 if(r.id==='tracer')v[1]=2
 const assembly=buildAssembly(r,v)
 for(const [i,g] of assembly.children.entries()){
  const {model,description}=recipe(r,g.name,i)
  assert(r.parts.includes(model))
  assert(description.length>=20)
  components++
 }
}
const dom=new JSDOM(html,{pretendToBeVisual:true,url:'https://lab.invalid/robots/explorer?robot=capsule&part=1&input3=31'})
const w=dom.window,doc=w.document,$=name=>doc.getElementById('rx'+name)
assert.equal($('Robot').options.length,12)
let frame,pixels
Object.assign(globalThis,{document:doc,location:w.location,history:w.history,
 devicePixelRatio:1,ResizeObserver:class{observe(){}},matchMedia:()=>({matches:true}),
 requestAnimationFrame:cb=>{frame=cb;return 1},cancelAnimationFrame:()=>{}})
Object.defineProperties($('Field'),{clientWidth:{value:344},clientHeight:{value:320}})
const ctx={
 createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),
 putImageData:image=>{pixels=image.data}
}
$('View').getContext=type=>type==='2d'?ctx:null
start()
function draw(){
 pixels=null
 frame(performance.now())
 assert(pixels?.some(x=>x>0),'Expected a rasterised scene')
 assert(!/NaN|undefined/.test($('Scale').textContent))
}
draw()
assert.equal($('Call').textContent,'Return spring')
assert($('Launch').href.includes('frequency=31'))
for(const robot of robots){
 $('Robot').value=robot.id
 $('Robot').dispatchEvent(new w.Event('change'))
 draw()
 assert.equal($('List').childElementCount,buildAssembly(robot,initialValues(robot)).children.length)
 const before=$('Readings').textContent
 $('Burst').click()
 draw()
 assert.equal($('Separate').value,'100')
 assert.equal($('Readings').textContent,before)
 for(const row of $('List').children){
  row.click();assert.equal(row.getAttribute('aria-pressed'),'true')
  assert.equal($('Call').textContent,row.textContent)
  assert($('Test').pathname.startsWith('/components/'))
 }
 $('Solo').click()
 assert($('Burst').disabled)
 draw()
 $('Solo').click()
 const input=$('Inputs').querySelector('input')
 input.value=input.max
 input.dispatchEvent(new w.Event('input'))
 input.dispatchEvent(new w.Event('change'))
 draw()
 assert.equal(+new URL($('Build').href).searchParams.get('input0'),+input.max)
 assert.equal(new URL(location.href).searchParams.get('robot'),robot.id)
 $('Default').click()
 assert.equal($('Readings').textContent,before)
}
dom.window.close()
console.log('Explorer verified 12 assemblies, '+components+' groups including the optional coating, twelve CPU projections, isolated and exploded views, URL settings and model handoffs.')
