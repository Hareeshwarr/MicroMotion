export const families={capsule:'GI capsule',magnetic:'Magnetic swimmer',soft:'Soft catheter',acoustic:'Acoustic particle',light:'Photothermal swimmer',biohybrid:'Biohybrid swimmer',janus:'Janus particle',electric:'Electrokinetic robot',gripper:'Microgripper'}
export const faults={freeze:'Camera freeze',glare:'Optical glare',brownout:'Coil brownout',spasm:'Wall spasm',friction:'Friction jump',bubble:'Bubble occlusion'}
export function home({icon,instruments,link,BookOpen,Layers}){
 const tools=['Tracker','Logger','Workbench','Actuator','Design','Runbook']
 const views={Logger:'logger',Workbench:'overlay',Actuator:'actuator',Runbook:'runbook'}
 const path=k=>views[k]?'/tools/Workbench?view='+views[k]:'/tools/'+k
 return `<div class="between heading"><div><h1>Prototype workbench</h1><small>Plan a trial, measure motion and investigate failures.</small></div>${link('/tools/Workbench?view=tour',BookOpen,'90-second tour · F')}</div>
 <div class="rig"><div class="schematic"><img src="/rig.svg" alt="Cutaway of a capsule showing the drive coil and end stop inside a segmented test channel"></div>
 <div class="lead"><span class="kicker">BENCH STUDY &nbsp; / &nbsp; SIMULATION</span><h2>Vibro-impact capsule</h2><p>Compare a displacement trace with the capsule model. Measure the error and check for a time lag.</p>
 ${link('/tools/Workbench?view=overlay',instruments.Workbench[2],'Compare traces','primary')}</div></div>
 <div class="between hubhead"><h2>Bench tools</h2><a class="row" href="/tools">${icon(Layers,16)} All tools</a></div>
 <div class="hubgrid">${tools.map(k=>{const [name,desc,ic]=k==='Workbench'?['Bench overlay','Measure error and lag against a simulated capsule trace.',instruments[k][2]]:instruments[k];return '<a href="'+path(k)+'" class="panel launch"><div class="icon">'+icon(ic,21)+'</div><div><h3>'+name+'</h3><p>'+desc+'</p></div></a>'}).join('')}</div>
 <div class="between hubhead"><h2>Measurement practice</h2><span class="tag info">Built-in example</span></div>
 <div class="panel pad session"><div><h3>Did the capsule stop or did the tracker freeze?</h3><p class="desc">Track the marker, review the two missing samples, then test a freeze against the original trace.</p></div>${link('/tools/Tracker',instruments.Tracker[2],'Start practice')}</div>
 <p class="desc credit">AI-assisted educational models · Hardware validation pending</p>`
}
