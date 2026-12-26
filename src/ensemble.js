// Dimensionless Kuramoto ensemble. One-way visual reference, independent of the mechanical solver.
// Angular frequencies are uniform on [-1,1]. Normalised time advances with the experiment.
export function ensemble(seed,K=3,count=10000){
 let rnd=seed>>>0
 const random=()=>((rnd=(Math.imul(rnd,1664525)+1013904223)>>>0)/4294967296)
 let theta=new Float64Array(count),omega=new Float64Array(count),cos=new Float64Array(count),sin=new Float64Array(count)
 const centers=new Float32Array(3*count),cache=new Map()
 for(let j=0;j<count;j++){
  theta[j]=random()*2*Math.PI;omega[j]=random()*2-1
  centers[3*j]=(random()-.5)*1.8;centers[3*j+1]=random()-.5;centers[3*j+2]=(random()-.5)*1.5
 }
 let step=0,x,y
 function observe(){
  x=y=0
  for(let j=0;j<count;j++){x+=cos[j]=Math.cos(theta[j]);y+=sin[j]=Math.sin(theta[j])}
  x/=count;y/=count
 }
 observe();cache.set(0,theta.slice())
 return {cos,sin,centers,sample(time){
  const target=Math.max(0,Math.min(600,Math.round(time*50)))
  const near=target-target%25
  if(step>target||near>step&&cache.has(near)){
   step=near;theta.set(cache.get(near));observe()
  }
  while(step<target){
   for(let j=0;j<count;j++)theta[j]+=.02*(omega[j]+K*(y*cos[j]-x*sin[j]))
   step++;observe()
   if(step%25===0)cache.set(step,theta.slice())
  }
  return Math.hypot(x,y)
 }}
}
