export function validate(rows,min=3,max=30000,ordered=false){
 if(!Array.isArray(rows)||rows.length<min||rows.length>max)throw Error('Expected '+min+' to '+max+' rows.')
 for(const [i,p] of rows.entries()){
  if(!Array.isArray(p)||p.length!==2||p.some(v=>!Number.isFinite(v)||Math.abs(v)>1e9))throw Error('Invalid numbers in row '+(i+1))
  if(i&&(p[0]<=rows[i-1][0]||ordered&&p[1]<=rows[i-1][1]))throw Error('Times must increase at row '+(i+1))
 }
 return rows
}
export function parse(text,pulses=false){
 if(typeof text!=='string'||text.length>2e6)throw Error('File exceeds 2 MB.')
 const lines=text.trim().split(/\r?\n/)
 if(!pulses&&lines.shift().trim()!=='time_s,position_mm')throw Error('Expected header time_s,position_mm')
 const data=lines.map(line=>line.split(',').map(x=>/^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(x.trim())?Number(x):NaN))
 return pulses?validate(data,2,100,true):validate(data)
}
export function alignPair({a,b,pulses,limit}){
 validate(a);validate(b);validate(pulses,2,100,true)
 if(!(Number.isFinite(limit)&&limit>=.001&&limit<=1000))throw Error('Check the timing tolerance.')
 const [x0,y0]=pulses[0],[x1,y1]=pulses.at(-1)
 const rate=(x1-x0)/(y1-y0),map=t=>x0+(t-y0)*rate
 if(!(rate>.1&&rate<10))throw Error('Clock rates differ by a factor of ten or more. Check units.')
 const errors=pulses.slice(1,-1).map(([x,y])=>1000*(map(y)-x))
 const worst=errors.length?Math.max(...errors.map(Math.abs)):null
 const ca=a.filter(([t])=>t>=x0&&t<=x1),pr=b.filter(([t])=>t>=y0&&t<=y1).map(([t,v])=>[map(t),v])
 if(ca.length<3||pr.length<3||Math.max(ca[0][0],pr[0][0])>=Math.min(ca.at(-1)[0],pr.at(-1)[0]))throw Error('Insufficient overlap inside the timing pulses.')
 validate(pr)
 return {a:ca,b:pr,rate,offset:x0-y0*rate,worst,errors,ok:worst!==null&&worst<=limit+1e-7}
}
export function fixture(){
 const time=t=>.18+1.001*t
 function pos(t){return 3*t-3*[1,4,7].reduce((s,u)=>s+Math.min(1,Math.max(0,t-u)),0)}
 const a=Array.from({length:271},(_,i)=>[i/30,pos(i/30)+.012*Math.sin(i*2)])
 const b=[]
 for(let i=0;i<=1080;i++){
  const t=i/120
  if(t>7.25&&t<7.75)continue
  b.push([time(t),pos(t)+.011*Math.cos(1.23*i)+(t>=4&&t<=5?2.4*Math.sin((t-4)*Math.PI)**2:0)])
 }
 return {a,b,pulses:[0,3,6,9].map(t=>[t,+time(t).toFixed(6)]),limit:5,origin:'Synthetic'}
}
export const key='mm.pair.1'
export function getPair(){
 const data=JSON.parse(sessionStorage.getItem(key)||'null')||fixture()
 alignPair(data);return data
}
export function decimate(p){
 if(p.length<=1200)return p
 const out=[],step=Math.ceil(p.length/600)
 for(let i=0;i<p.length;i+=step){
  const s=p.slice(i,i+step)
  out.push(s.reduce((a,b)=>a[1]<b[1]?a:b),s.reduce((a,b)=>a[1]>b[1]?a:b))
 }
 return out
}
