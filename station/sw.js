// Full lab cache. Registration is opt-in on My lab.
(function (root) {
  "use strict";

  var SW_VERSION = "CHECKSUM";
  var PREFIX = "micromotion-";
  var SHELL_CACHE = PREFIX + "shell-" + SW_VERSION;
  var PAGES_CACHE = PREFIX + "pages-" + SW_VERSION;
  var ASSETS_CACHE = PREFIX + "assets-" + SW_VERSION;
  var CURRENT_CACHES = [SHELL_CACHE, PAGES_CACHE, ASSETS_CACHE];

  var OFFLINE_FEED_PATH = "/offline/feed-offline.json";
  const pages=PAGE_PATHS;
  const files=PUBLIC_FILES,PRECACHE_URLS=files;
  const integrity=PUBLIC_INTEGRITY;
  var FEED_HOSTS = ["www.ebi.ac.uk", "ebi.ac.uk", "europepmc.org", "www.europepmc.org"];
  var VERSIONED_EXT = /\.(mjs|js|css|wasm|onnx)$/i;
  var HASHED_NAME = /[.-][0-9a-f]{8,}\.(mjs|js|css|wasm|onnx)$/i;

  var OFFLINE_FEED_FALLBACK = {
    offline: true,
    source: "Europe PMC",
    hitCount: 0,
    nextCursorMark: null,
    resultList: { result: [] },
    message: "Refresh unavailable while offline. Previously loaded records are kept."
  };

  function isEuropePmcFeed(url) {
    if (FEED_HOSTS.indexOf(url.hostname.toLowerCase()) === -1) return false;
    if (url.hostname.toLowerCase().indexOf("europepmc") !== -1) return true;
    return url.pathname.indexOf("/europepmc/") !== -1;
  }

  function isInstrumentDoc(url) {
    return /^\/instruments\/[^/]+\.html$/.test(url.pathname);
  }

  function isToolRoute(url) {
    return url.pathname === "/tools" || /^\/tools\/[A-Za-z]+\/?$/.test(url.pathname);
  }

  function isVersionedAsset(url) {
    if (!VERSIONED_EXT.test(url.pathname)) return false;
    if (url.pathname.indexOf("/assets/") === 0) return true;
    if (HASHED_NAME.test(url.pathname)) return true;
    return url.searchParams.has("v") || url.searchParams.has("h") || url.searchParams.has("hash");
  }

  function isShellAsset(url) {
    return PRECACHE_URLS.indexOf(url.pathname) !== -1;
  }

  /** Decide the caching strategy for a request. Pure function (testable in Node). */
  function routeStrategy(request, origin) {
    var url = new URL(request.url, origin);
    var method = (request.method || "GET").toUpperCase();
    if (method !== "GET") return "passthrough";
    if (url.origin !== origin || url.pathname==='/sw.js') return 'passthrough';
    if (url.pathname==='/favicon.ico'||isShellAsset(url))return 'cache-first';
    if(request.mode==='navigate'&&!url.pathname.includes('.')&&!/^\/(api\/|signin-with-chatgpt|signout-with-chatgpt)/.test(url.pathname))return 'navigate';
    return 'passthrough';
  }

  /** Limit cleanup to prior shell generations. Leave other device stores alone. */
  function staleCacheNames(names) {
    return names.filter(function (n) {
      return /^micromotion-(shell|pages|assets)-/.test(n) && CURRENT_CACHES.indexOf(n) === -1;
    });
  }

  function offlineFeedResponse() {
    return new Response(JSON.stringify(OFFLINE_FEED_FALLBACK), {
      status: 200,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": "no-store",
        "X-MicroMotion-Offline": "1"
      }
    });
  }

  var api = {
    SW_VERSION: SW_VERSION,
    SHELL_CACHE: SHELL_CACHE,
    PAGES_CACHE: PAGES_CACHE,
    ASSETS_CACHE: ASSETS_CACHE,
    CURRENT_CACHES: CURRENT_CACHES,
    PRECACHE_URLS: PRECACHE_URLS,
    OFFLINE_FEED_PATH: OFFLINE_FEED_PATH,
    OFFLINE_FEED_FALLBACK: OFFLINE_FEED_FALLBACK,
    routeStrategy: routeStrategy,
    staleCacheNames: staleCacheNames,
    isVersionedAsset: isVersionedAsset,
    isEuropePmcFeed: isEuropePmcFeed
  };

  var inServiceWorker = typeof ServiceWorkerGlobalScope !== "undefined" &&
    root instanceof ServiceWorkerGlobalScope;

  if (!inServiceWorker) {
    if (typeof module !== "undefined" && module.exports) module.exports = api;
    root.MicroMotionSW = api;
    return;
  }

  var sw = root;

  // Revalidate public assets against the *new* release. Never trust a prior
  // manifest, the filename alone, or an opaque response. The app entry point
  // is always downloaded to detect changed site-wide worker security headers.
  const staticTypes={
    js:['application/javascript','text/javascript'],
    mjs:['application/javascript','text/javascript'],
    css:['text/css'], wasm:['application/wasm'], woff2:['font/woff2'],
    webp:['image/webp'], png:['image/png']
  }
  const policies=['content-security-policy','permissions-policy','referrer-policy',
    'cross-origin-embedder-policy','cross-origin-resource-policy','x-content-type-options']
  function requestFor(path){
    return new Request(path,{cache:'reload',credentials:'omit',integrity:integrity[path]})
  }
  async function verifiedCopy(previous,anchor,path){
    const type=path.split('.').pop()
    if(!Object.hasOwn(staticTypes,type)||path.startsWith('/api/'))return null
    try {
      const r=await previous.match(path)
      if(!r||r.status!==200||r.redirected||r.url!==new URL(path,sw.location.origin).href)return null
      const mime=(r.headers.get('content-type')||'').split(';')[0].trim().toLowerCase()
      if(!staticTypes[type].includes(mime))return null
      if(policies.some(h=>r.headers.get(h)!==anchor.headers.get(h)))return null
      const digest=await sw.crypto.subtle.digest('SHA-256',await r.clone().arrayBuffer())
      if('sha256-'+sw.btoa(String.fromCharCode(...new Uint8Array(digest)))===integrity[path])return r
    } catch {
      // A cache read failure is a miss. Request a fresh SRI-checked response.
    }
    return null
  }

  sw.addEventListener('install',e=>e.waitUntil((async()=>{
    const cache=await caches.open(SHELL_CACHE)
    try {
      const prior=sw.crypto?.subtle&&(await caches.keys()).reverse()
        .find(k=>k!==SHELL_CACHE&&k.startsWith(PREFIX+'shell-'))
      let previous,anchor
      if(prior&&files.includes('/app.js')){
        previous=await caches.open(prior)
        await cache.addAll([requestFor('/app.js')])
        anchor=await cache.match('/app.js')
      }
      const pending=anchor?files.filter(path=>path!=='/app.js'):files
      // Keep checked bodies in bounded batches and leave the active generation
      // intact until every copied or freshly fetched file has been persisted.
      for(let i=0;i<pending.length;i+=5){
        const batch=pending.slice(i,i+5)
        const missing=[]
        for(const path of batch){
          const response=anchor&&await verifiedCopy(previous,anchor,path)
          if(response)await cache.put(requestFor(path),response)
          else missing.push(requestFor(path))
        }
        if(missing.length)await cache.addAll(missing)
      }
      await sw.skipWaiting()
    } catch (error) {
      await caches.delete(SHELL_CACHE)
      throw error
    }
  })()))
  sw.addEventListener('activate',e=>e.waitUntil((async()=>{
    await Promise.all(staleCacheNames(await caches.keys()).map(k=>caches.delete(k)))
    await sw.clients.claim()
  })()))
  // Cache a complete public release atomically. No credentials or trial responses.
  sw.addEventListener('fetch',e=>{
    const mode=routeStrategy(e.request,sw.location.origin)
    if(mode==='passthrough')return
    const url=new URL(e.request.url),key=url.pathname==='/favicon.ico'?'/brand.svg':mode==='navigate'?(pages[url.pathname.replace(/\/+$/,'')||'/']||'/studio.html'):url.pathname
    e.respondWith(caches.open(SHELL_CACHE).then(async c=>(await c.match(key))||fetch(e.request)))
  })
})(typeof self!=='undefined'?self:globalThis);
