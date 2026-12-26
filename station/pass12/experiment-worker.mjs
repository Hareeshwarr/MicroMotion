import '../pass6/physics-worker.mjs'
import {simulateCapsule} from '../pass6/capsule-nonsmooth.mjs'
const protocol=self.onmessage
self.onmessage=e=>{
 if(e.data.type!=='trace')return protocol(e)
 try{
  const samples=simulateCapsule({f:20},6,250).samples
  const values=new Float64Array(samples.length*6)
  samples.forEach(({t,xs,xm,q,vs,Fint},i)=>values.set([t,xs,xm,q,vs,Fint],6*i))
  self.postMessage({type:'trace',buffer:values.buffer},[values.buffer])
 }catch(err){self.postMessage({error:err.message})}
}
