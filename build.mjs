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
await compile('/app.js','src/app.js',{external:['/offline.js']})
await compile('/offline.js','src/offline.js')
await compile('/lab.js','src/lab.js',{format:'iife',alias:{three:'three'}})
await compile('/physics.js','src/physics-worker.js',{format:'iife'})
const mime={woff2:'font/woff2',js:'text/javascript',csv:'text/csv',html:'text/html',css:'text/css',json:'application/json',svg:'image/svg+xml'};
for(const dir of ['public','instruments'])for(const file of fs.readdirSync(dir)){
 if(['motion.json','feed.json','motion.npz'].includes(file))continue
 const name=dir+'/'+file,ext=file.split('.').pop()
 let body=ext=='woff2'?fs.readFileSync(name).toString('base64'):read(name);
 if(file==='Lab3D.html'||file==='Logger.html')body=body.replace('</body>','<script src="/bridge.js"></script></body>')
 routes[(dir==='public'?'':'/instruments')+'/'+file]=[body,(mime[ext]||'text/plain')+(ext=='woff2'?'':';charset=utf-8')]
}
const publicFiles=['/','/api/library','/api/tracks',...Object.keys(routes).filter(k=>!k.endsWith('.txt'))]
const cache=read('src/cache.js').replace('PUBLIC_FILES',JSON.stringify(publicFiles)).replace('CHECKSUM',createHash('sha256').update(JSON.stringify(routes)+read('instruments/feed.json')).digest('hex').slice(0,16))
routes['/sw.js']=[cache,'text/javascript']
const code='export function asset(path){switch(path){'+Object.entries(routes).map(([k,v])=>'case '+JSON.stringify(k)+':return '+JSON.stringify(v)+';').join('')+'}}\nexport const feed=()=>('+read('instruments/feed.json')+');export const motion=()=>('+read('instruments/motion.json')+');'
await build({entryPoints:['worker.js'],bundle:true,minify:true,platform:'neutral',format:'esm',outfile:'dist/server/index.js',plugins:[{name:'assets',setup(b){b.onResolve({filter:/generated\.js$/},()=>({path:'source',namespace:'virtual'}));b.onLoad({filter:/.*/,namespace:'virtual'},()=>({contents:code}))}}]})
