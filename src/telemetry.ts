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
export function graph(el:HTMLCanvasElement,frames:Frame[],index:number,key:string,events:Event[]){
 if(!frames.length)return
 const w=el.clientWidth,h=el.clientHeight,d=Math.min(2,devicePixelRatio)
 if(!w||h<2)return
 if(el.width!==Math.floor(w*d)||el.height!==Math.floor(h*d)){el.width=w*d;el.height=h*d}
 const c=el.getContext('2d')!;c.setTransform(d,0,0,d,0,0);c.clearRect(0,0,w,h)
 const X=(i:number)=>76+(w-84)*i/Math.max(1,frames.length-1)
 const aa=frames.map(p=>yValue(p.a,key,p)),bb=frames[0].b&&key!=='delta'?frames.map(p=>yValue(p.b!,key,p)):[]
 let lo=Math.min(...aa,...bb),hi=Math.max(...aa,...bb)
 const Y=(v:number)=>h-7-(h-28)*(v-lo)/(hi-lo||1)
 const light=document.documentElement.dataset.theme==='light'
 c.font='11px monospace';c.fillStyle=light?'#374d66':'#afc7e1'
 c.fillText(units[key],1,11)
 c.fillText(fmt(hi),1,Math.min(27,h-15));c.fillText(fmt(lo),1,h-3)
 c.strokeStyle=light?'#dce6ef':'#2d4054';c.lineWidth=1
 for(let j=0;j<4;j++){c.beginPath();c.moveTo(76,21+(h-28)*j/3);c.lineTo(w,21+(h-28)*j/3);c.stroke()}
 c.fillText('A  '+fmt(aa[index]),76,11)
 if(bb.length){c.fillStyle=light?'#8e4910':'#ffbd80';c.fillText('B  '+fmt(bb[index]),184,11)}
 for(const e of events){c.fillStyle='#e8694f';c.fillRect(X(e.t*50),16,2,h-16)}
 ;[aa,bb].forEach((a,i)=>{c.strokeStyle=i?'#ed9d54':light?'#047b75':'#4bedd3';c.lineWidth=1.55;c.beginPath();a.forEach((v,j)=>c.lineTo(X(j),Y(v)));c.stroke()})
 c.fillStyle=light?'#173590':'#ecfbff';c.fillRect(X(index)-1,12,1,h-12)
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
   c.fillStyle='#07192a';c.fillRect(0,0,320,170)
   for(let j=0;j<320;j+=18){c.fillStyle='#213e50';c.fillRect(j,40,1,90);c.fillRect(j,129,7,4)}
   c.fillStyle='#1b4655';c.fillRect(0,46,320,74)
   const grad=c.createLinearGradient(0,58,0,110)
   grad.addColorStop(0,'#98b8ca');grad.addColorStop(.33,'#f0f7fc');grad.addColorStop(1,'#42526b')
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
  c.fillStyle='#07192a';c.fillRect(0,0,320,36);c.fillRect(0,136,320,34)
  c.fillStyle='#d9eefd';c.font='bold 17px monospace';c.fillText('VIRTUAL · '+frame.flag,10,24)
  c.fillStyle='#48fedd';c.fillText('Filter  '+fmt(frame.estimate,4)+' mm',10,160)
  if(frame.estimate!=null){c.fillStyle='#49edca';c.fillRect(160+frame.estimate/span*288,36,2,12)}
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
