// All scene coordinates are micrometres. One image cache per live canvas.
// The particle paths come from the simulation snapshots, never interpolated data.
const W=600,H=270,TAU=2*Math.PI
const layers=new WeakMap()
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x))
function circle(c,x,y,r,fill,stroke,w){
 c.beginPath();c.arc(x,y,r,0,TAU)
 if(fill){c.fillStyle=fill;c.fill()}
 if(stroke){c.lineWidth=w;c.strokeStyle=stroke;c.stroke()}
}
function line(c,x,y,a,b){c.moveTo(x,y);c.lineTo(a,b)}
function stops(g,colors){
 for(let i=0;i<colors.length;i++)g.addColorStop(i/(colors.length-1),colors[i])
 return g
}

function grid(c,px,light){
 c.fillStyle=light?'#fafafa':'#08080a'
 c.fillRect(0,0,W,H)
 c.save()
 c.translate(W/2,H/2)
 for(const major of [false,true]){
  c.strokeStyle=light?'#09090b':'#e5e5e8'
  c.globalAlpha=major ? .093 : .046
  c.lineWidth=Math.max(.47,.8*px)
  c.beginPath()
  for(let j=-12;j<=12;j++){
   if(major!==(j%4===0))continue
   line(c,j*25,-H/2,j*25,H/2)
   if(Math.abs(j)<=5)line(c,-W/2,j*25,W/2,j*25)
  }
  c.stroke()
 }
 c.globalAlpha=.39;c.lineWidth=Math.max(px*.85,.6);c.beginPath()
 const increment=px>1.35?20:10
 for(let x=increment;x<W;x+=increment){
  const length=(x%100===0?6:x%50===0?4:2)*Math.max(.72,px)
  line(c,x-W/2,-H/2,x-W/2,length-H/2)
 }
 for(let y=increment;y<H;y+=increment){
  const length=(y%100===0?6:y%50===0?4:2)*Math.max(.72,px)
  line(c,-W/2,y-H/2,length-W/2,y-H/2)
 }
 c.stroke();c.restore()
}

// Integrate the model's bilinearly sampled velocity in normalised arc length.
// Streamlines show direction only. Arrows and path counts do not encode speed.
function streamlines(c,env,cfg,px,light){
 const {cols,rows,u,v}=env
 if(!u||!v||cols<2||rows<2||!cfg.flow)return
 const sx=(cols-1)/W,sy=(rows-1)/H
 function dir(x,y){
  if(x<0||x>W||y<0||y>H)return null
  x*=sx;y*=sy
  const a=Math.min(Math.floor(x),cols-2),b=Math.min(Math.floor(y),rows-2)
  const i=b*cols+a,dx=x-a,dy=y-b
  const interp=f=>(1-dy)*((1-dx)*f[i]+dx*f[i+1])+dy*((1-dx)*f[i+cols]+dx*f[i+cols+1])
  const vx=interp(u),vy=interp(v),len=Math.hypot(vx,vy)
  return len>1e-6?[vx/len,vy/len]:null
 }
 const n=clamp(Math.round(24/px),13,34),arrows=[]
 c.save()
 c.strokeStyle=c.fillStyle=light?'#16161a':'#d6d6df'
 c.globalAlpha=light ? .205 : .235;c.lineWidth=clamp(.78*px,.42,1.2)
 c.beginPath()
 for(let j=0;j<n;j++){
  let x=cfg.flow<0?W-1:1,y=(j+.5)*H/n,mark=42+(j*37)%77
  c.moveTo(x,y)
  for(let k=0;k<540;k++){
   const start=dir(x,y)
   if(!start)break
   const step=dir(x+start[0],y+start[1])
   if(!step)break
   x+=step[0]*2;y+=step[1]*2
   if(cfg.obs.some(([a,b,r])=>(x-a)**2+(y-b)**2<r*r))break
   c.lineTo(x,y)
   mark-=2
   if(mark<=0){
    if(x>10&&x<W-10&&y>10&&y<H-10)arrows.push([x,y,...step])
    mark=155
   }
  }
 }
 c.stroke();c.globalAlpha=.46;c.beginPath()
 const s=clamp(px,.72,1.3)
 for(const [x,y,a,b] of arrows){
  c.moveTo(x+3*s*a,y+3*s*b)
  c.lineTo(x-3*s*a-1.65*s*b,y-3*s*b+1.65*s*a)
  c.lineTo(x-3*s*a+1.65*s*b,y-3*s*b-1.65*s*a)
  c.closePath()
 }
 c.fill();c.restore()
}

