import assert from 'node:assert/strict'
import page from './site/capsule.mjs'
const nodes=Object.fromEntries([...page.matchAll(/id="([^"]+)"/g)].map(([,id])=>[id,{value:'',replaceChildren(){},setAttribute(){}}]))
global.document={getElementById:id=>nodes[id]}
await import('./public/progression.js')
assert.equal(nodes.advance.textContent,'0.2567 mm')
nodes.practice.onclick()
assert.match(nodes.stats.textContent,/3.700.*0.158.*-3.90%/)
nodes.freq.value=17;nodes.freq.oninput()
assert.match(nodes.timing.textContent,/Exploratory/)
nodes.condition.selectedIndex=1;nodes.condition.onchange()
assert.equal(nodes.advance.textContent,'0.1495 mm')
assert.match(nodes.timing.textContent,/25.00 ms on/)
for(const bad of ['2,0','2,-1','2,','NaN,1']){
 nodes.practice.onclick();nodes.runs.value=nodes.runs.value.replace('36,10',bad);nodes.runs.oninput()
 assert(nodes.report.disabled)
}
nodes.clearRuns.onclick();assert(nodes.report.disabled)
