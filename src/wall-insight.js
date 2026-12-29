// Interpret only the completed set. The adjacent experiment is a model
// sensitivity exercise, with no claims about clinical or hardware uncertainty.
import {comparisonPanel as basePanel,compareWall,signed} from './compare-wall.js'
import {summary} from './attribution-core.js'
import {initial} from './atlas-lab-core.js'

export function followUp(run){
 const {settings:p,interaction,wall,neither,wallEffect}=run
 const direction=(x)=>Math.abs(x)<.005?0:Math.sign(x)
 const passive=wall-neither
 if(p.load===0)return {message:'The wall is disabled, so both wall contrasts are zero by design. Enable traction to test a wall contribution.',action:'Enable wall traction',patch:{load:initial.load}}
 if(p.drive===0)return {message:'The drive is off. Both wall comparisons now measure the same passive effect. Restore the drive to separate the effects.',action:'Enable drive',patch:{drive:initial.drive}}
 const prefix='Without drive, adding the wall changed signed speed by '+signed(passive)+' mm/s. '
 const reverse={action:'Compare reversed wave',patch:{rate:-p.rate}}
 if(!direction(interaction))return {...reverse,message:prefix+'The two wall effects agree to within 0.005 mm/s. Reverse the wave to check whether this holds in the opposite direction.'}
 if(!direction(passive))return {...reverse,message:prefix+'The effect appears when the drive is on. Reverse just the wave and check whether that effect changes sign.'}
 if(direction(wallEffect)*direction(passive)===-1)return {...reverse,message:prefix+'The wall effect changes sign with the drive. Reverse the wave while holding the drive constant.'}
 return {...reverse,message:prefix+'The drive changes this wall effect by '+signed(interaction)+' mm/s. Reverse the wave to check directional sensitivity.'}
}
export const toleranceConfig=p=>({p,seed:8388,count:12,surface:20,wave:15,mechanical:10})
export function interpret(rows){
 const s=summary(rows,'wallEffect')
 const bothSigns=s.negative>0&&s.positive>0
 const nearZero=rows.length-s.positive-s.negative
 const guidance=bothSigns?'The direction changed across these settings. Check the sign before extrapolating.':
  nearZero===rows.length?'All sampled effects were near zero. Check whether wall traction is enabled.':
  nearZero?'Some samples showed negligible change. Inspect the near-zero cases.':
  'The effect kept the same sign across these samples. Check a wider range before generalising.'
 return 'Median '+signed(s.median)+' mm/s. The central 80% spanned '+signed(s.q10)+' to '+signed(s.q90)+' mm/s. '+s.positive+' positive, '+s.negative+' negative, '+nearZero+' near zero (±0.000001 mm/s). '+guidance
}
export function comparisonPanel($,choose,store){
 const base=basePanel($,choose,store)
 const panel=document.createElement('section')
 panel.id='wallInsight'
 panel.innerHTML=`<h2>What changes with the drive?</h2>
 <p id="comparisonMeaning"></p>
 <div class="flex"><a id="counterfactual" class="outline"></a><button id="varyControls">Test 12 variations</button></div>
 <p id="toleranceNote">Each variation repeats all four runs. Friction ±20%, wave rate and traction ±15%, spring and drive force ±10%. Values respect the control limits. Seed 8388.</p>
 <p role="status" id="sensitivityResult"></p>
 <details hidden id="sensitivityDetail"><summary>Inspect individual variations</summary><div id="sensRows"></div></details>`
 $('review').before(panel)
 let run,worker
 const action=$('varyControls'),message=$('sensitivityResult')
 function stop(){
  worker?.terminate()
  worker=null
  action.textContent='Test 12 variations'
 }
 function inspect(rows){
  $('sensRows').replaceChildren()
  for(const [i,row] of rows.entries()){
   const item=document.createElement('div'),a=document.createElement('a')
   item.className='result'
   const p=row.p
   a.href='/research/exeter/transit?'+new URLSearchParams(p)
   a.className='outline'
   a.textContent='Replay set '+(i+1)
   item.append(a,'μ '+p.mu+' · '+p.rate+' Hz wave · '+p.load+' mN wall · '+p.k+' N/m · '+p.drive+' mN drive',signed(row.wallEffect)+' mm/s')
   $('sensRows').append(item)
  }
  $('sensitivityDetail').hidden=false
 }
 action.onclick=()=>{
  if(worker){stop();message.textContent='Cancelled. No summary calculated.';return}
  const rows=[],config=toleranceConfig(run.settings)
  const error=()=>{stop();message.textContent='Sensitivity calculation unavailable. Retry or open the full uncertainty study.'}
  try{
   const w=worker=new Worker('/attribution-worker.js',{type:'module'})
   action.textContent='Cancel variations'
   $('sensitivityDetail').hidden=true
   message.textContent='Computing 48 simulated runs…'
   w.onmessage=({data})=>{
    if(worker!==w)return
    if(data.error)return error()
    if(data.row){rows.push(data.row);message.textContent=rows.length+' of '+config.count+' variations complete.'}
    if(data.done){
     if(rows.length!==config.count)return error()
     stop()
     message.textContent=interpret(rows)+' This is a sensitivity range, not a confidence interval.'
     inspect(rows)
    }
   }
   w.onerror=()=>{if(w===worker)error()}
   w.postMessage(config)
  }catch{error()}
 }
 return {
  select:base.select,
  pending(message){
   stop();panel.hidden=true
   base.pending(message)
  },
  update(trials){
   base.update(trials)
   panel.hidden=false
   $('sensitivityDetail').hidden=true
   message.textContent=''
   run=compareWall(trials)
   const next=followUp(run)
   $('comparisonMeaning').textContent=next.message
   $('counterfactual').href='/research/exeter/transit?'+new URLSearchParams({...run.settings,...next.patch})
   $('counterfactual').textContent=next.action
  }
 }
}
