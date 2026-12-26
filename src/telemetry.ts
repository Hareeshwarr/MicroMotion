export type Reading = {
 x:number; y:number; z:number; v:number; acc:number; stroke:number; energy:number; force:number;
 re:number|null; pe:number|null; mason:number|null; residual:number; hz:number; faults:string[];
 q:number[]; angle:number; radii:number[]; series?:Float64Array
}
export type Frame = {t:number; a:Reading; b:Reading|null; measurement?:number|null; estimate?:number|null; flag?:string}
type Event = {t:number,key:string}
export const fmt=(v:number|null|undefined,n=3)=>v==null||!Number.isFinite(v)?'—':(v!==0&&(Math.abs(v)<10**-n||Math.abs(v)>1e4)?v.toExponential(2):String(+v.toFixed(n)))
const units:Record<string,string>={x:'mm',v:'mm/s',acc:'mm/s²',force:'mN',energy:'µJ',delta:'mm',eff:'mm/µJ'}
function yValue(d:Reading,key:string,frame:Frame){
 if(key==='delta')return d.x-(frame.b?.x??frame.a.x)
 if(key==='eff')return d.energy>1e-10?Math.abs(d.x)/d.energy:0
 return +d[key as keyof Reading]!
}
export function graph(el:HTMLCanvasElement,frames:Frame[],index:number,key:string,events:Event[],micro=false){
 const factor=micro&&units[key]?.startsWith('mm')?1000:1
 if(!frames.length)return
 const w=el.clientWidth,h=el.clientHeight,d=Math.min(2,devicePixelRatio)
 if(!w||h<2)return
 if(el.width!==Math.floor(w*d)||el.height!==Math.floor(h*d)){el.width=w*d;el.height=h*d}
 const c=el.getContext('2d')!;c.setTransform(d,0,0,d,0,0);c.clearRect(0,0,w,h)
 const left=w<450?42:55,right=w-18,top=10,base=h-20
 const duration=frames.at(-1)!.t||.02
 const X=(t:number)=>left+(right-left)*t/duration
 const light=document.documentElement.dataset.theme==='light'
 const channel:{[key:string]:number}={x:1,v:2,acc:3,force:5}
 const paths:Array<[number,number][]>=[],col=channel[key]
 let lo=Infinity,hi=-Infinity
 for(const side of ['a','b'] as const){
  if(side==='b'&&(!frames[0].b||key==='delta'))continue
  const points:[number,number][]=[]
  for(const frame of frames){
   const value=frame[side]!
   const raw=value.series
   if(col&&raw?.length&&duration<=3){
    for(let j=0;j<raw.length;j+=6)points.push([raw[j],raw[j+col]])
   }else points.push([frame.t,yValue(value,key,frame)])
  }
  for(const [,v] of points){lo=Math.min(lo,v);hi=Math.max(hi,v)}
  paths.push(points)
 }
 const Y=(v:number)=>base-5-(base-top-10)*(v-lo)/(hi-lo||1)
 c.lineWidth=1;c.font='11px "SF Mono","JetBrains Mono","Geist Mono",monospace';c.fillStyle=light?'#6e6e73':'#8e8e93';c.strokeStyle=light?'#dddddf':'#222225'
 c.textAlign='right'
 for(let j=0;j<3;j++){
  const y=top+(base-top)*j/2
  c.fillText(fmt((hi-(hi-lo)*j/2)*factor,1),left-9,y+4)
  c.beginPath();c.moveTo(left,y);c.lineTo(right,y);c.stroke()
 }
 const count=w<450?4:6
 c.textAlign='center'
 for(let j=0;j<=count;j++){
  const x=X(duration*j/count)
  c.fillText((duration*j/count).toFixed(duration<.06?3:duration<.6?2:1)+'s',x,h-3)
  c.beginPath();c.moveTo(x,top);c.lineTo(x,base);c.stroke()
 }
 paths.forEach((points,i)=>{
  c.strokeStyle=i?(light?'#1d1d1f':'#fff'):(light?'#155077':'#c1e5ff')
  c.setLineDash(i?[5,4]:[])
  c.lineWidth=1.45;c.lineJoin='round';c.beginPath()
  points.forEach(([t,v],j)=>c.lineTo(X(t),Y(v)))
  c.stroke()
  c.setLineDash([])
 })
 for(const e of events){c.fillStyle='#ef4444';c.fillRect(X(e.t),top,2,base-top)}
 const x=X(frames[index].t)
 c.fillStyle=light?'#1d1d1f':'#fff';c.fillRect(x-.65,3,1.3,base-3);c.beginPath();c.moveTo(x-5,1);c.lineTo(x+5,1);c.lineTo(x+5,6);c.lineTo(x,11);c.lineTo(x-5,6);c.fill()
 const value=document.getElementById('reading')
 if(value)value.textContent=paths.map((_,i)=>fmt(factor*yValue(i?frames[index].b!:frames[index].a,key,frames[index]),2)).join(' / ')+' '+(factor===1000?units[key].replace('mm','µm'):units[key])
}
export class Camera {
 private prior=0
 private cov=1
 private count=0
 private canvas:HTMLCanvasElement
 constructor(el:HTMLCanvasElement){this.canvas=el}
 sample(frame:Frame,span:number,recall=false){
  // Fixed side microscope. Render, then recover the marker centroid from pixels only.
  const c=this.canvas.getContext('2d',{willReadFrequently:true})!
  const lost=frame.a.faults.includes('bubble'),glare=frame.a.faults.includes('glare'),freeze=frame.a.faults.includes('freeze')
  if(!freeze||recall||!this.count){
   const x=recall&&freeze&&frame.measurement!=null?frame.measurement:frame.a.x
   const q=160+(x/span)*288
   c.fillStyle='#0c0c0e';c.fillRect(0,0,320,170)
   for(let j=0;j<320;j+=18){c.fillStyle='#3a393d';c.fillRect(j,40,1,90);c.fillRect(j,129,7,4)}
   c.fillStyle='#383839';c.fillRect(0,46,320,74)
   const grad=c.createLinearGradient(0,58,0,110)
   grad.addColorStop(0,'#a8aaab');grad.addColorStop(.33,'#f0f7fc');grad.addColorStop(1,'#47494b')
   c.fillStyle=grad;c.beginPath();c.roundRect(q-40,58,80,52,26);c.fill()
   c.fillStyle='#fb6829';c.beginPath();c.arc(q,84,8,0,Math.PI*2);c.fill()
   if(lost){c.fillStyle='#668795';c.beginPath();c.arc(q,84,33,0,Math.PI*2);c.fill()}
   if(glare){c.fillStyle='#faffff';c.fillRect(0,53,320,60)}
  }
  const pixels=c.getImageData(0,50,320,67).data
  let n=0,sum=0
  for(let i=0;i<pixels.length;i+=4)if(pixels[i]>218&&pixels[i+1]<145&&pixels[i+2]<99){n++;sum+=(i/4)%320+.5}
  if(!recall){
   const z=n>=165?(sum/n-160)*span/288:null
   frame.measurement=z
   this.cov+=(span/320)**2*3
   if(z!==null){
    const gain=this.cov/(this.cov+(span/320)**2)
    this.prior=this.count?this.prior+gain*(z-this.prior):z
    this.cov*=(1-gain);this.count++
   }
   frame.estimate=z===null?null:this.prior
   frame.flag=freeze?'Injected freeze':glare?'Glare':lost?'Occluded':z==null?'Outside view':'Accepted'
  }
  c.fillStyle='#0c0c0e';c.fillRect(0,0,320,36);c.fillRect(0,136,320,34)
  c.fillStyle='#dedede';c.font='bold 17px monospace';c.fillText('VIRTUAL · '+frame.flag,10,24)
  c.fillStyle='#c1e5ff';c.fillText('Filter  '+fmt(frame.estimate,4)+' mm',10,160)
  if(frame.estimate!=null){c.fillStyle='#c1e5ff';c.fillRect(160+frame.estimate/span*288,36,2,12)}
 }
}
export function compact(frames:Frame[]){
 return JSON.parse(JSON.stringify(frames,(k,v)=>k==='series'?undefined:typeof v==='number'?+v.toPrecision(7):v))
}
export function csv(frames:Frame[]){
 const lines=['trial,time_s,x_mm,v_mm_s,acc_mm_s2,stroke_mm,force_mN,energy_uJ,camera_mm,filter_mm,quality,faults']
 for(const k of ['a','b'] as const)for(const f of frames){
  const d=f[k];if(!d)continue
  const a=d.series?.length?d.series:[f.t,d.x,d.v,d.acc,d.stroke,d.force]
  for(let i=0;i<a.length;i+=6){
   const last=i+6===a.length,cam=last&&k==='a'
   lines.push([k,...a.slice(i,i+6),last?d.energy:'',cam?f.measurement:'',cam?f.estimate:'',cam?f.flag:'',d.faults.join('|')].join(','))
  }
 }
 return lines.join('\n')
}
