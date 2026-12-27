import documents,{studioNav,searchIndex} from './site/pages.mjs'
import fs from 'node:fs'
import {createHash} from 'node:crypto'
import {build} from 'esbuild'
const read=f=>fs.readFileSync(f,'utf8')
fs.mkdirSync('dist/server',{recursive:true});fs.mkdirSync('dist/.openai',{recursive:true});
fs.copyFileSync('.openai/hosting.json','dist/.openai/hosting.json')
fs.cpSync('drizzle','dist/drizzle',{recursive:true})
const routes={}
async function compile(target,file,extra={}){
 const r=await build({entryPoints:[file],bundle:true,format:'esm',target:'es2022',minify:true,write:false,...extra})
 routes[target]=[r.outputFiles[0].text,'text/javascript;charset=utf-8']
}
const browser=await build({entryPoints:['src/app.js'],bundle:true,splitting:true,format:'esm',target:'es2022',minify:true,write:false,outdir:'dist/browser',entryNames:'[name]',chunkNames:'chunks/[name]-[hash]',loader:{'.csv':'text'},external:['/offline.js','/assembly.js']})
for(const f of browser.outputFiles)routes['/'+f.path.split('/dist/browser/')[1]]=[f.text,'text/javascript;charset=utf-8']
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
 if(file==='Lab3D.html'||file==='Logger.html')body=body.replace('</body>','<script>window.__MM_MODULE__="'+file.split('.')[0]+'"</script><script src="/bridge.js"></script></body>')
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
const publicFiles=['/','/api/library','/api/tracks',...Object.keys(routes).filter(k=>!k.endsWith('.txt'))]
const cache=read('station/sw.js').replace('PAGE_PATHS',JSON.stringify(pages)).replace('PUBLIC_FILES',JSON.stringify(publicFiles)).replace('CHECKSUM',createHash('sha256').update(JSON.stringify(routes)+read('station/sw.js')+read('instruments/motion.json')+read('instruments/feed.json')).digest('hex').slice(0,16))
routes['/sw.js']=[cache,'text/javascript']
const heads=JSON.parse(read('station/heads.json'))
const code='export const pages='+JSON.stringify(pages)+';export const heads='+JSON.stringify(heads)+';export function asset(path){switch(path){'+Object.entries(routes).map(([k,v])=>'case '+JSON.stringify(k)+':return '+JSON.stringify(v)+';').join('')+'}}\nexport const feed=()=>('+read('instruments/feed.json')+');export const motion=()=>('+read('instruments/motion.json')+');'
await build({entryPoints:['worker.js'],bundle:true,minify:true,platform:'neutral',format:'esm',outfile:'dist/server/index.js',plugins:[{name:'assets',setup(b){b.onResolve({filter:/generated\.js$/},()=>({path:'source',namespace:'virtual'}));b.onLoad({filter:/.*/,namespace:'virtual'},()=>({contents:code}))}}]})