function pillar(c,[x,y,r],px){
 c.save();c.translate(x,y)
 const edge=clamp(px,.65,1.6)
 const shadow=c.createRadialGradient(0,0,r*.83,0,0,r*1.14)
 shadow.addColorStop(0,'#000c');shadow.addColorStop(1,'#0000')
 circle(c,0,r*.035,r*1.14,shadow)
 const bevel=stops(c.createLinearGradient(-r*.58,-r*.8,.64*r,.78*r),
  ['#68686b','#f6f6f8','#8b8b8d','#434347','#252527','#858589','#404044'])
 circle(c,0,0,r,bevel,'#000b',edge)
 circle(c,0,0,r*.945,'#131315','#ffffff65',edge*.7)
 const face=stops(c.createLinearGradient(-r*.4,-r*.96,.45*r,r),
  ['#56565a','#38383c','#2c2c30','#222226','#151517'])
 circle(c,0,0,r*.916,face,'#a4a4a8',edge*.6)
 c.globalAlpha=.14;c.strokeStyle='#d5d5d7';c.lineWidth=.48*edge
 c.beginPath()
 for(let rad=r*.43;rad<r*.894;rad+=1.55*edge){
  c.moveTo(rad,0);c.arc(0,0,rad,0,TAU)
 }
 c.stroke();c.globalAlpha=.62
 c.beginPath();c.arc(0,0,r*.9,Math.PI*1.11,Math.PI*1.52)
 c.lineWidth=edge;c.stroke()
 c.restore()
}
function reticle(c,[x,y,r],px,light){
 const ink=light?'#18181b':'#fafafa',s=clamp(px,.68,1.45)
 c.save();c.translate(x,y)
 circle(c,0,0,r,light?'#1515170f':'#f8f8fa14',ink,s*1.23)
 c.setLineDash([s*2,s*3]);c.globalAlpha=.68
 circle(c,0,0,r*.76,null,ink,s*.83)
 c.setLineDash([]);c.globalAlpha=1
 c.lineWidth=1.65*s;c.beginPath()
 for(let i=0;i<4;i++){
  line(c,r*.55,0,r+4.6*s,0)
  c.rotate(Math.PI/2)
 }
 c.stroke();circle(c,0,0,2.6*s,ink)
 c.restore()
}
function handle(c,[x,y,r],px,light,selected){
 const ink=light?'#171719':'#fafafa',s=clamp(px,.7,1.65)
 c.save();c.translate(x,y)
 if(selected){
  c.setLineDash([4*s,3*s])
  circle(c,0,0,r+5*s,null,ink,s)
  c.setLineDash([])
  for(let i=0;i<4;i++){
   circle(c,r+5*s,0,2.5*s,ink,light?'#fff':'#000',.75*s)
   c.rotate(Math.PI/2)
  }
 }
 if(!selected)c.globalAlpha=.73
 circle(c,0,0,9.3*s,'#121215','#ccc',.8*s)
 c.fillStyle='#fff'
 for(let i=-1;i<=1;i++)
  for(let j=-1;j<=1;j++)
   circle(c,i*4*s,j*4*s,1.05*s,'#fff')
 c.restore()
}
function scene(c,cfg,env,opts,px){
 const light=!!opts.light
 grid(c,px,light)
 if(env&&opts.flow!==false)streamlines(c,env,cfg,px,light)
 cfg.obs.forEach(obs=>pillar(c,obs,px))
 reticle(c,cfg.target,px,light)
}
function scaleBar(c,cfg,px,light){
 const length=px>1?100:50,em=clamp(12*px,7,23)
 const ink=light?'#121214':'#f5f5f7'
 const start=em
 c.save()
 const corner=[[start,H-start],[W-length-start,H-start],[start,start+1.5*em],[W-length-start,start+1.5*em]]
 const [x,y]=corner.find(([x,y])=>[...cfg.obs,cfg.target].every(([a,b,r])=>
  Math.hypot(a-clamp(a,x,x+length),b-clamp(b,y-1.5*em,y))>r+em*.5))||corner[0]
 c.textAlign='center';c.font='500 '+em+'px "Geist Mono",monospace'
 c.strokeStyle=light?'#fafafa':'#08080a';c.fillStyle=ink
 c.lineJoin='round';c.lineWidth=4*px
 c.strokeText(length+' µm',x+length/2,y-em*.57)
 c.fillText(length+' µm',x+length/2,y-em*.57)
 c.beginPath();c.moveTo(x,y-em*.32);c.lineTo(x,y);c.lineTo(x+length,y);c.lineTo(x+length,y-em*.32)
 c.stroke();c.lineWidth=1.35*px;c.strokeStyle=ink;c.stroke()
 c.restore()
}

