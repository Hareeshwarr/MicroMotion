import assert from 'node:assert/strict'
import {JSDOM} from './qa/optics/node_modules/jsdom/lib/api.js'
import worker from './dist/server/index.js'
const get=async path=>(await worker.fetch(new Request('https://test.invalid/instruments/Design.'+path),{})).text()
const html=await get('html'),js=await get('js')
function setup(){
 const dom=new JSDOM(html,{runScripts:'outside-only',url:'https://test.invalid/instruments/Design.html'})
 const w=dom.window
 const exports=[],events=[]
 Object.defineProperty(w,'parent',{value:{postMessage:event=>events.push(structuredClone(event))}})
 w.Blob=Blob
 w.URL.createObjectURL=data=>{exports.push(data);return 'blob:local'}
 w.HTMLAnchorElement.prototype.click=()=>{}
 w.eval(js)
 return {w,exports,events,el:id=>w.document.getElementById(id)}
}
const original=setup()
const families=['capsule','magnetic','soft','acoustic','light','biohybrid','janus','electric','gripper']
const base=original.w.snapshot()
assert.equal(base.results.planned,36)
assert.equal(base.settings.seed,8388)
assert(original.el('totals').textContent.includes('36 planned runs'))
for(const [button,target] of [['review','matrixTitle'],['inspect','orderTitle']]){
 original.el(button).click()
 assert.equal(original.w.document.activeElement.id,target)
}
const update=(id,value)=>{
 original.el(id).value=value
 original.el(id).dispatchEvent(new original.w.Event('input',{bubbles:true}))
}
update('family','gripper')
assert.equal(original.w.snapshot().settings.family,'gripper')
assert(original.el('topicTitle').textContent.includes('grip command'))
update('seed','0')
assert(original.el('lock').disabled&&!original.el('seedAlert').hidden)
update('seed','7')
update('hypo','')
original.el('lock').click()
assert.equal(original.w.document.activeElement.id,'hypo')
assert.equal(original.events.length,0)
original.el('reset').click()
assert.equal(original.el('seed').value,'8388')
assert.equal(original.el('hypo').value,original.el('hypo').defaultValue)
original.w.restore({settings:{seed:91}})
assert.equal(original.w.snapshot().settings.off,true)
assert.notDeepEqual(original.w.snapshot().results.order,base.results.order)
for(const [i,family] of families.entries()){
 const {w,el}=original
 w.restore({settings:{...base.settings,family,seed:9347+i,drive:'2',wall:'1',blocks:4,filter:'2',selected:'D2-W1'}})
 assert(el('csv').disabled&&el('json').disabled)
 el('lock').click()
 const record=w.snapshot()
 assert(record.settings.plan?.id)
 assert.equal(original.events.length,i+1)
 assert.deepEqual(original.events.at(-1),{kind:'planFrozen',summary:{
  family,seed:9347+i,blocks:4,runs:24,planId:record.settings.plan.id
 }})
 assert.equal(w.document.activeElement.id,'csv')
 assert(!el('csv').hidden&&!el('json').hidden&&el('factors').disabled)
 assert.equal(record.settings.family,family)
 assert.equal(record.results.planned,24)
 assert.equal(el('schedule').querySelectorAll('tbody tr').length,1)
 const reopened=setup()
 reopened.w.restore(structuredClone(record))
 assert.equal(reopened.events.length,0)
 const restored=reopened.w.snapshot()
 assert.equal(JSON.stringify(restored),JSON.stringify(record),family)
 for(const id of ['csv','json']){
  assert(!reopened.el(id).disabled)
  reopened.el(id).click()
 }
 const [csv,json]=await Promise.all(reopened.exports.map(blob=>blob.text()))
 const rows=csv.split('\r\n'),plan=JSON.parse(json)
 assert.equal(rows.length,25)
 assert.equal(plan.plan_id,record.settings.plan.id)
 assert.equal(plan.created_utc,record.settings.plan.time)
 assert.equal(plan.family,family)
 assert.equal(plan.seed,9347+i)
 assert.deepEqual(plan.runs.map(r=>r.drive+'-'+r.wall),[...record.results.order])
 for(let b=1;b<=4;b++){
  const unique=new Set(plan.runs.filter(r=>r.block===b).map(r=>r.drive+'-'+r.wall))
  assert.equal(unique.size,6)
 }
 rows.slice(1).forEach((row,i)=>{
  const fields=row.split(',')
  assert.equal(fields.length,rows[0].split(',').length)
  assert.equal(fields[6],plan.runs[i].run_id)
  assert.equal(fields[9]+'-'+fields[10],record.results.order[i])
 })
 reopened.el('lock').click()
 assert(!reopened.el('factors').disabled&&reopened.el('csv').hidden&&reopened.el('json').hidden)
 assert.equal(reopened.events.length,0)
 reopened.w.close()
}
original.w.close()
console.log('Nine robot families. Frozen plans preserve identifiers, order, filters and all 216 CSV and JSON trial rows after reopen.')
