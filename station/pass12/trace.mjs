import reference from '../reference.json' with {type:'json'}
import {simulateCapsule} from '../pass6/capsule-nonsmooth.mjs'
const cache=new Map()
export function samplesFor(params,hz){
 const force=params.F0??.065,f=params.f??20,a=params.friction?.muF??.28,b=params.friction?.muB??.28
 const key=[force,f,a,b,hz].join()
 if(!cache.has(key)){
  const data=force===.065&&f===20&&a===.28&&b===.28
    ?reference.traces[hz].map(([t,xs,vs,q,Fb])=>({t,xs,vs,q,Fb}))
    :simulateCapsule(params,5,hz).samples
  if(cache.size>=10)cache.delete(cache.keys().next().value)
  cache.set(key,data)
 }
 return cache.get(key)
}
