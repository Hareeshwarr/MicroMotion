import {optimise,tournament} from './loop-core.js'
self.onmessage=({data:{s,finalists}})=>{
 try{
  if(finalists)return self.postMessage({audit:tournament(s,finalists)})
  const run=optimise(s)
  while(true){
   const {value,done}=run.next()
   if(done){
    return self.postMessage({result:value})
   }
   self.postMessage({progress:value.history.at(-1)})
   if(s.restarts>1&&value.round===s.rounds){run.return();return self.postMessage({complete:true})}
  }
 }catch(e){self.postMessage({error:e.message})}
}
