// Axial force-free resistive force model. Inputs use the UI units.
export const defaults={frequency:18,field:6,viscosity:2.5,flow:12,pitch:13,radius:3,turns:4};
export const fields={
 frequency:['Drive frequency',0,80,1,'Hz'],field:['Magnetic field',0,20,.1,'mT'],
 viscosity:['Fluid viscosity',.5,20,.1,'mPa·s'],flow:['Opposing flow',-100,150,1,'µm/s'],
 pitch:['Helix pitch',9,20,.5,'µm'],radius:['Helix radius',1.5,5,.1,'µm'],turns:['Turns',2,6,1,'']
};
const {PI,log,hypot,sqrt}=Math;
export function coefficients(s){
 const mu=s.viscosity*.001,p=s.pitch*1e-6,r=s.radius*1e-6,l=hypot(p,2*PI*r),L=s.turns*l,c=p/l,t=2*PI*r/l;
 const ca=2*PI*mu/(log(2*p/.62e-6)-.5),cn=4*PI*mu/(log(2*p/.62e-6)+.5);
 const A=L*(ca*c*c+cn*t*t)+6*PI*mu*4.8e-6,B=L*(cn-ca)*c*t*r,D=L*(cn*c*c+ca*t*t)*r*r+8*PI*mu*(4.8e-6)**3;
 const drag=D-B*B/A;
 return {stepout:4e-13*s.field*.001/(2*PI*drag),advance:2*PI*B/A*1e6,drag}
}
export function solve(s){
 let {stepout,advance,drag}=coefficients(s);
 const point=f=>{
  const rate=f<=stepout?f:stepout**2/(f+sqrt(f*f-stepout*stepout));
  return {frequency:f,rate,speed:advance*rate-s.flow,stepout,torque:drag*rate*2*PI*1e18,advance}
 };
 const curve=Array.from({length:161},(_,i)=>point(i/2));
 if(stepout>0&&stepout<80&&!Number.isInteger(2*stepout))curve.push(point(stepout));
 curve.sort((a,b)=>a.frequency-b.frequency);
 return {settings:s,metrics:point(s.frequency),curve,model:'Axial RFT v1'}
}
export function sweep(s){
 const cells=[];let best=null;
 for(let field=1;field<=20;field++){
  const row=solve({...s,field});
  const list=row.curve.filter(v=>Number.isInteger(v.frequency)).slice(0,81).map(v=>v.speed);
  for(let f=0;f<81;f++)if(!best||list[f]>best.speed)best={field,frequency:f,speed:list[f]};
  cells.push(list)
 }
 return {settings:s,cells,best}
}
