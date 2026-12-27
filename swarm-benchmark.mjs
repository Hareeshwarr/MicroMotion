import {layouts,defaultConfig,link} from './src/arena-config.js'
import {trial} from './src/swarm-run.js'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const output=process.argv[2]||'outputs/swarm'
fs.mkdirSync(output,{recursive:true})
const matrix=[['layout','flow_um_s','seed','controller','arrived','contact','time_s_censored','replay']]
const summary=[['layout','flow_um_s','controller','seeds','agents_per_seed','arrival_pct','contact_pct','time_s_censored']]
const results=[]
for(const [layout,obs] of layouts)for(const flow of [-20,-10,0,12,20]){
 const byMode={Direct:[],Guided:[],Learned:[]}
 const core={...defaultConfig(),obs,flow,trainingSeed:8388}
 for(const controller of ['guided','learned']){
  let prepared
  for(let i=0;i<8;i++){
   const c={...core,controller,seed:8388+i*9941}
   const res=trial(c,false,prepared)
   prepared=res.prepared
   const {direct,guided,timeA,timeB}=res.result
   const add=(label,s,t)=>{
    byMode[label].push([s.hit,s.contacts,t])
    matrix.push([layout,flow,c.seed,label,s.hit,s.contacts,t,'https://micromotion-lab-studio.hareeshwarr9999.chatgpt.site'+link('arena',c,{cursor:120})])
   }
   if(controller==='guided')add('Direct',direct,timeA)
   else assert.deepEqual(byMode.Direct[i],[direct.hit,direct.contacts,timeA])
   add(controller==='guided'?'Guided':'Learned',guided,timeB)
  }
 }
 for(const [k,rows] of Object.entries(byMode)){
  const mean=j=>rows.reduce((s,row)=>s+row[j],0)/rows.length
  summary.push([layout,flow,k,rows.length,core.count,...[100*mean(0)/core.count,100*mean(1)/core.count,mean(2)].map(x=>+x.toFixed(4))])
 }
}
for(const [file,rows] of [['results',matrix],['summary',summary]]){
 assert(rows.every(r=>r.length===rows[0].length))
 fs.writeFileSync(output+'/'+file+'.csv',rows.map(r=>r.join(',')).join('\n'))
}
console.log(summary.slice(0,16))
