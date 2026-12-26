// Single-axis component rig. SI units internally. Both engines see the same
// midpoint-sampled sinusoid, with the native integrator taking each time step.
export const rigs={
 capsule:['Capsule shuttle',2,46,.12,22,12],
 gripper:['Gripper flexure',.02,3,.16,65,.08],
 catheter:['Catheter tip',.45,2.2,.32,9,.9]
}
export const ranges=[
 ['Moving mass','g',.01,5,.01],['Spring rate','N/m',.2,100,.1],
 ['Damping ratio','',.02,1,.01],['Drive','Hz',1,120,1],['Force','mN',.01,25,.01]
]
export function benchmark(mj,R,values,hz=10000){
 if(!Array.isArray(values)||values.length!==5||ranges.some(([,u,a,b],i)=>!(Number.isFinite(values[i])&&values[i]>=a&&values[i]<=b))||![5000,10000,20000].includes(hz))throw Error('Invalid test settings.')
 const [g,k,z,f,force]=values,m=g*.001,w=2*Math.PI*f,c=2*z*Math.sqrt(k*m),dt=1/hz
 if(dt*Math.sqrt(k/m)>.32)throw Error('Choose a finer time step or reduce the stiffness-to-mass ratio.')
 const xml='<mujoco model="Axial rig"><option gravity="0 0 0" timestep="'+dt+'" integrator="RK4"/><worldbody><body><joint type="slide" axis="1 0 0" stiffness="'+k+'" damping="'+c+'"/><geom type="sphere" size="0.001" mass="'+m+'"/></body></worldbody></mujoco>'
 const model=mj.MjModel.from_xml_string(xml),data=new mj.MjData(model),world=new R.World({x:0,y:0,z:0})
 try{
  world.timestep=dt
  const body=world.createRigidBody(R.RigidBodyDesc.dynamic().enabledTranslations(true,false,false).lockRotations().setCanSleep(false))
  world.createCollider(R.ColliderDesc.ball(.001).setMass(m),body)
  const acceleration=(t,x,v)=>(.001*force*Math.sin(w*t)-k*x-c*v)/m
  let x=0,v=0,errors=[0,0,0],peak=0
  const rows=[[0,0,0,0]]
  for(let i=0;i<hz;i++){
   const t=i*dt,F=.001*force*Math.sin(w*(t+dt/2))
   data.qfrc_applied[0]=F
   mj.mj_step(model,data)
   body.resetForces(true)
   body.addForce({x:F-k*body.translation().x-c*body.linvel().x,y:0,z:0},true)
   world.step()
   // Independent RK4 reference at four times the test rate.
   const h=dt/4
   for(let j=0;j<4;j++){
    const u=t+j*h,a=acceleration(u,x,v),v2=v+a*h/2,b=acceleration(u+h/2,x+v*h/2,v2)
    const v3=v+b*h/2,d=acceleration(u+h/2,x+v2*h/2,v3),v4=v+d*h,e=acceleration(u+h,x+v3*h,v4)
    x+=h*(v+2*v2+2*v3+v4)/6;v+=h*(a+2*b+2*d+e)/6
   }
   const A=data.qpos[0]*1000,B=body.translation().x*1000,C=x*1000
   if(!Number.isFinite(A+B+C))throw Error('Unstable trial. Increase solver rate.')
   peak=Math.max(peak,Math.abs(C))
   errors[0]+=(A-C)**2;errors[1]+=(B-C)**2;errors[2]+=(A-B)**2
   if((i+1)%(hz/1000)===0)rows.push([(i+1)/hz,A,B,C])
  }
  return {rows,peak,xml,rmse:errors.map(e=>Math.sqrt(e/hz)),natural:Math.sqrt(k/m)/(Math.PI*2),version:mj.mj_versionString()}
 }finally{world.free();data.delete();model.delete()}
}
