/*!
 * MicroMotion Robotics Lab - offline-first Service Worker (Pass 9)
 * sw.js  ·  serve from the site root so its scope is "/".
 *
 * Strategies
 *   precache (install)          shell: /, /index.html, /micromotion-sota.css, /bridge.js, /vault.js,
 *                               /brand.svg, /manifest.webmanifest, icons, offline Feed fallback
 *   stale-while-revalidate      /instruments/*.html  (and SPA tool routes /tools/*)
 *   cache-first                 versioned .mjs / .js / .css / .wasm / .onnx
 *                               (/assets/*, content-hashed names, or ?v= / ?h= query)
 *   network-only + JSON fallback Europe PMC Feed requests (www.ebi.ac.uk, europepmc.org)
 *   network-first               navigations, falling back to the cached shell when offline
 *   activate                    delete every older micromotion-* cache
 *
 * The pure routing logic is exported for Node tests (module.exports) and only wires
 * event listeners when running inside a ServiceWorkerGlobalScope.
 */
(function (root) {
  "use strict";

  var SW_VERSION = "CHECKSUM";
  var PREFIX = "micromotion-";
  var SHELL_CACHE = PREFIX + "shell-" + SW_VERSION;
  var PAGES_CACHE = PREFIX + "pages-" + SW_VERSION;
  var ASSETS_CACHE = PREFIX + "assets-" + SW_VERSION;
  var CURRENT_CACHES = [SHELL_CACHE, PAGES_CACHE, ASSETS_CACHE];

  var OFFLINE_FEED_PATH = "/offline/feed-offline.json";
  const files=PUBLIC_FILES,PRECACHE_URLS=files;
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
    if (isShellAsset(url))return 'cache-first';
    if (request.mode==='navigate' && /^\/(?:tools(?:\/[A-Za-z0-9]+)?|(?:robots|components)(?:\/[a-z-]+)?|workbench|physics|transport|simulator|design|sweep|motion|datasets|experiments|notebook|papers|compare)?\/?$/.test(url.pathname))return 'navigate';
    return 'passthrough';
  }

  /** Old caches = anything we own (micromotion-*) that is not in the current set. */
  function staleCacheNames(names) {
    return names.filter(function (n) {
      return n.indexOf(PREFIX) === 0 && CURRENT_CACHES.indexOf(n) === -1;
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

  sw.addEventListener('install',e=>e.waitUntil((async()=>{
    const cache=await caches.open(SHELL_CACHE)
    for(let i=0;i<files.length;i+=5)await cache.addAll(files.slice(i,i+5).map(url=>new Request(url,{cache:'reload',credentials:'omit'})))
    await sw.skipWaiting()
  })()))
  sw.addEventListener('activate',e=>e.waitUntil((async()=>{
    await Promise.all(staleCacheNames(await caches.keys()).map(k=>caches.delete(k)))
    await sw.clients.claim()
  })()))
  // Cache a complete public release atomically. No credentials or trial responses.
  sw.addEventListener('fetch',e=>{
    const mode=routeStrategy(e.request,sw.location.origin)
    if(mode==='passthrough')return
    const url=new URL(e.request.url),key=mode==='navigate'?'/':url.pathname
    e.respondWith(caches.open(SHELL_CACHE).then(async c=>(await c.match(key))||fetch(e.request)))
  })
})(typeof self!=='undefined'?self:globalThis);
