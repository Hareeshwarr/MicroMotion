// Connected components in a local colour mask. All coordinates refer to analysis pixels.
export function locate({width:w,height:h,data},state,tol=65){
 const {x,y,rgb,area}=state
 const r=area?Math.min(120,Math.max(38,Math.ceil(Math.sqrt(area)*4))):52
 const left=Math.max(0,Math.floor(x-r)),top=Math.max(0,Math.floor(y-r))
 const W=Math.min(w-left,2*r+1),H=Math.min(h-top,2*r+1)
 const mask=new Uint8Array(W*H)
 for(let j=0;j<H;j++)for(let i=0;i<W;i++){
  const k=((j+top)*w+i+left)*4
  const d=(data[k]-rgb[0])**2+(data[k+1]-rgb[1])**2+(data[k+2]-rgb[2])**2
  mask[j*W+i]=+(d<=tol*tol)
 }
 const candidates=[]
 for(let k=0;k<mask.length;k++){
  if(!mask[k])continue
  let sx=0,sy=0,n=0,border=false
  const queue=[k]
  mask[k]=0
  function take(q){if(mask[q]){mask[q]=0;queue.push(q)}}
  while(queue.length){
   const q=queue.pop(),i=q%W,j=Math.floor(q/W)
   sx+=i;sy+=j;n++
   if(!i||i===W-1||!j||j===H-1)border=true
   if(i)take(q-1)
   if(i+1<W)take(q+1)
   if(j)take(q-W)
   if(j+1<H)take(q+W)
  }
  if(n<8||border||area&&(n<area*.35||n>area*2.6))continue
  const cx=sx/n+left,cy=sy/n+top
  const score=Math.hypot(cx-x,cy-y)+(area?Math.abs(Math.log(n/area))*8:0)
  candidates.push({x:cx,y:cy,area:n,score,rgb})
 }
 candidates.sort((a,b)=>a.score-b.score)
 if(!candidates.length||candidates[1]?.score-candidates[0].score<2)return null
 return candidates[0]
}
export function checkClip(c){
 if(!c||c.schema!=='mm.optics.1'||typeof c.synthetic!=='boolean'||typeof c.id!=='string'||c.id.length>60||!Number.isInteger(c.w)||!Number.isInteger(c.h)||Math.min(c.w,c.h)<16||Math.max(c.w,c.h)>960)throw Error('Invalid optical recording.')
 if(!Array.isArray(c.rows)||c.rows.length<3||c.rows.length>1800)throw Error('Use 3 to 1,800 frames.')
 let valid=0
 c.rows.forEach((row,i)=>{
  if(!Array.isArray(row)||row.length!==3)throw Error('Invalid trace row.')
  const [t,x,y]=row
  if(!Number.isFinite(t)||t<0||t>1e6||(i&&t-c.rows[i-1][0]<1e-7))throw Error('Check the media timestamps.')
  if(x===null&&y===null)return
  if(!Number.isFinite(x)||!Number.isFinite(y)||x<0||x>=c.w||y<0||y>=c.h)throw Error('Invalid marker coordinates.')
  valid++
 })
 if(valid<3)throw Error('Fewer than three detections. Choose a distinct marker and retry.')
 return c
}
export const accepted=c=>c.rows.filter(a=>a[1]!=null)
export function traceCSV(c){
 return ['time_s,x_px,y_px,detected,source',...c.rows.map(a=>[...a,+(a[1]!=null),c.synthetic?'Synthetic':'Video'].join(','))].join('\n')
}
export function marks({width:w,height:h,data},y,threshold=85){
 if(!Number.isInteger(y)||y<0||y>=h)throw Error('Select a row through the centres of the reference dots.')
 const runs=[]
 let start=-1
 for(let x=0;x<=w;x++){
  const p=(y*w+x)*4
  const dark=x<w&&(data[p]+2*data[p+1]+data[p+2])/4<threshold
  if(dark&&start<0)start=x
  if(!dark&&start>=0){
   if(start>0&&x<w&&x-start>=3&&x-start<=w/10)runs.push((start+x-1)/2)
   start=-1
  }
 }
 if(runs.length<4||runs.length>64)throw Error('Select a clean row of 4–64 dark marks on a light strip or use two points.')
 return runs
}
export function calibrate(xs,pitch){
 if(!Array.isArray(xs)||xs.length<2||xs.length>64||xs.some((v,i)=>!Number.isFinite(v)||v<0||v>960||(i&&v-xs[i-1]<3)))throw Error('Reference marks must be distinct and ordered from left to right.')
 if(!(pitch>=.000001&&pitch<=100000&&Number.isFinite(pitch)))throw Error('Enter a positive reference spacing in millimetres.')
 const n=xs.length,center=(n-1)/2,mean=xs.reduce((a,b)=>a+b,0)/n
 const den=xs.reduce((a,v,i)=>a+(i-center)**2,0)
 const slope=xs.reduce((a,v,i)=>a+(i-center)*(v-mean),0)/den
 const residuals=xs.map((x,i)=>x-mean-(i-center)*slope)
 const worst=Math.max(...xs.slice(1).map((v,i)=>Math.abs((v-xs[i])/slope-1)))
 if(worst>.08)throw Error('Pitch varies by over 8%. Check perspective, missing marks and alignment.')
 return {xs,pitch,slope,scale:pitch/slope,residuals,worst,se:n>2?Math.sqrt(residuals.reduce((a,b)=>a+b*b,0)/(n-2)/den):null}
}
export function scaled(c,k){
 const pts=accepted(c)
 return pts.map(([t,x,y])=>[t,(x-pts[0][1])*k.scale,(y-pts[0][2])*k.scale])
}
export function propagate(c,k,p){
 const {marker,reference,pitchSD,seed}=p
 if(!Number.isInteger(seed)||seed<1||seed>2147483647||![marker,reference,pitchSD].every(v=>Number.isFinite(v)&&v>=0)||marker>50||reference>50||pitchSD>k.pitch/8)throw Error('Check the seed and uncertainty inputs. Pitch SD must be at most one eighth of the pitch.')
 const rows=accepted(c),dx=rows.at(-1)[1]-rows[0][1],n=k.xs.length
 const lever=n*(n*n-1)/12
 const sigma=Math.hypot(k.se||0,reference/Math.sqrt(lever))
 if(sigma>k.slope/8)throw Error('Reference uncertainty is too high for the linear scale model.')
 const base=dx*k.scale
 const variances=[2*(marker*k.scale)**2,(base*sigma/k.slope)**2,(base*pitchSD/k.pitch)**2]
 let state=seed
 const rand=()=>((state=Math.imul(1664525,state)+1013904223>>>0)+.5)/4294967296
 const normal=()=>Math.sqrt(-2*Math.log(rand()))*Math.cos(2*Math.PI*rand())
 const values=Array.from({length:8192},()=>{
  const scale=(k.pitch+pitchSD*normal())/(k.slope+sigma*normal())
  return (dx+marker*(normal()-normal()))*scale
 }).sort((a,b)=>a-b)
 const lo=values[0],hi=values.at(-1),width=(hi-lo)/50||1
 const hist=Array.from({length:50},(_,j)=>[lo+width*(j+.5),0])
 for(const x of values)hist[Math.min(49,Math.max(0,Math.floor((x-lo)/width)))][1]++
 return {base,interval:[values[204],values[7987]],variances,sigma,sd:Math.sqrt(variances.reduce((a,b)=>a+b,0)),hist,draws:values.length}
}
