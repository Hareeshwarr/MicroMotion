import {recheck} from './repeat-core.js'
self.onmessage=({data})=>{
 try{
  const rows=data.map((raw,i)=>{
   const row=recheck(raw)
   self.postMessage({progress:i+1})
   return row
  })
  self.postMessage({rows})
 }catch(e){self.postMessage({error:e.message})}
}
