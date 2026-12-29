export function pulse(t,d,h){return t<=0||t>=d?0:h*Math.sin(Math.PI*t/d)**2}
export function exposure(t,width,d,h){
 // In the small-width limit subtracting nearly equal integrals loses precision.
 // Below this ratio the midpoint error is less than 1e-15 of peak height.
 if(width<=d*1e-8)return pulse(t,d,h)
 const area=x=>x<=0?0:x>=d?h*d/2:h*(x/2-d*Math.sin(2*Math.PI*x/d)/(4*Math.PI))
 return Math.min(h,Math.max(0,(area(t+width/2)-area(t-width/2))/width))
}
export function phases(hz,duty,d,h,limit){
 if(![hz,duty,d,h,limit].every(Number.isFinite)||hz<1||hz>2000||duty<0||duty>100||d<1||d>250||h<.001||h>100||limit<.001||limit>100)throw Error('Check sampling settings.')
 const period=1000/hz,width=duty*period/100
 // Symmetric unimodal pulse and centred boxcar. The nearest sample to the pulse midpoint has the highest mean.
 const peaks=Array.from({length:256},(_,i)=>{
  const t=(Math.round(d/2/period-i/256)+i/256)*period
  return exposure(t,width,d,h)
 })
 const samples=i=>Array.from({length:Math.ceil(d/period)+4},(_,j)=>{
  const t=(j-2+i/256)*period
  return [t,exposure(t,width,d,h)]
 })
 return {samples,period,width,peaks,hits:peaks.filter(v=>v>limit).length,best:peaks.indexOf(Math.max(...peaks)),worst:peaks.indexOf(Math.min(...peaks))}
}
