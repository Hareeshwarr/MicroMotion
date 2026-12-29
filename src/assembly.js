import {capsuleDimensions,stock,finishes,reviewDesign} from './designs.js'
import {section,vectorSlice} from './sections.js'
// Geometry stays in the specimen's display unit. The physical scale is applied
// once on GLB export. Explode transforms are confined to the display tree.
import * as T from 'three'
export {viewport} from './view.js'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'
import {STLExporter} from 'three/addons/exporters/STLExporter.js'
import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js'
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'

const notes={
 helix:'Four turns of 0.62 µm radius wire. The rotor is a 4.8 µm radius drag sphere with a connector. Pitch length excludes the head.',
 capsule:'26 × 11 mm envelope. The shell is sectioned. Shuttle length assumes a 6 mm diameter and 19.3 g/cm³ density. Spring wire assumes seven active turns and 79 GPa shear modulus. Shown at rest.',
 gripper:'Both jaws bend inward by the prescribed tip travel. Beam width is 25 µm. Gripping pads and mount are illustrative.',
 catheter:'Constant-curvature backbone with a tendon on the inside of the bend. The outer sleeve radius is the lever arm plus 0.22 mm.',
 janus:'Radius sets the outer sphere. The catalytic hemisphere is shown with an illustrative 6% thickness.',
 tracer:'The coating appears at positive thickness. Surface markers are illustrative and excluded from the diffusion calculation.',
 roller:'The radius sets the outer envelope. Circumferential ridges and a central magnetic hub illustrate the rolling surface.',
 acoustic:'Body and face use the equivalent radius as a drawing scale. Resonator dimensions are illustrative.',
 chain:'Touching spheres with axial magnetic cores. Increasing bead count extends the chain. The coating depth is illustrative.',
 light:'An absorbing hemisphere covers a spherical body. The illustrative layer occupies 8% of the radius.',
 biohybrid:'The 30 µm concept has a wavy tail and a payload. Motility and drag change the speed estimate only.',
 electric:'The nominal rod length is twice the equivalent radius. Its banded geometry illustrates a separate sphere-based drag approximation.'
}
export const assemblyNote=robot=>notes[robot.id]||''
const {PI,sin,cos}=Math,V=T.Vector3
const unit={Nano:['nm',1e-9],Micro:['µm',1e-6],Milli:['mm',1e-3]}
function finish(color,metalness=.78,roughness=.27,opacity=1){
 return new T.MeshStandardMaterial({color,metalness,roughness,transparent:opacity<1,opacity,depthWrite:opacity===1,side:opacity<1?T.DoubleSide:T.FrontSide})
}
const seq=(n,fn)=>Array.from({length:n+1},(_,i)=>fn(i/n))
function cappedTube(curve,r,steps){
 const g=new T.TubeGeometry(new T.CatmullRomCurve3(curve),steps,r,16,false)
 const ix=Array.from(g.index.array)
 for(let j=1;j<15;j++){
  const k=steps*17
  ix.push(0,j,j+1,k,k+j+1,k+j)
 }
 g.setIndex(ix)
 return g
}
// Closed profile of revolution around the specimen axis.
function lathe(profile,n=64){
 const points=profile.map(([x,y])=>new T.Vector2(y,x))
 return new T.LatheGeometry(points,n).rotateZ(-PI/2)
}
function hemisphere(r,t){
 const a=seq(32,f=>[r*sin(f*PI/2),r*cos(f*PI/2)])
 const b=seq(32,f=>[(r-t)*cos(f*PI/2),(r-t)*sin(f*PI/2)])
 return lathe([...a,...b,a[0]])
}
export function buildAssembly(robot,v,config){
 const slots=config||stock(robot.id)
 const option=i=>slots[i]?.variant===1
 const root=new T.Group()
 root.name=robot.name
 root.userData={id:robot.id,parameters:Array.from(v),unit:unit[robot.scale][0],model:'Concept assembly',assumptions:assemblyNote(robot)}
 const silver=finish(0xc9cbce),satin=finish(0x999da0,.64,.37),carbon=finish(0x333538,.54,.34),ceramic=finish(0xe7e7e6,.3,.23),glass=finish(0xccccce,.25,.25,.28)
 function group(name,x=0,y=0,z=0){
  const g=new T.Group();g.name=name;g.userData.offset=[x,y,z];root.add(g);return g
 }
 function add(g,geometry,m,x=0,y=0,z=0){
  const a=new T.Mesh(geometry,m);a.position.set(x,y,z);g.add(a);return a
 }
 const ball=(g,m,x,r,y=0,z=0)=>add(g,new T.SphereGeometry(r,40,28),m,x,y,z)
 const ring=(g,m,x,r,w)=>add(g,new T.TorusGeometry(r,w,12,48).rotateY(PI/2),m,x)
 const disc=(g,m,x,r,w)=>{
  const b=Math.min(w*.19,r*.08),h=w/2
  return add(g,lathe([[-h,0],[-h,r-b],[-h+b,r],[h-b,r],[h,r-b],[h,0]]),m,x)
 }
 const tube=(g,m,curve,r,steps=128)=>add(g,cappedTube(curve,r,steps),m)
 const box=(g,m,x,y,z,l,h,w,b)=>add(g,new RoundedBoxGeometry(l,h,w,2,b),m,x,y,z)
 const [a,b,c,d,e]=v
 switch(robot.id){
 case 'helix':{
  const prop=group('Helical propeller',-5),hub=group('Coupler',3),rotor=group('Magnetic rotor',13)
  tube(prop,silver,seq(224,t=>new V((t-1)*4*d,e*cos(8*PI*t),e*sin(8*PI*t))),.62,256)
  tube(hub,satin,seq(18,t=>new V(3.9*t,e*(1-t*t*(3-2*t)),0)),.62,32)
  disc(hub,carbon,3.5,1.7,2.25);ring(hub,silver,option(1)?3.05:3.55,1.69,.16)
  if(option(1))ring(hub,silver,4.05,1.69,.16)
  ball(rotor,silver,8,4.8)
  disc(rotor,carbon,8,4.87,2.7)
  if(!option(2))for(let i=-3;i<=3;i++)ring(rotor,satin,8+.34*i,4.87,.065)
  break
 }
 case 'capsule':{
  const body=group('Sectioned shell',0,-8),spring=group('Return spring',-6),piston=group('Impact shuttle',2),stop=group('End stop',8),cap=group('Nose cap',14)
  const outer=seq(24,t=>[-7.5-5.5*cos(PI*t/2),5.5*sin(PI*t/2)])
  const inner=seq(24,t=>[-7.5-5*cos(PI*t/2),5*sin(PI*t/2)]).reverse()
  const section=[...outer,[7.5,5.5],[7.5,5],...inner].map(([x,r])=>new T.Vector2(r,x))
  add(body,new T.LatheGeometry(section,64,PI*(option(0)?.59:.48),PI*(option(0)?.92:1.14)).rotateZ(-PI/2),satin)
  ring(body,carbon,-7.5,5.26,.24);ring(body,silver,7.5,5.26,.24)
  disc(body,carbon,-8.2,4.6,1.2)
  const {length:w,diameter,coils,wire,stop:face}=capsuleDimensions(v,slots)
  const D=6.6,R=diameter/2
  tube(spring,silver,seq(224,t=>new V(-7.5+Math.max(.01,8.5-w/2-.155)*t,D/2*cos(coils*2*PI*t),D/2*sin(coils*2*PI*t))),wire/2,256)
  disc(piston,silver,1,R,w);disc(piston,carbon,1-w/2,R+.56,.31)
  for(let i=-1;i<=1;i++)ring(piston,satin,1+i*w*.23,R,.06)
  disc(stop,carbon,6.75,4.8,1.22);disc(stop,satin,(face+6.06)/2,3.1,6.29-face)
  if(option(4))ring(cap,carbon,9.5,5.12,.12)
  add(cap,hemisphere(5.5,.5),silver,7.5);ring(cap,carbon,8.3,5.35,.11)
  break
 }
 case 'gripper':{
  const mount=group('Mount',-100),arms=group('Flexure beams'),pads=group('Gripper jaws',105)
  box(mount,satin,-120,0,0,240,330,72,11);box(mount,carbon,-177,0,39,80,285,11,4)
  const n=option(0)?1:2
  for(let i=-n;i<=n;i++)box(mount,silver,-177,48*i,46,72,18,8,3)
  for(const sign of [-1,1]){
   const y=sign*(108-a)
   for(const ofs of [-22,22]){
    const geom=new T.BoxGeometry(b,c,25,36,1,1),pos=geom.attributes.position
    for(let i=0;i<pos.count;i++){const t=pos.getX(i)/b+.5;pos.setY(i,pos.getY(i)+sign*(108+ofs-a*t*t*(3-t)/2))}
    geom.computeVertexNormals();add(arms,geom,silver,b/2)
   }
   box(pads,satin,b+20,y,0,40,68,38,5)
   box(pads,silver,b+108,y-sign*14,0,144,40,38,5)
   box(pads,carbon,b+146,y-sign*41,0,65,16,38,3)
   if(option(2))box(pads,ceramic,b+146,y-sign*50,0,64,6,35,2)
   else for(let j=0;j<5;j++)box(pads,ceramic,b+121+12*j,y-sign*50,0,6,6,35,2)
  }
  break
 }
 case 'catheter':{
  const shaft=group('Backbone',0,-2),cable=group('Steering tendon',0,2),jacket=group('Segmented sleeve')
  const angle=a*b*d/c,outer=b+.22,at=(t,k=0)=>new V((angle?d*sin(t*angle)/angle:t*d)-k*sin(t*angle),(angle?d*(1-cos(t*angle))/angle:0)+k*cos(t*angle),0)
  tube(shaft,carbon,seq(64,t=>at(t)),Math.max(.04,b-.07))
  tube(cable,ceramic,seq(64,t=>at(t,b)),.054)
  const count=Math.ceil(d/(option(2)?1.7:.95))
  for(let i=0;i<count;i++){
   const t=(i+.5)/count,p=at(t),h=.42*d/count
   const g=lathe([[-h,outer-.1],[-h,outer-.04],[-h+.04,outer],[h-.04,outer],[h,outer-.04],[h,outer-.1],[-h,outer-.1]],32)
   add(jacket,g,i===count-1?carbon:silver,p.x,p.y).rotation.z=angle*t
  }
  break
 }
 case 'tracer':{
  const core=group('Nanosphere',b?-1.1*(a+b):0),marks=group('Surface markers',b?-1.1*(a+b):a*1.7)
  ball(core,satin,0,a)
  const markers=option(1)?32:96
  for(let i=0;i<markers;i++){
   const h=(i+.5)*2/markers-1,z=Math.sqrt(1-h*h)
   ball(marks,ceramic,a*.98*h,a*.046,z*a*.98*cos(i*2.4),z*a*.98*sin(i*2.4))
  }
  if(b>0){
   const coat=group('Hydrodynamic layer',1.1*(a+b))
   ball(coat,glass,0,a+b);add(coat,new T.SphereGeometry(a,40,28).scale(-1,1,1),glass)
  }
  break
 }
 case 'roller':{
  const tread=group('Rolling surface',-.92*b),hub=group('Magnetic hub',1.1*b)
  ball(tread,satin,0,b*.946)
  const n=option(0)?2:4
  for(let i=-n;i<=n;i++){const h=i*b*.76/n;ring(tread,i%2?carbon:silver,h,Math.sqrt((b*.96)**2-h*h),b*.04)}
  disc(hub,carbon,0,b*.46,1.76*b)
  for(const sign of [-1,1])disc(hub,silver,sign*b*.9,.37*b,.055*b)
  if(option(1))for(const sign of [-1,1])disc(hub,carbon,sign*b*.95,.22*b,.071*b)
  break
 }
 case 'acoustic':{
  const drum=group('Resonator',-.75*b),cavity=group('Cavity rim',.4*b),face=group('Membrane',1.2*b)
  disc(drum,carbon,-.18*b,b*.87,1.1*b)
  for(let i=0;i<7;i++)ring(drum,silver,(i*.145-.62)*b,b*.9,b*.064)
  ring(cavity,satin,.45*b,b*.83,b*(option(1)?.09:.17))
  disc(face,ceramic,.43*b,.73*b,b*.05)
  if(!option(2))for(let j=1;j<=4;j++)ring(face,satin,.46*b,.13*b*j,b*.011)
  break
 }
 case 'janus':
 case 'light':{
  const janus=robot.id==='janus',r=janus?d:c,w=r*(janus?.06:.08)
  const core=group('Particle core',-.72*r),shell=group(janus?'Catalytic cap':'Absorbing cap',.72*r)
  ball(core,silver,0,r-w);add(shell,hemisphere(r,w),janus?satin:carbon)
  ring(shell,ceramic,0,r-w/2,w*.49)
  if(janus!==option(1))for(let j=1;j<=5;j++)ring(shell,carbon,j*.14*r,Math.sqrt(1-(j*.14)**2)*r,.008*r)
  break
 }
 case 'chain':{
  const mag=group('Magnetic cores',0,-d*1.4),skins=group('Bead array',0,d*1.4)
  for(let j=0;j<Math.round(c);j++){
   const h=2*d*(j-(Math.round(c)-1)/2)
   ball(mag,j%2?satin:silver,h,d*.83)
   ball(skins,glass,h,d);ring(skins,carbon,h,d*.96,d*.04)
  }
  break
 }
 case 'biohybrid':{
  const tail=group('Flagellar drive',-3),joint=group('Connector',1),cargo=group('Payload body',5)
  tube(tail,silver,seq(120,t=>new V(20*t-20,1.3*sin((option(0)?10:6)*PI*t),.55*sin(4*PI*t))),.23)
  disc(joint,carbon,.89,.84,1.9);for(let i=0;i<(option(1)?2:4);i++)ring(joint,silver,.24+i*(option(1)?.9:.4),.84,.11)
  add(cargo,new T.CapsuleGeometry(2.8,option(2)?1:3,16,40).rotateZ(PI/2),silver,option(2)?4.7:5.7)
  disc(cargo,satin,option(2)?4.7:5.7,2.85,2.6);ring(cargo,carbon,5.7,2.84,.18)
  break
 }
 case 'electric':{
  const rod=group('Dielectric shell',-.75*c),rings=group('Surface electrodes',.75*c)
  add(rod,new T.CapsuleGeometry(.36*c,1.28*c,16,48).rotateZ(PI/2),silver)
  const n=option(1)?1:2
  for(let i=-n;i<=n;i++)disc(rings,i%2?satin:carbon,i*.255*c,.393*c,.19*c)
  break
 }
 default: throw new Error('Unknown assembly')
 }
 if(config){
  root.userData.slots=slots.map(s=>({...s}))
  const review=reviewDesign(robot,v,slots)
  root.userData.assumptions=robot.id==='capsule'?review.note:assemblyNote(robot)
  root.userData.warnings=review.alerts
  root.children.forEach((g,i)=>{
   const {material,variant}=slots[i]
   Object.assign(g.userData,{material,variant})
   const color=finishes[material]??0x999da0
   const coatings=new Map()
   for(const mesh of g.children){
    const base=mesh.material
    const key=base.uuid+(base===carbon&&g.children[0]===mesh?'first':'')
    if(coatings.has(key)){mesh.material=coatings.get(key);continue}
    mesh.material=base.clone()
    coatings.set(key,mesh.material)
    if(base!==carbon||g.children.length===1||g.children[0]===mesh)
     mesh.material.color.setHex(color).multiplyScalar(base===satin?.77:1)
    if(['Polymer','Hydrogel','Silicone','Silica','PEEK','Protein'].includes(material)){
     mesh.material.metalness=.08
     mesh.material.roughness=.44
    }
   }
  })
 }
 return root
}
export async function exportGeometry(root,format,selected=-1){
 const model=root.clone()
 model.children.slice().forEach((g,i)=>{if(selected>=0&&selected!==i)model.remove(g);g.visible=true;g.position.set(0,0,0)})
 if(!model.children.length)throw new Error('Missing part')
 const meters=Object.values(unit).find(([name])=>name===model.userData.unit)[1]
 if(format==='glb')model.scale.setScalar(meters)
 model.updateMatrixWorld(true)
 if(format==='glb')return new GLTFExporter().parseAsync(model,{binary:true})
 if(format!=='stl')throw new Error('Use STL or GLB')
 const data=new STLExporter().parse(model,{binary:true})
 new Uint8Array(data.buffer).set(new TextEncoder().encode('MicroMotion concept mesh / '+model.userData.unit.replace('µ','u')))
 return data.buffer
}
function dispose(g){
 const materials=new Set()
 g.traverse(o=>{o.geometry?.dispose();if(o.material)materials.add(o.material)})
 materials.forEach(m=>m.dispose())
}
// A CPU projection of the same meshes for machines without WebGL 2.
function software(ctx,root,cam,w,h){
 cam.updateMatrixWorld()
 const vp=new T.Matrix4().multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse)
 const faces=[],p=new V()
 root.traverseVisible(o=>{
  if(!o.isMesh)return
  const mat=new T.Matrix4().multiplyMatrices(vp,o.matrixWorld),geo=o.geometry,points=[]
  for(let i=0;i<geo.attributes.position.count;i++){
   p.fromBufferAttribute(geo.attributes.position,i).applyMatrix4(mat)
   points.push([(1+p.x)*w/2,(1-p.y)*h/2,p.z])
  }
  const ix=geo.index.array,m=o.material,s=m.color.clone().convertLinearToSRGB().r
  for(let i=0;i<ix.length;i+=3){
   const a=points[ix[i]],b=points[ix[i+1]],c=points[ix[i+2]]
   const u=b[0]-a[0],v=b[1]-a[1],x=c[0]-a[0],y=c[1]-a[1],z=v*x-u*y
   if(z<=0)continue
   const d=(b[2]-a[2])*h*8,e=(c[2]-a[2])*h*8
   const l=(u*e-d*x+z)/Math.hypot(z,v*e-y*d,u*e-d*x)
   const k=Math.max(10,Math.min(255,Math.round(235*s*(.54+.46*l)+30*l**4)))
   faces.push([a,b,c,a[2]+b[2]+c[2],'rgba('+k+','+k+','+k+','+m.opacity+')'])
  }
 })
 ctx.clearRect(0,0,w,h)
 faces.sort((a,b)=>b[3]-a[3]);ctx.lineWidth=.65
 for(const [a,b,c,,color] of faces){
  ctx.fillStyle=ctx.strokeStyle=color;ctx.beginPath();ctx.moveTo(a[0],a[1]);ctx.lineTo(b[0],b[1]);ctx.lineTo(c[0],c[1]);ctx.closePath();ctx.fill();ctx.stroke()
 }
}
export function mountAssembly(el,robot,values,toast=()=>{}){
 el.innerHTML=`<style>
 .cad14{height:100%;display:grid;grid-template-rows:auto minmax(0,1fr) auto;container-type:inline-size;background:var(--panel,#111);color:var(--g2);overflow:hidden}
 .cad14>div{display:flex;align-items:center;gap:6px;padding:7px 10px;min-width:0}
 .cad14 .stage14{padding:0;position:relative;overflow:hidden;background-color:#050506;background-image:linear-gradient(#ffffff0a 1px,transparent 1px),linear-gradient(90deg,#ffffff0a 1px,transparent 1px);background-size:32px 32px;background-position:center}
 [data-theme=light] .cad14 .stage14{background-color:#f5f5f7;background-image:linear-gradient(#0000000b 1px,transparent 1px),linear-gradient(90deg,#0000000b 1px,transparent 1px)}
 .cad14 .stage14 canvas{width:100%;height:100%;position:absolute;inset:0;cursor:grab;touch-action:none}
 .cad14 .stage14 canvas:active{cursor:grabbing}
 .cad14 .stage14 span{position:absolute;pointer-events:none;font:12px var(--font-mono,monospace);left:12px;top:10px;color:var(--g3)}
 .cad14 .stage14 output{position:absolute;pointer-events:none;right:14px;bottom:12px;text-align:center;font:12px var(--font-mono,monospace);color:var(--g2)}
 .cad14 .stage14 output:after{content:"";display:block;width:100%;height:5px;border:1px solid currentColor;border-top:none}
 html body #page .cad14 :is(select,button){min-width:0;font:500 14px var(--font-ui);padding:0 11px;height:42px;display:flex;align-items:center;justify-content:center;border:1px solid var(--border);border-radius:7px}
 html body #page .cad14 select{flex:1;width:0;padding-right:30px}
 html body #page .cad14 button[aria-pressed=true]{background:var(--g1);color:var(--panel,#111)}
 .cad14 .cross17{width:100%;position:absolute;inset:0;display:grid;place-items:center;color:var(--g1);padding:6px}
 .cad14 .cross17 svg{display:block;width:100%;height:100%;position:absolute}
 .cad14 .stage14:has(.cross17:not([hidden])) :is(canvas,span,output){visibility:hidden}
 .cad14:has(.cross17:not([hidden])) .files14 small{display:none}
 .cad14 .files14 input{min-width:42px;width:100%;flex:1;accent-color:var(--g1)}
 .cad14 .files14{border-top:1px solid var(--border)}
 .cad14 .files14 small{margin-right:auto;font-size:12px;color:var(--g3)}
 .cad14 .files14 button{flex:none}
 .cad14 [hidden]{display:none!important}
 @container (max-width:420px){html body #page .cad14 :is(select,button){height:44px;padding-left:6px;padding-right:6px}.cad14>div{padding:5px;gap:4px}.cad14 .files14 small{line-height:1.35}.cad14 .files14 button{min-width:46px}}
 </style><div class="cad14">
 <div><select aria-label="Isolate part"></select><button type="button" aria-pressed="false">Explode</button><button type="button" title="Reset view">Fit</button></div>
 <div class="stage14"><canvas aria-label="Assembly. Drag to rotate, pinch or scroll to zoom. Use arrow keys to rotate." tabindex="0"></canvas><span></span><output></output><div class="cross17" hidden></div></div>
 <div class="files14"><small></small><button type="button" id="slice17" aria-pressed="false">Section</button><select hidden id="plane17" aria-label="Section plane"><option value="2">XY</option><option value="1">XZ</option><option value="0">YZ</option></select><input id="cut17" type="range" min="0.1" max="99.9" step="0.1" value="50" hidden aria-label="Cut position"><button type="button" id="svg17" hidden>SVG</button><button type="button" title="Export selected geometry as STL">STL</button><button type="button" title="Export selected geometry as GLB">GLB</button></div></div>`
 const [explode,reset,slice,svg,stl,glb]=el.querySelectorAll('button'),sel=el.querySelector('select'),stage=el.querySelector('.stage14'),caption=el.querySelector('small'),scale=el.querySelector('output'),text=el.querySelector('span')
 const cross=el.querySelector('.cross17'),cut=el.querySelector('#cut17'),plane=el.querySelector('#plane17')
 let scan
 function displaySection(){
  if(cross.hidden)return
  scan=section(root,+plane.value,+cut.value)
  cross.innerHTML=vectorSlice(scan,label,+plane.value,'inherit')
  cut.setAttribute('aria-valuetext',Number(scan.pos.toPrecision(4))+' '+label)
 }
 slice.onclick=()=>{
  const on=cross.hidden
  cross.hidden=plane.hidden=cut.hidden=svg.hidden=!on
  reset.hidden=glb.hidden=stl.hidden=on
  slice.setAttribute('aria-pressed',String(on))
  if(on)displaySection()
  else schedule()
 }
 cut.oninput=plane.onchange=displaySection
 svg.onclick=()=>{
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob([vectorSlice(scan,label,+plane.value)],{type:'image/svg+xml'}))
  a.download=robot.id+'-section.svg';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),10000)
 }
 const scene=new T.Scene(),cam=new T.OrthographicCamera(-1,1,1,-1,.01,10000),obj=new T.Group()
 scene.add(obj)
 let canvas=el.querySelector('canvas'),ctx,renderer,studio,controls,root,span,frame=0,dead=false,expanded=false,w=0,h=0,selected=-1
 const label=unit[robot.scale][0]
 try{
  const context=canvas.getContext('webgl2',{antialias:true,alpha:true})
  if(!context)throw Error()
  renderer=new T.WebGLRenderer({canvas,context,alpha:true,antialias:true})
  renderer.setPixelRatio(Math.min(2,window.devicePixelRatio||1))
  renderer.toneMapping=T.ACESFilmicToneMapping
  const room=new RoomEnvironment(),gen=new T.PMREMGenerator(renderer)
  studio=gen.fromScene(room,.025);room.dispose();gen.dispose();scene.environment=studio.texture
  const top=new T.DirectionalLight(0xffffff,2.25);top.position.set(-4,7,3)
  const rim=new T.DirectionalLight(0xffffff,2);rim.position.set(4,1,-4)
  scene.add(top,rim,new T.HemisphereLight(0xffffff,0x444444,.7))
 }catch{
  renderer?.dispose();renderer=null
  const fresh=canvas.cloneNode();canvas.replaceWith(fresh);canvas=fresh
  ctx=canvas.getContext('2d')
 }
 function render(){
  frame=0
  if(dead||!w||!h)return
  const unitsPerPx=(cam.right-cam.left)/(cam.zoom*w)
  const measure=10**Math.floor(Math.log10(unitsPerPx*100))
  const len=[10,5,2,1].map(k=>k*measure).find(a=>a<=unitsPerPx*100)||measure
  scale.style.width=len/unitsPerPx+'px';scale.textContent=Number(len.toPrecision(3))+' '+label
  if(renderer)renderer.render(scene,cam)
  else if(ctx)software(ctx,obj,cam,w,h)
 }
 function schedule(){if(!frame&&!dead)frame=requestAnimationFrame(render)}
 controls=new OrbitControls(cam,canvas);controls.enablePan=false;controls.minZoom=.25;controls.maxZoom=12
 controls.addEventListener('change',schedule)
 canvas.onkeydown=e=>{
  const move={ArrowLeft:[-.16,0],ArrowRight:[.16,0],ArrowUp:[0,-.12],ArrowDown:[0,.12]}[e.key]
  if(!move)return
  e.preventDefault()
  const p=new T.Spherical().setFromVector3(cam.position)
  p.theta+=move[0];p.phi+=move[1];cam.position.setFromSpherical(p.makeSafe());controls.update()
 }
 let size
 function fit(){
  w=stage.clientWidth;h=stage.clientHeight
  if(!w||!h)return
  if(renderer)renderer.setSize(w,h,false)
  else{canvas.width=w;canvas.height=h}
  const s=Math.max(size.x*.98+size.z*.33,size.y+size.z*.33+size.x*.1)*.5
  const d=Math.max(Math.max(size.y+size.z*.35+size.x*.1,.75*s)*.72,s*1.21*h/w)
  cam.left=-d*w/h;cam.right=-cam.left;cam.top=d;cam.bottom=-d
  cam.near=span*.01;cam.far=span*20
  cam.updateProjectionMatrix();controls.update();schedule()
 }
 function layout(){
  obj.position.set(0,0,0);obj.updateMatrixWorld(true)
  const box=new T.Box3()
  root.children.forEach((g,i)=>{
   g.visible=selected<0||selected===i
   g.position.fromArray(g.userData.offset).multiplyScalar(expanded&&selected<0?1:0)
   if(g.visible)box.expandByObject(g,true)
  })
  obj.position.copy(box.getCenter(new V())).negate();size=box.getSize(new V());span=size.length()
  obj.updateMatrixWorld(true)
  text.textContent=(renderer?'':'CPU · ')+size.toArray().map(v=>Number(v.toPrecision(3))).join(' × ')+' '+label
  caption.textContent=(selected>=0?'Part':expanded?'Assembled':'Assembly')+' · STL '+label+' / GLB m'
  explode.disabled=selected>=0
  explode.setAttribute('aria-pressed',String(expanded&&selected<0))
  cam.position.normalize().multiplyScalar(span*4);fit();displaySection()
 }
 function home(){cam.position.set(.31,.34,1).setLength(4*span);cam.zoom=1;fit()}
 function update(v){
  // Avoid recreating geometry while adjusting non-structural controls.
  const dimensions={helix:[3,4],capsule:[0,1],gripper:[0,1,2],catheter:[0,1,2,3],tracer:[0,1],chain:[2,3],electric:[2],biohybrid:[],janus:[3],light:[2],roller:[1],acoustic:[1]}
  if(root&&dimensions[robot.id].every(i=>root.userData.parameters[i]===v[i])){
   root.userData.parameters=Array.from(v);return
  }
  if(root){dispose(root);obj.remove(root)}
  root=buildAssembly(robot,v);obj.add(root)
  const options=['All parts',...root.children.map(g=>g.name)]
  if(options.length!==sel.options.length){
   sel.replaceChildren(...options.map((name,i)=>{
    const opt=document.createElement('option');opt.textContent=name;opt.value=String(i-1);return opt
   }))
   if(selected>=root.children.length)selected=-1
   sel.value=String(selected)
  }
  layout()
 }
 sel.onchange=()=>{selected=Number(sel.value);cam.zoom=1;layout()}
 explode.onclick=()=>{expanded=!expanded;cam.zoom=1;layout()}
 reset.onclick=home
 async function download(format){
  const name=robot.id+(selected<0?'-assembly':'-part-'+(selected+1))+(format==='stl'?'-'+label.replace('µ','u'):'')
  try{
   const data=await exportGeometry(root,format,selected)
   const a=document.createElement('a')
   a.href=URL.createObjectURL(new Blob([data],{type:format==='glb'?'model/gltf-binary':'model/stl'}))
   a.download=name+'.'+format;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),15000)
  }catch{toast('Mesh export failed. Please try a different format.')}
 }
 stl.onclick=()=>download('stl');glb.onclick=()=>download('glb')
 update(values);home()
 const observer=new ResizeObserver(fit);observer.observe(stage)
 return {update,destroy(){
  dead=true;cancelAnimationFrame(frame);observer.disconnect();controls.dispose();dispose(root)
  studio?.dispose();renderer?.dispose();renderer?.forceContextLoss();el.replaceChildren()
 }}
}
