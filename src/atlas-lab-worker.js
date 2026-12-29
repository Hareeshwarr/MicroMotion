import {run} from './exeter-core.js'
import {factorial,mapGrid,settings} from './atlas-lab-core.js'
self.onmessage=({data})=>{
 try{
 const p=settings(data.p)
 if(data.mode==='map'){
 for(const point of mapGrid())postMessage({point:{...point,speed:run({...p,...point}).speed}})
 postMessage({done:true})
 }else{
 const trials=[]
 for(const x of factorial(p).slice(0,data.mode==='mechanism'?1:4)){
 const cached=trials.find(a=>a.p.load===x.load&&a.p.drive===x.drive)
 trials.push(cached||run(x))
 }
 postMessage({trials})
 }
 }catch(e){postMessage({error:e.message})}
}
