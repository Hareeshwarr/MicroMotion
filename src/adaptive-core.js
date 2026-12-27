import {robots} from './library.js'
import {spec} from './tolerance-core.js'
import {levels} from './engineering.js'
export function setup(q){
 const s=spec(q),r=robots.find(t=>t.id===s.robot),axis=+q.get('axis')
 s.axis=q.has('axis')&&Number.isInteger(axis)&&r.inputs[axis]?axis:r.parts[s.output].input
 s.noise=[.01,.03,.08,.15].includes(+q.get('noise'))?+q.get('noise'):.03
 return s
}
export const robot=s=>robots.find(r=>r.id===s.robot)
export function grid(s){
 const r=robot(s),input=r.inputs[s.axis]
 return levels(input,120).map(x=>{
  const v=s.v.slice();v[s.axis]=x
  return {x,y:r.solve(v)[s.output]}
 })
}
export function readPairs(s,rows){
 const r=robot(s),[,,lo,hi]=r.inputs[s.axis]
 if(!Array.isArray(rows)||!rows.length||rows.length>256)throw Error('Use 1 to 256 observations.')
 return rows.map((row,i)=>{
  if(!Array.isArray(row)||row.length!==2||!row.every(Number.isFinite)||row[0]<lo||row[0]>hi||Math.abs(row[1])>1e12||r.id==='chain'&&s.axis===2&&!Number.isInteger(row[0]))throw Error('Check observation '+(i+1)+' and the input range '+lo+' to '+hi+'.')
  return row.slice()
 })
}
export function readSheet(s,text){
 const lines=text.trim().split(/\r?\n/)
 if(lines.shift().replace(/\s/g,'')!=='x,y')throw Error('Use x,y as the header.')
 return readPairs(s,lines.map(l=>l.split(',').map(x=>x.trim()?Number(x):NaN)))
}
const density=x=>Math.exp(-x*x/2)/Math.sqrt(2*Math.PI)
function cdf(x){
 const z=Math.abs(x),t=1/(1+.2316419*z)
 const tail=density(z)*t*(.319381530+t*(-.356563782+t*(1.781477937+t*(-1.821255978+t*1.330274429))))
 return x<0?tail:1-tail
}
// Integrate max(0, best - |Y-target|) over the Gaussian posterior.
export function improvement(mu,sd,target,best){
 if(sd<1e-13)return Math.max(0,best-Math.abs(mu-target))
 const b=(target-mu)/sd,a=b-best/sd,c=b+best/sd
 return Math.max(0,sd*((density(a)-2*density(b)+density(c))-a*(cdf(b)-cdf(a))+c*(cdf(c)-cdf(b))))
}
function solveLower(matrix,b){
 const x=[]
 for(let i=0;i<matrix.length;i++){
  let v=b[i]
  for(let j=0;j<i;j++)v-=matrix[i][j]*x[j]
  x.push(v/matrix[i][i])
 }
 return x
}
export function plan(s,rows){
 const r=robot(s),[,,lo,hi]=r.inputs[s.axis],points=grid(s)
 if(rows.length)readPairs(s,rows)
 const scale=Math.max(...points.map(p=>Math.abs(p.y)),s.band,1e-10)
 const k=(x,z)=>{const d=Math.sqrt(3)*Math.abs(x-z)/(.16*(hi-lo));return .04*(1+d)*Math.exp(-d)}
 const L=[],res=[],n=rows.length
 for(let i=0;i<n;i++){
  const [x,y]=rows[i],v=s.v.slice();v[s.axis]=x
  res.push((y-r.solve(v)[s.output])/scale)
  const row=solveLower(L,rows.slice(0,i).map(([z])=>k(x,z)))
  row.push(Math.sqrt(Math.max(1e-14,k(x,x)+s.noise**2-row.reduce((p,t)=>p+t*t,0))))
  L.push(row)
 }
 const w=solveLower(L,res)
 const best=Math.min(...rows.map(([,y])=>Math.abs(y-s.target)))
 for(const p of points){
  const u=solveLower(L,rows.map(([x])=>k(x,p.x)))
  p.mean=p.y+scale*u.reduce((sum,x,i)=>sum+x*w[i],0)
  p.sd=scale*Math.sqrt(Math.max(0,.04-u.reduce((sum,x)=>sum+x*x,0)))
  p.used=rows.some(([x])=>Math.abs(x-p.x)<1e-9)
  p.score=n?improvement(p.mean,p.sd,s.target,best):0
 }
 const available=points.filter(p=>!p.used)
 const next=available.sort((a,b)=>b.score-a.score||Math.abs(a.mean-s.target)-Math.abs(b.mean-s.target))[0]
 return {points,scale,best,next:n>=256?undefined:next}
}
export function demoPoint(s,x){
 const [,,lo,hi]=robot(s).inputs[s.axis],f=(x-lo)/(hi-lo)
 const v=s.v.slice();v[s.axis]=x
 const scale=Math.max(...grid(s).map(p=>Math.abs(p.y)),1e-10)
 return [x,robot(s).solve(v)[s.output]+scale*(.065+.07*Math.sin(f*9.4)-.03*f)]
}
export function seedDemo(s){
 const points=grid(s)
 return [0,.16,.55,.85,1].map(t=>demoPoint(s,points[Math.round(t*(points.length-1))].x))
}
