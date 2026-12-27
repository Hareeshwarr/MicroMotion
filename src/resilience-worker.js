import {run,settings,sensorSweep} from './resilience-core.js'
self.onmessage=({data})=>{
 try{
  const s=settings(new URLSearchParams(data))
  const result=run(s,(done,count)=>self.postMessage({done,count}))
  result.sweep=sensorSweep(s,result.best)
  self.postMessage({result})
 }catch{self.postMessage({error:'Controller study failed. Reset the inputs and retry.'})}
}
