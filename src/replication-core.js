// Najafi & Golestanian, arXiv:cond-mat/0402070v1, Fig. 2, Eqs. 4–7.
// Quantities in sphere radii, with common mobility scale 1/(6πμR) removed.
export const reference={D:10,stroke:4,gait:'forward',steps:64}
export const paper=[-1.35,1.44,1.44,-1.35,.16]
export const paths={
 forward:[[-1,0],[0,-1],[1,0],[0,1]],
 reverse:[[0,-1],[-1,0],[0,1],[1,0]],
 reciprocal:[[-1,0],[0,-1],[0,1],[1,0]]
}
export function config(q){
 const read=(k,allowed)=>allowed.includes(+q.get(k))?+q.get(k):reference[k]
 return {D:read('D',[8,10,12,16]),stroke:read('stroke',[1,2,3,4,5]),
 gait:Object.hasOwn(paths,q.get('gait'))?q.get('gait'):'forward',steps:read('steps',[4,16,64,256])}
}
// Bx = [middle-left, right-middle]. Force-free because F = Bᵀ[f,g].
// Solve (B M Bᵀ)[f,g] = [dL,dR] to enforce the two arm displacements.
// M has diagonal 1 and off-diagonal entries 3/(2 * distance).
export function move(L,R,dL,dR){
 const l=1.5/L,r=1.5/R,h=1.5/(L+R)
 const a=2*(1-l),b=l+r-1-h,d=2*(1-r),det=a*d-b*b
 const f=(d*dL-b*dR)/det, g=(a*dR-b*dL)/det
 return {x:(1-l)*f+(r-1)*g,f,g}
}
export function solve({D,stroke,gait,steps}){
 if(!Object.hasOwn(paths,gait)||!Number.isFinite(D)||!Number.isFinite(stroke)||D-stroke<3||stroke<0||!Number.isInteger(steps)||steps<1||steps>4096)throw RangeError('Check geometry and resolution')
 const frames=[{x:0,L:D,R:D}],stages=[]
 let x=0,L=D,R=D
 for(const [dl,dr] of paths[gait]){
  const dL=stroke*dl/steps,dR=stroke*dr/steps,start=x
  for(let k=0;k<steps;k++){
   x+=move(L+dL/2,R+dR/2,dL,dR).x
   L+=dL;R+=dR
   frames.push({x,L,R})
  }
  stages.push(x-start)
 }
 return {frames,stages,net:x}
}
export function audit(s){
 const run=solve(s),ref=s.D===reference.D&&s.stroke===reference.stroke&&s.gait===reference.gait
 const convergence=Math.abs(run.net-solve({...s,steps:s.steps*2}).net)
 const error=ref?run.net-paper[4]:null
 const table=[['Stroke','Model_R','Paper_R','Difference_R'],...[...run.stages,run.net].map((x,i)=>[i<4?i+1:'Net',x,ref?paper[i]:'',ref?x-paper[i]:''])]
 return {...run,ref,error,convergence,table}
}
export function exportCSV(s,r){
 const header=['gait','rest_R','stroke_R','steps_per_stroke','cycle_fraction','left_arm_R','right_arm_R','left_position_R','middle_position_R','right_position_R','stroke_end','stroke_dx_R','paper_dx_R','paper_net_R']
 const rows=r.frames.map(({x,L,R},i)=>{
  const end=i>0&&i%s.steps===0,j=i/s.steps
  return [s.gait,s.D,s.stroke,s.steps,i/(4*s.steps),L,R,x-L,x,x+R,end?j:'',end?r.stages[j-1]:'',end&&r.ref?paper[j-1]:'',i===4*s.steps&&r.ref?paper[4]:'']
 })
 return [header,...rows].map(row=>row.join(',')).join('\n')
}
