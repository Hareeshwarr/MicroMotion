import {search,audit} from './batch-core.js'
self.onmessage=({data})=>{
 try{
  const result=data.restore??search(data.job,progress=>self.postMessage({progress}))
  const report=audit(result)
  self.postMessage({report},[report.a.buffer,report.b.buffer])
 }catch(e){self.postMessage({error:e.message})}
}
