import {createInstrumentFrame} from './instrument-frame.js'
const $=id=>document.getElementById(id)
const frames=new Map(),rows=new Map()
const labels={Challenge:'Fault injection',Study:'Exploratory study',Tracker:'Video tracker',Jig:'Calibration jig',Live:'Flow navigation',Design:'Experiment planner',Bench:'Data bench',Swarm:'Swarm control',Nano:'Nanoscale transport',Feed:'Literature monitor',Data:'Trajectory explorer',Archive:'Navigation archive',Research:'Research guide',Capsule:'Capsule dynamics',Atlas:'Robot atlas',Logger:'Bench logger',Stiffness:'Stiffness lab',Actuator:'Pneumatic sequencer',Lab3D:'3D lab',Runbook:'Prototype runbook',Workbench:'Experiment studio'}
let pending,report
const bridge=window.MicroMotionBridgeCore.createShellBridge({
 getFrames:()=>frames,timeoutMs:6000,
 onEvent:(name,kind,info)=>{
  if(kind==='tool.ready'&&name===pending?.name&&info.module===name)pending.done(info)
 }
})
function clear(){
 pending=null
 frames.clear()
 $('stage').replaceChildren()
}
async function fresh(name){
 clear()
 const frame=createInstrumentFrame(name,labels[name])
 frames.set(name,frame)
 const info=await new Promise((resolve,reject)=>{
  const timer=setTimeout(()=>reject(Error('Load timeout')),9000)
  pending={name,done:value=>{clearTimeout(timer);resolve(value)}}
  $('stage').append(frame)
 })
 if(!info.adapters?.snapshot||!info.adapters?.restore)throw Error('Missing adapter')
}
async function read(name){
 const result=await bridge.requestSnapshot(name)
 if(!result.ok||result.module!==name||result.fidelity!=='full'||!result.state?.settings)
  throw Error(result.timeout?'Read timeout':'Capture failed')
 return result
}
async function check(name){
 await fresh(name)
 let before=await read(name)
 if(name==='Design'){
  // A default-only comparison cannot detect a restore that silently does nothing.
  const previous=before.state.results.order
  const changed={...before.state.settings,seed:9347,blocks:4,drive:'2',wall:'1',family:'magnetic'}
  const applied=await bridge.restoreSnapshot(name,{state:{settings:changed}})
  before=await read(name)
  if(!applied.ok||before.state.settings.seed!==9347||before.state.settings.family!=='magnetic'||
   before.state.results.planned!==24||JSON.stringify(previous)===JSON.stringify(before.state.results.order))
   throw Error('Plan did not update')
 }
 await fresh(name)
 const response=await bridge.restoreSnapshot(name,before)
 if(!response.ok||!response.method)throw Error(response.timeout?'Restore timeout':'Restore failed')
 const after=await read(name)
 if(name==='Design'&&JSON.stringify(before.state.results.order)!==JSON.stringify(after.state.results.order))
  throw Error('Run order changed')
 // Playback position and running flags may change while reading the second sample.
 const keys=Object.keys(before.state.settings).filter(k=>!['frame','time','step','playing','index','running'].includes(k))
 if(!keys.length)throw Error('No fixed settings')
 const changed=keys.filter(k=>JSON.stringify(before.state.settings[k])!==JSON.stringify(after.state.settings[k]))
 if(changed.length)throw Error('Changed '+changed.slice(0,3).join(', '))
 return keys.length
}
async function run(){
 $('run').disabled=$('export').disabled=true
 report={started:new Date().toISOString(),results:[]}
 for(const row of rows.values()){row.className='row';row.lastChild.textContent='Waiting'}
 for(const [name,row] of rows){
  const start=performance.now(),entry={tool:name,passed:false}
  $('status').textContent='Checking '+(report.results.length+1)+' of '+rows.size
  row.className='row pending';row.lastChild.textContent='Checking…'
  try{
   entry.settings=await check(name)
   entry.passed=true
   row.className='row'
   row.lastChild.textContent='Passed'
  }catch(e){
   entry.reason=e.message
   row.className='row issue'
   row.lastChild.textContent=entry.reason
  }finally{
   clear()
   entry.ms=Math.round(performance.now()-start)
   report.results.push(entry)
  }
 }
 const passed=report.results.filter(r=>r.passed).length
 $('status').textContent=passed+' of '+rows.size+' snapshot checks passed'
 $('run').disabled=$('export').disabled=false
 $('run').textContent='Run again'
}
$('export').onclick=()=>{
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob([JSON.stringify(report,null,2)],{type:'application/json'}))
 a.download='micromotion-snapshots.json';a.click()
 setTimeout(()=>URL.revokeObjectURL(a.href),5000)
}
$('run').disabled=true
async function start(){
 const list=await (await fetch('/instruments/index.json')).json()
 for(const [name] of list){
  const a=document.createElement('a')
  a.className='row';a.href='/tools/'+name;a.textContent=labels[name]||name
  const state=document.createElement('span');state.textContent='Ready';a.append(state)
  rows.set(name,a);$('rows').append(a)
 }
 $('status').textContent=rows.size+' instruments'
 $('run').disabled=false
 $('run').onclick=run
 if(new URLSearchParams(location.search).get('run')==='all')await run()
}
start().catch(()=>{$('status').textContent='Could not load the instrument list. Reload to retry.'})
