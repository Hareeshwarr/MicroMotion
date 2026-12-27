import {trial} from './swarm-run.js'
let cached,key
self.onmessage=({data:{cfg,record,index}})=>{
 try{
  const next=JSON.stringify({...cfg,seed:cfg.trainingSeed||cfg.seed})
  const {frames,fields,result,prepared}=trial(cfg,record,next===key?cached:null)
  cached=prepared;key=next
  const arrays=frames.flatMap(f=>[f.direct,f.guided].flatMap(s=>[s.x.buffer,s.y.buffer,s.arrived.buffer]))
  self.postMessage({frames,fields,result,index},arrays)
 }catch(error){self.postMessage({error:String(error?.message||error),index})}
}
