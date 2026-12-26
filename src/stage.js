import {ensemble} from './ensemble.js'
import * as T from 'three/webgpu'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'
import {STLLoader} from 'three/addons/loaders/STLLoader.js'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {positionLocal,vec3,sin,cos,uniform} from 'three/tsl'
const PI=Math.PI,V=T.Vector3,$=id=>document.getElementById(id)
const zone=f=>['capsule','soft','gripper'].includes(f)?1:1000
function clear(g){g.traverse(o=>{o.geometry?.dispose();if(Array.isArray(o.material))o.material.forEach(m=>m.dispose());else o.material?.dispose();if(o.isInstancedMesh)o.dispose()});g.clear()}
const mat=(color,m=.4,r=.35,extras={})=>new T.MeshStandardMaterial({color,metalness:m,roughness:r,...extras})
function part(g,geo,m,x=0,y=0,z=0){const obj=new T.Mesh(geo,m);obj.position.set(x,y,z);g.add(obj);return obj}
function cylinder(g,x,l,r,m){let o=part(g,new T.CylinderGeometry(r,r,l,48),m,x);o.rotation.z=PI/2;return o}
function ring(g,x,r,w,m){let o=part(g,new T.TorusGeometry(r,w,8,56),m,x);o.rotation.y=PI/2;return o}
function tube(g,curve,r,m,steps=100){return part(g,new T.TubeGeometry(new T.CatmullRomCurve3(curve),steps,r,10),m)}
function ball(g,x,y,z,r,m){return part(g,new T.SphereGeometry(r,40,24),m,x,y,z)}
function sky(scene){
 scene.background=new T.Color(0x0c0d0f)
 scene.add(new T.HemisphereLight(0xf6f4f0,0x646166,1.55))
 for(const [x,y,z,c,i] of [[4,15,14,0xe2f7ff,3.5],[-6,6,-9,0xfff1dc,4],[6,-8,3,0xffad80,1.8]]){let l=new T.DirectionalLight(c,i);l.position.set(x,y,z);scene.add(l)}
}
export async function setup(){
 const root=$('view'),canvas=document.createElement('canvas');root.prepend(canvas)
 let renderer,ctx,controls,scene=new T.Scene(),camera=new T.PerspectiveCamera(34,1,.05,4000)
 try{
  if(!navigator.gpu&&!document.createElement('canvas').getContext('webgl2'))throw Error('No WebGL2')
  renderer=new T.WebGPURenderer({canvas,antialias:true,preserveDrawingBuffer:true,forceWebGL:!navigator.gpu})
  await renderer.init();renderer.setPixelRatio(Math.min(1.6,devicePixelRatio))
  controls=new OrbitControls(camera,canvas);controls.enableDamping=true;controls.enablePan=false
  $('renderer').textContent=renderer.backend.isWebGPUBackend?'WebGPU':'WebGL 2'
 }catch{
  renderer=null;const c=document.createElement('canvas');canvas.replaceWith(c);ctx=c.getContext('2d')
  $('renderer').textContent='2D fallback'
 }
 sky(scene)
 let model=new T.Group(),body=new T.Group(),sleeve,slider,walls=[],jaws=[],bend=[],field,fluid,cloud,overlay,guide,config,step,span,oldSize='',meshData,packed,tilt=0
 let swarm,gain,drawnAt=-1,order=null
 const tick=uniform(0)
 scene.add(model)
 function resize(split){
  const w=root.clientWidth,h=root.clientHeight
  if(!w||!h)return false
  const k=[w,h,split].join()
  if(k!==oldSize){
   oldSize=k;renderer?.setSize(w,h,false)
   if(ctx){ctx.canvas.width=w;ctx.canvas.height=h}
   camera.aspect=w/h/(split?2:1);reset()
  }
  return true
 }
 function reset(){
  const d=span/Math.min(1.9,camera.aspect)*2.2
  camera.position.set(.27*d,.43*d,d);camera.lookAt(0,0,0);camera.updateProjectionMatrix()
  if(controls){controls.minDistance=span*.28;controls.maxDistance=span*6;controls.update()}
 }
 function build(s){
  config=s;const f=s.family;swarm=null;drawnAt=-1;order=null
  clear(model);sleeve=slider=field=fluid=cloud=overlay=packed=null;walls=[];jaws=[];bend=[]
  body=new T.Group();model.add(body)
  span=({capsule:48,soft:31,magnetic:94,gripper:18,acoustic:40,light:26,biohybrid:32,janus:18,electric:27})[f]
  if(f==='magnetic')span=s.mode==='rolling'?22:((s.pitch||13)*4+22)*1.16
  if(f==='acoustic'||f==='light'||f==='janus'||f==='electric')span*=.72
  step=span>29?5:2
  $('scale').textContent='Grid '+step+(zone(f)===1?' mm':' µm')
  guide=new T.GridHelper(step*40,40,0x5d5d60,0x262729);guide.position.y=-span*.225;model.add(guide)
  const steel=mat(0xb7d2eb,.63,.22),light=mat(0xe7f1ff,.45,.21),navy=mat(0x292a2e,.54),glow=mat(0xdf793a,.15,.3,{emissive:0xb65a25}),gold=mat(0xe59648,.47,.23)
  const glass=mat(0x69e5eb,.1,.24,{transparent:true,opacity:.23,depthWrite:false,side:T.DoubleSide})
  if(f==='capsule'){
   const g=new T.ClippingGroup();body.add(g);sleeve=g
   part(g,new T.CapsuleGeometry(5.5,15,16,56),steel).rotation.z=PI/2
   const plane=new T.Plane(new V(0,-.54,-.84),.2)
   g.clippingPlanes=[plane]
   for(let x of [-7.7,7.7]){ring(body,x,5.45,.23,navy);ring(body,x*.935,5.45,.12,glow)}
   cylinder(body,0,19,1.05,navy);cylinder(body,-7,3,4.15,navy)
   cylinder(body,7.3,.76,4.15,navy);cylinder(body,6.8,.32,3.35,gold)
   for(let i=0;i<16;i++)ring(body,-5+i*.35,3.78,.17,gold)
   slider=new T.Group();body.add(slider);cylinder(slider,2.1,3.8,2.6,light);ring(slider,3.2,2.58,.15,glow)
   ball(body,0,5.42,0,.58,glow)
   const tissue=mat(0xb6b5b3,.07,.4,{transparent:true,opacity:.165,depthWrite:false,side:T.DoubleSide})
   const rim=mat(0xb0a295,.15,.34,{transparent:true,opacity:.43,depthWrite:false})
   for(let j=0;j<8;j++){
    const w=new T.Group();w.position.x=j*10-35
    const arc=part(w,new T.CylinderGeometry(1,1,9.85,48,1,true,1.1,4.2),tissue)
    arc.rotation.z=PI/2
    for(let pos of [-4.92,4.92])ring(w,pos,1,.018,rim)
    walls.push(w);model.add(w)
   }
  }else if(f==='gripper'){
   cylinder(body,-4.7,3.2,1.5,steel);cylinder(body,-3.2,.6,1.52,glow)
   for(const sign of [-1,1]){
    const jaw=new T.Group();body.add(jaw);jaws.push(jaw)
    part(jaw,new T.BoxGeometry(6,.52,1.4),steel,-.5,sign*.25)
    part(jaw,new T.BoxGeometry(1.35,.32,1.55),gold,2.35,sign*.16)
   }
   ball(model,2.4,0,0,.3,glow)
  }else if(f==='soft'){
   for(let i=0;i<33;i++)bend.push(ball(body,0,0,0,i===32?.8:.68,i%4?steel:glow))
   cylinder(body,-8,4,1.22,navy);cylinder(body,-6.1,.6,1.24,gold)
   for(let i=-2;i<=2;i++)ring(model,5*i,5,.05,glass)
  }else if(f==='magnetic'){
   if(s.mode==='rolling'){
    ball(body,0,0,0,4.8,steel)
    for(let i=-4;i<=4;i++)ring(body,i,Math.sqrt(4.8**2-i*i),.095,i%2?light:navy)
    ball(body,0,0,4.72,.51,glow)
   }
   else{
    const length=(s.pitch||13)*4,r=s.radius||3,start=-(length+22)/2,end=start+length,center=end+11
    const path=Array.from({length:241},(_,i)=>new V(start+length*i/240,r*Math.cos(i*PI/30),r*Math.sin(i*PI/30)))
    path.push(new V(end+1,r*.6,0),new V(end+3,0,0))
    tube(body,path,.62,light,250)
    part(body,new T.CapsuleGeometry(4.8,12.4,14,48),steel,center).rotation.z=PI/2
    cylinder(body,center-1,7,4.91,navy)
    for(let i=0;i<12;i++)ring(body,center-4+i*.45,4.93,.21,gold)
    ring(body,center+3,4.81,.32,glow);ball(body,center+6,0,4,.95,glow)
   }
  }else{
   const r=({acoustic:4,light:2,biohybrid:2.5,janus:1,electric:3})[f]
   if(f==='electric'){
    part(body,new T.CapsuleGeometry(1.15,4,12,40),steel).rotation.z=PI/2
    for(let i=-2;i<=2;i++)cylinder(body,i*.83,.64,1.18,i%2?navy:light)
   }else if(f==='acoustic'){
    cylinder(body,0,5,3.9,navy)
    for(let i=-4;i<=4;i++)ring(body,i*.59,3.9,.16,steel)
    ring(body,2.58,3.56,.46,light)
    ball(body,2.5,0,0,3.12,navy).scale.x=.32
   }else{
   ball(body,0,0,0,r,light)
   part(body,new T.SphereGeometry(r*1.007,32,24,0,PI),f==='janus'?gold:navy).rotation.y=PI/2
   ring(body,0,r,.075,glow)
   if(f==='biohybrid')tube(body,Array.from({length:50},(_,i)=>new V(-i/4,Math.cos(i/3)*.7,Math.sin(i/3)*.7)),.14,glow)
  }
  }
  field=new T.Group();model.add(field)
  for(let i=-3;i<=3;i++)for(let j=-2;j<=2;j++){
   let v=new T.ArrowHelper(new V(1,0,0),new V(i*span/5,j*span/7,-span*.16),span*.08,0xd69168,span*.028,span*.015);field.add(v)
  }
  // TSL compiles the wave displacement to WGSL or GLSL on supported devices.
  const wave=new T.MeshBasicNodeMaterial({color:0x48d9f7,transparent:true,opacity:.45})
  const phase=positionLocal.x.mul(16).add(tick.mul(3))
  wave.positionNode=positionLocal.add(vec3(0,sin(phase).mul(.032),cos(phase).mul(.016)))
  for(let i=-2;i<=2;i++){
   let ribbon=part(field,new T.PlaneGeometry(2,.003,120,1),wave,0,i*span*.17,span*.22)
   ribbon.scale.setScalar(span)
  }
  cloud=new T.InstancedMesh(new T.OctahedronGeometry(span*.00185),new T.MeshBasicMaterial({color:0x63c9ff,transparent:true,opacity:.64}),10000)
  cloud.frustumCulled=false
  cloud.instanceMatrix.setUsage(T.DynamicDrawUsage)
  const ident=new T.Matrix4()
  for(let i=0;i<10000;i++)cloud.setMatrixAt(i,ident)
  model.add(cloud)
  if(meshData)addMesh()
  oldSize='';resize(false)
 }
 function addMesh(){
  if(!meshData)return
  overlay=meshData.clone(true)
  let box=new T.Box3().setFromObject(overlay),center=box.getCenter(new V()),size=box.getSize(new V()).length()
  if(!isFinite(size)||size<=0)throw Error('Empty mesh.')
  overlay.scale.multiplyScalar(span*.48/size)
  overlay.position.sub(center.multiplyScalar(span*.48/size));body.add(overlay)
 }
 async function loadMesh(file){
  if(!file){if(overlay)body.remove(overlay);overlay=meshData=null;return}
  if(file.size>12000000)throw Error('Use a mesh smaller than 12 MB.')
  const buf=await file.arrayBuffer()
  const manager=new T.LoadingManager()
  manager.setURLModifier(u=>{if(!/^(blob:|data:)/.test(u))throw Error('Use GLB or embedded glTF assets.');return u})
  let o
  if(/\.stl$/i.test(file.name))o=new T.Mesh(new STLLoader().parse(buf),mat(0xf3a64d))
  else o=(await new GLTFLoader(manager).parseAsync(buf,'')).scene
  if(overlay)body.remove(overlay);meshData=o;addMesh()
 }
 function draw(frame,opts){
  const split=!!frame.b
  if(!resize(split))return
  const w=root.clientWidth/(split?2:1),h=root.clientHeight,f=config.family,k=zone(f)
  if(opts.cloud&&(!swarm||gain!==opts.coupling||drawnAt!==frame.t)){
   if(!swarm||gain!==opts.coupling){gain=opts.coupling;swarm=ensemble(config.seed,gain)}
   drawnAt=frame.t
   order=swarm.sample(frame.t)
   $('coherence').textContent='Order parameter R = '+order.toFixed(3)
   const a=cloud.instanceMatrix.array
   for(let j=0;j<10000;j++){
    const i=j*16
    a[i+12]=span*(swarm.centers[j*3]+.05*swarm.cos[j])
    a[i+13]=span*(swarm.centers[j*3+1]+.05*swarm.sin[j])
    a[i+14]=span*swarm.centers[j*3+2]
   }
   cloud.instanceMatrix.needsUpdate=true
  }
  scene.background.set(document.documentElement.dataset.theme==='light'?0xffffff:0x000000)
  if(ctx)ctx.clearRect(0,0,w*(split?2:1),h)
  else{controls.update();renderer.setScissorTest(split)}
  for(const [i,s] of [frame.a,frame.b].entries()){
   if(!s)continue
   if(ctx){
    flat(ctx,w,h,i,s,config,opts,span,k,cloud.instanceMatrix.array);continue
   }
   const limit=f==='magnetic'&&config.mode!=='rolling'?.095:.21
   const cx=Math.max(-span*limit,Math.min(span*limit,s.x*k))
   body.position.set(f==='gripper'||f==='soft'?0:cx,Math.tanh(s.y*k/span)*span*.2,Math.tanh(s.z*k/span)*span*.2)
   if(f==='capsule'){
    sleeve.enabled=opts.cut
    body.quaternion.fromArray(s.q)
    slider.position.x=Math.min(2.6,Math.max(-2.4,s.stroke))
    walls.forEach((o,j)=>o.scale.set(1,s.radii[j],s.radii[j]))
   }else if(f==='gripper'){jaws.forEach((o,j)=>o.position.y=(j-.5)*s.stroke)}
   else if(f==='soft'){bend.forEach((o,j)=>o.position.set(-6+12*j/32,s.stroke*(j/32)**2,0))}
   else if(f==='magnetic'&&config.mode!=='rolling')body.rotation.x=s.angle
   else body.rotation.z=s.angle
   if(f!=='soft'&&f!=='gripper'){const offset=s.x*k-cx;guide.position.x=-(offset%step);if(f==='capsule')walls.forEach((o,j)=>o.position.x=j*10-35-offset-80*Math.round((j*10-35-s.x)/80))}
   field.visible=opts.arrows;guide.visible=opts.grid;cloud.visible=opts.cloud

   tick.value=frame.t
   if(field.visible)field.children.slice(0,35).forEach(a=>{let t=frame.t*4;a.setDirection(f==='magnetic'?new V(0,Math.cos(t),Math.sin(t)):f==='acoustic'?new V(Math.sign(Math.cos(a.position.x*.4+t))||1,0,0):new V(1,.16*Math.sin(t+a.position.x*.5),0).normalize())})
   renderer.setViewport(i*w,0,w,h);if(split)renderer.setScissor(i*w,0,w,h);renderer.render(scene,camera)
  }
 }
 return {build,draw,reset,loadMesh,order:()=>order,shot:()=>{const src=ctx?ctx.canvas:canvas;const cv=document.createElement('canvas');cv.width=540;cv.height=Math.round(540*src.height/src.width);cv.getContext('2d').drawImage(src,0,0,cv.width,cv.height);return cv.toDataURL('image/jpeg',.72)}}
}
function flat(c,w,h,i,s,p,opts,span,k,cloud){
 c.save();c.beginPath();c.rect(w*i,0,w,h);c.clip();c.translate(w*(i+.5),h*.52)
 let u=Math.min(w/span,h/span*1.65)
 c.scale(u,u)
 c.lineWidth=.65/u;c.strokeStyle='#363436'
 if(opts.grid)for(let j=-25;j<=25;j++){const a=j*(span>29?5:2);c.beginPath();c.moveTo(a,-span);c.lineTo(a,span);c.moveTo(-span,a);c.lineTo(span,a);c.stroke()}
 const x=Math.min(span*.24,Math.max(-span*.24,s.x*k));if(p.family==='capsule')for(let j=0;j<8;j++){
  let r=s.radii[j];c.fillStyle='#afaaa334';c.fillRect(-40+j*10,r,9.8,3);c.fillRect(-40+j*10,-r-3,9.8,3)
 }
 if(opts.cloud){
   c.fillStyle='#76caf777';for(let j=0;j<280;j++){c.fillRect(cloud[j*16+12],cloud[j*16+13],1.5/u,1.5/u)}
 }
 if(opts.arrows){c.strokeStyle='#6fdbe2';for(let j=-4;j<=4;j++){c.beginPath();for(let i=-60;i<=60;i++)c.lineTo(i,j*span/9+Math.sin(i*.4+s.angle)*.6);c.stroke()}}
 if(p.family!=='capsule'){
  const f=p.family
  c.lineCap='round';c.strokeStyle='#abd2eb';c.fillStyle='#75edda'
  if(f==='gripper'){
   c.beginPath();c.arc(2.4,0,.3,0,PI*2);c.fill()
   for(let j of [-1,1]){c.fillStyle='#b3d0e0';c.fillRect(-4,j*(s.stroke/2+.28)-.28,7,.56)}
  }else if(f==='soft'){
   c.beginPath();c.lineWidth=1.3;c.moveTo(-7,0);c.quadraticCurveTo(1,0,6,-s.stroke);c.stroke()
   c.beginPath();c.arc(6,-s.stroke,.85,0,PI*2);c.fill()
  }else if(f==='magnetic'&&p.mode!=='rolling'){
   const length=(p.pitch||13)*4,offset=-(length+22)/2
   c.translate(offset+length-15,0)
   c.lineWidth=1.24;c.beginPath();for(let j=0;j<=240;j++)c.lineTo(15-length+length*j/240,(p.radius||3)*Math.sin(j*PI/30+s.angle));c.stroke()
   c.fillStyle='#b6d5e8';c.beginPath();c.roundRect(15,-4.8,22,9.6,4.8);c.fill();c.fillStyle='#df9151';c.fillRect(22,-4.8,5,9.6);c.fillStyle='#55ffe6';c.fillRect(28,-4.8,1,9.6)
  }else{
   c.translate(x,s.y*k);c.rotate(s.angle)
   const r=({magnetic:4.8,acoustic:4,light:2,biohybrid:2.5,janus:1,electric:3})[f]
   c.beginPath();c.arc(0,0,r,0,PI*2);c.fill();c.fillStyle='#e99352';c.beginPath();c.arc(0,0,r,0,PI);c.fill()
   if(f==='biohybrid'){c.lineWidth=.35;c.beginPath();for(let j=0;j<100;j++)c.lineTo(-j*.12,.85*Math.sin(j*.2));c.stroke()}
  }
  c.restore();return
 }
 c.translate(x,0);let r=p.family==='capsule'?5.5:span*.08,l=p.family==='capsule'?26:span*.32
 const g=c.createLinearGradient(0,-r,0,r);['#547bb4','#e5f6ff','#768ca3','#132939','#92acc4'].forEach((v,j)=>g.addColorStop(j/4,v))
 c.fillStyle=g;c.beginPath();c.roundRect(-l/2,-r,l,r*2,r);c.fill()
 if(opts.cut){c.fillStyle='#242427';c.fillRect(-l*.3,-r*.74,.6*l,1.48*r);c.fillStyle='#ea995c';for(let j=0;j<13;j++)c.fillRect(-l*.22+j*l*.017,-r*.6,l*.014,r*1.2);c.fillStyle='#d97742';c.fillRect(l*.09+s.stroke,-r*.49,l*.08,r*.98)}
 c.restore()
}
