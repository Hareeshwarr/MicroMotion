import {createHash} from 'node:crypto'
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
for(const path of [...assets,'/mujoco.txt','/rapier.txt','/three.txt','/lucide.txt','/inter.txt','/geist.txt']){
 if(path==="/index.html")continue
 const r=await get(path)
 assert.equal(r.status,200)
 const out=join(output,path==='/'?'index.html':path)
 fs.mkdirSync(dirname(out),{recursive:true})
 if(path==='/app.js'){
  const app=await r.text()
  fs.writeFileSync(out,`const originFetch=globalThis.fetch.bind(globalThis)
globalThis.fetch=async function(input,options){
 const {origin,pathname:path}=new URL(input instanceof Request?input.url:input,location.href)
 if(origin!==location.origin)return originFetch(input,options)
 if(path==='/api/papers')return Response.json({error:'Use the hosted site for live search. Bundled papers are available offline.'},{status:503})
 if(['/api/study','/api/solve','/api/design','/api/sweep'].includes(path))return Response.json((await import('/offline.js')).compute(path.slice(5),JSON.parse(options.body)))
 return originFetch(input,options)
}
`+app)
 }else fs.writeFileSync(out,Buffer.from(await r.arrayBuffer()))
}
// Recalculate the integrity list after the standalone compute adapter is added.
const integrity={}
for(const path of assets){
 const out=join(output,path==='/'?'/index.html':path)
 integrity[path]='sha256-'+createHash('sha256').update(fs.readFileSync(out)).digest('base64')
}
const manifest=JSON.stringify(integrity)
const version=createHash('sha256').update(sw+manifest).digest('hex').slice(0,16)
const standalone=sw.replace(/const integrity=\{.*?\};/,'const integrity='+manifest+';')
 .replace(/var SW_VERSION = "[^"]+";/,'var SW_VERSION = "local-'+version+'";')
assert(standalone.includes('const integrity='+manifest+';'),'Rebuild the site before packaging offline files.')
fs.writeFileSync(join(output,'sw.js'),standalone)
fs.copyFileSync('WALKTHROUGH.md',join(output,'WALKTHROUGH.md'))
fs.copyFileSync('offline.py',join(output,'Start.py'))
fs.writeFileSync(join(output,'START-HERE.txt'),'MicroMotion · Offline edition\n\nExtract the entire folder. Run python Start.py with Python 3 installed. Open http://127.0.0.1:8765 if your browser does not open automatically. Only the local computer can connect. Keep the terminal open. Ctrl+C stops it.\n\nAll models, the worker, libraries, samples and saved guest trials work locally. Internet access is required to open external papers or retrieve fresh metadata. Sign-in and cloud records are available only on the hosted site. Export guest records before clearing local browser storage.\n')
