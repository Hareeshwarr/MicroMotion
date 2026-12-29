import {stock,normalise,snapshot,decodeSlots,encodeSlots,baselineFrom,parts} from './designs.js'
import {designControls} from './design-controls.js'
import {responseCurve} from './response-curve.js'
// Parametric geometry is shared with the robot builder. Display separation and
// orientation are deliberately excluded from all numerical model inputs.
import * as T from 'three'
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js'
import {buildAssembly,assemblyNote} from './assembly.js'
import {robots,initialValues} from './library.js'
import {clean,pack} from './engineering.js'

const notes={
 'Sectioned shell':'The external shell encloses the spring and shuttle. Its cutaway exposes the mechanism. Shell travel requires a contact model.',
 'End stop':'The shuttle transfers momentum to this stop during impact. The free oscillator estimate below excludes that collision.',
 'Nose cap':'This curved cover closes the front of the capsule. The drawing omits fasteners.',
 'Coupler':'The connector joins the rotor to the wire. The simplified swimming model omits compliance at this joint.',
 'Mount':'The base constrains both ends of the flexure pair. The beam estimate assumes a rigid support.',
 'Segmented sleeve':'The rings illustrate bending along the backbone. The curvature model excludes sleeve friction.',
 'Surface markers':'These are visual landmarks on the sphere. They do not contribute to the calculated hydrodynamic radius.',
 'Cavity rim':'The illustrated rim surrounds the face of the acoustic body. The model does not resolve the cavity.',
 'Membrane':'The front face shows where acoustic excitation could act. The force estimate uses an equivalent sphere.',
 'Connector':'This junction transmits thrust to the payload. The model treats the entire swimmer as a single body.'
}
const outputs={
 capsule:[0,1,0,0,0],helix:[0,0,1],gripper:[1,1,0],catheter:[1,0,1],tracer:[0,0,1],
 roller:[0,1],acoustic:[0,0,1],janus:[1,0],chain:[0,1],biohybrid:[0,0,1],electric:[1,0],light:[1,0]
}
const defaultSelection={capsule:2,gripper:2,catheter:1,janus:1,light:1,electric:1}
const V=T.Vector3
const fmt=n=>String(Number(n.toPrecision(4)))
const $=name=>document.getElementById('rx'+name)
const press=(id,v)=>$(id).setAttribute('aria-pressed',String(v))
export function linksFor(robot,v){
 const state=pack(v),nano=robot.scale==='Nano'
 return {
  builder:'/builder?'+new URLSearchParams({robot:robot.id,...state}),
  run:nano?'/transport?'+new URLSearchParams({particle:robot.id,...state}):'/workbench?'+new URLSearchParams({family:robot.family,...robot.config(v)}),
  transfer:nano?'All model inputs pass to the particle simulation.':('The 3D workbench uses the '+robot.family+' preset with '+Object.keys(robot.config(v)).join(', ')+'. Other values apply only to this model.')
 }
}
export function recipe(robot,part,index){
 const model=robot.parts[outputs[robot.id][index]]
 return {description:notes[part]||model.info,model}
}

