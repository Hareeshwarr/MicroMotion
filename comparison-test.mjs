import assert from 'node:assert/strict'
import {JSDOM} from './qa/optics/node_modules/jsdom/lib/api.js'
import {station} from './site/atlas-lab.mjs'
import {initial,factorial} from './src/atlas-lab-core.js'
import {run} from './src/exeter-core.js'
import {barPositions,comparisonPanel,compareWall,signed} from './src/compare-wall.js'

for(const speeds of [[0,0,0,0],[-2,-1,1,3],[-2,-1,-3,0],[1,2,3,4]]){
 barPositions(speeds).forEach(({start,width,zero},i)=>{
  assert(start>=0&&start+width<=100+1e-9&&zero>=0&&zero<=100)
  assert(Math.abs(start+(speeds[i]<0?width:0)-zero)<1e-9)
 })
}
assert.equal(signed(-.004),'0.00')
const dom=new JSDOM(station(1))
globalThis.document=dom.window.document
const $=id=>document.getElementById(id)
let selected,record
const panel=comparisonPanel($,i=>selected=i,(key,v)=>{assert.equal(key,'mm-wall-comparison-v1');record=v;return false})
panel.pending()
const inputs=factorial(initial).map(run)
panel.update(inputs)
panel.select(0)
assert.equal($('wallDelta').textContent,'+6.10')
assert.equal($('trialPicker').children.length,4)
$('trialPicker').children[2].click()
assert.equal(selected,2)
$('toStudy').click()
assert.equal(record.interaction,compareWall(inputs).interaction)
assert.equal(record.both,inputs[0].speed)
assert.match($('wallStatus').textContent,/Storage unavailable/)
panel.pending('Settings changed.')
panel.select(2)
for(const k of ['toStudy','exportCsv','exportMcap','pin'])assert($(k).disabled)
panel.update(factorial({...initial,load:0}).map(run))
assert.equal($('wallDelta').textContent,'0.00')
assert.match($('wallStatus').textContent,/-6.10/)
assert.equal($('toStudy').disabled,false)
dom.window.close()
console.log('Four-arm comparison, signed axis, replay selection, stale control protections and study transfer passed.')
