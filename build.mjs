import {instrumentPage} from './instrument-build.mjs'
import documents,{studioNav,searchIndex} from './site/pages.mjs'
import fs from 'node:fs'
import {createHash} from 'node:crypto'
import {build} from 'esbuild'
const portable=process.env.MM_HOST==='portable'
const define={__MM_PORTABLE__:String(portable)}
const read=f=>fs.readFileSync(f,'utf8')
fs.mkdirSync('dist/server',{recursive:true});fs.mkdirSync('dist/.openai',{recursive:true});
if(!portable)fs.copyFileSync('.openai/hosting.json','dist/.openai/hosting.json')
fs.cpSync('drizzle','dist/drizzle',{recursive:true})
const routes={}
async function compile(target,file,extra={}){
 const r=await build({entryPoints:[file],bundle:true,format:'esm',define,target:'es2022',minify:true,write:false,...extra})
 routes[target]=[r.outputFiles[0].text,'text/javascript;charset=utf-8']
}
const browser=await build({entryPoints:['src/app.js'],bundle:true,splitting:true,format:'esm',define,target:'es2022',minify:true,write:false,outdir:'dist/browser',entryNames:'[name]',chunkNames:'chunks/[name]-[hash]',loader:{'.csv':'text'},external:['/offline.js','/assembly.js']})
for(const f of browser.outputFiles)routes['/'+f.path.split('/dist/browser/')[1]]=[f.text,'text/javascript;charset=utf-8']
if(portable){
 const url=process.env.MM_SUPABASE_URL, key=process.env.MM_PUBLISHABLE_KEY
 if((url||key)&&(!/^https:\/\/[a-z0-9]{20}\.supabase\.co$/.test(url)||!/^sb_publishable_[a-zA-Z0-9_-]{14,120}$/.test(key)))throw Error('Check public Supabase settings')
 await compile('/sync.js','hosting/client/main.js',{define:{...define,__MM_CLOUD_DEFAULTS__:JSON.stringify(url?{url,key}:null)}})
}
await compile('/design-shelf.js','src/design-shelf.js')
await compile('/inverse.js','src/inverse.js')
await compile('/inverse-worker.js','src/inverse-worker.js')
await compile('/explorer.js','src/explorer.js')
await compile('/atlas-mj.js','src/atlas-mj.js',{external:['/mujoco.js']})
for(const file of ['field','effects','attribution','attribution-worker','trajectories','plan-nav'])await compile('/'+file+'.js','src/'+file+'.js')
await compile('/world.js','src/world.js')
await compile('/library.js','src/library-ui.js')
await compile('/graph.js','src/graph.js')
await compile('/optics-evidence.js','src/optics-evidence.js')
await compile('/optics-audit.js','src/optics-audit.js')
await compile('/optics-sampling.js','src/optics-sampling.js')
await compile('/optics-pair.js','src/optics-pair.js')
await compile('/optics-signals.js','src/optics-signals.js')
await compile('/optics-case.js','src/optics-case.js')
await compile('/optics-video.js','src/optics-video.js')
await compile('/optics-events.js','src/optics-events.js')
await compile('/optics-stress.js','src/optics-stress.js')
await compile('/optics-drift.js','src/optics-drift.js')
await compile('/optics-review.js','src/optics-review.js')
await compile('/optics-sync.js','src/optics-sync.js')
await compile('/optics-uncertainty.js','src/optics-uncertainty.js')
await compile('/optics-scale.js','src/optics-scale.js')
await compile('/capture.js','src/capture.js')
await compile('/signal.js','src/signal.js')
await compile('/signal-worker.js','src/signal-worker.js')
await compile('/repeats.js','src/repeats.js')
await compile('/repeat-worker.js','src/repeat-worker.js')
await compile('/experiment.js','src/experiment.js')
await compile('/atlas-lab.js','src/atlas-lab.js')
await compile('/atlas-lab-worker.js','src/atlas-lab-worker.js')
await compile('/exeter.js','src/exeter.js')
await compile('/exeter-worker.js','src/exeter-worker.js')
await compile('/bench-study.js','src/bench-study.js')
await compile('/compute.js','src/compute.js',{loader:{'.py':'text'}})
await compile('/batch-worker.js','src/batch-worker.js')
await compile('/swarm-worker.js','src/swarm-worker.js')
await compile('/tolerance-worker.js','src/tolerance-worker.js')
await compile('/resilience-worker.js','src/resilience-worker.js')
await compile('/loop-worker.js','src/loop-worker.js')
await compile('/assembly.js','src/assembly.js')
await compile('/offline.js','src/offline.js')
await compile('/lab.js','src/lab.js',{format:'iife',alias:{three:'three'}})
await compile('/physics.js','src/physics-worker.js',{format:'iife',external:['/mujoco.js']})
routes['/mujoco.js']=[read('node_modules/@mujoco/mujoco/mujoco.js'),'text/javascript']
routes['/mujoco.wasm']=[fs.readFileSync('node_modules/@mujoco/mujoco/mujoco.wasm').toString('base64'),'application/wasm']
await compile('/workbench.js','station/pass12/entry.mjs')
for(const name of ['confound-worker','sweep-worker','experiment-worker'])await compile('/'+name+'.mjs','station/pass12/'+name+'.mjs',{external:['node:worker_threads']})
routes['/workbench.css']=[['workbench','workbench-v2','workbench-v3','embed'].map(n=>read('station/pass12/'+n+'.css')).join('\n'),'text/css']
const mime={webp:'image/webp',webmanifest:'application/manifest+json',xml:'application/xml',png:'image/png',woff2:'font/woff2',js:'text/javascript',csv:'text/csv',html:'text/html',css:'text/css',json:'application/json',svg:'image/svg+xml'};
for(const dir of ['public','instruments'])for(const file of fs.readdirSync(dir,{recursive:true})){
 if(['motion.json','feed.json','motion.npz'].includes(file))continue
 const name=dir+'/'+file,ext=file.split('.').pop()
 if(fs.statSync(name).isDirectory())continue
 let body=['woff2','png','webp'].includes(ext)?fs.readFileSync(name).toString('base64'):read(name);
 if(dir==='instruments'&&ext==='html'&&file!=='Lab3D.html'){
  const finish='<link rel="stylesheet" href="/finish.css"><link rel="stylesheet" href="/tools.css">'
  body=body.includes('</head>')?body.replace('</head>',finish+'</head>'):body.replace('</style>','</style>'+finish)
 }
 if(dir==='instruments'&&ext==='html')body=instrumentPage(routes,file.slice(0,-5),body)
 routes[(dir==='public'?'':'/instruments')+'/'+file]=[body,(mime[ext]||'text/plain')+(['woff2','png','webp'].includes(ext)?'':';charset=utf-8')]
}
routes['/studio.html'][0]=routes['/studio.html'][0].replace('<!--navigation-->',studioNav)
routes['/directory.json']=[JSON.stringify(searchIndex),'application/json;charset=utf-8']
const pages={}
for(const [p,html] of Object.entries(documents)){
 const file=p==='/'?'/index.html':'/pages'+p+'.html'
 pages[p]=file
 routes[file]=[html,'text/html;charset=utf-8']
}
const publicFiles=['/','/api/library','/api/tracks',...Object.keys(routes).filter(k=>k==='/mcap-licenses.txt'||!k.endsWith('.txt'))]
// Check the exact response bytes, including the worker's public JSON projections.
const snapshots={
 '/api/library':JSON.stringify(JSON.parse(read('instruments/feed.json'))),
 '/api/tracks':JSON.stringify(JSON.parse(read('instruments/motion.json')).map(({delta,...rest})=>rest))
}
if(portable){
 routes['/robots.txt']=['User-agent: *\nDisallow: /\n','text/plain']
}
const integrity={}
for(const path of publicFiles){
 const [content,mime]=routes[pages[path]||path]||[snapshots[path]]
 const bytes=['font/woff2','image/png','image/webp','application/wasm'].includes(mime)?Buffer.from(content,'base64'):content
 integrity[path]='sha256-'+createHash('sha256').update(bytes).digest('base64')
}
const template=read('station/sw.js')
const version=createHash('sha256').update(JSON.stringify([integrity,pages,template])).digest('hex').slice(0,16)
const cache=template.replace('PAGE_PATHS',JSON.stringify(pages)).replace('PUBLIC_FILES',JSON.stringify(publicFiles))
 .replace('PUBLIC_INTEGRITY',JSON.stringify(integrity)).replace('CHECKSUM',version)
routes['/sw.js']=[cache,'text/javascript']
const heads=JSON.parse(read('station/heads.json'))
const code='export const pages='+JSON.stringify(pages)+';export const heads='+JSON.stringify(heads)+';export function asset(path){switch(path){'+Object.entries(routes).map(([k,v])=>'case '+JSON.stringify(k)+':return '+JSON.stringify(v)+';').join('')+'}}\nexport const feed=()=>('+read('instruments/feed.json')+');export const motion=()=>('+read('instruments/motion.json')+');'
await build({entryPoints:['worker.js'],bundle:true,minify:true,platform:'neutral',format:'esm',outfile:'dist/server/index.js',plugins:[{name:'assets',setup(b){b.onResolve({filter:/generated\.js$/},()=>({path:'source',namespace:'virtual'}));b.onLoad({filter:/.*/,namespace:'virtual'},()=>({contents:code}))}}]})