// CPU path for browsers without WebGL 2. Rasterise the actual indexed mesh
// with an orthographic depth buffer and interpolated normals, on demand.
export function drawCPU(ctx,root,cam,w,h,selected){
 const image=ctx.createImageData(w,h),pixels=image.data,zBuf=new Float32Array(w*h).fill(Infinity)
 const view=new T.Matrix4().multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse)
 root.traverseVisible(mesh=>{
  if(!mesh.isMesh)return
  const projected=new T.Matrix4().multiplyMatrices(view,mesh.matrixWorld)
  const normals=new T.Matrix3().getNormalMatrix(new T.Matrix4().multiplyMatrices(cam.matrixWorldInverse,mesh.matrixWorld))
  const {position,normal}=mesh.geometry.attributes
  const verts=new Float32Array(position.count*6),v=new V()
  for(let i=0,j=0;i<position.count;i++,j+=6){
   v.fromBufferAttribute(position,i).applyMatrix4(projected)
   verts[j]=(1+v.x)*w/2;verts[j+1]=(1-v.y)*h/2;verts[j+2]=v.z
   v.fromBufferAttribute(normal,i).applyNormalMatrix(normals)
   verts[j+3]=v.x;verts[j+4]=v.y;verts[j+5]=v.z
  }
  const indices=mesh.geometry.index?.array,L=indices?.length??position.count
  const color=mesh.material.color.clone().convertLinearToSRGB(),base=(color.r+color.g+color.b)/3
  const accent=mesh.parent===selected?1:.78
  for(let i=0;i<L;i+=3){
   const a=6*(indices?.[i]??i),b=6*(indices?.[i+1]??i+1),c=6*(indices?.[i+2]??i+2)
   const x=verts[a],y=verts[a+1],bx=verts[b],by=verts[b+1],cx=verts[c],cy=verts[c+1]
   const area=(bx-x)*(cy-y)-(by-y)*(cx-x)
   if(area>=-1e-8)continue
   const right=Math.min(w-1,Math.floor(Math.max(x,bx,cx))),bottom=Math.min(h-1,Math.floor(Math.max(y,by,cy)))
   const left=Math.max(0,Math.ceil(Math.min(x,bx,cx))),top=Math.max(0,Math.ceil(Math.min(y,by,cy)))
   for(let py=top;py<=bottom;py++)for(let px=left;px<=right;px++){
    const s=((px-x)*(cy-y)-(py-y)*(cx-x))/area,t=((py-y)*(bx-x)-(px-x)*(by-y))/area,r=1-s-t
    if(s<0||t<0||r<0)continue
    const p=py*w+px,z=verts[a+2]*r+verts[b+2]*s+verts[c+2]*t
    if(z>=zBuf[p])continue
    zBuf[p]=z
    const nx=verts[a+3]*r+verts[b+3]*s+verts[c+3]*t
    const ny=verts[a+4]*r+verts[b+4]*s+verts[c+4]*t
    const nz=verts[a+5]*r+verts[b+5]*s+verts[c+5]*t
    const diffuse=.26+.64*Math.max(0,.69*ny-.38*nx+.61*nz)
    const reflection=Math.max(0,1-4*Math.abs(ny-.51*nz))**3+.48*Math.max(0,1-5*Math.abs(ny+.28*nz))**2
    const light=(base*235*diffuse+158*reflection+78*(1-Math.abs(nz))**4+14)*accent
    const glass=mesh.material.transparent,blend=glass&&pixels[4*p+3]?mesh.material.opacity:1
    pixels[4*p]=pixels[4*p]*(1-blend)+light*color.r/Math.max(.01,base)*blend
    pixels[4*p+1]=pixels[4*p+1]*(1-blend)+light*color.g/Math.max(.01,base)*blend
    pixels[4*p+2]=pixels[4*p+2]*(1-blend)+light*color.b/Math.max(.01,base)*blend
    pixels[4*p+3]=glass&&blend===1?140:255
   }
  }
 })
 ctx.putImageData(image,0,0)
}

