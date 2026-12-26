export const families={capsule:'GI capsule',magnetic:'Magnetic swimmer',soft:'Soft catheter',acoustic:'Acoustic particle',light:'Photothermal swimmer',biohybrid:'Biohybrid swimmer',janus:'Janus particle',electric:'Electrokinetic robot',gripper:'Microgripper'}
export const faults={freeze:'Camera freeze',glare:'Optical glare',brownout:'Coil brownout',spasm:'Wall spasm',friction:'Friction jump',bubble:'Bubble occlusion'}
export function home({icon,instruments,link,BookOpen,Layers}){
 const tools=['Tracker','Bench','Design','Challenge','Logger','Atlas']
 return `<div class="between heading"><div><h1>Prototype workbench</h1><small>Plan a trial, measure motion and investigate failures.</small></div>${link('/tools/Runbook',BookOpen,'Open runbook')}</div>
 <div class="rig"><div class="schematic"><img src="/rig.svg" alt="Cutaway of a capsule showing the drive coil and end stop inside a segmented test channel"></div>
 <div class="lead"><span class="kicker">3D LAB &nbsp; / &nbsp; SIMULATION</span><h2>Vibro-impact capsule</h2><p>Watch a capsule move through a contracting test channel. Freeze the camera to see what the tracker misses.</p>
 ${link('/tools/Lab3D',instruments.Lab3D[2],'Launch 3D lab','primary')}</div></div>
 <div class="between hubhead"><h2>Bench tools</h2><a class="row" href="/tools">${icon(Layers,16)} All 20 tools</a></div>
 <div class="hubgrid">${tools.map(k=>{const [name,desc,ic]=instruments[k];return '<a href="/tools/'+k+'" class="panel launch"><div class="icon">'+icon(ic,21)+'</div><div><h3>'+name+'</h3><p>'+desc+'</p></div></a>'}).join('')}</div>
 <div class="between hubhead"><h2>Measurement practice</h2><span class="tag info">Built-in example</span></div>
 <div class="panel pad session"><div><h3>Did the capsule stop or did the tracker freeze?</h3><p class="desc">Track the marker, review the two missing samples, then test a freeze against the original trace.</p></div>${link('/tools/Tracker',instruments.Tracker[2],'Start practice')}</div>
 <p class="desc credit">AI-assisted educational models · Hardware validation pending</p>`
}
