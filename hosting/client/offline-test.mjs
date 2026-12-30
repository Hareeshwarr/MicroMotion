// Service workers need a real origin. Serve the packed release on loopback,
// including the two public data responses covered by the cache integrity map.
import assert from 'node:assert/strict'
import {once} from 'node:events'
import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'
import {resolve,sep} from 'node:path'
import {dispatch} from '../../dist/preview/api/[name].js'

const web=resolve('dist/preview/web')
const config=JSON.parse(await readFile('dist/preview/vercel.json','utf8'))
const headers=Object.fromEntries(config.headers[0].headers.map(({key,value})=>[key,value]))
const mime={js:'text/javascript',css:'text/css',json:'application/json',woff2:'font/woff2',
 svg:'image/svg+xml',webp:'image/webp',html:'text/html',wasm:'application/wasm',png:'image/png',
 webmanifest:'application/manifest+json'}
async function serve(req,res){
 const url=new URL(req.url,'http://127.0.0.1'),path=url.pathname
 if(['/api/library','/api/tracks'].includes(path)){
  const r=await dispatch(new Request(url))
  res.writeHead(r.status,Object.fromEntries(r.headers))
  res.end(Buffer.from(await r.arrayBuffer()))
  return
 }
 const dest=config.rewrites.find(r=>r.source===path)?.destination
 const file=resolve(web,'.'+(dest||(path==='/'?'/index.html':path)))
 if(!file.startsWith(web+sep))throw Error('Outside release')
 let data=await readFile(file)
 if(path==='/sw.js'&&url.search==='?revision=2'){
  data=Buffer.from(data.toString().replace(/var SW_VERSION = "[^"]+";/,'var SW_VERSION = "upgrade-test";'))
 }
 res.writeHead(200,{...headers,'Content-Type':mime[file.split('.').at(-1)]||'application/octet-stream'})
 res.end(data)
}
export async function verifyOffline(browser){
 const requests=[]
 const server=createServer((req,res)=>{
  requests.push(req.url)
  serve(req,res).catch(()=>{res.writeHead(404);res.end()})
 })
 server.listen(0,'127.0.0.1')
 await once(server,'listening')
 const base='http://127.0.0.1:'+server.address().port
 const context=await browser.newContext({viewport:{width:390,height:844},reducedMotion:'reduce'})
 try{
  const page=await context.newPage(),errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.goto(base)
  const install=script=>page.evaluate(async script=>{
   const reg=await navigator.serviceWorker.register(script)
   const worker=reg.installing
   if(worker)await new Promise((ok,fail)=>{
    const check=()=>{
     if(worker.state==='activated')ok()
     if(worker.state==='redundant')fail(Error('Failed to cache the release'))
    }
    worker.addEventListener('statechange',check)
    check()
   })
  },script)
  await install('/sw.js')
  await page.waitForFunction(()=>!!navigator.serviceWorker.controller)
  // Test a new revision with identical assets and one missing cached stylesheet.
  await page.evaluate(async()=>{
   const name=(await caches.keys()).find(k=>k.startsWith('micromotion-shell-'))
   if(!await (await caches.open(name)).delete('/home.css'))throw Error('Missing home stylesheet')
  })
  requests.length=0
  await install('/sw.js?revision=2')
  assert(requests.includes('/home.css')&&requests.includes('/api/tracks')&&requests.includes('/app.js'))
  assert(!requests.includes('/mujoco.wasm'),'An unchanged verified WASM asset should be reused')
  await context.setOffline(true)
  assert(await page.evaluate(async()=> (await (await fetch('/mujoco.wasm')).arrayBuffer()).byteLength>1000000))
  console.log('Offline upgrade, cache miss and verified reuse passed.')
  page.on('request',r=>{if(new URL(r.url()).pathname==='/api/session')errors.push('Session requested while offline')})
  assert((await page.reload()).fromServiceWorker())
  await page.click('#nextFig')
  assert.equal(await page.locator('#figLink').getAttribute('href'),'/investigations/helix')
  await page.click('#figLink')
  await page.waitForURL('**/investigations/helix')
  assert.match(await page.title(),/Magnetic propulsion/)
  await page.goto(base)
  await page.click('.front-cta .btn')
  await page.waitForURL('**/workspace')
  await page.click('#nextStudy')
  assert.equal(await page.locator('#studyPosition').textContent(),'02 / 08')
  assert((await page.reload()).fromServiceWorker())
  assert.equal(await page.title(),'Workspace · MicroMotion')
  await page.goto(base+'/research/library?record=10.1007%2Fs11071-025-12175-z')
  await page.click('.s2-map')
  await page.waitForSelector('#rgScene g[data-id="3"]')
  assert.equal(await page.inputValue('#rgMode'),'citations')
  console.log('Offline citation map passed.')
  await page.goto(base+'/research/library?tab=ready')
  await page.locator('#rlRows button').filter({hasText:'Soft microchannel'}).click()
  await page.locator('#rlDetail .rl-go').click()
  await page.waitForSelector('#pxChart svg')
  assert.match(await page.locator('#pxTitle').textContent(),/Mean squared displacement/)
  await page.goto(base+'/robots/designs')
  await page.locator('#rxExamples a').first().click()
  await page.waitForSelector('#rxCompare')
  assert.equal(await page.locator('#rxMaterial').inputValue(),'Brass')
  await page.click('#rxSave')
  await page.selectOption('#rxDest','new')
  await page.fill('#rxProjectName','Offline check')
  await page.click('#rxSaveForm button[type=submit]')
  await page.click('#rxStatus a[href^="/projects"]')
  await page.waitForSelector('#pj-pins a')
  await page.getByText('Project designs',{exact:true}).click()
  await page.locator('#rxShelf a').first().click()
  await page.waitForSelector('#rxCompare')
  assert.equal(await page.locator('#rxMaterial').inputValue(),'Brass')
  await page.click('#rxInverse')
  await page.waitForSelector('#ivRows button')
  await page.click('#ivOpen')
  await page.waitForSelector('#rxCompare')
  assert.deepEqual(errors,[])
  console.log('Offline homepage, study, project designs and workspace passed.')
 }finally{
  await context.close()
  server.close()
  server.closeAllConnections()
 }
}
