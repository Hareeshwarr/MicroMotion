import assert from 'node:assert/strict'
import {Script} from 'node:vm'
import fs from 'node:fs'
import site from './dist/server/index.js'
import {stats} from './src/report.js'
const fetchPage=async(path,init)=>site.fetch(new Request('https://micromotion.invalid'+path,init),{})
const text=async path=>{const r=await fetchPage(path);assert.equal(r.status,200,path);return r.text()}
const list=JSON.parse(await text('/instruments/index.json'))
assert.equal(list.length,21)
const sw=await text('/sw.js'),assets=JSON.parse(sw.match(/files=(\[.*?\])/)[1])
assert(!assets.some(p=>p.includes('session')||p.includes('records')))
for(const file of assets)await text(file)
for(const file of ['/bridge.js','/sw.js','/physics.js','/lab.js'])new Script(await text(file))
for(const [name] of list){
 const route='/instruments/'+name+'.html'
 assert(assets.includes(route))
 const doc=await text(route)
 const js=[...doc.matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/g)]
 assert.equal(js.length,2,name)
 assert(doc.includes('src="/bridge.js" data-instrument="'+name+'"'),name)
 for(const [,attrs,code] of js){
  const src=attrs.match(/src="([^"]+)"/)?.[1]
  assert(!code&&assets.includes(src),name)
  const body=await text(src)
  if(!attrs.includes('type="module"'))new Script(body,{filename:src})
  if(src==='/instruments/'+name+'.js')assert(body.includes('window.restore')&&body.includes('window.snapshot'),name)
 }
 assert(!/interview preparation|generated for interview/i.test(doc))
}
assert.equal((await fetchPage('/tools/')).status,308)
assert.equal((await fetchPage('/favicon.ico')).status,200)
assert(!(await text('/app.js')).includes('10.1146/annurev.fluid.40.111406.102134'))
const offline=await import('data:text/javascript;base64,'+Buffer.from(await text('/offline.js')).toString('base64'))
const d={rho:.8,frames:13,drift:0,sigma:2}
const server=await (await fetchPage('/api/study',{method:'POST',headers:{'X-Motion':'1','Content-type':'application/json'},body:JSON.stringify(d)})).json()
assert.deepEqual(offline.compute('study',d),server)
assert(stats([1,2,3,4,99]).includes('1 outside'))
console.log(list.length+' instrument scripts, '+assets.length+' cached URLs, offline study equivalence, trial statistics and routing passed.')
import vm from 'node:vm'
import {validateMatrix} from './station/pass12/runbook.mjs'
import {generateSchedule} from './station/pass12/actuator.mjs'
import {listTracks,trackForOverlay} from './station/pass12/figshare-tracks.mjs'
import {parseLabCommand} from './station/pass8/cmdk-parser.mjs'
import {compareTrajectories} from './station/pass6/sim-overlay.mjs'
import {encodeShareLink,decodeShareLink} from './public/vault.js'
const reference=JSON.parse(fs.readFileSync('station/reference.json'))
assert.equal(reference.rows.length,111)
assert.equal(reference.sandbox.summary.r2Clean.toFixed(4),'0.9975')
assert.equal(new Set(Object.values(reference.sandbox.results).map(x=>x.r2)).size,9)
assert.equal(validateMatrix().rows,31)
assert(validateMatrix().ok)
const schedule=generateSchedule({peakPressure:55,safetyCapKPa:20})
assert(schedule.config.clamped)
assert(Math.max(...schedule.chambers.flatMap(ch=>Array.from(ch)))<=schedule.config.safetyCapKPa)
assert.equal(listTracks().length,8)
for(const track of listTracks()){
 const trace=trackForOverlay(track.id,{axis:'x'}).data
 assert.equal(compareTrajectories(trace,trace).rmse,0)
}
const command=parseLabCommand('show me a 5 micron helical swimmer in a colon at pH 2')
assert(command.warnings.length>=2)
assert((await decodeShareLink(await encodeShareLink(command.config))).verified)
const ctx={URL};vm.runInNewContext(sw,ctx)
for(const url of ['/api/records','/api/session','/api/records/secret','/signin-with-chatgpt','/signout-with-chatgpt','https://elsewhere.example/'])assert.equal(ctx.MicroMotionSW.routeStrategy({url,mode:'navigate'},'https://test.invalid'),'passthrough')
for(const url of assets)assert.equal(ctx.MicroMotionSW.routeStrategy({url},'https://test.invalid'),'cache-first')
const paths=['/','/simulator','/sweep','/design','/datasets','/compare','/motion','/experiments','/papers','/tools','/notebook',...list.map(x=>'/tools/'+x[0])]
for(const path of paths){
 const res=await fetchPage(path),html=await res.text()
 assert(res.headers.has('Content-Security-Policy-Report-Only'))
 assert.match(res.headers.get('Content-Security-Policy'),/script-src 'self'/)
 assert.match(res.headers.get('Content-Security-Policy'),/script-src-attr 'none'/)
 assert(html.includes('name="description"')&&html.includes('property="og:title"')&&html.includes('hareeshwarr.chatgpt.site'+path+'"'),path)
}
console.log('Verified route metadata, PWA privacy, all 8 overlay tracks, pressure limits, 31 failure rows, command warnings and 9 regression scenarios.')
