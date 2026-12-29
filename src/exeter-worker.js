import {run,search} from './exeter-core.js'
import {runConfoundingSandbox} from '../station/pass6/confounding-sandbox.mjs'
self.onmessage=({data:{p,action}})=>{
 try{
 const trials=action==='search'?search(p):[]
 if(trials.length)p.f=trials.reduce((a,b)=>a.speed>b.speed?a:b).f
 const fit=action==='fit'?runConfoundingSandbox({f:p.f,mu:p.mu}):null
 const control=run({...p,load:0})
 postMessage({...run(p),baseline:control.speed,control:control.rows,fit,trials})
 }catch(e){postMessage({error:e.message})}
}
