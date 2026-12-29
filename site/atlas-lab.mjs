import cutaway from './section-view.mjs'
export const stations=[
 ['','Mechanism','How does a capsule move?'],
 ['/transit','Wall transport','How does wall motion change capsule speed?'],
 ['/diagnosis','Fault lab','Did the capsule really stop?'],
 ['/sensing','Sensing','Can you trust the estimate?'],
 ['/bench','Engineering kit','From simulation to a bench test']
]
const root='/research/exeter'
const refs=[
 ['Drive pulses and net progression','10.1007/s11071-022-07539-8','Zhang et al. measured net travel during pulse sweeps. This experiment uses a sinusoidal drive. Compare the published conditions separately.'],
 ['Programmable artificial colon','10.1002/admt.71240','Bickerdike and colleagues controlled contractions in a physical testbed. Here a prescribed travelling force approximates transport. No actuator pressure is inferred.'],
 ['Independent measurement','10.1002/admt.71240','A moving wall complicates interpretation of a stalled trace. These simulated fault cases are teaching exercises designed for MicroMotion.'],
 ['Vibration sensing','10.1002/advs.202517936','Fang et al., including Afebu, Bickerdike and Liu, used a one-class SVM to flag unusual signals. This separate regression exercise uses simulated spring stiffness labels. It makes no tissue diagnosis.'],
 ['Measure net progression','10.1007/s11071-022-07539-8','Use the published results to define the quantity to measure. Check the cylinder, loading, excitation and calibration before drawing comparisons.']
]
const choices=(id,label,options)=>`<label class="field">${label}<select id="${id}">${options.map(([k,v])=>`<option value="${k}">${v}</option>`).join('')}</select></label>`
const inputs=[['f','Drive frequency'],['drive','Drive force'],['k','Spring stiffness'],['mu','Friction'],['load','Wall traction'],['rate','Wave rate']]
const params=i=>`<div class="sliders">${inputs.map(([k,t])=>`<label for="param-${k}">${t}<output id="read-${k}"></output><input type="range" id="param-${k}" data-k="${k}"></label>`).join('')}</div>
${i===1?'<button id="reverse">Reverse wave</button>':''}
<div class="flex"><button class="primary" id="rerun">Run experiment</button><button id="factory">Reset</button></div>`
const modes=[['reference','Compliant stop'],['impact','Rigid stop'],['surface','Rigid + friction'],['noise','Rigid + friction + noise']]
const sensing=`<div class="screen" id="scatter"></div><aside><small>Regression test</small>
${choices('trainOn','Train on',[...modes,['mixed','All four conditions']])}
${choices('testOn','Test on',modes)}
${choices('outside','Spring range',[['in','32–68 N/m'],['out','85–120 N/m']])}
<div id="inference"></div><button id="matchPlant">Train on test conditions</button>
<p>Training and test samples use separate noise seeds. Training always spans 30–70 N/m.</p></aside>`
const forensic=`<div class="screen" id="scope"></div><aside><small id="caseId">Blind trial</small><h3>Check the evidence</h3>
<p>Only the tracker is visible. Compare it with an ideal independent position sensor and the commanded drive.</p>
<button id="aux">Reveal second sensor</button> <button id="command">Inspect drive</button>
<div id="guess"></div><p id="verdict" role="status"></p><button id="again">New trial</button></aside>`
const comparison=`<section id="matched" aria-label="Wall transport comparison">
<small>Change in signed speed · wall on vs off</small>
<div id="deltaRow"><output id="wallDelta">—</output> mm/s</div>
<p id="wallEffect">Computing four matched runs…</p>
<div class="flex" id="armHead"><h2>Four matched runs</h2><small>mm/s</small></div>
<div id="trialPicker" aria-label="Choose a simulated run to replay"></div>
<p id="wallStatus" role="status"></p>
<div class="flex"><button class="primary" id="toStudy" disabled>Add to study</button><button id="editWall" aria-controls="wallSettings" aria-expanded="false">Edit settings</button></div>
</section>`
const apparatus=i=>`${i===1?comparison:''}<div class="display"><div id="visual" class="screen">
<div class="hud"><small id="viewTitle">Longitudinal section</small><output id="tcode">T+ 0.000 s</output></div>
<div id="diagram">${cutaway}</div><div id="perspective" hidden></div>
<div id="phase"></div><div id="metrics"></div></div>
<div class="flex camera">${['Section','Orbit','Exploded','Axial'].map((v,n)=>`<button data-view="${n}" aria-pressed="${n===0}">${v}</button>`).join('')}</div>
<div class="transport"><button class="primary" id="toggleRun">Play</button><input id="seek" aria-label="Replay time" type="range" min="0" max="1000" value="0"><select id="tempo" aria-label="Replay speed"><option value=".05">0.05×</option><option value=".25" selected>0.25×</option><option value="1">1×</option></select></div>
<div class="flex"><button id="backPeak">‹ Previous contact</button><button id="nextPeak">Next contact ›</button><button id="cycle" aria-pressed="false">Loop cycle</button><output id="count"></output></div></div>
<aside ${i===1?'id="wallSettings" hidden':''}><small>Simulation inputs</small>${params(i)}<p role="status" id="job"></p></aside>`
const kit=`<div class="kit">
<div><small>01 / Model</small><h2>Independent solver</h2><p>MuJoCo uses two sliding joints and a soft joint limit. Compare it here with the capsule contact solver or export the same MuJoCo setup to Python. Both runs disable wall traction.</p><button id="cross" class="primary">Compare solvers here</button> <button id="mj">Get MuJoCo script</button><p id="mjParams"></p>
<small>02 / Observe</small><h2>Video to displacement</h2><p>Track a high-contrast marker in fixed-camera video with OpenCV. Mark the object, calibrate the image plane and check the tracking audit for gaps.</p><a class="dl" download href="/exeter-video.py">Download OpenCV script ↓</a>
<small>03 / Compare</small><h2>Check the residual</h2><p>Use the two CSV files in the overlay below. Align the first frame to the same trigger and use the same travel direction. A systematic error can indicate a calibration or model mismatch.</p>
<label class="field">Reference CSV<input type="file" accept=".csv" id="refFile"></label><label class="field">Observed CSV<input type="file" accept=".csv" id="obsFile"></label>
<button id="practicePair">Try synthetic example</button><p id="pairMsg" role="status"></p><div id="pairGraph"></div></div>
<aside><small>Local Python 3</small><pre>pip install mujoco opencv-python numpy
python capsule.py
python exeter-video.py clip.mp4 --mm-per-pixel 0.1</pre><p>0.1 is an example scale. Measure your own using a ruler in the marker plane. Inspect scripts before running them. No instrument commands are sent.</p>
<a href="/research/exeter/analysis#bench">Serial capture and CSV import →</a><br><a href="/tools/Jig">Calibration drawing →</a><br><a href="/tools/Runbook">Setup log →</a>
<h3>Open-source tools</h3><p>These projects run separately. Choose a tool for the apparatus at hand.</p><div id="repoList"></div></aside></div>`
export function station(i){
const [title,doi,description]=refs[i]
return `<link rel="stylesheet" href="/atlas-lab.css"><article id="xl" data-page="${i}">
<div class="topline"><a href="/research">Research</a> / Exeter studies <span>Independent simulation</span></div>
<div class="flex heading"><h1>${stations[i][2]}</h1><button id="present">Focus</button><button id="tour">Guided demo</button></div>
<div class="strip">${stations.map(([url,n],j)=>`<a href="${root+url}" ${i===j?'aria-current="page"':''}><b>0${j+1}</b>${n}</a>`).join('')}</div>
<div id="cue" hidden></div>
${i===4?kit:`<div class="deck">${i===3?sensing:i===2?forensic:apparatus(i)}</div>`}
${i<2?`<div id="review"><div class="flex"><h2>${i?'Shell travel over time':'Motion and contact'}</h2><button id="exportMcap" disabled>MCAP ↓</button><button id="exportCsv">Trace CSV</button></div>
${i===0?'<div id="trialPicker"></div>':''}<div id="plot"></div><p id="finding"></p>${i===1?'<a class="outline" href="/research/exeter/attribution">Test uncertainty across matched runs →</a>':''}</div>`:''}
${i===0?`<details id="sweep"><summary>Map the drive frequency against friction</summary><p>30 simulated runs. Each cell shows mean shell speed in mm/s. Select a cell to load its trial.</p><button id="sweepBtn">Run 30 trials</button><div id="matrix"></div><p id="best"></p></details>`:''}
${i===3?'<div id="residuals"></div>':''}
<div class="reading"><div><small>Research connection</small><h2>${title}</h2><p>${description}</p>
<a href="https://doi.org/${doi}" target="_blank" rel="noopener">Read the paper ↗</a> · <a href="/research/capsule">Published speeds →</a></div>
<div><small>Model notes</small><p>${[
'The 3 g moving mass pushes against a spring and a compliant stop at 1.5 mm. Friction can hold the 10 g shell during part of the return. The shell stays centred in the view. Loop cycle replays one drive period rounded to the nearest sample at 0.05×. Events are sampled every 2 ms, so short contacts can be missed.',
'Each two-second run starts at rest. Wall force follows a travelling wave of wavelength 60 mm. Positive wave rate points forward. The friction limit can prevent the wall alone from moving the shell. The rings illustrate phase. Only axial traction enters the equations. The shell does not deform the wall.',
'The clean trace and independent reference come from a simulation. One change at most is applied. These idealised checks cannot rule out common failures in real sensors.',
'Ridge regression uses five features from synthetic motion at 20 Hz. Rigid trials also change static friction. The surface variant increases kinetic friction from 0.28 to 0.36. The last variant increases acceleration noise from 0.05 to 1.5 m/s². Treat negative stiffness predictions as model failure.',
'The two scripts are local research aids. A soft joint limit and friction loss differ from the contact law used on the Mechanism page. Agreement between models cannot verify hardware accuracy.'
][i]}</p><a href="/research/exeter/analysis">Advanced analysis →</a> · <a href="/research/exeter/analysis#evidence">Live literature →</a></div></div>
<div class="flex log"><button id="pin">Save observation</button><button id="report">Export notebook</button><output id="notes"></output></div>
<details><summary>Saved observations on this device</summary><div id="history"></div></details>
<div class="flex"><a class="outline" href="/research/experiment">Camera sampling at 300 Hz →</a><a class="outline" href="/optics">Investigate a stop →</a></div></article><script type="module" src="/atlas-lab.js"></script>`
}
