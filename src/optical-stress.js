import {transform} from './optical-motion.js'
export const spacings=[40,80,160,240,400,580],thresholds=[.5,1,2,3,5,8]
export const nominal={noise:.5,rotation:3,slip:10,reject:.25,seed:8388}
export const bounds={noise:[0,4],rotation:[0,12],slip:[0,60],reject:[0,1],seed:[1,2147483647]}
function scenarios(p,offset){
 let state=(p.seed^offset)>>>0
 const rand=()=>((state=Math.imul(1664525,state)+1013904223>>>0)+.5)/4294967296
 const norm=()=>p.noise*Math.sqrt(-2*Math.log(rand()))*Math.cos(2*Math.PI*rand())
 return Array.from({length:512},()=>{
  const angle=p.rotation*(2*rand()-1)*Math.PI/180
  const dx=rand()*40-20,dy=rand()*20-10,slip=rand()*100<p.slip?12:0
  return {target:[rand()*490+153,182],cos:Math.cos(angle),sin:Math.sin(angle),dx,dy,slip,errors:Array.from({length:4},()=>[norm(),norm()])}
 })
}
function trials(samples,spacing){
 const base=[[400-spacing/2,100],[400+spacing/2,100],[400,266]]
 return samples.map(({target,cos,sin,dx,dy,slip,errors})=>{
  const marks=[target,...base].map(([x,y],i)=>[400+(x-400)*cos-(y-202)*sin+dx+errors[i][0]+(i===2?slip:0),202+(x-400)*sin+(y-202)*cos+dy+errors[i][1]])
  const pair=transform(base,marks,'pair',Infinity)
  const distance=q=>q?Math.hypot(q[0]-target[0],q[1]-target[1]):Infinity
  return {slip:!!slip,residual:pair.residual??Infinity,error:distance(pair.point),raw:distance(marks[0]),shift:distance(transform(base.slice(0,1),marks,'shift').point)}
 })
}
function score(rows,limit,cost){
 let missing=0,bad=0,slipped=0,caught=0,sum=0,raw=0,shift=0
 for(const r of rows){
  const skip=r.residual>limit
  if(r.slip){slipped++;if(skip)caught++}
  if(skip){missing++;continue}
  if(r.error>2)bad++
  sum+=r.error**2;raw+=r.raw**2;shift+=r.shift**2
 }
 const n=rows.length,kept=n-missing,rms=s=>kept?Math.sqrt(s/kept):null
 return {n,kept,bad,slipped,caught,rmse:rms(sum),raw:rms(raw),shift:rms(shift),loss:(bad+cost*missing)/n}
}
export function stress(p){
 for(const [k,[a,b]] of Object.entries(bounds))if(!Number.isFinite(p[k])||p[k]<a||p[k]>b)throw Error('Set '+k+' between '+a+' and '+b+'.')
 if(!Number.isInteger(p.seed))throw Error('Use a whole-number seed.')
 const train=scenarios(p,0),test=scenarios(p,0x94d049bb)
 const grid=spacings.flatMap(spacing=>{
  const design=trials(train,spacing),held=trials(test,spacing)
  return thresholds.map(limit=>({spacing,limit,design:score(design,limit,p.reject),held:score(held,limit,p.reject)}))
 })
 const best=grid.reduce((a,b)=>b.design.loss<a.design.loss||b.design.loss===a.design.loss&&b.design.kept>a.design.kept?b:a)
 return {schema:'mm.motion.stress.1',inputs:p,grid,index:grid.indexOf(best)}
}
