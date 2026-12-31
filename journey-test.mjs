import assert from 'node:assert/strict'
import {JSDOM} from './qa/optics/node_modules/jsdom/lib/api.js'
import worker from './dist/server/index.js'
import {addPlan,plans,planKey} from './public/study-store.js'
import {analyseSheet,examplePlan} from './public/block-analysis.js'
const origin='https://lab.invalid'
async function read(path){
 const r=await worker.fetch(new Request(origin+path),{})
 assert.equal(r.status,200,path)
 return r.text()
}
async function page(path){
 const w=new JSDOM(await read(path),{url:origin+path,runScripts:'outside-only'}).window
 for(const k of ['document','localStorage','Option','window'])Object.defineProperty(globalThis,k,{value:w[k],configurable:true})
 return w
}
const $=id=>document.getElementById(id)
for(const query of ['','?robot=capsule','?robot=helix&check=1']){
 const html=await read('/robots/explorer'+query)
 assert(html.includes('id="rxView"')&&!html.includes('src="/app.js"'))
}
const directory=await page('/tools/all?q=measure+a+video')
directory.eval(await read('/site.js'))
const visible=()=>[...document.querySelectorAll('#directory .item:not([hidden])')]
assert.deepEqual(visible().map(a=>a.pathname),['/tools/Tracker'])
assert(document.querySelector('.tool-links').hidden)
const pin=visible()[0].nextElementSibling
pin.click();assert.equal(pin.getAttribute('aria-pressed'),'true')
assert.deepEqual(JSON.parse(localStorage.getItem('mm-favourites')),['/tools/Tracker'])
pin.click();assert.equal(pin.getAttribute('aria-pressed'),'false')
$('filter').value='';$('filter').oninput()
assert(!document.querySelector('.tool-links').hidden)
directory.close()
const w=await page('/instruments/Design.html')
const messages=[],files=[]
Object.defineProperty(w,'parent',{value:{postMessage:event=>messages.push(event)}})
w.Blob=Blob
w.URL.createObjectURL=data=>{files.push(data);return 'blob:test'}
w.HTMLAnchorElement.prototype.click=()=>{}
w.eval(await read('/instruments/Design.js'))
const cfg={...examplePlan.settings,plan:null}
w.restore({settings:cfg})
$('lock').click();$('addStudy').click()
const plan=structuredClone(w.snapshot())
assert.deepEqual(plan.results.order,examplePlan.results.order)
assert.equal(messages.at(-1).kind,'addPlan')
assert.equal(messages.at(-1).planId,plan.settings.plan.id)
$('csv').click()
const [head,...rows]=(await files[0].text()).split('\r\n')
const fill=(line,i)=>{
 const a=line.split(','),names=head.split(',')
 a[names.indexOf('net_displacement_mm')]=a[9]==='D2'&&a[10]==='W1'?a[7]:'0'
 a[names.indexOf('notes')]='"test, with ""quotes""\nLine two"'
 return a.join(',')
}
const sheet=[head,...rows.map(fill).reverse()].join('\r\n')
const analysis=analyseSheet(sheet,plan)
assert.deepEqual(analysis.blocks,[1,2,3])
assert.equal(analysis.mean,2);assert.equal(analysis.sd,1)
assert.throws(()=>analyseSheet(sheet.replace('D2,W1','D1,W1'),plan),/Condition/)
assert.throws(()=>analyseSheet(sheet.replace(plan.settings.plan.id,'plan-42'),plan),/match/)
assert.throws(()=>analyseSheet(sheet+'\n'+rows[0],plan),/repeated/)
assert.equal(analyseSheet([head,...rows.slice(1).map(fill)].join('\n'),plan).n,2)
assert.equal(analyseSheet([head,...rows].join('\n'),plan).mean,null)
for(const [i,field,raw,invalid] of [[1,'stall_time_s','0','-1'],[2,'target_reached_yes_no','yes','unknown']]){
 const rec=structuredClone(plan)
 rec.settings.measure=$('measure').options[i].value
 const fields=rows[0].split(',')
 fields[2]=rec.settings.measure
 fields[head.split(',').indexOf(field)]=raw
 assert.equal(analyseSheet(head+'\n'+fields.join(','),rec).counts.accepted,1)
 fields[head.split(',').indexOf(field)]=invalid
 assert.throws(()=>analyseSheet(head+'\n'+fields.join(','),rec))
}
w.close()
const front=await page('/')
assert.equal(document.querySelector('.front-cta a').pathname,'/workspace')
assert.equal(document.querySelectorAll('.front-domains .front-door').length,4)
assert.equal(document.querySelectorAll('.front-fast a').length,8)
assert(document.querySelector('.front-fast a[href="/tools/Tracker"]'))
assert(!document.getElementById('localProjects'))
front.close()
const home=await page('/workspace')
localStorage.setItem('micromotion.project.v1:recent',JSON.stringify({name:'<i>Local</i>',items:[],modified:'2026-04-24'}))
localStorage.setItem('micromotion.project.v1:bad','{')
// Slow connections can paint the controls before the module is ready.
assert.equal($('pickStudy').disabled,true)
await import('./public/home.js')
assert.equal($('pickStudy').disabled,false)
const lastProject=document.querySelector('#localProjects a')
assert.equal(lastProject.pathname+lastProject.search,'/projects?project=recent')
assert.equal(lastProject.querySelector('strong').textContent,'<i>Local</i>')
assert.equal(lastProject.querySelector('i'),null)
const resume=document.querySelector('.hm-choices a:last-child')
assert.equal(resume.pathname,'/my-lab')
addPlan(plan)
home.dispatchEvent(new home.StorageEvent('storage',{key:planKey}))
assert.equal(resume.pathname,'/study')
$('previousStudy').click();assert.equal($('studyPosition').textContent,'08 / 08')
$('nextStudy').click();assert.equal($('studyPosition').textContent,'01 / 08')
home.close()
const study=await page('/study')
addPlan(plan)
await import('./public/study.js')
assert.equal($('trialOrder').children.length,12)
const id=new URL($('openPlan').href).searchParams.get('plan')
assert.equal(plans().find(p=>p.settings.plan.id===id).settings.seed,8388)
const file=$('sheetFile')
await file.onchange({target:{files:[new Blob([sheet])]}})
assert.equal($('effect').textContent,'2.00 mm')
assert.equal($('effectPlot').children.length,3)
$('clearSheet').click()
assert($('sheetResult').hidden)
study.close()
const demo=await page('/study?example=1')
await import('./public/study.js?demo')
assert($('spread').textContent.startsWith('3 of 3'))
$('flagExample').click()
assert($('spread').textContent.startsWith('2 of 3'))
assert($('sheetStatus').textContent.includes('1 reading flagged'))
assert($('effectChange').textContent.includes('1.23 to 0.56 mm'))
assert($('blockMath').textContent.includes('B02-R01 flagged'))
assert.equal(document.querySelector('.sr-grid section').id,'runAnalysis')
$('flagExample').click()
assert($('spread').textContent.startsWith('3 of 3'))
assert.equal(localStorage.length,0)
demo.close()
console.log('Explorer routes, favourites, carousel, frozen CSV, missing readings, block statistics, return path and practice mode passed')
