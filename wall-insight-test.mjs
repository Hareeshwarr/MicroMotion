import assert from 'node:assert/strict'
import {JSDOM} from './qa/optics/node_modules/jsdom/lib/api.js'
import {station} from './site/atlas-lab.mjs'
import {initial,factorial} from './src/atlas-lab-core.js'
import {run} from './src/exeter-core.js'
import {design,trial} from './src/attribution-core.js'
import {compareWall} from './src/compare-wall.js'
import {followUp,interpret,toleranceConfig,comparisonPanel} from './src/wall-insight.js'
const inputs=factorial(initial).map(run),record=compareWall(inputs)
assert.deepEqual(followUp(record).patch,{rate:-1})
assert.deepEqual(followUp({...record,settings:{...initial,drive:0}}).patch,{drive:65})
assert.deepEqual(followUp({...record,settings:{...initial,load:0}}).patch,{load:12})
assert.match(interpret([{wallEffect:-1},{wallEffect:1}]),/direction changed/)
assert.match(interpret([{wallEffect:0}]),/near zero/)
const sets=design(toleranceConfig(initial))
assert.equal(sets.length,12)
const dom=new JSDOM(station(1))
globalThis.document=dom.window.document
const $=id=>document.getElementById(id)
let active
globalThis.Worker=class{
 constructor(url){assert.equal(url,'/attribution-worker.js');active=this}
 terminate(){this.ended=true}
 postMessage(config){assert.deepEqual(design(config),sets)}
}
const panel=comparisonPanel($,()=>{},()=>false)
panel.pending()
panel.update(inputs)
assert.match($('counterfactual').href,/rate=-1/)
$('varyControls').click()
const first=active
panel.pending('Changed')
assert(first.ended)
first.onmessage({data:{done:true}})
assert($('wallInsight').hidden)
panel.update(inputs)
$('varyControls').click()
const example=trial(sets[0])
for(const p of sets)active.onmessage({data:{row:{...example,p}}})
active.onmessage({data:{done:true}})
assert.match($('sensitivityResult').textContent,/central 80%/)
assert.equal($('sensRows').children.length,12)
assert(active.ended)
dom.window.close()
console.log('Conditional interpretations, seeded variations, cancelled jobs and exact replay links passed.')
