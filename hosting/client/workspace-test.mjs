import {verifyExperience} from './experience-test.mjs'
import {verifyBench} from './bench-test.mjs'
import {verifyInverse} from './inverse-test.mjs'
import {verifyDesigns,verifyProjectDesigns} from './design-test.mjs'
// Serve only local release assets through Chromium request interception.
import {verifyLibrary} from './library-test.mjs'
import {verifyOffline} from './offline-test.mjs'
import {chromium} from 'playwright-core'
import {existsSync,readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {resolve,sep} from 'node:path'
import assert from 'node:assert/strict'
import {dispatch} from '../../dist/preview/api/[name].js'
const config=JSON.parse(readFileSync('dist/preview/vercel.json'))
const root=resolve('dist/preview/web'),host='https://lab.invalid',out='outputs/workspace'
const headers=Object.fromEntries(config.headers[0].headers.map(({key,value})=>[key,value]))
const executablePath=[process.env.CHROME_BIN,'/usr/bin/google-chrome','/usr/bin/chromium'].find(p=>p&&existsSync(p))
assert(executablePath,'Specify CHROME_BIN to run the workspace checks')
const browser=await chromium.launch({executablePath,args:['--enable-unsafe-swiftshader']})
const context=await browser.newContext({serviceWorkers:'block',reducedMotion:'reduce'})
const issues=[],records=[]
mkdirSync(out,{recursive:true})
await context.route('**/*',async route=>{
 const url=new URL(route.request().url()),path=url.pathname
 if(url.origin!==host)return route.abort()
 if(path.startsWith('/api/')){
  const response=await dispatch(new Request(url))
  return route.fulfill({status:response.status,headers:Object.fromEntries(response.headers),body:Buffer.from(await response.arrayBuffer())})
 }
 const name=config.rewrites.find(r=>r.source===path)?.destination||(path==='/'?'/index.html':path)
 const file=resolve(root,'.'+name)
 if(!file.startsWith(root+sep)||!existsSync(file)){issues.push('Missing '+path);return route.abort()}
 return route.fulfill({path:file,headers:path.endsWith('.woff2')?{...headers,'Access-Control-Allow-Origin':'*'}:headers})
})
const page=await context.newPage()
page.setDefaultTimeout(15000)
page.on('pageerror',e=>issues.push(e.message))
page.on('console',msg=>{if(msg.type()==='error')issues.push(msg.text().slice(0,120))})
await page.addInitScript(()=>{
 window.metrics={cls:0,lcp:0}
 new PerformanceObserver(l=>{for(const e of l.getEntries())if(!e.hadRecentInput)window.metrics.cls+=e.value}).observe({type:'layout-shift',buffered:true})
 new PerformanceObserver(l=>{window.metrics.lcp=Math.round(l.getEntries().at(-1).startTime)}).observe({type:'largest-contentful-paint',buffered:true})
})
const $=s=>page.locator(s)
async function check(path,width,theme){
 await page.setViewportSize({width,height:width===390?844:900})
 await page.goto(host+path+'?theme='+theme)
 await page.waitForSelector('main')
 if(path==='/robots/explorer')await $('#rxList button').first().waitFor()
 if(path==='/robots/inverse')await $('#ivRows button').first().waitFor()
 await page.evaluate(async()=>{await document.fonts.ready;await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))})
 if(path==='/sync')await $('#sc-guest:not([aria-busy])').waitFor()
 const stats=await page.evaluate(()=>({
  ...window.metrics,
  width:document.documentElement.scrollWidth,
  height:document.documentElement.scrollHeight,
  bytes:performance.getEntriesByType('resource').reduce((n,e)=>n+e.decodedBodySize,0),
  theme:document.documentElement.dataset.theme,
  headings:document.querySelectorAll('main h1').length
 }))
 const budget={'/':240000,'/workspace':680000,'/research':580000,'/robots/explorer':1100000}
 if(budget[path]&&stats.bytes>budget[path])issues.push({path,width,bytes:stats.bytes,budget:budget[path]})
 if(stats.width>width+1||stats.theme!==theme||stats.headings!==1)issues.push({path,width,theme,stats})
 records.push({path,viewport:width,...stats})
 if([390,1440].includes(width)&&['/','/workspace','/research','/robots/explorer'].includes(path))await page.screenshot({path:out+'/'+(path.slice(1).replace('/','-')||'home')+'-'+width+'.png'})
}
try{
 for(const path of ['/','/workspace','/research','/robots/explorer','/robots/inverse','/robots/designs','/robots','/my-lab','/sync','/guides','/tools','/tools/all','/investigations','/research/library','/research/experiment','/research/exeter','/research/graph','/research/world']){
  for(const width of [320,390,768,1024,1440,3840]){
   await check(path,width,[320,768,3840].includes(width)?'light':'dark')
  }
  console.log('Checked',path,issues.length)
 }
 await check('/workspace',390,'dark')
 await page.keyboard.press('Control+k')
 await $('#results a').first().waitFor()
 assert.equal(await $('#results a').count(),8)
 await $('#term').fill('bench check')
 await page.keyboard.press('ArrowDown')
 await page.waitForSelector('#results a:focus')
 assert.equal(await page.evaluate(()=>document.activeElement.getAttribute('href')),'/research/exeter/analysis#bench')
 await page.keyboard.press('Enter')
 await page.waitForURL('**/research/exeter/analysis#bench')
 await page.waitForSelector('#ex input[type=file]:visible')
 await verifyBench(page,host)
 await check('/',390,'dark')
 await $('#menu').click()
 await $('#nav a[href="/research"]').click()
 await $('#hubQuery').fill('exeter')
 await $('#hubType').selectOption('paper')
 assert.equal(await $('.hub-paper:visible').count(),4)
 await $('#theme').click()
 assert.equal(new URL(page.url()).searchParams.get('q'),'exeter')
 await page.reload()
 assert.equal(await $('#hubQuery').inputValue(),'exeter')
 await $('#hubClear').click()
 await $('#hubTools').click()
 assert.equal(await $('.hub-group .item:visible').count(),28)
 await check('/',1440,'dark')
 assert.equal(await $('#motion').getAttribute('aria-label'),'Play animation')
 await $('#nextFig').click()
 assert.equal(await $('#figLink').getAttribute('href'),'/investigations/helix')
 await $('#prevFig').click()
 await $('#prevFig').click()
 assert.equal(await $('#figLink').getAttribute('href'),'/investigations/diffusion')
 await $('#motion').click()
 await page.waitForFunction(()=>document.querySelector('#motion').getAttribute('aria-label')==='Pause animation')
 await $('#motion').click()
 await page.evaluate(()=>{
  localStorage.setItem('micromotion.project.v1:sample',JSON.stringify({name:'Private sample',modified:'2026-01-01',items:[]}))
  localStorage.setItem('mm-recent',JSON.stringify(['/tools/Tracker','https://untrusted.invalid/']))
 })
 await page.reload()
 assert.equal(await page.getByText('Private sample').count(),0)
 await $('.front-cta a[href="/workspace"]').click()
 await $('#localProjects a').waitFor()
 assert.equal(await $('#localProjects a').getAttribute('href'),'/projects?project=sample')
 await $('#recentTools .list a').first().waitFor()
 assert.equal(await $('#recentTools .list a').count(),1)
 assert.equal(await $('#recentTools .list a').getAttribute('href'),'/tools/Tracker')
 await page.evaluate(()=>{localStorage.removeItem('micromotion.project.v1:sample');localStorage.removeItem('mm-recent')})
 await $('#foldDesk').click()
 assert.equal(await $('#foldDesk').getAttribute('aria-expanded'),'false')
 await $('#nextStudy').click()
 assert.equal(await $('#studyPosition').textContent(),'02 / 08')
 await $('.hm-study:visible .hm-art').click()
 await $('#rxList button').first().waitFor()
 assert.equal(await $('#rxRobot').inputValue(),'janus')
 await $('#rxRobot').selectOption('capsule')
 await $('#rxPin').click()
 const before=await $('#rxReadings').textContent()
 await $('#rxInputs input').first().press('ArrowRight')
 assert.notEqual(before,await $('#rxReadings').textContent())
 await $('#rxRestore').click()
 assert.equal(before,await $('#rxReadings').textContent())
 await $('#rxFocus').click()
 await page.keyboard.press('Escape')
 assert.equal(await $('#rxFocus').getAttribute('aria-pressed'),'false')
 await verifyDesigns(page,host)
 await verifyLibrary(page,host)
 await verifyProjectDesigns(page,host)
 await verifyInverse(page,host)
 await verifyExperience(page,host)
 assert.deepEqual(issues,[])
 console.log('Desktop and mobile flows passed.')
 await verifyOffline(browser)
}finally{
 writeFileSync(out+'/report.json',JSON.stringify({issues,records},null,2))
 await browser.close()
}
