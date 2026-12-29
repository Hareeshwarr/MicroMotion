import {stats} from './witness.js'
import {alignPair} from './witness-clock.js'
export const defaults={camera:.08,probe:.15,dwell:.5,cameraGap:75,probeGap:25,independent:false}
export const conclusions={
 'Timing unverified':'Check the clock pulses before comparing these signals.',
 'Probe gap':'Probe coverage is incomplete. Repeat with continuous logging.',
 'Check recorder':'Confirm separate acquisition paths. A shared recorder can hide motion.',
 'Threshold mismatch':'The probe exceeds its own limit but stays within the camera limit. The two limits alone could explain the different classifications. Compare again using equal thresholds.',
 'Disagreement':'The probe resolves movement above both limits during a quiet camera interval. Check mounting, sample rates, clock drift and frame freshness.',
 'Both quiet':'Neither channel exceeds its threshold. A brief or small movement may still be invisible.'
}
// Decimal CSV readings at a limit can round a few ulps past it after subtraction.
function exceeds(span,limit){
 return span-limit>8*Number.EPSILON*Math.max(1,Math.abs(span),Math.abs(limit))
}
function verdictFor(ok,count,gap,span,{probeGap,independent,probe,camera}){
 if(!ok)return 'Timing unverified'
 if(count<3||gap>probeGap+1e-7)return 'Probe gap'
 if(!independent)return 'Check recorder'
 if(!exceeds(span,probe))return 'Both quiet'
 return exceeds(span,camera)?'Disagreement':'Threshold mismatch'
}
export function scan(source,settings){
 const f=alignPair(source),{a,b}=f
 const {camera,probe,dwell,cameraGap,probeGap,independent}=settings
 if(![camera,probe,dwell,cameraGap,probeGap].every(v=>Number.isFinite(v)&&v>=.001&&v<=1e5)||typeof independent!=='boolean')throw Error('Enter positive thresholds from 0.001 to 100000.')
 const events=[]
 // Longest admissible window at each start, using monotone queues. Advance past a reported window.
 let r=0,j=0,hi=[],lo=[],u=0,v=0
 for(let l=0;l<a.length;){
  while(r<a.length){
   const [t,x]=a[r]
   if(r>l&&(1000*(t-a[r-1][0])>cameraGap+1e-7||exceeds(Math.max(x,a[hi[u]][1])-Math.min(x,a[lo[v]][1]),camera)))break
   while(hi.length>u&&a[hi.at(-1)][1]<=x)hi.pop()
   while(lo.length>v&&a[lo.at(-1)][1]>=x)lo.pop()
   hi.push(r);lo.push(r);r++
  }
  const start=a[l][0],end=a[r-1][0]
  if(r-l>=3&&end-start>=dwell-1e-10){
   while(j<b.length&&b[j][0]<start-1e-10)j++
   const begin=j
   while(j<b.length&&b[j][0]<=end+1e-10)j++
   const secondary=b.slice(begin,j),s=stats(secondary)
   const gap=1000*(secondary.length?Math.max(s.gap,b[begin][0]-start,end-b[j-1][0]):end-start)
   const verdict=verdictFor(f.ok,secondary.length,gap,s.span,settings)
   events.push({start,end,cameraRange:a[hi[u]][1]-a[lo[v]][1],probeRange:s.span,probeNet:s.net,gap,verdict,indices:[l,r,begin,j]})
   l=r;hi=[];lo=[];u=v=0
  }else{
   if(hi[u]===l)u++
   if(lo[v]===l)v++
   l++
  }
 }
 return {f,events}
}
export function settingsFor(source){
 return {...defaults,independent:source.origin==='Synthetic'}
}
export const auditKey='mm.pair.criteria.1'
