// Procedural illustrations, deliberately separate from numerical experiments.
const byId=id=>document.getElementById(id)
const canvas=byId('particles'),ctx=canvas.getContext('2d')
const media=matchMedia('(prefers-reduced-motion: reduce)')
const scenes=[['Collective motion','swarm'],['Helical propulsion','helix'],['Brownian diffusion','diffusion']]
const {cos,sin,PI,sqrt,abs,pow}=Math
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
 if(dark){g.globalCompositeOperation='source-in';g.fillStyle='#121214';g.fillRect(0,0,48,48)}
 return c
}
const bead=sprite(false),fog=sprite(true),ink=sprite(false,true),mist=sprite(true,true)
function draw(){
 const w=canvas.width,h=canvas.height,u=Math.min(w/3,h/2.52),time=elapsed*.00022
 const light=document.documentElement.dataset.theme==='light'
 ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,w,h)
 ctx.fillStyle=light?'#111':'#fff'
 ctx.globalCompositeOperation=light?'source-over':'lighter'
 // Fine, phase-shifted streamlines keep the orbital structure visible at small sizes.
 if(scene===0){
  ctx.strokeStyle=ctx.fillStyle
  ctx.lineWidth=Math.max(.6,u*.0026)
  for(let n=0;n<48;n++){
   ctx.beginPath()
   for(let j=0;j<=128;j++){
    const t=PI*j/64,twist=3*t+time*.7,angle=n*PI/24+2*t+.22*sin(twist)+time*.65
    const radius=.275+.085*cos(2*t+time)
    const radial=.875+.088*sin(twist)+.04*sin(6*t-time)+radius*cos(angle)
    const x=radial*cos(t),y=radial*sin(t)*.63+.225*cos(2*t+time)+radius*sin(angle)
    ctx.lineTo(w*.5+u*(.919*x+.395*y),h*.5+u*(.919*y-.395*x))
   }
   ctx.globalAlpha=.07+.055*cos(n*PI/12)
   ctx.stroke()
  }
 }
 const count=w<760?7700:dots.length
 for(let i=0;i<count;i++){
  const {a,b,c,s,r,f,light:L,size,halo}=dots[i]
  let x,y,z,l
  if(scene===0){
   const t=a+time*.65,twist=3*t+time*.7
   const orbit=.875+.088*sin(twist)+.04*sin(6*t-time)
   const radius=(.275+.085*cos(2*t+time))*r
   const angle=b+2*t+.22*sin(twist)
   const radial=orbit+radius*cos(angle)
   x=radial*cos(t)
   y=radial*sin(t)*.63+.225*cos(2*t+time)+radius*sin(angle)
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
 if(!paused&&visible&&!document.hidden)frame=requestAnimationFrame(tick)
}
function select(diff){
 scene=(scene+diff+scenes.length)%scenes.length;elapsed=0
 byId('figNumber').textContent='0'+(scene+1)+' / 03'
 byId('figLink').href='/investigations/'+scenes[scene][1]
 byId('figLink').querySelector('span').textContent=scenes[scene][0]
 draw()
}
byId('motion').onclick=()=>{paused=!paused;sync()}
byId('nextFig').onclick=()=>select(1)
byId('prevFig').onclick=()=>select(-1)
byId('nav').addEventListener('click',e=>{
 if(e.target.closest('a[href="#platform"]')&&byId('nav').classList.contains('open'))byId('menu').click()
})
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
