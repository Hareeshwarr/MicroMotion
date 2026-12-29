// Protocols carry navigation and observations only. Instruments keep their own data.
export const protocols=[
 ['propulsion','Capsule propulsion','capsule','How does wall motion change capsule speed?',[
 ['/research/exeter','Pause on a stop contact. Record internal stroke and shell position in mm.'],
 ['/research/exeter/transit','Compare both forces with the drive alone. Check the wall-only control.'],
 ['/research/exeter/attribution','Vary the uncertain inputs. Does the added wall effect change sign?'],
 ['/research/capsule','Choose a published condition. Which settings would have to match for a fair comparison?'],
 ['/tools/Design','Plan physical repeats and freeze the run sheet before measuring.']
 ]],
 ['motion','Measured trajectories','janus','Does a sampling change alter the inferred motion?',[
 ['/research/trajectories','Choose a Sontakke track. Compare displacements at the same physical lag after downsampling.'],
 ['/tools/Data','Record the track ID, channel type and calibration. Check whether confinement also changed.'],
 ['/trajectory-fit','Compare measured motion with a model. Record units and excluded samples.'],
 ['/track-benchmark','Test on unseen tracks. Keep split and forecast horizon fixed.']
 ]],
 ['diagnosis','Sensor reliability','capsule','Can a frozen signal look like a stalled robot?',[
 ['/research/exeter/diagnosis','Make a diagnosis using the independent sensor and drive record.'],
 ['/tools/Tracker','Run the practice video. Record missing frames before exporting a trace.'],
 ['/tools/Challenge','Inject a freeze. Check for shared failure modes in the two detectors.'],
 ['/research/exeter/sensing','Train on compliant contact and test on rigid contact. Record error before and after retraining.'],
 ['/tools/Runbook','Document a check that could falsify your explanation.']
 ]],
 ['helix','Magnetic propulsion','helix','When does increasing frequency stop helping?',[
 ['/robots/helix','Read the drag assumptions. Record the nominal step-out frequency.'],
 ['/simulator','Find the peak in the frequency response. Change viscosity and repeat.'],
 ['/research/sensitivity?robot=helix','Compare frequency and field sensitivity below and near the peak.'],
 ['/adaptive?robot=helix','Choose a follow-up measurement and state your uncertainty.']
 ]],
 ['fabrication','Flexure design','gripper','Which dimension should be controlled first?',[
 ['/builder?robot=gripper','Inspect the jaw and flexure. Set a measurable force target.'],
 ['/research/sensitivity?robot=gripper','Compare total effects. Halve the leading tolerance and record the change in spread.'],
 ['/tolerances?robot=gripper','Use the same settings. Compare the share inside the target band.'],
 ['/tools/Jig','Identify how a printed reference would be calibrated before use.']
 ]],
 ['diffusion','Nanoscale transport','tracer','Can directional drift be separated from diffusion?',[
 ['/robots/tracer','Record the radius, viscosity and thermal diffusion coefficient.'],
 ['/research/sensitivity?robot=tracer','Estimate the effect of viscosity uncertainty on diffusion.'],
 ['/transport','Compare a passive particle and a driven case at the same observation time.'],
 ['/tools/Nano','Check the predicted spread when the radius doubles.']
 ]],
 ['swarm','Collective control','chain','Does a controller survive unseen disturbances?',[
 ['/arena','Set a shared initial state and record the control objective.'],
 ['/policy','Train a controller. Record the seed and training conditions.'],
 ['/swarm-study','Check evaluation outcomes under conditions excluded from training.'],
 ['/tools/Swarm','Inspect a delay sweep and identify a plausible failure mechanism.']
 ]],
 ['solvers','Simulation to bench','catheter','What would explain disagreement between solvers?',[
 ['/physics','Compare component integration errors at two step sizes.'],
 ['/research/exeter/bench','Run MuJoCo and the contact solver. Record bias and inspect their different stop laws.'],
 ['/research/exeter/analysis#bench','Compare a recorded trace or a labelled simulation with aligned timestamps.'],
 ['/tools/Runbook','Specify a test to separate model error from sensor drift.']
 ]]
]
export const key='micromotion-protocols-v1'
export function read(){
 try{const a=JSON.parse(localStorage.getItem(key));if(a&&typeof a==='object'&&!Array.isArray(a))return a}catch{}
 return {}
}
export function stepAt(p,record={}){
 return p[4].findIndex((_,j)=>!record[j]?.done)
}
// Offer an explicit local handoff only when launched from a matching protocol.
export function offerEvidence(host,message){
 let id,j
 try{[id,j]=JSON.parse(sessionStorage.getItem('active-inquiry')||'[]')}catch{return}
 const step=protocols.find(p=>p[0]===id)?.[4]?.[j]
 if(!step||!Number.isInteger(j)||location.pathname!==step[0].split(/[?#]/)[0])return
 const parent=document.getElementById(host)
 if(!parent)return
 let b=document.getElementById('recordEvidence')
 if(!b){
 b=document.createElement('button');b.className='outline';b.id='recordEvidence';parent.after(b)
 }
 b.textContent='Attach result to step '+(j+1)
 b.onclick=()=>{
 const data=read(),record=data[id]||{},prev=record[j]||{}
 record[j]={...prev,result:message}
 record.time=Date.now()
 try{
 localStorage.setItem(key,JSON.stringify({...data,[id]:record}))
 location.assign('/investigations/'+id+'#step-'+j)
 }catch{b.textContent='Unable to save locally'}
 }
}
