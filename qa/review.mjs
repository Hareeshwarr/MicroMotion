// Run from the project root. Every test gets a fresh process and a separate log.
import {readdirSync,mkdirSync,writeFileSync,existsSync} from 'node:fs'
import {spawn} from 'node:child_process'
import {performance} from 'node:perf_hooks'
const out='outputs/review'
mkdirSync(out,{recursive:true})
if(!existsSync('qa/optics/node_modules/jsdom'))throw Error('Install QA dependencies with npm ci --prefix qa/optics')
const queue=[
 ...readdirSync('.').filter(n=>/(^|-)test\.mjs$/.test(n)).sort().map(n=>[n]),
 ...['surface','navigation','storage','diagnostics','run'].map(n=>['qa/optics/'+n+'.mjs',...(n==='surface'?[out+'/surface.json']:[])]),
 ['node_modules/typescript/bin/tsc','--noEmit','--strict','--target','es2022','--moduleResolution','bundler','src/telemetry.ts']
]
const results=[]
async function run(){
 while(queue.length){
  const args=queue.shift(),name=args[0]
  const t=performance.now(),log=out+'/'+name.replaceAll('/','-')+'.log'
  const proc=spawn(process.execPath,args,{stdio:['ignore','pipe','pipe'],timeout:240000})
  let output=''
  for(const stream of [proc.stdout,proc.stderr])stream.on('data',chunk=>output+=chunk)
  const code=await new Promise(resolve=>proc.on('close',resolve))
  writeFileSync(log,output)
  results.push({name,passed:code===0,ms:Math.round(performance.now()-t),log})
  console.log(code===0?'PASS':'FAIL',name)
 }
}
await Promise.all([run(),run()])
writeFileSync(out+'/results.json',JSON.stringify(results,null,2))
const failures=results.filter(r=>!r.passed)
console.log(results.length-failures.length,'of',results.length,'checks passed. Logs in',out)
if(failures.length)process.exitCode=1