export function start(){
 const scene=new T.Scene(),cam=new T.OrthographicCamera(-1,1,1,-1,.01,100000)
 const field=$('Field'),list=$('List'),pointer=new T.Raycaster()
 let canvas=$('View'),renderer,ctx,robot,model,v,selected,solo=false,spin=false,amount=0,animate=0
 let baseline=null,slots,updates=[]
 let yaw=.42,pitch=.21,zoom=1,tick=0,last=0,drag=null
 const url=new URL(location.href)
 const query=url.searchParams
 const original=robots.find(r=>r.id===query.get('robot'))||robots.find(r=>r.id==='capsule')
 function software(){
  renderer?.dispose()
  renderer=null
  ctx=canvas.getContext('2d')
  $('Render').textContent='Concept · CPU'
 }
 try{
  const context=canvas.getContext('webgl2',{antialias:true,alpha:true})
  if(!context)software()
  else{
   renderer=new T.WebGLRenderer({canvas,context,alpha:true,antialias:true})
   renderer.setPixelRatio(Math.min(2,devicePixelRatio))
   renderer.toneMapping=T.ACESFilmicToneMapping
   const room=new RoomEnvironment(),gen=new T.PMREMGenerator(renderer)
   scene.environment=gen.fromScene(room,.035,.1,100,{size:64}).texture;gen.dispose();room.dispose()
   const key=new T.DirectionalLight(0xffffff,2.4),rim=new T.DirectionalLight(0xffffff,2)
   key.position.set(-4,7,3);rim.position.set(4,1,-4)
   scene.add(key,rim,new T.HemisphereLight(0xffffff,0x404040,.65))
   $('Render').textContent='Concept · 3D'
  }
 }catch{
  const fresh=canvas.cloneNode()
  canvas.replaceWith(fresh);canvas=fresh;software()
 }
 function saveView(){
  const next=new URL(location.href)
  next.searchParams.set('robot',robot.id)
  next.searchParams.set('part',String(selected))
  const kit=encodeSlots(robot.id,slots)
  if(/^0+$/.test(kit))next.searchParams.delete('kit')
  else next.searchParams.set('kit',kit)
  if(baseline)next.searchParams.set('against',[encodeSlots(robot.id,baseline.slots),...baseline.inputs].join(','))
  else next.searchParams.delete('against')
  const initial=initialValues(robot)
  for(let i=0;i<5;i++){
   const key='input'+i
   if(v[i]===initial[i])next.searchParams.delete(key)
   else next.searchParams.set(key,v[i])
  }
  history.replaceState(history.state,'',next)
 }
 function curve(){
  const axis=+$('Axis').value,metric=+$('Metric').value
  const active=responseCurve(robot,v,axis,metric)
  const {lo,hi,samples}=active
  const other=baseline?responseCurve(robot,baseline.inputs,axis,metric):active
  const min=Math.min(active.min,other.min),max=Math.max(active.max,other.max)
  const coord=p=>[6+428*(p.x-lo)/(hi-lo),max===min?63:106-82*(p.y-min)/(max-min)]
  const point=samples.find(p=>p.x===v[axis]),[x,y]=coord(point)
  const label=robot.parts[metric].unit
  $('Low').textContent=fmt(lo)+' '+robot.inputs[axis][1]
  $('High').textContent=fmt(hi)+' '+robot.inputs[axis][1]
  let overlay='',caption=''
  if(baseline){
   const basePoint=other.samples.find(p=>p.x===baseline.inputs[axis])
   const [bx,by]=coord(basePoint)
   const same=other.samples.every(p=>{
    const inputs=[...v];inputs[axis]=p.x
    return robot.solve(inputs)[metric]===p.y
   })
   caption=same?'Curves coincide. The ring marks the baseline setting.':'Dashed curve and ring show the baseline.'
   overlay='<polyline stroke="var(--secondary)" stroke-dasharray="5 3" stroke-width="1.5" fill="none" points="'+other.samples.map(p=>coord(p).join(',')).join(' ')+'"/>'+
    '<circle cx="'+bx+'" cy="'+by+'" r="5.5" stroke="var(--secondary)" stroke-width="1.6" fill="none"/>'
  }
  $('Legend').textContent=caption
  $('Plot').setAttribute('aria-label',robot.parts[metric].out+' varies from '+fmt(active.min)+' to '+fmt(active.max)+' '+label+' with other inputs fixed. Current value '+fmt(point.y)+' '+label+'. '+caption)
  $('Plot').innerHTML='<path d="M6 24H434 M6 65H434 M6 106H434" stroke="var(--edge)" stroke-dasharray="2 4"/>'+
    '<path d="M'+x+' 20V110" stroke="var(--soft)" stroke-dasharray="3 3"/>'+
    overlay+'<polyline fill="none" stroke="currentColor" stroke-width="1.8" points="'+samples.map(p=>coord(p).join(',')).join(' ')+'"/>'+
    '<circle fill="currentColor" stroke="var(--surface)" stroke-width="2" r="5" cx="'+x+'" cy="'+y+'"/>'+
    '<text x="5" y="13" fill="var(--secondary)">'+fmt(max)+' '+label+'</text>'+
    (max===min?'':'<text x="435" y="13" text-anchor="end" fill="var(--secondary)">Min '+fmt(min)+' '+label+'</text>')
 }
 function refresh(){
  const options=linksFor(robot,v)
  $('Launch').href=options.run;$('Build').href=options.builder;$('Transfer').textContent=options.transfer
  const results=robot.solve(v)
  $('Readings').innerHTML=robot.parts.map((p,i)=>'<div>'+p.out+'<output>'+fmt(results[i])+' '+p.unit+'</output></div>').join('')
  curve()
  $('Compare').hidden=!baseline
  $('Pin').textContent=baseline?'Replace baseline':'Set baseline'
  if(baseline){
   const original=robot.solve(baseline.inputs)
   const changed=slots.flatMap((s,i)=>s.material!==baseline.slots[i].material||s.variant!==baseline.slots[i].variant?[parts[robot.id][i].name]:[])
   $('Delta').textContent=(changed.length?'Changed parts · '+changed.join(', ')+'. ':'')+'Change from baseline · '+robot.parts.map((p,i)=>{
    const delta=results[i]-original[i]
    return p.out+' '+(delta>0?'+':'')+fmt(delta)+' '+p.unit
   }).join(' · ')
  }
  $('Notes').textContent=robot.id==='capsule'?'26 × 11 mm envelope. Sectioned shell shown at rest. See design checks for the current spring and shuttle assumptions.':assemblyNote(robot)
  $('Transfer').textContent+=' Component materials and alternate shapes stay in Robot studio.'
  $('Limits').textContent=robot.model
  $('Descriptor').textContent=robot.drive+' · '+robot.size+' nominal'
  const group=model.children[selected],detail=recipe(robot,group.name,selected)
  $('Call').textContent=group.name
  $('Description').textContent=detail.description
  $('Test').href='/components/'+detail.model.key+'?'+new URLSearchParams(pack(v))
  $('Test').textContent='Inspect '+detail.model.out.toLowerCase()
  const width=model.children.length
  if(list.childElementCount!==width||model.children.some((g,i)=>list.children[i].textContent!==g.name)){
   list.replaceChildren(...model.children.map((g,i)=>{
    const b=document.createElement('button');b.textContent=g.name
    b.onclick=()=>choose(i);return b
   }))
  }
  model.children.forEach((group,i)=>{
   list.children[i].setAttribute('aria-pressed',String(i===selected))
   group.visible=!solo||i===selected
   group.traverse(mesh=>{if(mesh.isMesh)mesh.material.emissive.setHex(i===selected?0x303336:0x000000)})
  })
  $('Solo').textContent=solo?'Show all':'Isolate'
  press('Solo',solo)
  $('Separate').disabled=$('Burst').disabled=solo
  refreshDesign()
  request()
 }
 function choose(i){
  selected=i;zoom=1;refresh();saveView()
 }
 function rebuild(){
  if(model){
   scene.remove(model)
   model.traverse(m=>{if(m.isMesh){m.geometry.dispose();m.material.dispose()}})
  }
  normalise(robot,v,slots)
  updates.forEach(update=>update())
  model=buildAssembly(robot,v,slots)
  for(const g of model.children){
   g.userData.bounds=new T.Box3().setFromObject(g)
  }
  selected=Math.max(0,Math.min(selected,model.children.length-1))
  scene.add(model);refresh()
 }
 function changeRobot(r,values,index,configured=stock(r.id)){
  cancelAnimationFrame(animate)
  if(robot!==r){
   baseline=null
   $('Axis').innerHTML=r.inputs.map(([name],i)=>'<option value="'+i+'">'+name+'</option>').join('')
   $('Metric').innerHTML=r.parts.map((m,i)=>'<option value="'+i+'">'+m.out+'</option>').join('')
   $('Axis').value=r.id==='capsule'?'3':'0'
  }
  slots=configured;updates=[]
  robot=r;v=values;selected=index??defaultSelection[r.id]??0
  $('Robot').value=r.id;solo=false
  $('Poster').src='/models/'+r.id+'.webp'
  $('Poster').alt=r.name+' concept'
  $('Inputs').replaceChildren(...r.inputs.map(([name,unit,min,max,step],i)=>{
   const label=document.createElement('label'),input=document.createElement('input'),out=document.createElement('output')
   const title=document.createElement('span');title.textContent=name;label.append(title,input,out)
   Object.assign(input,{type:'range',min,max,step,value:v[i]})
   input.setAttribute('aria-label',name+(unit?' in '+unit:''))
   const update=()=>{input.value=v[i];out.textContent=fmt(v[i])+' '+unit;input.setAttribute('aria-valuetext',out.textContent)}
   updates.push(update);update()
   input.oninput=()=>{v[i]=+input.value;$('Axis').value=String(i);update();rebuild()}
   input.onchange=saveView
   return label
  }))
  separate(0);fit();rebuild()
 }
 function fit(){zoom=1;yaw=.42;pitch=.21;orbit(false);request()}
 function orbit(value){spin=value;press('Spin',spin);$('Spin').textContent=spin?'Pause':'Orbit';request()}
 function separate(x){
  amount=x;$('Separate').value=Math.round(x*100)
  press('Burst',x>0);$('Burst').textContent=x>0?'Assemble':'Explode';request()
 }
 function request(){if(!tick)tick=requestAnimationFrame(draw)}
 function draw(ms){
  tick=0
  if(document.hidden||!model)return
  const w=field.clientWidth,h=field.clientHeight
  if(!w||!h)return
  if(spin){yaw+=Math.min(65,ms-last)*.00045;request()}
  last=ms
  const bounds=new T.Box3()
  for(const group of model.children){
   group.position.fromArray(group.userData.offset).multiplyScalar(solo?0:amount)
   if(group.visible)bounds.union(group.userData.bounds.clone().translate(group.position))
  }
  const center=bounds.getCenter(new V()),size=bounds.getSize(new V())
  const distance=size.length()*2
  const axis=new V(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch))
  cam.position.copy(center).addScaledVector(axis,distance)
  cam.lookAt(center);cam.updateMatrixWorld()
  const projected=bounds.clone().applyMatrix4(cam.matrixWorldInverse).getSize(new V())
  const scale=Math.min(.87*w/projected.x,(h-126)/projected.y)*zoom
  cam.left=-w/(2*scale);cam.right=-cam.left;cam.bottom=-h/(2*scale);cam.top=-cam.bottom
  cam.updateProjectionMatrix()
  scene.updateMatrixWorld()
  const group=model.children[selected]
  const pos=group.userData.bounds.getCenter(new V()).add(group.position).project(cam)
  const x=(pos.x+1)*w/2,y=(1-pos.y)*h/2
  const lead=$('Lead'),dot=lead.querySelector('circle'),call=$('Call')
  const len=Math.min(w*.28,102)/scale,power=10**Math.floor(Math.log10(len))
  const bar=[5,2,1].map(i=>i*power).find(i=>i<=len)
  $('Scale').textContent=fmt(bar)+' '+model.userData.unit
  $('Scale').style.width=bar*scale+'px'
  if(renderer){
   if(canvas.clientWidth!==w||canvas.width!==Math.floor(w*renderer.getPixelRatio())||canvas.height!==Math.floor(h*renderer.getPixelRatio()))renderer.setSize(w,h,false)
   renderer.render(scene,cam)
  }else if(ctx){
   const d=Math.min(devicePixelRatio||1,1.6,1100/w)
   canvas.width=Math.round(w*d);canvas.height=Math.round(h*d)
   drawCPU(ctx,model,cam,canvas.width,canvas.height,group)
  }else{
   $('Poster').hidden=false;lead.style.display='none';$('Scale').hidden=true;$('Help').hidden=true
   $('Render').textContent='Illustration'
   field.parentElement.querySelector('.rx-tools').hidden=true;$('Solo').hidden=true
   return
  }
  $('Poster').hidden=true
  call.hidden=false
  const startX=call.offsetLeft+call.offsetWidth/2,startY=call.offsetTop+call.offsetHeight+3
  dot.setAttribute('cx',x);dot.setAttribute('cy',y)
  lead.querySelector('path').setAttribute('d','M'+startX+' '+startY+'v8L'+x+' '+y)
 }
 function magnify(mult){zoom=T.MathUtils.clamp(zoom*mult,.45,4);request()}
 canvas.onpointerdown=e=>{
  if(e.button!==0)return
  orbit(false);canvas.setPointerCapture(e.pointerId)
  drag={id:e.pointerId,x:e.clientX,y:e.clientY,yaw,pitch}
 }
 canvas.onpointermove=e=>{
  if(!drag||e.pointerId!==drag.id)return
  const dx=e.clientX-drag.x,dy=e.clientY-drag.y
  if(Math.hypot(dx,dy)<4)return
  drag.moved=true;yaw=drag.yaw-dx*.009;pitch=T.MathUtils.clamp(drag.pitch+dy*.009,-1.49,1.49);request()
 }
 canvas.onpointerup=e=>{
  if(!drag||e.pointerId!==drag.id)return
  const click=!drag.moved;drag=null
  if(!click||!model)return
  const b=canvas.getBoundingClientRect()
  pointer.setFromCamera({x:2*(e.clientX-b.x)/b.width-1,y:1-2*(e.clientY-b.y)/b.height},cam)
  const hit=pointer.intersectObjects(model.children.filter(g=>g.visible),true)[0]
  if(hit)choose(model.children.indexOf(hit.object.parent))
 }
 canvas.onpointercancel=()=>{drag=null}
 canvas.onkeydown=e=>{
  if(e.key==='ArrowLeft')yaw-=.17
  else if(e.key==='ArrowRight')yaw+=.17
  else if(e.key==='ArrowUp'||e.key==='ArrowDown')pitch=T.MathUtils.clamp(pitch+(e.key==='ArrowUp'?.16:-.16),-1.49,1.49)
  else if(e.key==='+'||e.key==='=')magnify(1.15)
  else if(e.key==='-')magnify(1/1.15)
  else if(e.key==='Home')fit()
  else return
  e.preventDefault();orbit(false);request()
 }
 $('Robot').onchange=e=>{
  const r=robots.find(a=>a.id===e.target.value)
  changeRobot(r,initialValues(r));saveView()
 }
 $('Solo').onclick=()=>{cancelAnimationFrame(animate);solo=!solo;zoom=1;refresh()}
 $('More').onclick=()=>magnify(1.18);$('Less').onclick=()=>magnify(1/1.18)
 $('Spin').onclick=()=>orbit(!spin);$('Fit').onclick=fit
 $('Separate').oninput=e=>{cancelAnimationFrame(animate);separate(+e.target.value/100)}
 $('Burst').onclick=()=>{
  cancelAnimationFrame(animate)
  const from=amount,to=amount>0?0:1,t=performance.now()
  if(matchMedia('(prefers-reduced-motion: reduce)').matches)return separate(to)
  const step=now=>{
   const u=Math.min(1,Math.max(0,(now-t)/400))
   separate(from+(to-from)*u*u*(3-2*u))
   if(u<1)animate=requestAnimationFrame(step)
  }
  animate=requestAnimationFrame(step)
 }
 $('Metric').onchange=$('Axis').onchange=curve
 $('Pin').onclick=()=>{baseline=snapshot(robot,v,slots);refresh();saveView()}
 $('Restore').onclick=()=>{
  const d=snapshot(robot,baseline.inputs,baseline.slots)
  changeRobot(robot,d.inputs,selected,d.slots);saveView()
 }
 $('Clear').onclick=()=>{baseline=null;refresh();saveView();$('Pin').focus()}
 function expand(active){
  const main=$('Focus').closest('.rx-main')
  main.classList.toggle('rx-expanded',active)
  for(const el of document.querySelectorAll('body>header,body>footer,.rx-head,.rx-grid aside,.rx-adjust,.rx-strip,#rxSaveForm,#rxParts,#rxSlice,#rxStatus,body>.skip'))el.inert=active
  if(active)canvas.focus({preventScroll:true})
  else $('Focus').focus({preventScroll:true})
  press('Focus',active)
  const label=active?'Exit expanded view':'Expand viewport'
  $('Focus').title=label;$('Focus').setAttribute('aria-label',label)
  request()
 }
 $('Focus').onclick=()=>expand($('Focus').getAttribute('aria-pressed')!=='true')
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&$('Focus').getAttribute('aria-pressed')==='true')expand(false)})
 $('Default').onclick=()=>{changeRobot(robot,initialValues(robot),selected);saveView()}
 new ResizeObserver(request).observe(field)
 document.addEventListener('visibilitychange',request)
 const refreshDesign=designControls(()=>({robot,v,slots,model,selected,baseline}),rebuild,choose,saveView)
 const part=query.get('part')
 changeRobot(original,clean(original,original.inputs.map((_,i)=>query.get('input'+i))),part!==null&&/^\d$/.test(part)?+part:undefined,decodeSlots(original.id,query.get('kit')))
 baseline=baselineFrom(original,query.get('against'))
 if(baseline){
  const changed=slots.findIndex((s,i)=>s.material!==baseline.slots[i].material||s.variant!==baseline.slots[i].variant)
  if(part===null&&changed>=0&&changed<model.children.length)selected=changed
  refresh()
 }
}
if(typeof document!=='undefined'&&document.getElementById('rx'))start()
