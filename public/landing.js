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
let yaw=0,drag=null
let scene=0,paused=media.matches,visible=false,frame=0,last=0,elapsed=0,seed=8388
const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
const dots=Array.from({length:12800},(_,i)=>{
 const a=2*PI*rand(),b=2*PI*rand(),f=rand(),halo=i%8===0
 return {a,b,c:cos(b),s:sin(b),r:halo?1+rand()*1.3:.99-.52*pow(f,4),f,
  light:rand(),size:halo?.8+pow(rand(),6)*8:.83+2*pow(rand(),3),halo}
})
// Prepaint a steel bead and a defocused bead once. No textures or network requests.
function sprite(blur,dark=false){
 const c=document.createElement('canvas');c.width=c.height=48
 const g=c.getContext('2d'),fill=g.createRadialGradient(blur?24:16,blur?24:12,1,24,24,23)
 const stops=blur?[[0,'#ddd'],[.5,'#aaa9'],[1,'#8880']]:[[0,'white'],[.32,'#eee'],[.77,'#555'],[.92,'#888'],[1,'#ddd']]
 for(const [p,col] of stops)fill.addColorStop(p,col)
 g.fillStyle=fill;g.beginPath();g.arc(24,24,23,0,PI*2);g.fill()
 if(dark){g.globalCompositeOperation='source-in';g.fillStyle='#4a311f';g.fillRect(0,0,48,48)}
 return c
}
const bead=sprite(false),fog=sprite(true),ink=sprite(false,true),mist=sprite(true,true)
// The swarm is a family of closed streamlines on a twisted, corrugated torus.
// Share the moving frame across filaments so rotation stays responsive on touch.
const steps=240,ring=Array.from({length:steps+1},(_,i)=>{
 const a=i*2*PI/steps
 return {a,c:cos(a),s:sin(a)}
})
function collective(w,h,t,C,S,light){
 const frame=ring.map(({a,c,s})=>{
  const twist=3*a-t, bend=2*a+t*.6
  const radius=.91+.087*cos(twist)+.053*sin(bend)
  const height=.26*sin(2*a+.6+t*.5)+.07*cos(twist)
  const width=.32+.108*cos(2*a-.62-t*.67)+.037*sin(5*a+t)
  const phase=2*a+.74*sin(twist)+t
  return {s,c,radius,height,width,p:cos(phase),q:sin(phase),flute:sin(5*a+t),side:cos(5*a+t)}
 })
 const n=w<600?106:164
 const ink=light?'#412316':'#efc59a'
 ctx.strokeStyle=ink;ctx.fillStyle=ink
 ctx.globalCompositeOperation='source-over'
 // Each filament has a different balance of copper and oxide.
 const pigment=light?['#39271a','#63371e','#7f381c','#a1461a','#b65322','#c27544']:['#97512d','#b96c42','#d28951','#e5ac76','#efc99e','#f3daba']
 const size=Math.min(w/3.13,h/2.53)
 const drift=.16*cos(t)*C
 for(let j=0;j<n;j++){
  const v=j*2*PI/n,A=cos(v),B=sin(v)
  const strength=.5+.5*cos(v*7+.45*sin(v*5)+t)
  const band=1+.06*cos(7*v)+.085*sin(3*v)
  const patina=.5+.5*cos(v*3-t*.5)
  ctx.strokeStyle=pigment[Math.round(5*(patina*.54+strength*.46))]
  ctx.beginPath()
  for(let k=0;k<=steps;k++){
   const m=frame[k]
   const q=m.p*A-m.q*B, b=m.q*A+m.p*B
   const strand=m.width*(band+.095*(m.flute*q+m.side*b))
   const r=m.radius+q*strand
   const x=r*m.c,z=r*m.s*.79-(m.height+b*strand)*.61
   const y=r*m.s*.61+(m.height+b*strand)*.79
   const xx=x*C+z*S
   const px=w*.5+size*(.904*xx+.427*y-drift),py=h*.51+size*(.904*y-.427*xx)
   ctx.lineTo(px,py)
   if((k+j*3)%7===0){
    const shine=.5+.5*cos(k*.19+j*1.77+t*4)
    const depth=.7+.3*(z*C-x*S)
    const d=Math.max(.82,size*.008*depth*(.48+shine*shine))
    ctx.globalAlpha=Math.min(.96,.24+.72*shine*depth)
    ctx.fillRect(px-d/2,py-d/2,d,d)
   }
  }
  ctx.globalAlpha=.23+.57*strength**2
  ctx.lineWidth=Math.max(.55,size*(.0026+.002*strength))
  ctx.stroke()
 }
}
function draw(){
 const w=canvas.width,h=canvas.height,u=Math.min(w/3,h/2.52),time=elapsed*.00033
 const C=cos(yaw*PI/180),S=sin(yaw*PI/180)
 const light=document.documentElement.dataset.theme==='light'
 ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,w,h)
 ctx.fillStyle=light?'#382c20':'#f6d5af'
 ctx.globalCompositeOperation=light?'source-over':'lighter'
 if(scene===0)collective(w,h,time,C,S,light)
 const count=scene===0?6000:w<760?7700:dots.length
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
  ctx.globalAlpha=Math.min(1,fade*(halo?.54:1)*(.35+.65*L)*Math.max(.1,l)*(light?1.4:1))
  if(d<2){ctx.fillRect(px,py,d,d)}
  else ctx.drawImage(light?(blur?mist:ink):(blur?fog:bead),px-d*.5,py-d*.5,d,d)
 }
}
function tick(now){
 if(now-last>=1000/30-1){
  if(last)elapsed+=Math.min(85,now-last)
  last=now;draw()
 }
 frame=requestAnimationFrame(tick)
}
function sync(){
 cancelAnimationFrame(frame);last=0
 byId('motion').setAttribute('aria-label',paused?'Play animation':'Pause animation')
 if(!paused&&visible&&!document.hidden&&!drag)frame=requestAnimationFrame(tick)
}
// Orthographic yaw rotates both the particles and their guide curves.
// A manual turn holds the current instant until pointer release.
function turn(deg){
 yaw=Math.round(deg)
 canvas.setAttribute('aria-valuenow',yaw)
 canvas.setAttribute('aria-valuetext',yaw+' degrees')
 const axis=d=>[23+20*cos(d),26+10*sin(d)]
 const x=axis(PI/4+yaw*PI/180),y=axis(3*PI/4+yaw*PI/180)
 byId('axisLines').setAttribute('d','M23 3V26L'+x+'M23 26L'+y)
 for(const [id,pt] of [['axisX',x],['axisY',y]]){
  byId(id).setAttribute('x',pt[0]-2)
  byId(id).setAttribute('y',pt[1]+(pt[1]>26?-4:10))
 }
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
 const dpr=Math.min(2,devicePixelRatio,1800/canvas.clientWidth)
 canvas.width=Math.round(canvas.clientWidth*dpr);canvas.height=Math.round(canvas.clientHeight*dpr)
 draw()
}).observe(canvas)
new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;sync()}).observe(canvas)
sync()
turn(0)
