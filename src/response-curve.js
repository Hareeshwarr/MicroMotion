// A one-factor section through the current model. Sample the slider lattice
// rather than interpolating robot inputs such as the number of beads.
export function responseCurve(robot,inputs,axis,metric){
 const [,,lo,hi,step]=robot.inputs[axis]
 const steps=Math.floor((hi-lo)/step+1e-8),n=Math.min(96,steps)
 const xs=new Set([inputs[axis]])
 for(let i=0;i<=n;i++){
  const value=lo+step*Math.round(i*steps/Math.max(1,n))
  xs.add(Math.min(hi,+value.toPrecision(12)))
 }
 const samples=[...xs].sort((a,b)=>a-b).map(x=>{
  const values=[...inputs];values[axis]=x
  return {x,y:robot.solve(values)[metric]}
 })
 const ys=samples.map(p=>p.y)
 if(!ys.every(Number.isFinite))throw Error('Non-finite response')
 return {samples,lo,hi,min:Math.min(...ys),max:Math.max(...ys)}
}
