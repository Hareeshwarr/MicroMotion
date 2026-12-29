import * as T from 'three'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js'
import {wave} from './exeter-core.js'

export function createCamera(el){
 const renderer=new T.WebGLRenderer({antialias:true})
 renderer.setPixelRatio(Math.min(2,devicePixelRatio))
 renderer.toneMapping=T.ACESFilmicToneMapping
 renderer.toneMappingExposure=1.16
 el.append(renderer.domElement)
 const world=new T.Scene(),cam=new T.PerspectiveCamera(34,1,.1,500)
 const room=new RoomEnvironment(),lightMap=new T.PMREMGenerator(renderer)
 world.environment=lightMap.fromScene(room,.04).texture
 room.dispose();lightMap.dispose()
 world.background=new T.Color(0x0a0b0d)
 world.fog=new T.FogExp2(0x0a0b0d,.003)
 const orbit=new OrbitControls(cam,renderer.domElement)
 orbit.enablePan=false;orbit.minDistance=22;orbit.maxDistance=200
 const draw=()=>renderer.render(world,cam)
 orbit.addEventListener('change',draw)
 const metal=(color=0xb6bcc4,roughness=.27,metalness=.86)=>new T.MeshStandardMaterial({color,roughness,metalness,side:T.DoubleSide})
 const steel=metal(),dark=metal(0x41464c),light=metal(0xeff3ff,.18),stopMat=metal(0xbfc6cf)
 const mesh=(g,m,parent=world)=>{let o=new T.Mesh(g,m);parent.add(o);return o}
 function barrel(group,x,r,length,m){
 const o=mesh(new T.CylinderGeometry(r,r,length,64),m,group);o.rotation.z=-Math.PI/2;o.position.x=x;return o}
 const group=()=>{const g=new T.Group();world.add(g);return g}
 const shell=group(),mass=group(),stop=group(),anchor=group()
 // Open longitudinal section. Rotate profile about the capsule axis.
 const profile=[]
 for(let i=0;i<=24;i++){
 const a=-Math.PI/2+i*Math.PI/48
 profile.push(new T.Vector2(5*Math.cos(a),-8+5*Math.sin(a)))
 }
 for(let i=0;i<=24;i++){
 const a=i*Math.PI/48
 profile.push(new T.Vector2(5*Math.cos(a),8+5*Math.sin(a)))
 }
 const hull=mesh(new T.LatheGeometry(profile,80,Math.PI/2,Math.PI),steel,shell)
 hull.rotation.z=-Math.PI/2
 for(const x of [-8.1,-7.85,7.85,8.1]){
 const ring=mesh(new T.TorusGeometry(5,.105,10,48,Math.PI),dark,shell)
 ring.rotation.y=Math.PI/2;ring.rotation.x=-Math.PI/2;ring.position.x=x
 }
 barrel(anchor,-8.75,4.35,1.5,dark)
 barrel(anchor,-7.94,4.1,.18,light)
 barrel(anchor,-7.7,2.4,.38,steel)
 barrel(mass,0,3.48,5,steel)
 for(const sign of [-1,1]){
 barrel(mass,sign*2,3.53,.44,dark)
 barrel(mass,sign*2.29,3.52,.08,light)
 barrel(mass,sign*2.51,2.34,.03,dark)
 }
 barrel(stop,4.6,4.35,1.2,stopMat)
 barrel(stop,6.7,3,3,dark)
 for(let j=0;j<16;j++)barrel(stop,5.33+j*.18,3.2,.12,steel)
 barrel(stop,8.4,4.36,.65,light)
 const coil=mesh(new T.TubeGeometry(new T.CatmullRomCurve3(Array.from({length:221},(_,i)=>new T.Vector3(i/220,2*Math.sin(i*Math.PI/14),2*Math.cos(i*Math.PI/14)))),260,.16,10,false),light)
 const grid=new T.GridHelper(140,140,0x64686e,0x222529);grid.position.y=-9;world.add(grid)
 const torus=new T.TorusGeometry(7.5,.87,16,64)
 const cuffs=Array.from({length:46},(_,i)=>{
 const material=metal(i%5===0?0xb7bdc4:0x969da5,.4,.1)
 material.transparent=true;material.depthWrite=false
 const o=mesh(torus,material);o.rotation.y=Math.PI/2
 return o
 })
 const lamp=new T.PointLight(0xf4fbff,160,55);world.add(lamp)
 let mode='',last
 function reset(){
 const aspect=el.clientWidth/Math.max(1,el.clientHeight)
 if(!aspect)return
 cam.aspect=aspect
 const bore=mode==='bore',e=mode==='parts'
 cam.fov=bore?74:34;cam.updateProjectionMatrix()
 renderer.setSize(el.clientWidth,el.clientHeight,false)
 orbit.enabled=!bore
 cam.position.set(...(bore?[-24,1,1]:[15,12,Math.max(e?52:39,(e?84:62)/aspect)]))
 orbit.target.set(0,0,0);orbit.update();draw()
 }
 function paint(row,p,view){
 const [t,x,q,,force]=row
 last=[row,p,view]
 if(view!==mode){mode=view;reset()}
 const e=mode==='parts',bore=mode==='bore'
 shell.position.y=e?8:0
 anchor.position.x=e?-10:0;mass.position.x=e?0:q;stop.position.x=e?7:0
 coil.position.x=e?-14:-7.5;coil.scale.x=e?9:Math.max(.1,5+q)
 stopMat.emissive.setHex(force>0?0x7f4310:0)
 grid.visible=!bore;grid.position.x=-(x%1)
 lamp.position.set(bore?-20:3,3,4)
 cuffs.forEach((o,i)=>{
 const dx=(i-16)*2-(x%2)
 const w=p.load/60*wave(t,x+dx,p.rate)**3
 o.position.x=dx;o.visible=!e
 o.material.opacity=bore?.94:.05+.25*w
 o.scale.set(1-.22*w,1-.22*w,1)
 })
 draw()
 }
 new ResizeObserver(()=>{if(el.clientWidth&&last){reset();paint(...last)}}).observe(el)
 return {paint,reset}
}
