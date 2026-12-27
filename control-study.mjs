import {mkdirSync,writeFileSync} from 'node:fs'
import {run,settings,sensorSweep,sweepCSV,reference,compare,identifyCSV,traceCSV,auditCSV,pairedData} from './src/resilience-core.js'
import {analyse,transfer,plan,sheet} from './src/paired-core.js'
import {example,inputCSV} from './src/identify-core.js'
const dest=process.argv[2]||'outputs/control-study'
mkdirSync(dest,{recursive:true})
const save=(path,text)=>writeFileSync(dest+'/'+path,text)
const seedSummary=[['seed','nominal_mm','robust_mm','repeat_false','motion_false','repeat_missed','motion_missed','repeat_rmse_mm','motion_rmse_mm']]
for(let i=0;i<11;i++){
 const s=settings(new URLSearchParams({seed:8388+7919*i}))
 const result=run(s),sweep=sensorSweep(s,result.best)
 const x=sweep.find(d=>d.resolution===5)
 seedSummary.push([s.seed,result.total.nominal,result.total.robust,x.repeat.falseAlarms,x.guarded.falseAlarms,x.repeat.misses,x.guarded.misses,x.repeat.mean,x.guarded.mean])
 if(i)continue
 const pairs=transfer(pairedData(s,result))
 const {boot,differences,...a}=analyse(pairs,s.seed)
 const freeze=compare(s,result,reference('freeze'))
 save('simulation.json',JSON.stringify({source:'Simulation only. The paired analysis uses continuous readings.',s,nominal:result.nominal,robust:result.best,groups:result.groups,paired:a},null,2))
 save('audit.csv',auditCSV(result))
 save('detector-resolution.csv',sweepCSV(sweep))
 save('freeze-trace.csv',traceCSV(freeze))
 save('simulated-fit-input.csv',identifyCSV(freeze.b))
 save('synthetic-stiffness-shift.csv',inputCSV(example('shift')))
 save('blank-paired-protocol.csv',sheet(plan(pairs.length,s.seed,pairs.map(x=>x.condition))))
}
save('seeds.csv',seedSummary.map(row=>row.join(',')).join('\n')+'\n')
console.log('10 new seeds, resolution 5 µm, totals: ',[3,4,5,6].map(k=>seedSummary.slice(2).reduce((n,r)=>n+r[k],0)))
