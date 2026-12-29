import assert from 'node:assert/strict'
import fs from 'node:fs'
import {createHash} from 'node:crypto'
import {Readable} from 'node:stream'
import {defaults,solve} from '../model.js'
import api,{dispatch} from '../dist/preview/api/[name].js'
import worker from '../dist/server/index.js'
import docs from '../site/pages.mjs'
const base='https://lab.invalid'
const get=async p=>worker.fetch(new Request(base+p),{})
const read=path=>fs.readFileSync('dist/preview/'+path)
const config=JSON.parse(read('vercel.json'))
assert(config.rewrites.some(r=>r.source==='/sync'&&r.destination==='/pages/sync.html'),'Missing sync route')
const files=JSON.parse(read('web/sw.js').toString().match(/const integrity=(.*?);/)[1])
for(const [path,digest] of Object.entries(files)){
 const body=path.startsWith('/api/')?Buffer.from(await (await dispatch(new Request(base+path))).arrayBuffer()):read('web'+(path==='/'?'/index.html':path))
 assert.equal('sha256-'+createHash('sha256').update(body).digest('base64'),digest,path)
}
for(const {source,destination} of config.rewrites){
 const response=await get(source)
 assert.equal(response.status,200)
 assert.deepEqual(read('web'+destination),Buffer.from(await response.arrayBuffer()),source)
}
for(const path of Object.keys(docs))assert(path==='/'||config.rewrites.some(r=>r.source===path),path)
const headers={'oai-authenticated-user-id':'fake-user','content-type':'application/json','x-motion':'1'}
const call=(path,opts={})=>dispatch(new Request(base+'/api/'+path,{headers,...opts}))
for(const path of ['records','records/example','optical-projects'])assert.equal((await call(path)).status,401)
assert.deepEqual(await (await call('session')).json(),{signedIn:false,localOnly:true})
assert.equal((await call('solve')).status,405)
assert.equal((await call('solve',{method:'POST',headers:{},body:'{}'})).status,403)
assert.equal((await call('solve',{method:'POST',body:'0'.repeat(1300001)})).status,413)
const req=Object.assign(Readable.from([Buffer.from(JSON.stringify(defaults))]),{method:'POST',url:'/api/solve',headers})
let status,data
await api(req,{writeHead:s=>status=s,end:b=>data=JSON.parse(b.toString())})
assert.equal(status,200)
assert.deepEqual(data,JSON.parse(JSON.stringify(solve(defaults))))
console.log('Passed',Object.keys(files).length,'cache integrity checks,',config.rewrites.length,'route comparisons, isolated guest identity, API request limits and solver parity.')
