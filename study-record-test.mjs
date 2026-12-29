import assert from 'node:assert/strict'
import {addPlan,plans,wallKey,wallRecord,validPlan} from './public/study-store.js'
import {JSDOM} from './qa/optics/node_modules/jsdom/lib/api.js'
import docs from './site/pages.mjs'
const {window:w}=new JSDOM(docs['/study'],{url:'https://unit.invalid/study'})
for(const k of ['document','localStorage','Option','window'])Object.defineProperty(globalThis,k,{value:w[k],configurable:true})
const $=id=>document.getElementById(id)
const mock={settings:{plan:{id:'plan-2345',time:new Date().toISOString()},seed:44,blocks:2,drive:'2',wall:'1',off:false,family:'capsule',hypo:'Hypothesis',rules:'rules',measure:'net'},results:{planned:8,order:Array(2).fill(['D1-W1','D1-Still','D2-W1','D2-Still']).flat()}}
addPlan(mock);addPlan(mock);assert.equal(plans().length,1)
const broken=structuredClone(mock);broken.results.order[0]='D1-Still'
assert(!validPlan(broken))
const wall={source:'Simulated',unit:'mm/s',capturedAt:new Date().toISOString(),settings:{f:20,k:48,mu:.28,load:12,rate:1,drive:65},drive:6,wall:0,neither:0,both:12,wallEffect:6,interaction:6}
localStorage.setItem(wallKey,JSON.stringify({...wall,interaction:9}))
assert.equal(wallRecord(),null)
localStorage.setItem(wallKey,JSON.stringify(wall))
await import('./public/study.js')
assert($('openPlan').href.endsWith('/tools/Design?plan=plan-2345'))
assert.equal($('trialOrder').children.length,8)
assert($('wallInfo').textContent.includes('6.00 mm/s'))
assert($('openWall').href.includes('load=12'))
$('studyNotes').value='Trial A';$('studyNotes').dispatchEvent(new w.Event('input'))
assert.equal(localStorage.getItem('mm-study-notes-plan-2345'),'Trial A')
w.close()
console.log('Frozen plan history, blocks, note separation, result arithmetic and return routes passed')
