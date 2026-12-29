export const modes=['Quiet probe','Out and back','Signal dropout','Shared recorder fault']
export function demo(rows,index=1){
 const a=rows.slice(51,72).map(([t,x])=>[t,(x-rows[51][1])*.0625])
 const b=Array.from({length:81},(_,i)=>[a[0][0]+i/120,(index===1?2.4*Math.sin(Math.PI*i/80)**2:0)+.012*Math.sin(9*Math.PI*i/80)])
 return {a,b:b.filter((_,i)=>index!==2||i<20||i>60),independent:index!==3}
}
export function stats(points){
 let lo=Infinity,hi=-Infinity,gap=0
 points.forEach(([t,x],i)=>{lo=Math.min(lo,x);hi=Math.max(hi,x);if(i)gap=Math.max(gap,t-points[i-1][0])})
 return {span:points.length?hi-lo:null,net:points.length?points.at(-1)[1]-points[0][1]:null,gap}
}
export function seriesCSV({a,b}){
 return 'channel,time_s,position_mm\n'+[...a.map(p=>'camera,'+p),...b.map(p=>'probe,'+p)].join('\n')
}
