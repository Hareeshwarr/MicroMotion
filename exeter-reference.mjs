// Rebuild the offline feature bank with independent training and evaluation seeds.
import {capsuleFeatures,FEATURE_NAMES} from './station/pass6/confounding-sandbox.mjs'
import {writeFileSync} from 'node:fs'
const bank={}
let seed=8388
for(const [name,plant,mu,noise] of [['reference','compliant',.28,.05],['impact','rigid',.28,.05],['surface','rigid',.36,.05],['noise','rigid',.36,1.5]]){
 bank[name]={}
 for(const [role,n,lo,hi] of [['train',14,30,70],['test',8,32,68],['beyond',8,85,120]]){
 bank[name][role]=Array.from({length:n},(_,i)=>{
 const k=lo+(hi-lo)*i/(n-1)
 const params={k,mu,plant,noise,f:20,seed:seed+=7919}
 const values=capsuleFeatures(params)
 return {...params,x:FEATURE_NAMES.map(id=>values[id])}
 })
 }
}
writeFileSync('src/exeter-bank.json',JSON.stringify({features:FEATURE_NAMES,bank}))
