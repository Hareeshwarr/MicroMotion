const blue='#74c9f9'
export function chart(el,label){
 const c=document.createElement('canvas')
 el.replaceChildren(c)
 c.setAttribute('aria-label',label)
 const ctx=c.getContext('2d')
 return function paint(lines,{time,seek,unit='mm',events=[],axis='s',max=2}={}){
 const w=c.clientWidth,h=c.clientHeight
 if(w<1)return
 const ratio=Math.min(devicePixelRatio,2)
 if(c.width!==Math.floor(w*ratio)||c.height!==Math.floor(h*ratio)){
 c.width=w*ratio;c.height=h*ratio
 }
 ctx.setTransform(ratio,0,0,ratio,0,0);ctx.clearRect(0,0,w,h)
 const ink=getComputedStyle(el).color
 let lo=0,hi=0
 for(const line of lines)for(const r of line.data){lo=Math.min(lo,r[1]);hi=Math.max(hi,r[1])}
 if(lo===hi)hi++
 const X=x=>54+(w-76)*x/max,Y=y=>h-30-(h-67)*(y-lo)/(hi-lo)
 ctx.font='11px Geist, monospace';ctx.fillStyle=ink;ctx.strokeStyle=ink
 ctx.globalAlpha=.75;ctx.fillText(unit,8,16)
 for(let i=0;i<=4;i++){
 const y=lo+(hi-lo)*i/4,py=Y(y),x=max*i/4
 ctx.globalAlpha=.14;ctx.fillRect(54,py,w-76,1)
 ctx.globalAlpha=.8
 ctx.fillText(y.toFixed(Math.abs(y)<100?1:0),6,py+4)
 ctx.fillText(Number(x.toFixed(2))+(i===4?axis:''),X(x)-10,h-9)
 }
 ctx.globalAlpha=1
 for(const t of events)ctx.fillRect(X(t),22,1,7)
 for(const {data,dashed,signal,dots} of lines){
 ctx.strokeStyle=ctx.fillStyle=signal?blue:ink
 ctx.lineWidth=1.7;ctx.setLineDash(dashed?[5,5]:[])
 ctx.beginPath()
 data.forEach(([x,y],i)=>{
 if(dots){ctx.moveTo(X(x)+4,Y(y));ctx.arc(X(x),Y(y),4,0,Math.PI*2)}
 else ctx[i?'lineTo':'moveTo'](X(x),Y(y))
 })
 if(dots)ctx.fill();else ctx.stroke()
 }
 if(time!=null){
 ctx.fillStyle=ink;ctx.fillRect(X(time),27,1,h-54)
 c.onclick=e=>seek?.(Math.max(0,Math.min(1,(e.offsetX-54)/(w-76))))
 }
 }
}
