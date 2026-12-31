// Procedural illustrations, deliberately separate from numerical experiments.
const byId=id=>document.getElementById(id)
const canvas=byId('particles'),ctx=canvas.getContext('2d')
const media=matchMedia('(prefers-reduced-motion: reduce)')
const scenes=[
 ['Collective motion','swarm','Can a swarm adapt to a new disturbance?'],
 ['Helical propulsion','helix','When does a faster drive stop helping?'],
 ['Brownian diffusion','diffusion','Can you tell drift from random motion?']
]
const {cos,sin,PI,sqrt,abs,pow}=Math
let yaw=0,drag=null,detail=95,slowFrames=0
let scene=0,paused=media.matches,visible=false,frame=0,last=0,elapsed=0,seed=8388
const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
const dots=Array.from({length:12800},(_,i)=>{
 const a=2*PI*rand(),b=2*PI*rand(),f=rand(),halo=i%8===0
 return {a,b,c:cos(b),s:sin(b),r:halo?1+rand()*1.3:.99-.52*pow(f,4),f,
  light:rand(),size:halo?.8+pow(rand(),6)*8:.83+2*pow(rand(),3),halo}
})
// Round, softly lit grains at three depths. Prepaint the optics once, then
// project a rotating sheet of particles without a shader or GPU dependency.
function grain(soft) {
 const tile=document.createElement('canvas')
 tile.width=tile.height=40
 const ink=tile.getContext('2d')
 const paint=ink.createRadialGradient(17,15,1,20,20,20)
 const stops=soft?[[0,'#effaffcc'],[.27,'#d6e9fe8c'],[.74,'#94bdd524'],[1,'#abc9de00']]:
 [[0,'#fff'],[.38,'#eff7fc'],[.72,'#a6c0ce'],[.84,'#456579'],[1,'#7299aa00']]
 for(const [at,c] of stops)paint.addColorStop(at,c)
 ink.fillStyle=paint;ink.fillRect(0,0,40,40)
 return tile
}
const bead=grain(false),fog=grain(true)
const steps=340
const ring=Array.from({length:steps},(_,i)=>{
 const a=i*2*PI/steps
 return {a,c:cos(a),s:sin(a)}
})
// Stratified samples along the flow. Travel happens in the common moving frame.
const flow=Array.from({length:steps*95},(_,i)=>{
 const b=rand()*2*PI,edge=rand()
 const r=i%19===0?1+rand()**2*2:1-.91*edge**3
 return {c:r*cos(b),s:r*sin(b),offset:rand()-.5,d:.003+.012*rand()**5,
  brightness:.22+.78*rand(),r}
})
function collective(w,h,t,C,S){
 const size=Math.min(w*.284,h*.42)
 const cs=cos(t*.24),sn=sin(t*.24)
 const layers=Math.min(detail,w<660?56:95)
 for(let k=0;k<steps;k++){
  const base=ring[k],a=base.a+t*.24
  const c=cs*base.c-sn*base.s,s=cs*base.s+sn*base.c
  const twist=2*a+.95*sin(3*a-t*.4)+t*.27
  const P=cos(twist),Q=sin(twist)
  const radius=.984+.08*cos(3*a-t*.3)
  const rise=.28*sin(2*a+.7+t*.31)
  const width=.33+.12*cos(2*a-.3-t*.33)+.036*sin(5*a-t*.21)
  const flare=.5+.5*cos(3*a-.1+t*.3)
  for(let j=0;j<layers;j++){
   const {c:ca,s:sa,offset,d,brightness,r}=flow[k*95+j]
   const b=(ca*Q+sa*P),q=(ca*P-sa*Q)
   const rho=radius+width*q
   const x=rho*c-offset*.021*s,ax=rho*s+offset*.021*c
   const height=rise+width*b*.79
   const y=ax*.58+height*.815,z=ax*.815-height*.58
   const xx=x*C+z*S,zz=z*C-x*S
   const depth=1+.16*zz
   const u=w*.5+size*(xx*.885+y*.465)*depth
   const v=h*.493+size*(y*.885-xx*.465)*depth
   const blur=Math.max(0,abs(zz-.24)-.54)
   const diffuse=r>1.12||blur>.16
   const wide=d*size*depth*(1+blur*4)*(r>1.12?1.8:1)
   ctx.globalAlpha=Math.max(0,Math.min(.97,brightness*(.27+.64*flare+.24*zz+.16*b)*(.43+.57*Math.min(1,r)) / (1+blur*2.5)))
   if(wide<1.5)ctx.fillRect(u,v,1.2,1.2)
   else ctx.drawImage(diffuse?fog:bead,u-wide*.5,v-wide*.5,wide,wide)
  }
 }
}
function draw(){
 const W=canvas.width,H=canvas.height,portrait=innerWidth<=760
 const w=portrait?W*1.12:Math.min(W*.71,H*1.74),h=portrait?H*.91:H*.95
 const cx=portrait?W*.51:W*.5+Math.min(W*.212,411*W/canvas.clientWidth),cy=portrait?H*.47:H*.454
 const u=Math.min(w/3,h/2.52),time=elapsed*.00033
 const C=cos(yaw*PI/180),S=sin(yaw*PI/180)
 ctx.setTransform(1,0,0,1,0,0);ctx.globalAlpha=1;ctx.clearRect(0,0,W,H)
 ctx.globalCompositeOperation='source-over'
 const air=ctx.createRadialGradient(cx,cy,0,cx,cy,w*.71)
 air.addColorStop(0,'#263741');air.addColorStop(.56,'#17242d');air.addColorStop(1,'#0c111500')
 ctx.fillStyle=air;ctx.fillRect(0,0,W,H)
 ctx.translate(cx-w*.5,cy-h*.5)
 ctx.fillStyle='#f2fbff'
 ctx.globalCompositeOperation='lighter'
 if(scene===0)collective(w,h,time,C,S)
 const count=scene===0?3800:w<760?7700:dots.length
 for(let i=0;i<count;i++){
  const {a,b,c,s,r,f,light:L,size,halo}=dots[i]
  let x,y,z,l
  if(scene===0){
   if(!halo||i%3===0||size>3)continue
   const t=a+time*.65,twist=3*t+time*.7
   const orbit=.875+.088*sin(twist)+.04*sin(6*t-time)
   const radius=(.275+.085*cos(2*t+time))*r
   const angle=b+2*t+.22*sin(twist)
   const radial=orbit+radius*cos(angle)
   x=radial*cos(t)
   y=radial*sin(t)*.61+.19*sin(2*t+.6+time*.5)+radius*sin(angle)
   z=sin(t)*.55-radius*cos(angle)
   l=.52+.2*cos(angle-t)+.25*sin(twist+1)+.13*z
  }else if(scene===1){
   const t=a*2.45+time+(i%2)*PI
   x=(a-PI)*.375
   y=.46*sin(t)+.13*c*r
   z=.48*cos(t)+.14*s*r
   l=.56+.4*cos(t)
  }else{
   const t=a+time*.35,v=2*f-1,d=(halo?1.16:.95)*sqrt(L)
   x=d*cos(t)*sqrt(1-v*v)+.075*cos(b+time*4)
   y=v*d+.075*sin(b-time*3)
   z=d*sin(t)*sqrt(1-v*v)
   l=.64+.31*z
  }
  const px3=x*C+z*S
  z=z*C-x*S;x=px3
  const px=w*.5+u*(.919*x+.395*y),py=h*.5+u*(.919*y-.395*x)
  const fade=Math.min(1,px/u*7,(w-px)/u*7,py/u*6,(h-py)/u*6)
  if(fade<=0)continue
  const scale=1+.38*z,blur=halo&&size>4&&abs(z)>.36
  const d=Math.max(1,size*scale*(blur?2:1)*u/220)
  ctx.globalAlpha=Math.min(1,fade*(halo?.54:1)*(.35+.65*L)*Math.max(.1,l))
  if(d<2){ctx.fillRect(px,py,d,d)}
  else ctx.drawImage(blur?fog:bead,px-d*.5,py-d*.5,d,d)
 }
}
function tick(now){
 if(now-last>=1000/30-1){
  if(last){
   const dt=now-last
   elapsed+=Math.min(85,dt)
   // Sustained slow frames reduce the illustration density only.
   if(scene===0&&detail>38){
    slowFrames=dt>48?slowFrames+1:Math.max(0,slowFrames-1)
    if(slowFrames>=6){detail=Math.max(38,Math.floor(detail*.7));slowFrames=0}
   }
  }
  last=now;draw()
 }
 frame=requestAnimationFrame(tick)
}
function sync(){
 cancelAnimationFrame(frame);last=0
 byId('motion').setAttribute('aria-label',paused?'Play animation':'Pause animation')
 if(!paused&&visible&&!document.hidden&&!drag)frame=requestAnimationFrame(tick)
}
// Rotate all three illustrations around their vertical axis.
// A manual turn holds the current instant until pointer release.
function turn(deg){
 yaw=Math.round(deg)
 canvas.setAttribute('aria-valuenow',yaw)
 canvas.setAttribute('aria-valuetext',yaw+' degrees')
 const degrees=String(yaw).padStart(3,'0')+'°'
 byId('degrees').textContent=degrees
 byId('resetView').setAttribute('aria-label',degrees+' · Reset rotation')
 byId('yawTick').setAttribute('transform','translate('+yaw*80/360+' 0)')
 draw()
}
canvas.addEventListener('pointerdown',e=>{
 if(!e.isPrimary||e.button!==0||drag)return
 canvas.setPointerCapture(e.pointerId)
 drag={id:e.pointerId,x:e.clientX,yaw}
 sync()
})
canvas.addEventListener('pointermove',e=>{
 if(e.pointerId!==drag?.id)return
 const next=drag.yaw+360*(e.clientX-drag.x)/canvas.clientWidth
 turn((next%360+360)%360)
})
canvas.addEventListener('lostpointercapture',e=>{
 if(e.pointerId===drag?.id){drag=null;sync()}
})
canvas.addEventListener('keydown',e=>{
 if(e.altKey||e.ctrlKey||e.metaKey)return
 const keys={ArrowLeft:-5,ArrowRight:5,ArrowUp:5,ArrowDown:-5,PageUp:45,PageDown:-45,Home:-yaw,End:360-yaw}
 if(!Object.hasOwn(keys,e.key))return
 e.preventDefault();turn(Math.min(360,Math.max(0,yaw+keys[e.key])))
})
function select(diff){
 scene=(scene+diff+scenes.length)%scenes.length;elapsed=0
 byId('figNumber').textContent='0'+(scene+1)+' / 03'
 byId('figLink').href='/investigations/'+scenes[scene][1]
 byId('figLink').querySelector('span').textContent=scenes[scene][0]
 byId('figQuestion').textContent=scenes[scene][2]
 turn(0)
}
byId('resetView').onclick=()=>turn(0)
byId('motion').onclick=()=>{paused=!paused;sync()}
byId('nextFig').onclick=()=>select(1)
byId('prevFig').onclick=()=>select(-1)
media.addEventListener('change',()=>{paused=media.matches;sync()})
document.addEventListener('visibilitychange',sync)
new MutationObserver(draw).observe(document.documentElement,{attributeFilter:['data-theme']})
new ResizeObserver(()=>{
 const dpr=Math.min(2,devicePixelRatio,2000/canvas.clientWidth)
 canvas.width=Math.round(canvas.clientWidth*dpr);canvas.height=Math.round(canvas.clientHeight*dpr)
 draw()
}).observe(canvas)
new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;sync()}).observe(canvas)
sync()
turn(0)
