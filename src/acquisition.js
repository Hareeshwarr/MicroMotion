export const defaults={hz:300,fps:1200,us:400,seconds:.5,tolerance:2,loss:3}
export const limits={hz:[2,4000],fps:[20,20000],us:[1,50000],seconds:[.05,10],tolerance:[.1,20],loss:[0,20]}
export function settings(obj){
 const p={}
 for(const [k,[a,b]] of Object.entries(limits)){
  const n=obj?.[k]
  if(!Number.isFinite(n)||n<a||n>b)throw Error('Set '+k+' between '+a+' and '+b+'.')
  p[k]=n
 }
 if(p.us*p.fps>1e6+1e-6)throw Error('Exposure exceeds the frame interval. Use at most '+Math.floor(1e6/p.fps)+' µs.')
 const count=Math.round(p.seconds*p.fps)
 if(count<32||count>20000)throw Error('Choose a duration giving 32 to 20,000 frames.')
 return p
}
export function gain(hz,us){
 const x=Math.PI*hz*us/1e6
 return x?Math.sin(x)/x:1
}
export const alias=(hz,fps)=>Math.abs(hz-fps*Math.round(hz/fps))
export function plan(p){
 const {hz,fps,us,seconds}=settings(p)
 const factor=gain(hz,us),samples=fps/hz,frames=Math.round(seconds*fps)
 const warnings=[]
 if(samples<=2)warnings.push('Drive at or above Nyquist')
 else if(samples<4)warnings.push('Fewer than four frames per cycle')
 if(Math.abs(factor)<.9)warnings.push('Over 10% amplitude loss')
 if(seconds*hz<10)warnings.push('Fewer than ten cycles')
 return {factor,samples,frames,warnings,fold:alias(hz,fps)}
}
export function recommend(p){
 const fps=[30,60,120,240,480,600,960,1200,2000,2400,4000,8000,12000,16000,20000].find(x=>x>=4*p.hz)
 return settings({...p,fps,us:Math.min(p.us,Math.floor(.95e6/fps)),seconds:Math.min(20000/fps,Math.max(p.seconds,32/fps,10/p.hz))})
}
export function lock(p){
 const config=settings(p)
 return {schema:'mm.capture.1',id:crypto.randomUUID(),created:new Date().toISOString(),config}
}
export function validate(r){
 if(r?.schema!=='mm.capture.1'||typeof r.id!=='string'||!/^[a-f0-9-]{36}$/i.test(r.id)||!Number.isFinite(Date.parse(r.created)))throw Error('Choose a MicroMotion capture plan JSON.')
 return {schema:r.schema,id:r.id,created:new Date(r.created).toISOString(),config:settings(r.config)}
}
export function current(){
 try{return validate(JSON.parse(localStorage.getItem('mm.active.capture')))}catch{return null}
}
export function storePlan(r){localStorage.setItem('mm.active.capture',JSON.stringify(validate(r)))}
