import {applyMotion} from './optical-motion.js'
import {checkClip} from './optical-core.js'
export const labels={stop:'Low motion',target:'Target missing',reference:'Reference missing',geometry:'Unstable geometry','check missing':'Check missing','check failed':'Check failed','outside frame':'Outside frame',gap:'Timestamp gap'}
export const criteria={radius:2,dwell:.35,gap:2.5}
export function events(clip,options=criteria){
 const {radius,dwell,gap}=options
 if(![radius,dwell,gap].every(Number.isFinite)||radius<.01||radius>500||dwell<.01||dwell>600||gap<1.25||gap>100)throw Error('Check the motion threshold, dwell and gap multiplier.')
 const {rows}=checkClip(clip),n=rows.length
 const audit=clip.motion?applyMotion(clip,clip.motion).audit:null
 const intervals=rows.slice(1).map((r,i)=>r[0]-rows[i][0]).sort((a,b)=>a-b)
 const dt=intervals[(n-2)>>1]
 const issues=[]
 function put(kind,i,j){
  issues.push({kind,i,j,start:rows[i][0],end:rows[j][0]})
 }
 // A candidate requires every point in the interval to fit the displacement bound.
 // The bounding-box diagonal is a conservative upper bound on pairwise travel.
 function stops(a,b){
  for(let i=a;i+2<=b;){
   let lo=rows[i][1],hi=lo,bottom=rows[i][2],top=bottom,j=i
   for(;j<b;j++){
    const [,x,y]=rows[j+1]
    lo=Math.min(lo,x);hi=Math.max(hi,x)
    bottom=Math.min(bottom,y);top=Math.max(top,y)
    if(Math.hypot(hi-lo,top-bottom)>radius)break
   }
   if(j-i>=2&&rows[j][0]-rows[i][0]>=dwell){put('stop',i,j);i=j+1}
   else i++
  }
 }
 let start=0,reason=''
 for(let i=0;i<=n;i++){
  const next=i===n?'end':rows[i][1]===null?audit?.[i]?.reason||'target':''
  const broken=i>0&&i<n&&rows[i][0]-rows[i-1][0]>gap*dt
  if(next!==reason||broken){
   if(i>start){
    if(reason)put(reason,start,i-1)
    else stops(start,i-1)
   }
   if(broken)put('gap',i-1,i)
   start=i;reason=next
  }
 }
 return {issues,dt,n,accepted:rows.filter(a=>a[1]!=null).length,options}
}
