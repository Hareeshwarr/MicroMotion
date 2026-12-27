// Standalone multi-core runner. No packages, network, device access or browser required.
import {Worker, parentPort, isMainThread} from 'node:worker_threads'
import {availableParallelism} from 'node:os'
import {readFileSync,writeFileSync,mkdirSync,existsSync,renameSync} from 'node:fs'
import {join} from 'node:path'
import {robots} from './src/library.js'
import {parameters,query,runSpec,protocol,auditCSV} from './src/loop-audit.js'
import {optimise,tournament} from './src/loop-core.js'
const base='https://micromotion-lab-studio.hareeshwarr9999.chatgpt.site/loop?'
const header='robot,output,seed,rounds,searches,candidates,baseline_hits,selected_hits,paired_draws,change_pp,lower_pp,upper_pp,baseline_rmse,selected_rmse,replay'
function evaluate({s,dir}){
 const pilots=[]
 let audit
 for(let i=0;i<s.restarts;i++){
  const gen=optimise(runSpec(s,i))
  let row
  for(let j=0;j<s.rounds;j++)row=gen.next().value
  pilots.push(row)
  if(s.restarts===1)audit=gen.next().value
  else gen.return()
 }
 audit??=tournament(s,pilots.map(x=>x.best))
 const {best:b,baseline:o,delta,low,high,testN}=audit
 const summary=[s.robot,s.output,s.seed,s.rounds,s.restarts,pilots.reduce((t,p)=>t+p.candidates,0),o.hits,b.hits,testN,100*delta,100*low,100*high,o.rms,b.rms,base+new URLSearchParams(query(s))].join(',')
 if(dir){
  mkdirSync(dir,{recursive:true})
  writeFileSync(join(dir,'paired.csv'),auditCSV(s,audit))
  writeFileSync(join(dir,'plan.csv'),protocol(s,audit))
  const {samples:discard,...selected}=b
  writeFileSync(join(dir,'run.json'),JSON.stringify({settings:query(s),selected,summary,history:pilots.map(x=>x.history)},null,2))
 }
 return summary
}
if(!isMainThread)parentPort.on('message',msg=>parentPort.postMessage(evaluate(msg)))
else{
 const [input='all',dest='outputs/batch',count='3',n='5',parts='1/1']=process.argv.slice(2)
 const [part,of]=parts.split('/').map(Number)
 if(![+count,+n,part,of].every(x=>Number.isInteger(x)&&x>0)||+count>16||+n>100||part>of)throw Error('Use 1–16 workers, 1–100 seeds and a valid shard such as 1/3.')
 const data=input==='all'?null:JSON.parse(readFileSync(input,'utf8'))
 const specs=data?[data.settings]:robots.flatMap(r=>[0,1].map(output=>({robot:r.id,output})))
 const jobs=specs.flatMap(raw=>{
  if(!robots.some(r=>r.id===raw?.robot))throw Error('Choose a JSON record exported by Automated design.')
  const s=parameters(new URLSearchParams(raw))
  return Array.from({length:+n},(_,j)=>({...s,seed:(s.seed+7919*j)>>>0}))
 }).filter((_,i)=>i%of===part-1)
 if(!jobs.length)throw Error('This shard contains no jobs.')
 mkdirSync(dest,{recursive:true})
 const results=Array(jobs.length),queue=[]
 for(const [i,s] of jobs.entries()){
  const dir=join(dest,s.robot+'-'+s.output+'-'+s.seed)
  const file=join(dir,'run.json')
  if(existsSync(file)){
   const old=JSON.parse(readFileSync(file))
   if(JSON.stringify(old.settings)!==JSON.stringify(query(s)))throw Error('This folder contains another configuration. Choose a new destination.')
   results[i]=old.summary
  }else queue.push({i,s,dir})
 }
 const threads=Math.min(+count,availableParallelism(),queue.length)
 await Promise.all(Array.from({length:threads},()=>new Promise((resolve,reject)=>{
  const w=new Worker(new URL(import.meta.url))
  let active
  const next=()=>{
   active=queue.shift()
   if(active)w.postMessage(active)
   else w.terminate().then(resolve,reject)
  }
  w.on('message',row=>{results[active.i]=row;next()})
  w.on('error',reject)
  next()
 })))
 const file=join(dest,of===1?'summary.csv':'summary-'+part+'-of-'+of+'.csv')
 writeFileSync(file+'.part',[header,...results].join('\n')+'\n')
 renameSync(file+'.part',file)
 console.log(jobs.length+' jobs · '+threads+' active workers · '+file)
}
