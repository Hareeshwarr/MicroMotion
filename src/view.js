import * as T from 'three'
const TAU=2*Math.PI
const metal=(color,gloss=1)=>new T.ShaderMaterial({
 uniforms:{tint:{value:new T.Color(color)},gloss:{value:gloss}},
 vertexShader:`varying vec3 n;varying vec3 pos;void main(){n=normalMatrix*normal;vec4 p=modelViewMatrix*vec4(position,1.);pos=p.xyz;gl_Position=projectionMatrix*p;}`,
 fragmentShader:`varying vec3 n;varying vec3 pos;uniform vec3 tint;uniform float gloss;
 float strip(float v,float c,float w){return exp(-pow(abs(v-c)/w,2.));}
 void main(){
 vec3 N=normalize(n),V=normalize(vec3(0.,0.,1.)),R=reflect(-V,N);
 float y=R.y-.13*R.x;
 float light=.04+strip(y,.52,.42)*.42+strip(y,.38,.104)*1.25+strip(y,.25,.02)*.6+strip(y,-.67,.27)*.42+strip(y,-.86,.045)*1.0;
 float edge=pow(1.-abs(N.z),2.);
 vec3 sky=vec3(.66,.82,1.);
 vec3 c=tint*light*sky+vec3(.17,.48,.89)*edge*.7+gloss*sky*(.49*strip(y,.39,.045)+.23*strip(y,-.74,.026)+.12*strip(y,.7,.08));
 c+=vec3(.18,.52,1.)*strip(y,-.46,.08)*.24;
 c+=vec3(.7,.89,1.)*pow(max(0.,dot(R,normalize(vec3(.4,.72,.3)))),12.)*gloss;
 c*=.78+.25*N.z;
 gl_FragColor=vec4(pow(max(c,vec3(0.)),vec3(.4545)),1.);
 }`
})
function build(s,g){
 const chrome=metal(0xb9cde6),bright=metal(0xf4f9ff),steel=metal(0x536779,.7),night=metal(0x1c344b,.32),copper=metal(0xf69548,.32)
 const neon=new T.MeshBasicMaterial({color:0x48f7ff}),blue=new T.MeshBasicMaterial({color:0x0389c8})
 const L=s.pitch*s.turns,X=L/2-11,r=s.radius
 const add=(geo,mat,x=0,y=0,z=0)=>{let obj=new T.Mesh(geo,mat);obj.position.set(x,y,z);g.add(obj);return obj}
 const cyl=(a,b,r1,r2,m)=>{let o=add(new T.CylinderGeometry(r2,r1,b-a,96),m,X+(a+b)/2);o.rotation.z=-Math.PI/2;return o}
 function ring(x,rad,t,mat){const o=add(new T.TorusGeometry(rad,t,10,80),mat,X+x);o.rotation.y=Math.PI/2}
 const tail=new T.Curve()
 tail.getPoint=t=>{
  const a=t*s.turns*TAU+.5,d=Math.min(1,(1-t)*s.turns*3.2),R=r*d*d*(3-2*d)
  return new T.Vector3(X-L+L*t,R*Math.cos(a),R*Math.sin(a))
 }
 add(new T.TubeGeometry(tail,360,.62,24,false),bright)
 add(new T.SphereGeometry(.619,24,16),chrome).position.copy(tail.getPoint(0))
 cyl(-.5,1.2,.77,1.2,steel);ring(.1,.86,.18,bright)
 cyl(1,3,1.25,3.2,chrome);ring(2.3,2.61,.12,night)
 cyl(3,4.6,3.23,3.65,night);ring(3.45,3.36,.15,neon)
 cyl(4.6,6.2,3.72,3.85,bright);ring(5,3.8,.06,night)
 cyl(6.2,11,3.55,3.55,night)
 for(let j=0;j<12;j++)ring(6.4+j*.36,3.58,.153,copper)
 cyl(10.7,11.7,3.87,3.87,steel);ring(11.6,3.86,.085,bright)
 cyl(11.7,12.2,3.82,3.82,neon)
 cyl(12.2,17.5,3.92,3.92,chrome)
 for(let j=0;j<12;j++){
  const a=j*TAU/12;
  const slot=add(new T.BoxGeometry(2.6,.09,.34),night,X+14.7,3.9*Math.cos(a),3.9*Math.sin(a));slot.rotation.x=a
  const core=add(new T.BoxGeometry(1.6,.09,.14),j%2===0?neon:blue,X+14.4,3.915*Math.cos(a),3.915*Math.sin(a));core.rotation.x=a
 }
 cyl(17.5,18.4,3.88,3.88,night);ring(17.98,3.87,.105,blue)
 const cap=add(new T.SphereGeometry(3.88,96,48),bright,X+18.43);cap.scale.x=.935
 cyl(18.3,18.7,3.895,3.895,steel);ring(18.62,3.87,.07,bright)
}
export function viewport(root){
 let W,H,scale,s,metrics,t=0,theta=0,zoom=1,spin=0,yaw=.13,tilt=.215,last=0,frame,run=true,speed=.1,lines=true,grab=null,needs=true
 const bg=root.querySelector('.ocean'),ctx=bg.getContext('2d'),canvas=root.querySelector('.mesh'),three=new T.Scene(),camera=new T.OrthographicCamera(-50,50,30,-30,.01,500)
 const axis=new T.Group(),g=new T.Group();axis.add(g);three.add(axis);camera.position.z=160
 let renderer=null
 try{if(canvas.getContext('webgl2',{alpha:true,antialias:true})){renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true});renderer.setPixelRatio(Math.min(2,devicePixelRatio))}}catch{}
 let seed=2738;const rand=()=>(seed=(1664525*seed+1013904223)>>>0)/4294967296
 const particles=Array.from({length:1050},()=>[rand(),rand(),rand(),rand()])
 function size(){
  W=root.clientWidth;H=root.clientHeight;if(!W||!H)return;
  const d=Math.min(2,devicePixelRatio);bg.width=W*d;bg.height=H*d;ctx.setTransform(d,0,0,d,0,0)
  renderer?.setSize(W,H,false);fit()
 }
 function fit(){
  if(!s)return
  const length=s.pitch*s.turns+22;
  scale=Math.min(W*.726,H*1.55)/length*zoom;
  camera.left=-W/2/scale;camera.right=-camera.left;camera.top=H/2/scale;camera.bottom=-camera.top;camera.updateProjectionMatrix()
  const units=scale*10>135?5:10
  root.querySelector('.scale i').style.width=scale*units+'px';root.querySelector('.scale span').textContent=units+' µm'
  needs=true
 }
 function ocean(){
  const c=ctx;c.clearRect(0,0,W,H)
  c.save();c.translate(W/2,H/2);c.rotate(-tilt)
  const len=(s.pitch*s.turns+22)*scale
  const path=(x,y)=>y+(y>0?1:-1)*Math.exp(-Math.abs(y)/(.14*H))*scale*5*Math.exp(-((x-len*.21)**2)/((len*.38)**2))+Math.sin(x/W*7+y*.03+spin*.06)*4
  if(lines){
   for(let i=-31;i<=31;i++){
    const y=i*H/36;
    c.beginPath();
    for(let x=-W;x<=W;x+=9)c.lineTo(x,path(x,y))
    c.strokeStyle='rgba(47,169,252,'+(.05+.22*Math.exp(-Math.abs(i)/8))+')';c.lineWidth=.8;c.stroke()
   }
  }
  for(const [a,b,d,e] of particles){
   const x=((a-spin*.09*(d+.3)*(1+s.flow/125)+1e5)%1-.5)*W*1.65,y=(b-.5)*H*1.8;
   const tail=lines?(.3+d**6*35):.65;
   c.beginPath();c.moveTo(x,path(x,y));c.lineTo(x+tail,path(x+tail,y));
   c.lineWidth=.35+1.2*e*e;c.strokeStyle='rgba('+(d>.6?'74,205,255':'124,165,228')+','+(.12+e*.63)+')';c.stroke()
  }
  if(!renderer){
   const off=len/2-22*scale,grad=c.createLinearGradient(0,-4*scale,0,4*scale)
   ;['#162437','#bee8ff','#fff','#415679','#091831','#94ceff','#335678'].forEach((v,i)=>grad.addColorStop(i/6,v))
   for(let j=0;j<3;j++){
    c.beginPath()
    for(let k=0;k<=300;k++)c.lineTo(off-s.turns*s.pitch*scale*(1-k/300),s.radius*scale*Math.cos(theta+TAU*s.turns*k/300)*Math.min(1,(300-k)/15)-j*.28*scale)
    c.lineWidth=scale*[1.2,.71,.21][j];c.strokeStyle=['#668cb6','#b9e3ff','white'][j];c.stroke()
   }
   c.fillStyle=grad;c.beginPath();c.roundRect(off,-4*scale,22*scale,8*scale,4*scale);c.fill()
   for(let k=0;k<12;k++){c.fillStyle='#bf834b';c.fillRect(off+(6+k*.35)*scale,-3.9*scale,.21*scale,7.8*scale)}
   c.fillStyle='#3ce7ff';c.fillRect(off+11.5*scale,-4*scale,.7*scale,8*scale)
  }
  c.restore()
 }
 function dispose(){g.traverse(x=>{x.geometry?.dispose();x.material?.dispose()});g.clear()}
 function tick(ms){
  frame=requestAnimationFrame(tick)
  if(!s||!W||!H||(!run&&!needs)||ms-last<32||!root.offsetParent)return;
  let dt=Math.min(.09,(ms-last)/1000);last=ms;needs=false;
  if(run){t+=dt*speed;theta+=dt*speed*TAU*metrics.rate;spin+=dt*(metrics.rate/18+.3)}
  root.querySelector('.clock').textContent=t.toFixed(2)+' s';
  root.querySelector('.travel').textContent=(t*metrics.speed).toFixed(1)+' µm';
  ocean();axis.rotation.set(0,yaw,tilt,'ZYX');g.rotation.x=theta;renderer?.render(three,camera)
 }
 const observer=new ResizeObserver(size);observer.observe(root);size();frame=requestAnimationFrame(tick)
 canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);grab=[e.clientX,e.clientY,yaw,tilt]}
 canvas.onpointermove=e=>{if(grab){yaw=Math.max(-1.5,Math.min(1.5,grab[2]+(e.clientX-grab[0])*.009));tilt=grab[3]-(e.clientY-grab[1])*.007;needs=true}}
 canvas.onlostpointercapture=()=>grab=null
 return {update(data){const k=data.settings,changed=!s||['pitch','turns','radius'].some(key=>s[key]!==k[key]);s=k;metrics=data.metrics;t=0;if(changed){dispose();build(s,g);fit()}needs=true},
  control(action){if(action==='play')run=!run;if(action==='reset'){t=0;theta=0;spin=0}
   if(action==='fit'){yaw=.13;tilt=.215;zoom=1}
   if(action==='flow')lines=!lines;
   if(action==='in'||action==='out')zoom=Math.min(2.6,Math.max(.5,zoom*(action==='in'?1.16:1/1.16)))
   if(typeof action==='number')speed=action;fit();return run},
  dispose(){cancelAnimationFrame(frame);observer.disconnect();dispose();renderer?.dispose();renderer?.forceContextLoss()}
 }
}
