import {spec,robotFor,pass} from './tolerance-core.js'
import {pack} from './engineering.js'
export function parameters(q){
 const {robot,output,target,band,seed,v}=spec(q),r=robotFor(robot)
 const integer=(k,a,b,d)=>{const n=+q.get(k);return q.get(k)&&Number.isInteger(n)&&n>=a&&n<=b?n:d}
 const radius=integer('radius',0,100,25),rounds=integer('rounds',1,100,16)
 const spread=q.get('spread')&&+q.get('spread')>=0&&+q.get('spread')<=50?+q.get('spread'):5
 const mask=integer('locks',0,(1<<v.length)-1,null)
 const locked=r.inputs.map(([k],i)=>mask===null?/Viscosity|Temperature$|Elapsed time/.test(k):!!(mask&(1<<i)))
 return {robot,v,output,target,band,seed,locked,radius,rounds,spread,restarts:integer('restarts',1,4,3)}
}
export function query(s){
 const {v,locked,...args}=s
 return {...args,...pack(v),locks:locked.reduce((k,x,i)=>k+(x?1<<i:0),0)}
}
export const startSeed=(s,index)=>(s.seed+Math.imul(index,0x9e3779b9))>>>0
export function runSpec(s,index){return {...s,seed:startSeed(s,index)}}
export function auditCSV(s,a){
 const {samples:b}=a.baseline
 return ['paired_draw,baseline,proposal,baseline_in_band,proposal_in_band,output,unit,seed',
 ...a.best.samples.map((v,i)=>{
  const p=robotFor(s.robot).parts[s.output]
  return [i+1,b[i],v,+pass(b[i],s),+pass(v,s),p.out,p.unit||1,s.seed].join(',')
 })].join('\n')
}
// A blocked, randomised two-design run sheet. No instrument commands.
export function protocol(s,a,blocks=30){
 const r=robotFor(s.robot),p=r.parts[s.output]
 let rand=s.seed^0x4188
 const rows=[['run','block','condition','robot',...r.inputs.map(([name,u])=>name+(u?' ('+u+')':'')),'output','unit','target','allow_plus_minus','measurement','notes']]
 for(let i=0;i<blocks;i++){
  rand=Math.imul(rand,1664525)+1013904223>>>0
  for(const j of (rand>>>31?[1,0]:[0,1])){
   rows.push([rows.length,i+1,j?'proposal':'baseline',s.robot,...(j?a.best.v:s.v),p.out,p.unit||1,s.target,s.band,'',''])
  }
 }
 return rows.map(x=>x.join(',')).join('\n')
}
export function analyseSheet(text,s,a){
 const expected=protocol(s,a).trim().split('\n'),lines=text.replace(/^\uFEFF/,'').trim().split(/\r?\n/)
 if(lines.length!==expected.length||lines[0]!==expected[0])throw Error('Start with this experiment’s 60-row bench sheet and keep the header.')
 let wins=0,losses=0,k=[0,0],n=0,err=[0,0],bias=[0,0]
 for(let i=1;i<expected.length;i+=2){
  const pair=[]
  for(const j of [i,i+1]){
   const parts=lines[j].split(','),row=expected[j].split(','),idx=row.length-2
   const decimal=x=>/^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(x.trim())&&Number.isFinite(+x)
   if(row.slice(0,idx).some((v,h)=>parts[h]!==v&&!(decimal(v)&&decimal(parts[h]||'')&&+v===+parts[h])))throw Error('Setting or order changed in run '+j+'. Use the original sheet.')
   const measured=parts[idx]?.trim()
   if(!measured)continue
   if(!decimal(measured)||Math.abs(+measured)>1e12)throw Error('Invalid value in run '+j+'.')
   pair[parts[2]==='baseline'?0:1]=+measured
  }
  if(!pair.length)continue
  if(pair[0]===undefined||pair[1]===undefined)throw Error('Complete both measurements for block '+((i+1)/2)+'.')
  const hits=pair.map(v=>+pass(v,s))
  for(const j of [0,1]){
   k[j]+=hits[j];err[j]+=(pair[j]-s.target)**2;bias[j]+=pair[j]-(j?a.best:a.baseline).nominal
  }
  n++;wins+=hits[1]>hits[0];losses+=hits[0]>hits[1]
 }
 if(!n)throw Error('Fill in the measurement column for at least one complete block.')
 return {wins,losses,n,k,rms:err.map(x=>Math.sqrt(x/n)),bias:bias.map(x=>x/n)}
}
