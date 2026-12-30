// Simulate the common navigation and the studio's keyboard routing, without a server.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {JSDOM} from 'jsdom'
import docs,{searchIndex,studioNav} from '../../site/pages.mjs'
const source=path=>readFileSync(new URL('../../'+path,import.meta.url),'utf8')
const dom=(html,path)=>{
 const {window:w}=new JSDOM(html,{url:'https://lab.invalid'+path,runScripts:'outside-only'})
 const d=w.document,$=id=>d.getElementById(id)
 w.HTMLDialogElement.prototype.showModal=function(){this.open=true}
 w.HTMLDialogElement.prototype.close=function(){this.open=false}
 w.fetch=async path=>{assert.equal(path,'/directory.json');return {json:async()=>searchIndex}}
 const key=(target,key)=>target.dispatchEvent(new w.KeyboardEvent('keydown',{key,bubbles:true,cancelable:true}))
 return {w,d,$,key}
}
{
 const {w,d,$,key}=dom(docs['/tools/all'],'/tools/all?q=exeter%20fault&theme=light')
 w.eval(source('public/site.js'))
 assert.deepEqual([...d.querySelectorAll('main .item:not([hidden])')].map(a=>a.pathname),['/research/exeter/diagnosis'])
 $('theme').click()
 assert.equal(w.location.search,'?q=exeter+fault')
 $('menu').click()
 assert.equal(d.activeElement,$('nav').firstElementChild)
 key(d.activeElement,'Escape')
 assert.equal(d.activeElement,$('menu'))
 assert.equal($('menu').getAttribute('aria-expanded'),'false')
 $('search').click()
 const term=$('term')
 assert.equal($('results').children.length,8)
 for(const [query,path] of [['inverse design','/robots/inverse'],['bench check','/research/exeter/analysis#bench'],['measure a video','/tools/Tracker'],['plan a trial','/tools/Design']]){
  term.value=query
  await term.oninput()
  assert.equal($('results').firstElementChild.getAttribute('href'),path)
 }
 term.value='camera drift'
 await term.oninput()
 assert.equal($('results').firstElementChild.pathname,'/optics/drift')
 let clicked=false
 $('results').firstElementChild.onclick=e=>{clicked=true;e.preventDefault()}
 $('close').focus()
 assert(key($('close'),'Enter'),'The native close button must receive Enter')
 assert(!clicked)
 term.focus()
 key(term,'ArrowDown')
 assert.equal(d.activeElement,$('results').firstElementChild)
 key(d.activeElement,'ArrowUp')
 assert.equal(d.activeElement,term)
 key(term,'Enter')
 assert(clicked)
 term.value='xz-no-results'
 await term.oninput()
 assert.equal($('result-count').textContent,'No matches')
 w.close()
}
{
 const {w,d,$,key}=dom(source('public/studio.html').replace('<!--navigation-->',studioNav),'/tools/Tracker')
 const js=source('src/app.js')
 function between(a,b){
  const i=js.indexOf(a),j=js.indexOf(b,i+1)
  assert(i>=0&&j>i,'Missing fixture '+a)
  return js.slice(i,j)
 }
 // Isolate the actual menu, page handoff and palette functions from the physics and API startup.
 w.eval(`
 const $=id=>document.getElementById(id),modal=$('modal')
 const ChartSpline=1,Waves=1,Play=1,Component=1,Orbit=1,Activity=1,BookMarked=1
 const esc=String,icon=()=>'',nav=[],matches=()=>[],instruments={},families={},faults={},records=[]
 function go(path){window.selected=path}
 function dialog(title,html){modal.innerHTML=html;modal.showModal()}
 ${between('const menuState=',"import {planNav}")}
 ${between('const studioPages=', 'const cssRoutes=')}
 ${between("$('find').onclick=", 'let touring=')}
 window.front=isFront
 `)
 for(const path of Object.keys(docs))assert(w.front(path),path)
 for(const path of ['/tools/Jig','/robots/capsule','/builder'])assert(!w.front(path))
 $('menu').click()
 assert.equal(d.activeElement,$('studioLinks').firstElementChild)
 key(d.activeElement,'Escape')
 assert.equal(d.activeElement,$('menu'))
 $('find').click()
 const quick=$('quick')
 quick.value='sampling blind spots'
 quick.oninput()
 key(quick,'ArrowDown')
 assert.equal(d.activeElement,$('matches').firstElementChild)
 d.activeElement.click()
 assert.equal(w.selected,'/optics/sampling')
 assert(!$('modal').open)
 w.close()
}
console.log('Keyboard focus, search, close handling, URL filters and studio handoffs passed')
