// Defensive verification against the built worker and temporary test fixtures only.
import assert from 'node:assert/strict'
import docs from './site/pages.mjs'
import worker from './dist/server/index.js'
import {readObject,requestIsJSON} from './src/http-controls.js'
const origin='https://control.test'
for(const [path,html] of Object.entries({...docs,'/layout-check.html':null})){
 const res=await worker.fetch(new Request(origin+path),{})
 const policy=res.headers.get('Content-Security-Policy')
 assert.match(policy,/script-src 'self'/,path)
 assert.match(policy,/object-src 'none'/)
 assert.match(policy,/base-uri 'none'/)
 assert(!policy.includes('unsafe-inline'))
 assert.equal(res.headers.get('Referrer-Policy'),'no-referrer')
 assert.equal(res.headers.get('X-Content-Type-Options'),'nosniff')
 assert.match(res.headers.get('Permissions-Policy'),/microphone=\(\)/)
 const page=await res.text()
 if(html)assert.equal(page,html)
 assert(!/<script(?![^>]*src=)[^>]*>[^<]+/.test(page)&&!/<[^<>]*\son\w+=/i.test(page),path)
}
for(const path of ['/api/session','/api/records','/api/optical-projects']){
 const res=await worker.fetch(new Request(origin+path),{})
 assert.equal(res.status,path==='/api/session'?200:401)
 assert.equal(res.headers.get('Cache-Control'),'no-store')
 assert.equal(res.headers.get('X-Content-Type-Options'),'nosniff')
}
const headers={'X-Motion':'1','Content-Type':'application/json; charset=utf-8'}
const body=JSON.stringify({notes:'Paired reading · 0.2 µm'})
const bytes=new TextEncoder().encode(body)
const req=()=>new Request(origin,{method:'POST',headers,body})
assert(requestIsJSON(req()))
assert.deepEqual(await readObject(req(),bytes.length),JSON.parse(body))
await assert.rejects(readObject(req(),bytes.length-1),e=>e.status===413)
let index=0
const stream=new ReadableStream({pull(c){if(index<bytes.length)c.enqueue(bytes.slice(index,++index));else c.close()}})
const chunked=new Request(origin,{method:'POST',headers,body:stream,duplex:'half'})
assert.deepEqual(await readObject(chunked,bytes.length),JSON.parse(body))
console.log('Document policy compatibility, anonymous session boundaries, no-store responses and UTF-8 input limits passed.')
