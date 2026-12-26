import {coefficients,solve} from './model.js'
export const limits={
 target:['Minimum speed',0,200,1,'µm/s'],
 length:['Max. axial length',40,142,1,'µm'],
 cap:['Max. nominal field',1,20,1,'mT'],
 reserve:['Step-out reserve',0,40,1,'%'],
 fieldLoss:['Field uncertainty',0,50,1,'%'],
 thickening:['Viscosity uncertainty',0,80,1,'%'],
 flowShift:['Flow uncertainty',0,60,1,'µm/s']
}
export const initial={target:45,length:80,cap:12,reserve:10,fieldLoss:15,thickening:30,flowShift:8}
export function design(settings,options){
 for(let [key,[label,min,max]] of Object.entries(limits)){
  const n=options?.[key];if(!Number.isInteger(n)||n<min||n>max)throw Error('Check '+label)
 }
 const {target,length,cap,fieldLoss,thickening,flowShift}=options
 const low=(1-fieldLoss/100)/(1+thickening/100)
 const flow=settings.flow+flowShift
 const catalog=[]
 for(let turns=2;turns<=6;turns++)for(let pitch=9;pitch<=20;pitch++)for(let radius=1.5;radius<=5;radius+=.5){
  const axial=pitch*turns+22
  if(axial>length)continue
  const s={...settings,turns,pitch,radius,field:1}
  catalog.push({turns,pitch,radius,axial,...coefficients(s)})
 }
 let feasible=0
 const frontier=[]
 for(let field=1;field<=cap;field++){
  let best=null,bound=-Infinity
  for(const g of catalog){
   const fc=g.stepout*field*low
   const locked=Math.min(80,Math.floor(fc*(1-options.reserve/100)))
   if(locked<1)continue
   const guaranteed=locked*g.advance-flow
   const minimum=Math.max(1,Math.ceil((target+flow)/g.advance))
   feasible+=Math.max(0,locked-minimum+1)
   if(guaranteed>bound){
    bound=guaranteed
    const s={...settings,turns:g.turns,pitch:g.pitch,radius:g.radius,field,frequency:locked}
    best={settings:s,length:g.axial,lower:bound,nominal:locked*g.advance-settings.flow,worstStepout:fc}
   }
  }
  if(best)frontier.push(best)
 }
 const top=frontier.reduce((best,p)=>!best||p.lower>best.lower?p:best,null)
 const suggested=frontier.find(p=>p.lower>=target)||top
 const stress={...settings,viscosity:settings.viscosity*(1+thickening/100),field:settings.field*(1-fieldLoss/100),flow}
 const baseline=solve(stress).metrics
 return {settings,options,frontier,top,suggested,baseline,geometries:catalog.length,count:catalog.length*cap*80,feasible,model:'Axial RFT v1'}
}
