import worker from './dist/server/index.js'
import fs from 'node:fs'
import {join,dirname} from 'node:path'
import assert from 'node:assert/strict'
const output=process.argv[2]||'outputs/offline'
const get=path=>worker.fetch(new Request('https://lab.invalid'+path),{})
const sw=await (await get('/sw.js')).text()
const assets=JSON.parse(sw.match(/files=(\[.*?\])/)[1])
fs.mkdirSync(join(output,'instruments'),{recursive:true})
fs.mkdirSync(join(output,'api'),{recursive:true})
for(const path of [...assets,'/sw.js','/mujoco.txt','/rapier.txt','/three.txt','/lucide.txt','/inter.txt','/geist.txt']){
 if(path==="/index.html")continue
 const r=await get(path)
 assert.equal(r.status,200)
 const out=join(output,path==='/'?'index.html':path)
 fs.mkdirSync(dirname(out),{recursive:true})
 if(path==='/app.js'){
  const app=await r.text()
  fs.writeFileSync(out,`const originFetch=globalThis.fetch.bind(globalThis)
globalThis.fetch=async function(input,options){
 const path=new URL(input instanceof Request?input.url:input,location.href).pathname
 if(path==='/api/session')return Response.json({signedIn:false,offline:true})
 if(path==='/api/papers')return Response.json({error:'Use the hosted site for live search. Bundled papers are available offline.'},{status:503})
 if(['/api/study','/api/solve','/api/design','/api/sweep'].includes(path))return Response.json((await import('/offline.js')).compute(path.slice(5),JSON.parse(options.body)))
 return originFetch(input,options)
}
`+app)
 }else if(path==='/index.html'||path==='/'){
  const doc=await r.text();fs.writeFileSync(out,doc.replace('</head>','<style>#account .enter{display:none}#network{display:none}</style></head>'))
 }else fs.writeFileSync(out,Buffer.from(await r.arrayBuffer()))
}
fs.copyFileSync('WALKTHROUGH.md',join(output,'WALKTHROUGH.md'))
fs.copyFileSync('offline.py',join(output,'Start.py'))
fs.writeFileSync(join(output,'START-HERE.txt'),'MicroMotion · Offline edition\n\nExtract the entire folder. Run python Start.py with Python 3 installed. Open http://127.0.0.1:8765 if your browser does not open automatically. Only the local computer can connect. Keep the terminal open. Ctrl+C stops it.\n\nAll models, the worker, libraries, samples and saved guest trials work locally. Internet access is required to open external papers or retrieve fresh metadata. Sign-in and cloud records are available only on the hosted site. Export guest records before clearing local browser storage.\n')
