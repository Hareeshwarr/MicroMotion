import {checkTrack} from './track-fit.js'

export function maximumLag(length,stride){
 if(![2,4,8].includes(stride))throw Error('Unsupported stride.')
 return Math.floor(Math.min(256,(length-1)/4)/stride)*stride
}
// Keep the physical lag identical and decimate only the available start frames.
export function msd(points,lag,stride=1){
 if(!Number.isInteger(lag)||lag<1||lag>=points.length||!Number.isInteger(stride)||stride<1||lag%stride)throw Error('Use a positive lag divisible by the stride.')
 let sum=0,n=0
 for(let i=0;i+lag<points.length;i+=stride){
  const [,x,y]=points[i], [,u,v]=points[i+lag]
  sum+=(u-x)**2+(v-y)**2
  n++
 }
 return {n,value:sum/n}
}
export function profile(points,stride){
 const dt=checkTrack(points),max=maximumLag(points.length,stride)
 const rows=[]
 for(let lag=1; lag<=max; lag++){
  const full=msd(points,lag)
  rows.push({lag,time:lag*dt,full,thin:lag%stride?null:msd(points,lag,stride)})
 }
 for(const row of rows){
  const l=rows[Math.max(1,Math.floor(row.lag/2))-1],r=rows[Math.min(max,row.lag*2)-1]
  row.alpha=l.full.value>0&&r.full.value>0?Math.log(r.full.value/l.full.value)/Math.log(r.time/l.time):null
  row.range=[l.time,r.time]
 }
 return {dt,rows,max,stride}
}
export function table(data){
 return ['lag_frames,lag_s,msd_um2,pairs,stride,thinned_msd_um2,thinned_pairs,log_slope,window_start_s,window_end_s',
 ...data.rows.map(r=>[r.lag,r.time,r.full.value,r.full.n,data.stride,r.thin?.value,r.thin?.n,r.alpha,...r.range].join(','))].join('\n')
}
export function cohort(tracks,lag){
 return tracks.filter(t=>lag<=(t.samples.length-1)/4).map(t=>({name:t.name,group:t.group,...msd(t.samples,lag)}))
}
