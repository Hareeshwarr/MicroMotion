import {JSDOM} from 'jsdom'
import assert from 'node:assert/strict'
import docs from '../../site/pages.mjs'
import w from '../../dist/server/index.js'
import {createCanvas,Image} from '@napi-rs/canvas'
const version=50
const get=async path=>(await w.fetch(new Request('https://lab.invalid'+path),{})).text()
let cache
const load=async path=>{
 const {window}=new JSDOM(docs[path==='case'?'/optics':'/optics/'+path],{url:'https://lab.invalid/optics/'+path})
 const {document}=window
 cache||=window.sessionStorage
 Object.assign(globalThis,{window,document,localStorage:window.localStorage,sessionStorage:cache,location:window.location,history:window.history,Option:window.Option,Image})
 window.HTMLMediaElement.prototype.pause=()=>{}
 window.HTMLCanvasElement.prototype.getContext=function(){this.t=createCanvas(this.width,this.height);return this.t.getContext('2d')}
 window.HTMLCanvasElement.prototype.toDataURL=function(){return this.t.toDataURL()}
 await import('data:text/javascript;base64,'+Buffer.from(await get('/optics-'+path+'.js')+';'+Math.random().toString()).toString('base64'))
 return id=>document.getElementById(id)
}
let $=await load('video')
assert.match($('ovStats').textContent,/Gaps2/)
assert.equal(JSON.parse(cache.getItem('mm.optics.1')).rows.length,120)
console.log('Tracked 118/120 generated frames')
if(version>=37){
 $=await load('scale')
 await new Promise(r=>setTimeout(r,200))
 assert.match($('osMetrics').textContent,/0.0625 mm/, $('opStatus').textContent)
 $('osApply').click()
 assert.equal(JSON.parse(cache.getItem('mm.scale')).xs.length,8)
 console.log('Eight reference marks detected')
}
if(version>=38){
 $=await load('uncertainty')
 assert.match($('ouRange').textContent,/95%/)
 $('ouSave').click()
 assert.equal(JSON.parse(cache.getItem('mm.budget')).result.draws,8192)
 console.log('Seeded uncertainty report passed')
}
if(version>=39){
 $=await load('sync')
 assert.match($('oyStats').textContent,/Holdout RMSE/,$('opStatus').textContent)
 $('oySave').click()
 assert(JSON.parse(cache.getItem('mm.sync')).config)
 console.log('Saved timing model')
}
import {database} from '../../dev.mjs'
if(version>=40){
 const DB=database(':memory:')
 globalThis.fetch=(path,init={})=>w.fetch(new Request('https://lab.invalid'+path,{...init,headers:{...init.headers,'oai-authenticated-user-id':'owner'}}),{DB})
 $=await load('review')
 const wait=()=>new Promise(r=>setTimeout(r,100))
 await wait()
 assert.match($('orStats').textContent,/118\/120/)
 assert.match($('orDetails').textContent,/RMSE/)
 $('orText').value='Can we recheck?';$('orPost').click()
 assert.match($('orCount').textContent,/1 open/)
 if(process.env.MM_HOST==='portable'){
  assert.match($('orAuth').textContent,/Local review/)
  assert.equal($('orControls').children.length,0)
  assert.equal($('orAuth').querySelector('a'),null)
  assert.equal(JSON.parse(cache.getItem('mm.draft')).notes[0].text,'Can we recheck?')
  assert.equal($('orExport').disabled,false)
  console.log('Local annotations persist without cloud controls, sign-in links or owner actions')
 }else{
  $('orControls').querySelector('button').click()
  await wait()
  assert.match($('orAccess').textContent,/Owner/,$('orMsg').textContent)
  $('orControls').querySelectorAll('button')[1].click()
  await wait()
  assert.match($('orControls').querySelector('input').value,/#review=/)
  $('orNotes').querySelectorAll('button')[1].click()
  await wait()
  assert.match($('orCount').textContent,/0 open/)
  console.log('Recomputed review with cloud persistence, sharing and owner resolution passed')
 }
 DB.close()

}
if(version>=40){
 const old=cache.getItem('mm.optics.1')
 $=await load('video#again'.split('#')[0])
 assert.equal(cache.getItem('mm.optics.1'),old)
 console.log('Recording retained on return')
}
if(version>=41){
 $('ovShake').click()
 const test=JSON.parse(cache.getItem('mm.optics.1'))
 assert(test.motion,$('opStatus').textContent)
 const pts=test.rows.filter(a=>a[1]!=null)
 console.log('Corrected camera trace',pts.length,pts.at(-1)[1]-pts[0][1],$('ovCheck').textContent)
 assert.equal(pts.length,118)
 assert(Math.abs(pts.at(-1)[1]-pts[0][1]-490)<1)
}
if(version>=42){
 $=await load('drift')
 assert.match($('odCount').textContent,/118/)
 $('odJump').click()
 assert.equal($('odIndex').value,'44')
 $('odMode').value='shift';$('odMode').onchange()
 $('odMode').value='pair';$('odMode').onchange()
 $('odLimit').value=2;$('odLimit').oninput();$('odKeep').click()
 assert.equal(JSON.parse(cache.getItem('mm.optics.1')).motion.limit,2)
 console.log('Corrected trace handoff and gap scan passed')
}
if(version>=43){
 $=await load('stress')
 assert.equal($('oxGrid').querySelectorAll('button').length,36)
 $('oxGrid').querySelector('button').click()
 assert.match($('oxChoice').textContent,/40 px/)
 console.log('Reference study selections passed')
}
if(version>=44){
 $=await load('video')
 $('ovCase').click()
 const clip=JSON.parse(cache.getItem('mm.optics.1'))
 $=await load('events')
 console.log($('oeList').textContent)
 assert.equal($('oeList').children.length,3)
 assert.match($('oeList').textContent,/Low motion/)
 assert.match($('oeList').textContent,/Check failed/)
 $('oeList').children[1].click()
 assert.match($('oeDetail').textContent,/frozen tracker/)
}
if(version>=45){
 $=await load('case')
 for(const [i,j]of [[0,1],[1,0],[2,1]]){
  $('ocList').children[i].click()
  $('ocOptions').children[j].click()
 }
 assert.match($('ocProgress').textContent,/3 of 3/)
 let blob
 URL.createObjectURL=v=>{blob=v;return 'blob:test'}
 window.HTMLAnchorElement.prototype.click=()=>{}
 $('ocJSON').click()
 $('ocReport').click()
 const html=await blob.text()
 assert.match(html,/Low motion/)
 assert.match(html,/Check failed/)
 assert(!html.includes('undefined')&&!html.includes('NaN'))
 console.log('Case walkthrough and printable report passed')
}
if(version>=46){
 $=await load('signals')
 const canvas=$('wtScene')
 Object.defineProperty(canvas,'clientWidth',{value:320,configurable:true})
 $('wtFrame').oninput()
 assert.equal(canvas.height,390)
 assert.match(canvas.getAttribute('aria-label'),/Camera.*Probe/)
 Object.defineProperty(canvas,'clientWidth',{value:700})
 $('wtFrame').oninput()
 assert.equal(canvas.height,240)
 for(const [i,s] of ['Consistent','disagree','Missing','Inconclusive'].entries()){
  $('wtModes').children[i].click()
  assert($('wtVerdict').textContent.includes(s))
 }
 console.log('Paired scenarios passed')
}
if(version>=47){
 $=await load('pair')
 assert(!$('wpCSV').disabled)
 $('wpToggle').click()
 assert.match($('wpOrigin').textContent,/Raw/)
 $('wpPulses').value='0,.18\n3,3.5\n9,9.189'
 await $('wpApply').onclick()
 assert($('wpCSV').disabled)
 $('wpDemo').click()
 assert(!$('wpCSV').disabled)
 console.log('Clock rejection and recovery passed')
}
if(version>=48){
 $=await load('sampling')
 $('wsBest').click();assert.match($('wsRead').textContent,/Detected/)
 $('wsWorst').click();assert.match($('wsRead').textContent,/Missed/)
 $('wsTable').children[3].click()
 assert.match($('wsValues').textContent,/0 \/ 256/)
 console.log('Phase sweep and rate controls passed')
}
if(version>=49){
 $=await load('audit')
 assert.equal($('waList').children.length,3)
 assert.match($('waNote').textContent,/probe resolves/)
 $('waList').children[2].click();assert.match($('waNote').textContent,/incomplete/)
 $('wa-independent').click()
 assert.match($('waList').textContent,/Check recorder/)
 $('waReset').click()
 console.log('Independent-channel guard and interval review passed')
}
if(version>=50){
 $=await load('evidence')
 let blob
 URL.createObjectURL=v=>{blob=v;return 'blob:test'}
 window.HTMLAnchorElement.prototype.click=()=>{}
 $('weName').value='Camera pause or recorder fault?'
 $('weNotes').value='From 4 to 5 s the camera stays quiet while the simulated probe moves out and back. Verify the recorder clocks and mounting before attributing a fault. Repeat the 7 to 8 s interval with continuous probe coverage.'
 $('wePrint').click()
 const html=await blob.text()
 assert(html.includes('Disagreement')&&html.includes('Probe gap')&&!html.includes('NaN'))
 $('weJSON').click()
 const json=await blob.text()
 const input=$('weFile')
 Object.defineProperty(input,'files',{value:[blob]})
 await input.onchange()
 assert(!$('weRestore').disabled)
 $('weRestore').click()
 assert.match($('weOrigin').textContent,/Reopened/)
 assert.match($('weList').textContent,/Disagreement/)
 console.log('Printable report and JSON round trip passed')
}
if(version>=50){
 $=await load('pair')
 const asFile=s=>new Blob(['time_s,position_mm\n'+s],{type:'text/csv'})
 for(const [k,file] of [['wpA',asFile('0,0\n0.1,1\n0.2,2')],['wpB',asFile('.2,0\n.3,1\n.4,2')]]){
  Object.defineProperty($(k),'files',{value:[file]});$(k).onchange()
 }
 $('wpPulses').value='0,.2\n.1,.3\n.2,.4'
 await $('wpApply').onclick()
 assert.equal($('wpError').textContent,'')
 assert.match($('wpOrigin').textContent,/Imported CSV/)
 assert(!$('wpCSV').disabled)
 $=await load('audit')
 assert(!$('wa-independent').checked)
 assert.match($('waCount').textContent,/0 quiet/)
 console.log('Local file selection, sync and independent-path reset passed')
}
