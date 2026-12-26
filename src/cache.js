// Bundle only public reference data and tools. No user-owned or authenticated API responses.
const version='micromotion-public-CHECKSUM',files=PUBLIC_FILES
const known=new Set(files)
self.addEventListener('install',event=>event.waitUntil((async()=>{
 const cache=await caches.open(version)
 for(let j=0;j<files.length;j+=5)await cache.addAll(files.slice(j,j+5).map(x=>new Request(x,{cache:'reload',credentials:'omit'})))
 await self.skipWaiting()
})()))
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 for(const key of await caches.keys())if(key.startsWith('micromotion-public-')&&key!==version)await caches.delete(key)
 await clients.claim()
})()))
self.addEventListener('fetch',event=>{
 const r=event.request,u=new URL(r.url)
 if(u.origin!==self.location.origin||r.method!=='GET')return
 const key=known.has(u.pathname)?u.pathname:r.mode==='navigate'&&/^\/(?:tools(?:\/[A-Za-z0-9]+)?|simulator|design|sweep|motion|datasets|experiments|notebook|papers|compare)?\/?$/.test(u.pathname)?'/':null
 if(!key)return
 event.respondWith(caches.open(version).then(async cache=>(await cache.match(key))||fetch(r)))
})
