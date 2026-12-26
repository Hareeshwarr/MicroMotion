import {coefficients,defaults} from '../model.js'
// Inputs and output dimensions are specified in display units. Each two-part
// device shares a set of parameters but exposes two different response curves.
const pi=Math.PI,vis=['Viscosity','mPa·s',.5,20,.1,2.5],freq=['Drive frequency','Hz',0,80,1,18],field=['Field strength','mT',0,20,.1,6]
const radius=(lo,hi,val)=>['Radius','nm',lo,hi,1,val]
const diff=(r,eta,temp=298.15)=>1.380649e-23*temp/(6*pi*eta*.001*r*1e-9)*1e12
const time=['Elapsed time','s',0,40,.1,5]
const mech=(m,k,z,f,F)=>{
 const omega=f*2*pi,n=Math.sqrt(k/(m*.001))
 return [F/k/Math.hypot(1-(omega/n)**2,2*z*omega/n),n/(2*pi)]
}
const part=(key,name,input,out,unit,info)=>({key,name,input,out,unit,info})
export const robots=[
 {id:'helix',name:'Helical swimmer',family:'magnetic',size:'52 µm',drive:'Rotating field',scale:'Micro',
 inputs:[freq,field,vis,['Helix pitch','µm',9,20,.5,13],['Helix radius','µm',1.5,5,.1,3]],
 parts:[part('propeller','Helical propeller',0,'Swim speed','µm/s','Sweep drive frequency to find the point where the helix falls out of sync.'),part('rotor','Magnetic rotor',1,'Step-out','Hz','Test how much field is required to maintain synchronous rotation.')],
 model:'Axial resistive force theory with four turns, a fixed magnetic moment and no background flow. Wall effects and Brownian rotation are omitted.',
 solve:([frequency,field,viscosity,pitch,radius])=>{const {advance,stepout}=coefficients({...defaults,field,viscosity,pitch,radius})
  const rate=frequency<=stepout?frequency:stepout**2/(frequency+Math.sqrt(frequency**2-stepout**2))
  return [advance*rate,stepout]},
 config:([frequency,field,viscosity,pitch,radius])=>({frequency,field,viscosity,pitch,radius,flow:0})},
 {id:'capsule',name:'Vibro-impact capsule',family:'capsule',size:'26 mm',drive:'Linear actuator',scale:'Milli',
 inputs:[['Moving mass','g',.5,5,.1,2],['Spring rate','N/m',10,100,1,46],['Damping ratio','',.02,1,.01,.12],['Drive frequency','Hz',0,100,1,22],['Force','mN',1,25,1,12]],
 parts:[part('shuttle','Impact shuttle',3,'Stroke amplitude','mm','Find the peak vibration amplitude before adding stops or wall contact.'),part('suspension','Return spring',1,'Natural frequency','Hz','Shift the free vibration frequency by changing spring rate or moving mass.')],
 model:'Linear single-axis oscillator. X = F / |k − mω² + i cω|. The amplitude is the free steady response, before impact. The 3D assembly adds a bumper and a wall.',solve:v=>mech(...v),config:v=>({frequency:v[3]})},
 {id:'gripper',name:'Microgripper',family:'gripper',size:'800 µm',drive:'Flexure',scale:'Micro',
 inputs:[['Jaw travel','µm',0,50,.5,12],['Flexure length','µm',200,600,5,380],['Beam thickness','µm',2,20,.5,6],['Young’s modulus','GPa',1,180,1,70]],
 parts:[part('jaw','Gripper jaw',0,'Tip force','µN','Estimate the elastic reaction at one jaw for a prescribed tip deflection.'),part('flexure','Flexure beam',2,'Spring rate','N/m','Measure the cubic dependence of bending stiffness on thickness.')],
 model:'Euler–Bernoulli cantilever, 25 µm wide. k = 3EI/L³ and F = kδ. The small-deflection assumption weakens at high travel. The 3D jaw rig is a separate scaled example.',
 solve:([d,L,t,E])=>{const k=E*1e9*25e-6*(t/L)**3/4;return [k*d,k]},config:()=>({frequency:8})},
 {id:'janus',name:'Janus nanomotor',family:'janus',size:'300 nm',drive:'Catalytic',scale:'Nano',
 inputs:[time,['Initial speed','µm/s',0,60,.5,29],['Decay time','s',1,30,.5,7],radius(20,500,150),vis],
 parts:[part('catalyst','Catalytic cap',0,'Active speed','µm/s','Estimate speed loss as the prescribed active drive decays.'),part('core','Particle core',3,'Péclet number','','Compare directed motion over one diameter with thermal diffusion.')],
 model:'Phenomenological v = v₀ exp(−t/τ) × 2.5/η. Pe = 2rv/D, using Stokes–Einstein diffusion at 298.15 K. The 3D analogue uses a 1 µm radius.',
 solve:([t,v,tau,r,u])=>{let a=v*Math.exp(-t/tau)*2.5/u;return [a,2*r*.001*a/diff(r,u)]},config:v=>({viscosity:v[4],amplitude:v[1]/30,frequency:0,flow:0})},
 {id:'catheter',name:'Steerable catheter',family:'soft',size:'12 mm',drive:'Tendon',scale:'Milli',
 inputs:[['Tendon tension','mN',0,10,.1,2],['Lever arm','mm',.1,1,.05,.5],['Bending stiffness','mN·mm²',80,600,5,160],['Length','mm',4,24,.5,12]],
 parts:[part('tendon','Steering tendon',0,'Tip angle','°','Measure tip rotation as tension increases.'),part('backbone','Flexible backbone',2,'Lateral offset','mm','Test the effect of bending stiffness on tip reach.')],
 model:'Constant-curvature bending. θ = TLr/EI and y = L(1 − cos θ)/θ. No sheath friction or wall contact. The 3D model uses a dynamic bending mode.',
 solve:([T,r,EI,L])=>{let a=T*L*r/EI;return [a*180/pi,a?L*(1-Math.cos(a))/a:0]},config:()=>({frequency:2})},
 {id:'tracer',name:'Coated nanosphere',size:'20 nm',drive:'Brownian transport',scale:'Nano',
 inputs:[radius(5,500,10),['Coating thickness','nm',0,100,1,0],['Temperature','K',275,330,.5,298.15],['Viscosity','mPa·s',.5,20,.1,1],time],
 parts:[part('nanosphere','Particle radius',0,'Diffusivity','µm²/s','Change the core radius and inspect purely thermal translation.'),part('coating','Surface coating',1,'2D RMS spread','µm','Estimate the effect of a uniform hydrodynamic shell on displacement.')],
 model:'Passive reference particle. D = kBT / (6πηr), using the combined radius. Planar RMS spread = √(4Dt). The separate nano lab provides discrete radius presets.',
 solve:([r,c,T,u,t])=>{let D=diff(r+c,u,T);return [D,Math.sqrt(4*D*t)]}},
 {id:'roller',name:'Magnetic microroller',family:'magnetic',size:'9.6 µm',drive:'Rotating field',scale:'Micro',
 inputs:[freq,['Roller radius','µm',1,12,.1,4.8],['Traction fraction','',0,1,.01,.65],vis,field],
 parts:[part('tread','Rolling surface',0,'Rolling speed','µm/s','Sweep drive rate to inspect the transition from rolling to slipping.'),part('hub','Magnetic hub',1,'Step-out','Hz','Estimate the rotation limit of an isolated magnetic sphere.')],
 model:'Spherical rotational drag 8πηr³, moment 4 × 10⁻¹³ A·m². Speed is the synchronous peripheral rate times traction, reduced above step-out. The 3D rig uses helix drag.',
 solve:([f,r,s,u,B])=>{let n=4e-13*B*.001/(16*pi*pi*u*.001*(r*1e-6)**3);return [2*pi*r*s*(f>n?n*n/(f+Math.sqrt(f*f-n*n)):f),n]},config:([frequency,r,s,viscosity,field])=>({frequency,field,viscosity,mode:'rolling',flow:0})},
 {id:'acoustic',name:'Acoustic swimmer',family:'acoustic',size:'8 µm',drive:'Ultrasound',scale:'Micro',
 inputs:[['Acoustic energy','J/m³',0,80,.5,20],['Equivalent radius','µm',1,10,.1,4],['Contrast factor','',-.5,.5,.01,.13],vis],
 parts:[part('resonator','Acoustic body',0,'Radiation force','pN','Estimate the force at a fixed phase in a standing wave.'),part('drag','Drag surface',1,'Drift speed','µm/s','Measure the competing effects of particle volume and viscous drag.')],
 model:'Equivalent sphere in a 1 MHz standing wave, c = 1500 m/s. F = 4πr³kEΦ sin(π/3), v = F/(6πηr). Cavity resonance is excluded.',
 solve:([E,r,C,u])=>{let F=4*pi*(r*1e-6)**3*(2*pi*1e6/1500)*E*C*Math.sin(pi/3)*1e12;return [F,F*1e3/(6*pi*u*r)]},config:v=>({amplitude:Math.sqrt(v[0]/20),viscosity:v[3],flow:0})},
 {id:'chain',name:'Magnetic bead chain',size:'560 nm',drive:'Field gradient',scale:'Nano',
 inputs:[['Field gradient','T/m',0,80,1,12],['Bead moment','aA·m²',1,100,1,30],['Bead count','',2,20,1,7],radius(15,100,40),['Viscosity','mPa·s',.5,10,.1,1]],
 parts:[part('bead','Magnetic bead',0,'Chain force','fN','Estimate translation force with all bead moments aligned.'),part('link','Bead array',2,'Drift speed','µm/s','Inspect how adding beads changes axial drag and total magnetic force.')],
 model:'Aligned chain with F = Nm∇B. Slender-body axial drag ≈ 2πηL / [ln(2N) − 0.5], L = 2Nr. Short chains and near-wall effects require calibration.',
 solve:([G,m,N,r,u])=>{let F=G*m*N*.001;return [F,F*1e3*(Math.log(2*N)-.5)/(2*pi*u*2*N*r)]}},
 {id:'light',name:'Photothermal swimmer',family:'light',size:'4 µm',drive:'Thermophoresis',scale:'Micro',
 inputs:[['Temperature gradient','K/mm',0,350,5,180],['Thermal mobility','µm²/s/K',10,450,5,300],['Body radius','µm',.5,6,.1,2],vis],
 parts:[part('absorber','Absorbing cap',0,'Drift speed','µm/s','Test directed motion under an imposed temperature gradient.'),part('load','Fluid interface',2,'Equivalent drag','pN','Estimate the Stokes load at the predicted speed.')],
 model:'v = Dₜ∇T, F = 6πηrv. Mobility is prescribed. The model does not solve heat transfer.',
 solve:([G,M,r,u])=>[G*M*.001,6*pi*u*r*G*M*1e-6],config:v=>({amplitude:v[0]/180,viscosity:v[3],flow:0})},
 {id:'biohybrid',name:'Flagellar swimmer',family:'biohybrid',size:'30 µm',drive:'Motility',scale:'Micro',
 inputs:[time,['Initial speed','µm/s',0,100,1,54],['Decay time','s',1,40,.5,16],vis],
 parts:[part('tail','Flagellar drive',0,'Speed','µm/s','Inspect a prescribed decay in thrust over time.'),part('cargo','Payload body',3,'Path length','µm','Estimate travel under changing drag with the same initial drive.')],
 model:'Prescribed motility v = v₀ exp(−t/τ) × 2.5/η. Path length is integrated speed without changes in heading. No biological data is used.',
 solve:([t,v,tau,u])=>[v*Math.exp(-t/tau)*2.5/u,v*tau*(1-Math.exp(-t/tau))*2.5/u],config:v=>({viscosity:v[3],amplitude:v[1]/54,frequency:0,flow:0})},
 {id:'electric',name:'Electrokinetic rod',family:'electric',size:'6 µm',drive:'Electric field',scale:'Micro',
 inputs:[['Electric field','V/m',0,4000,20,2000],['Mobility','10⁻⁹ m²/(V·s)',1,50,.5,25],['Equivalent radius','µm',1,8,.1,3],vis],
 parts:[part('electrode','Surface electrode',0,'Electrophoresis','µm/s','Predict translation under a uniform electric field.'),part('dielectric','Dielectric shell',2,'DEP drift','µm/s','Compare field-gradient drift at different effective radii.')],
 model:'v = μE. Equivalent-sphere dielectrophoresis uses ε = 7.08 × 10⁻¹⁰ F/m, contrast 0.45 and ∇E² = E² / 50 µm. Rod orientation is omitted.',
 solve:([E,M,r,u])=>[E*M*.001,(r*1e-6)**2*7.08e-10*.45*E*E/50e-6/(3*u*.001)*1e6],config:v=>({amplitude:v[0]/2000,viscosity:v[3],flow:0})}
]
export const components=robots.flatMap(robot=>robot.parts.map((p,index)=>({...p,index,robot})))
export const initialValues=r=>r.inputs.map(a=>a[5])
export const sweepPart=(part,v,axis=part.input)=>{
 const [,u,lo,hi,step]=part.robot.inputs[axis]
 const count=Math.min(120,Math.round((hi-lo)/step))
 return Array.from({length:count+1},(_,i)=>{
  const a=v.slice();a[axis]=lo+Math.round((hi-lo)*i/count/step)*step
  return [a[axis],...part.robot.solve(a)]
 })
}
