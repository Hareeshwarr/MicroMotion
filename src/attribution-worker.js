import {design,trial} from './attribution-core.js'
self.onmessage=({data})=>{
 try{
  for(const p of design(data))postMessage({row:trial(p)})
  postMessage({done:true})
 }catch(e){postMessage({error:e.message})}
}
