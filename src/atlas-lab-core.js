import {ridgeFit,ridgePredict,r2Score,rmseScore} from '../station/pass6/confounding-sandbox.mjs'
import featureBank from './exeter-bank.json' with {type:'json'}
export const initial={f:20,k:48,mu:.28,load:12,rate:1,drive:65}
export const limits={f:[10,35,1],k:[30,70,1],mu:[.15,.45,.01],load:[0,60,1],rate:[.2,2,.1],drive:[0,80,1]}
export function settings(raw={}){
 const p={...initial}
 for(const [id,[a,b,s]] of Object.entries(limits)){
 const n=raw[id]
 if(Number.isFinite(n)&&n>=a&&n<=b&&Math.abs(Math.round(n/s)-n/s)<1e-7)p[id]=n
 }
 if(Number.isFinite(raw.rate)&&raw.rate>=-2&&raw.rate<=-.2&&Math.abs(raw.rate*10-Math.round(raw.rate*10))<1e-7)p.rate=raw.rate
 return p
}
export function contacts(rows){
 const events=[]
 let prev=0
 rows.forEach((r,i)=>{
 if(r[4]>0){
 if(!prev)events.push(i)
 else if(r[4]>rows[events.at(-1)][4])events[events.length-1]=i
 }
 prev=r[4]
 })
 return events
}
export function factorial(p){
 return [p,{...p,load:0},{...p,drive:0},{...p,drive:0,load:0}].map(x=>({...x}))
}
export function interaction(a){return a[0].speed-a[1].speed-a[2].speed+a[3].speed}
export const faults=['Tracker freeze','Drive disabled','Scale error','No injected fault']
export function mystery(reference,disabled,id){
 const actual=id===1?disabled:reference
 const rows=actual.rows.map(([t,x,q,v,b,w],i)=>{
 const observed=id===0&&i>=310&&i<655?actual.rows[310][1]:id===2?x*1.25:x
 return [t,observed,x,reference.rows[i][1],q,v,b,w]
 })
 return {rows,id,disagreement:Math.max(...rows.map(r=>Math.abs(r[1]-r[2])))}
}
export const domains={reference:'Compliant stop',impact:'Rigid stop',surface:'Rigid + friction',noise:'Rigid + friction + noise'}
export function inference(train,test,beyond){
 const {features,bank}=featureBank
 const training=train==='mixed'?Object.values(bank).flatMap(d=>d.train):bank[train].train
 const data=bank[test][beyond?'beyond':'test']
 const model=ridgeFit(training.map(r=>r.x),training.map(r=>r.k))
 const y=data.map(r=>r.k),yp=data.map(r=>ridgePredict(model,r.x))
 return {train,test,beyond,features,trainingSize:training.length,r2:r2Score(y,yp),rmse:rmseScore(y,yp),rows:data.map((r,i)=>({...r,prediction:yp[i]}))}
}
export const mapGrid=()=>[.18,.23,.28,.33,.38].flatMap(mu=>[12,16,20,24,28,32].map(f=>({mu,f})))