function swarm(c,h,index,key,opts,px){
 const frame=h[index]?.[key]
 if(!frame)return
 const {x,y,arrived}=frame,n=x.length
 const guided=key==='guided',light=opts.light
 const ink=guided?(light?'#005784':'#91d1fd'):(light?'#151519':'#fcfcff')
 const k=clamp(px,.65,1.42)
 const radius=clamp(2.5*Math.sqrt(72/Math.max(1,n)),1.4,3)*k
 c.save();c.fillStyle=c.strokeStyle=ink;c.lineCap='round';c.lineJoin='round'
 if(index>0&&opts.trails!==false){
  c.lineWidth=clamp(px*1.1,.65,1.55)
  const stride=Math.max(1,Math.ceil(n/155))
  for(let band=0;band<5;band++){
   const last=index-12*band,first=Math.max(0,last-12)
   if(last<=first)break
   c.globalAlpha=[.47,.29,.18,.105,.057][band];c.beginPath()
   for(let i=0;i<n;i+=stride){
    const p=h[first]?.[key]
    if(!p||p.arrived?.[i])continue
    c.moveTo(p.x[i],p.y[i])
    for(let j=first+1;j<=last;j++){
     const f=h[j]?.[key]
     if(!f)break
     c.lineTo(f.x[i],f.y[i])
     if(f.arrived?.[i])break
    }
   }
   c.stroke()
  }
 }
 for(const done of [true,false]){
  c.beginPath()
  for(let i=0;i<n;i++){
   if(!!arrived?.[i]!==done)continue
   c.moveTo(x[i]+radius,y[i]);c.arc(x[i],y[i],radius,0,TAU)
  }
  c.globalAlpha=done ? .34 : .95
  if(guided){c.fill();c.lineWidth=.54*k;c.strokeStyle=light?'#fff':'#050608';c.stroke()}
  else {
   c.lineWidth=clamp(radius*.56,.9*k,1.5*k)
   if(light){
    c.strokeStyle='#fff8';c.lineWidth+=k;c.stroke()
    c.strokeStyle=ink;c.lineWidth-=k
   }
   c.stroke()
  }
 }
 c.restore()
}

export function paint(canvas,cfg,env,history,index,opts={}){
 const c=canvas.getContext('2d')
 if(!c)return
 const width=canvas.clientWidth||canvas.getBoundingClientRect?.().width||W
 const dpr=clamp(globalThis.devicePixelRatio||1,1,3)
 const w=clamp(Math.round(width*dpr),1,4800),h=Math.max(1,Math.round(w*H/W))
 if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
 const px=W/width
 const key=JSON.stringify([width,w,cfg.flow,cfg.obs,cfg.target,!!opts.light,opts.flow!==false])
 let cache=layers.get(canvas)
 if(!cache||cache.key!==key||cache.env!==env){
  const layer=cache?.layer||canvas.ownerDocument?.createElement('canvas')||new canvas.constructor(w,h)
  if(layer.width!==w||layer.height!==h){layer.width=w;layer.height=h}
  const ctx=layer.getContext('2d')
  ctx.setTransform(w/W,0,0,h/H,0,0)
  scene(ctx,cfg,env,opts,px)
  cache={key,env,layer};layers.set(canvas,cache)
 }
 c.save();c.setTransform(1,0,0,1,0,0)
 c.drawImage(cache.layer,0,0)
 c.setTransform(w/W,0,0,h/H,0,0)
 const i=clamp(Math.floor(index)||0,0,history.length-1)
 if(opts.mode!=='guided')swarm(c,history,i,'direct',opts,px)
 if(opts.mode!=='direct')swarm(c,history,i,'guided',opts,px)
 if(opts.editing){
  cfg.obs.forEach((ob,j)=>handle(c,ob,px,opts.light,j===opts.selected))
  handle(c,cfg.target,px,opts.light,opts.selected===-1)
 }
 scaleBar(c,cfg,px,opts.light)
 c.restore()
}
