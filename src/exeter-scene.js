import * as T from 'three'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'
import {wave} from './exeter-core.js'
export function scene(el){
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(32,1,.1,600)
 const canvas=document.createElement('canvas')
 const context=canvas.getContext('webgl2',{antialias:true,alpha:true})
 if(!context)throw Error('WebGL2 unavailable')
 const renderer=new T.WebGLRenderer({canvas,context,antialias:true,alpha:true})
 renderer.setPixelRatio(Math.min(2,devicePixelRatio))
 el.append(renderer.domElement)
 const orbit=new OrbitControls(camera,renderer.domElement)
 orbit.enablePan=false;orbit.minDistance=24;orbit.maxDistance=320
 const render=()=>renderer.render(scene,camera)
 orbit.addEventListener('change',render)
 const light=new T.DirectionalLight(0xffffff,3)
 light.position.set(1,4,3);scene.add(light,new T.HemisphereLight(0xffffff,0x899199,1.6))
 function mesh(g,color,alpha=1){
 const obj=new T.Mesh(g,new T.MeshStandardMaterial({color,metalness:.32,roughness:.32,transparent:alpha<1,opacity:alpha,depthWrite:alpha===1,side:T.DoubleSide}))
 scene.add(obj);return obj
 }
 function barrel(r,l,c,a){
 const m=mesh(new T.CylinderGeometry(r,r,l,48),c,a);m.rotation.z=Math.PI/2;return m
 }
 const shell=mesh(new T.CapsuleGeometry(5,16,12,48),0xffffff,.19);shell.rotation.z=Math.PI/2
 const mass=barrel(3.5,5,0x88cbee),stop=barrel(4,1,0xe2e5e9),base=barrel(4,1,0x8b9099)
 const spring=mesh(new T.TubeGeometry(new T.CatmullRomCurve3(Array.from({length:180},(_,i)=>new T.Vector3(i/179,2*Math.sin(i*.28),2*Math.cos(i*.28)))),180,.22,8,false),0xd7dde3)
 const rings=Array.from({length:13},()=>{const r=mesh(new T.TorusGeometry(7,.38,12,48),0xb1bbc4,.48);r.rotation.y=Math.PI/2;return r})
 const grid=new T.GridHelper(120,60,0x777777,0x303236);grid.position.y=-9;scene.add(grid)
 const reset=()=>{camera.position.set(10,19,Math.max(66,76/camera.aspect));orbit.update();render()}
 new ResizeObserver(()=>{const w=el.clientWidth,h=el.clientHeight;if(!w||!h)return;camera.aspect=w/h;camera.updateProjectionMatrix();renderer.setSize(w,h,false);reset()}).observe(el)
 reset()
 return {reset,draw([t,x,q],p,explode,hide){
 const e=explode?1:0
 shell.position.y=e*11;mass.position.x=q;stop.position.x=4.5+10*e;base.position.x=-9-8*e
 spring.position.x=base.position.x+.5;spring.scale.x=Math.max(.1,q-2.5-spring.position.x)
 rings.forEach((r,i)=>{
 const dx=(i-6)*5;r.visible=!hide&&!explode;r.position.x=dx
 const radius=1-.24*p.load/24*wave(t,x+dx,p.rate)**3
 r.scale.set(radius,radius,1)
 })
 grid.position.x=-(x%2);render()
 }}
}
