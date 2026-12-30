// Browser-independent coverage of the toolbox shell, directory and local favourites.
import {createRequire} from 'node:module'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import docs,{searchIndex} from './site/pages.mjs'

const {JSDOM}=createRequire(new URL('./qa/optics/package.json',import.meta.url))('jsdom')
const script=readFileSync('public/site.js','utf8'),origin='https://lab.invalid'
const directory=new Set(searchIndex.map(([path])=>path))
function open(path,pins='[]'){
 const url=new URL(path,origin)
 const {window:w}=new JSDOM(docs[url.pathname],{url:url.href,runScripts:'outside-only'})
 w.fetch=async path=>{assert.equal(path,'/directory.json');return {json:async()=>searchIndex}}
 w.localStorage.setItem('mm-favourites',pins)
 const d=w.document,all=s=>Array.from(d.querySelectorAll(s)),id=k=>d.getElementById(k)
 w.eval(script)
 const rows=()=>all('#directory a.item:not([hidden])').map(a=>a.getAttribute('href'))
 return {w,d,all,id,rows,params:()=>new URLSearchParams(w.location.search)}
}
const pressed=b=>b.getAttribute('aria-pressed')==='true'
const stagePaths=new Set()
{
 const {w,all,id,params}=open('/tools?area=simulation&theme=light')
 const buttons=all('.tool-switch [data-route]')
 assert.deepEqual(buttons.map(b=>b.dataset.route).sort(),['analysis','design','simulation','testing'])
 assert.equal(buttons.find(pressed).dataset.route,'simulation')
 for(const button of buttons){
  button.click()
  assert.deepEqual(buttons.filter(pressed),[button])
  const panel=id(button.getAttribute('aria-controls'))
  assert.deepEqual(all('.tool-path:not([hidden])'),[panel])
  assert.equal(params().get('theme'),'light')
  assert.equal(params().get('area'),button.dataset.route)
  assert(panel.querySelectorAll('.item').length)
  for(const a of panel.querySelectorAll('.item'))stagePaths.add(a.pathname+a.search)
 }
 for(const a of all('main a')){
  assert.equal(a.origin,origin)
  assert(directory.has(a.pathname+a.search)||directory.has(a.pathname),'Missing route '+a.href)
 }
 assert.equal(all('.tool-path a[href="/research/exeter/analysis#bench"]').length,1)
 w.close()
}
let next,pins
{
 const {w,all,id,d,rows,params}=open('/tools/all?theme=light')
 const full=rows()
 for(const path of stagePaths)assert(full.includes(path),'Missing stage in All tools '+path)
 assert.equal(full.length,new Set(full).size)
 for(const path of full)assert(directory.has(path),'Unsearchable tool '+path)
 for(const b of all('.tool-links button[data-group]:not([data-group=""])')){
  b.click()
  assert(pressed(b))
  const section=id(b.getAttribute('aria-controls'))
  assert.equal(params().get('group'),section.dataset.category)
  assert.deepEqual(rows(),Array.from(section.querySelectorAll('a.item'),a=>a.getAttribute('href')))
  assert.equal(id('tool-count').textContent,rows().length+' tools')
 }
 id('resetTools').click()
 assert.equal(d.activeElement,id('filter'))
 assert.deepEqual(rows(),full)
 id('starredOnly').click()
 assert.equal(rows().length,0)
 assert.match(id('empty').textContent,/No favourites/)
 id('resetTools').click()
 const star=path=>d.querySelector('#directory a[href="'+path+'"] + .pin')
 for(const path of ['/tools/Tracker','/robots/inverse'])star(path).click()
 id('starredOnly').click()
 assert.equal(rows().length,2)
 d.querySelector('.tool-links [data-group="testing"]').click()
 id('filter').value='measure a video'
 id('filter').dispatchEvent(new w.Event('input'))
 assert.deepEqual(rows(),['/tools/Tracker'])
 assert.equal(id('tool-count').textContent,'1 tool')
 assert.deepEqual(Object.fromEntries(params()),{theme:'light',group:'testing',saved:'1',q:'measure a video'})
 next=w.location.href
 pins=w.localStorage.getItem('mm-favourites')
 w.close()
}
{
 const {w,id,rows,d,params}=open(next,pins)
 assert.deepEqual(rows(),['/tools/Tracker'])
 assert(pressed(id('starredOnly')))
 const star=d.querySelector('a[href="/tools/Tracker"] + .pin')
 assert(pressed(star))
 star.click()
 assert(!pressed(star))
 assert.equal(d.activeElement,id('starredOnly'))
 assert(!id('empty').hidden)
 assert.deepEqual(rows(),[])
 assert.deepEqual(JSON.parse(w.localStorage.getItem('mm-favourites')),['/robots/inverse'])
 id('resetTools').click()
 assert.deepEqual(Object.fromEntries(params()),{theme:'light'})
 assert(id('empty').hidden&&id('resetTools').hidden)
 assert(!pressed(id('starredOnly')))
 assert.equal(id('filter').value,'')
 w.close()
}
{
 const {w,rows,params}=open('/tools/all?group=saved',pins)
 assert.deepEqual(rows().sort(),['/robots/inverse','/tools/Tracker'])
 assert.equal(params().get('saved'),'1')
 w.close()
}
console.log('Lab tool stages, directory routes, favourites, deep links, unpin and reset passed.')
