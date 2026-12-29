import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {mkdtempSync,readFileSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import vm from 'node:vm'
import site from './dist/server/index.js'

const origin='https://test.invalid'
const get=async path=>{
 const response=await site.fetch(new Request(origin+path),{})
 assert.equal(response.status,200,path)
 return Buffer.from(await response.arrayBuffer())
}
const hash=data=>'sha256-'+createHash('sha256').update(data).digest('base64')
const script=(await get('/sw.js')).toString()
const paths=JSON.parse(script.match(/files=(\[.*?\])/)[1])
const hashes=new Map()
for(const path of paths)hashes.set(path,hash(await get(path)))
assert.equal(hashes.size,paths.length)
assert.deepEqual(paths.filter(path=>path.startsWith('/api/')).sort(),['/api/library','/api/tracks'])

// Exercise the worker lifecycle without issuing any network requests. Cache.addAll
// emulates browser subresource integrity and atomic per-batch writes.
async function install(source,expected,failure){
 const entries=new Map([['micromotion-shell-previous',new Set(['/'])],['other-app',new Set()]])
 const calls=[],listeners={}
 class ServiceWorkerGlobalScope {}
 const self=Object.assign(new ServiceWorkerGlobalScope(),{
  location:{origin},addEventListener:(k,f)=>listeners[k]=f,
  skipWaiting:async()=>calls.push('skipWaiting'),clients:{claim:async()=>calls.push('claim')}
 })
 const caches={
  keys:async()=>[...entries.keys()],
  delete:async k=>entries.delete(k),
  open:async k=>{
   if(!entries.has(k))entries.set(k,new Set())
   const cache=entries.get(k)
   return {
    async addAll(batch){
     const keys=batch.map(req=>{
      const url=new URL(req.url)
      assert.equal(url.origin,origin)
      assert.equal(req.credentials,'omit')
      assert.equal(req.cache,'reload')
      const path=url.pathname
      assert(expected.has(path),path)
      if(failure==='quota'&&cache.size>10)throw Error('quota')
      const digest=failure==='stale'&&path==='/optics-pair.js'?hash('stale'):expected.get(path)
      assert.equal(req.integrity,digest,'integrity '+path)
      return path
     })
     for(const key of keys)cache.add(key)
    },
    match:async key=>cache.has(key)?key:null
   }
  }
 }
 class LocalRequest extends Request {constructor(url,options){super(new URL(url,origin),options)}}
 vm.runInNewContext(source,{URL,ServiceWorkerGlobalScope,self,caches,Request:LocalRequest})
 async function event(type){
  let pending
  listeners[type]({waitUntil:task=>{pending=task}})
  await pending
 }
 if(failure){
  await assert.rejects(event('install'),failure==='quota'?/quota/:/integrity/)
  assert.deepEqual([...entries.keys()],['micromotion-shell-previous','other-app'])
  assert.deepEqual(calls,[])
  return
 }
 await event('install')
 assert(entries.has('micromotion-shell-previous'))
 await event('activate')
 assert(!entries.has('micromotion-shell-previous'))
 assert(entries.has('other-app'))
 assert.equal(entries.size,2)
 assert.deepEqual(calls,['skipWaiting','claim'])
 const cache=[...entries].find(([k])=>k.startsWith('micromotion-shell-'))[1]
 assert.deepEqual(cache,new Set(paths))
 for(const [url,key] of [['/optics/pair/?a=1','/pages/optics/pair.html'],['/tools/Live','/studio.html'],['/favicon.ico','/brand.svg'],['/api/session',undefined],['/api/records',undefined]]){
  let response
  listeners.fetch({request:{url:origin+url,mode:'navigate'},respondWith:value=>{response=value}})
  assert.equal(await response,key)
 }
}
await install(script,hashes,'stale')
await install(script,hashes,'quota')
await install(script,hashes)
const dir=mkdtempSync(join(tmpdir(),'mm-cache-'))
try{
 execFileSync(process.execPath,['offline-build.mjs',dir])
 const packaged=new Map(paths.map(path=>[path,hash(readFileSync(join(dir,path==='/'?'index.html':path)))]))
 assert.notEqual(packaged.get('/app.js'),hashes.get('/app.js'))
 await install(readFileSync(join(dir,'sw.js'),'utf8'),packaged)
 // Send HTTP through in-memory streams. Never open a listening socket.
 execFileSync('python3',['-B','-c',`
from Start import Local
from io import BytesIO
import json
from pathlib import Path
class Socket:
 def __init__(self, request):
  self.request = BytesIO(request)
  self.output = BytesIO()
 def makefile(self, *args): return self.request
 def sendall(self, chunk): self.output.write(chunk)
Local.log_message=lambda *args: None
def request(path, status, mime, method='GET'):
 conn=Socket((method+' '+path+' HTTP/1.0\\r\\nHost: localhost\\r\\n\\r\\n').encode())
 Local(conn, ('127.0.0.1',8765), None)
 header,body=conn.output.getvalue().split(b'\\r\\n\\r\\n',1)
 assert header.split()[1]==str(status).encode(), (path,header)
 assert b'content-type: '+mime.encode() in header.lower(), (path,header)
 return body
assert request('/',200,'text/html')==Path('index.html').read_bytes()
assert request('/optics/audit/?test=1',200,'text/html')==Path('pages/optics/audit.html').read_bytes()
assert request('/tools/Workbench',200,'text/html')==Path('studio.html').read_bytes()
assert request('/mujoco.wasm',200,'application/wasm')[:4]==bytes([0,97,115,109])
assert not request('/optics/review',200,'text/html','HEAD')
assert len(json.loads(request('/api/tracks',200,'application/json')))>0
assert json.loads(request('/api/session',200,'application/json'))==dict(offline=True,signedIn=False)
for path in ['/api/world?topic=capsule','/api/capsule-sources','/api/optical-projects','/api/records']:
 assert json.loads(request(path,503,'application/json'))['offline']
assert json.loads(request('/api/optical-projects',503,'application/json','POST'))['offline']
`],{cwd:dir})
}finally{rmSync(dir,{recursive:true,force:true})}
console.log(paths.length+' hosted + standalone assets verified. Stale release and quota rollback, activation, routing and local launcher checks passed.')
