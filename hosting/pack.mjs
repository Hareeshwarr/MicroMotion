import {build} from 'esbuild'
import fs from 'node:fs'
import {createHash} from 'node:crypto'
import {gzipSync} from 'node:zlib'
import assert from 'node:assert/strict'
import app from '../dist/server/index.js'
import docs,{searchIndex} from '../site/pages.mjs'
import heads from '../station/heads.json' with {type:'json'}
assert(docs['/sync'],'Use MM_HOST=portable for packaging')
const out='dist/preview',read=f=>fs.readFileSync(f,'utf8')
fs.rmSync(out,{recursive:true,force:true})
fs.mkdirSync(out+'/api',{recursive:true})
const response=p=>app.fetch(new Request('https://lab.invalid'+p),{})
const sw=await (await response('/sw.js')).text()
const hashes=JSON.parse(sw.match(/const integrity=(.*?);/)[1])
const files=new Map()
async function put(path,name=path.slice(1)||'index.html'){
 const r=await response(path)
 assert.equal(r.status,200,path)
 const bytes=Buffer.from(await r.arrayBuffer())
 if(hashes[path])assert.equal('sha256-'+createHash('sha256').update(bytes).digest('base64'),hashes[path],path)
 files.set(name,bytes.toString('base64'))
}
for(const p of new Set([...Object.keys(hashes),'/sw.js','/robots.txt','/three.txt','/mujoco.txt','/rapier.txt','/lucide.txt','/geist.txt','/inter.txt','/source-serif.txt'])){
 if(!p.startsWith('/api/'))await put(p)
}
assert(Buffer.from(files.get('pages/my-lab.html'),'base64').toString().includes('Records stay in this browser'),'Build with MM_HOST=portable first')
const rewrites=[{source:'/favicon.ico',destination:'/brand.svg'}]
const paths=new Set([...Object.keys(docs),...Object.keys(heads),...searchIndex.map(([p])=>p.split('?')[0])])
for(const path of paths){
 if(path==='/')continue
 assert(/^\/[\w/-]+$/.test(path),path)
 const name=docs[path]?'pages'+path+'.html':heads[path]?'views'+path+'.html':'studio.html'
 if(!files.has(name))await put(path,name)
 rewrites.push({source:path,destination:'/'+name})
}
const original=await response('/')
const headers=['content-security-policy','permissions-policy','referrer-policy','x-content-type-options'].map(key=>({key,value:original.headers.get(key)}))
headers.push({key:'X-Robots-Tag',value:'noindex, nofollow'})
const config={framework:null,buildCommand:'node unpack.mjs',installCommand:'',outputDirectory:'web',trailingSlash:false,headers:[{source:'/(.*)',headers},{source:'/sw.js',headers:[{key:'Cache-Control',value:'no-cache'}]}],rewrites}
const json=(file,v)=>fs.writeFileSync(out+'/'+file,JSON.stringify(v))
json('vercel.json',config)
json('package.json',{name:'micromotion-preview',private:true,type:'module',engines:{node:'24.x'}})
const generated='export const pages={},heads={},asset=()=>null;export const feed=()=>('+read('instruments/feed.json')+');export const motion=()=>('+read('instruments/motion.json')+');'
await build({entryPoints:['hosting/gateway.mjs'],format:'esm',target:'node24',platform:'node',bundle:true,minify:true,outfile:out+'/api/[name].js',plugins:[{name:'data',setup(b){
 b.onResolve({filter:/generated\.js$/},()=>({path:'data',namespace:'embedded'}))
 b.onLoad({filter:/.*/,namespace:'embedded'},()=>({contents:generated}))
}}]})
const data=gzipSync(JSON.stringify([...files]),{level:9})
const parts=[]
for(let i=0;i<data.length;i+=360000){
 const part='web-'+parts.length+'.gzpart'
 fs.writeFileSync(out+'/'+part,data.subarray(i,i+360000))
 parts.push(part)
}
json('manifest.json',{parts,sha256:createHash('sha256').update(data).digest('hex'),count:files.size})
await build({entryPoints:['hosting/unpack.mjs'],platform:'node',target:'node24',format:'esm',bundle:true,outfile:out+'/unpack.mjs'})
console.log(files.size,'assets',rewrites.length,'rewrites',data.length,'compressed bytes')
