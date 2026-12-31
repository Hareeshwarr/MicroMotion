import {readFileSync} from 'node:fs'
import {createRequire} from 'node:module'
import assert from 'node:assert/strict'
import hub from './site/hub.mjs'
import {examples} from './src/paper-core.js'
const {JSDOM}=createRequire(new URL('./qa/optics/package.json',import.meta.url))('jsdom')
const {window:w}=new JSDOM(hub,{url:'https://lab.invalid/research?theme=light',runScripts:'outside-only'})
const d=w.document,$=id=>d.getElementById('hub'+id)
const paths=selector=>Array.from(d.querySelectorAll(selector+':not([hidden])'))
const filter=(q,collection='')=>{
 $('Query').value=q
 $('Type').value=collection
 $('Type').onchange()
}
w.eval(readFileSync('public/hub.js','utf8'))
assert.equal($('Note').hidden,false)
assert.equal($('Track').length,8)
assert.equal($('Distance').textContent,'22.71 µm')
const samples=JSON.parse(readFileSync('instruments/motion.json','utf8'))
for(let i=0;i<8;i++){
 $('Track').selectedIndex=i
 $('Track').onchange()
 for(let frame=2;frame<=50;frame+=2){
  $('Frame').value=frame
  $('Frame').oninput()
  const [time,x,y]=samples[i].samples[frame]
  assert.equal($('Time').textContent,time.toFixed(2)+' s')
  assert.equal($('Distance').textContent,Math.hypot(x,y).toFixed(2)+' µm')
  assert.equal($('Inspect').getAttribute('href'),'/research/trajectories?track='+i+'&stride=2&lag='+frame)
 }
}
assert.equal(paths('.hub-run').length,3)
assert.equal(paths('.item').length,7)
assert.equal(paths('.hub-paper').length,3)
$('Tools').click()
$('More').click()
w.dispatchEvent(new w.Event('pageshow'))
assert.equal(paths('.item').length,28)
assert.equal(paths('.hub-paper').length,11)
assert.equal(new URL(w.location.href).searchParams.get('theme'),'light')
filter('exeter','paper')
assert($('Note').hidden)
assert.equal(paths('.hub-paper').length,4)
assert.equal(paths('.hub-run').length,0)
assert.equal(paths('.item').length,0)
filter('','ready')
const ids=paths('.hub-run').map(a=>new URL(a.href).searchParams.get('doi'))
assert.deepEqual(ids.sort(),Object.keys(examples).sort())
for(const id of ids){
 filter('https://doi.org/'+id)
 assert.equal(paths('.hub-run').length,1)
}
filter('no result & <sample>')
assert(!$('Empty').hidden)
assert.equal(new URL($('Library').href).searchParams.get('q'),$('Query').value)
$('Clear').click()
assert(!$('Note').hidden)
assert.equal(d.activeElement,$('Query'))
filter('microchannel')
$('Query').dispatchEvent(new w.KeyboardEvent('keydown',{key:'ArrowDown',bubbles:true}))
assert.equal(d.activeElement,paths('.hub-run')[0])
d.activeElement.dispatchEvent(new w.KeyboardEvent('keydown',{key:'/',ctrlKey:true,bubbles:true}))
assert.equal(d.activeElement,$('Query'))
w.close()
console.log('Research hub DOI handoffs, keyboard focus, URL filters and expanded results passed.')
