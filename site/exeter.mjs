const controls=[['f','Drive','Hz',10,35,1,20],['k','Spring','N/m',30,70,1,48],['mu','Friction','μ',.15,.45,.01,.28],['load','Wall traction','mN',0,24,1,12],['rate','Wave rate','Hz',.2,2,.1,1]]
export default `<link rel="stylesheet" href="/exeter.css">
<article id="ex">
<a href="/research/exeter">← Exeter studies</a>
<h1>Capsule research suite</h1>
<p>Independent study of Exeter publications · Simulated apparatus · No hardware validation</p>
<div class="rig">
<div><div id="stage"><div id="view"></div><small id="stamp">01 / Virtual testbed</small></div>
<div class="controls"><button id="play">Play</button><input aria-label="Replay time" id="time" type="range" min="0" max="1000" value="0"><output id="clock">0.000 s</output></div>
<div class="controls"><button id="explode">Explode assembly</button><button id="cut">Hide wall</button><button id="homeView">Reset view</button></div>
<p id="sample"></p>
</div>
<aside><small>Apparatus settings</small>
${controls.map(([id,label,unit,min,max,step,value])=>`<label for="ex${id}">${label}<output id="n${id}"></output><input data-unit="${unit}" id="ex${id}" type="range" min="${min}" max="${max}" step="${step}" value="${value}"></label>`).join('')}
<button id="simulate">Run comparison</button> <button id="defaults">Reset</button>
<p role="status" id="state"></p></aside></div>
<div id="analysis">
<div class="tabs">${['Experiment','Sensing','Bench check','Evidence'].map((t,i)=>`<button data-panel="${i}">${t}</button>`).join('')}</div>
<div id="benchIntro" hidden>
<div class="bench-head">
<h2>Bench check</h2>
<div class="controls"><button id="practiceTrace">Try sample trace</button><label class="bench-upload">Import CSV<input id="file" type="file" accept=".csv,text/csv"></label></div>
</div>
<p id="diagnostic" role="status">Preparing the comparison…</p>
<div id="benchStats" hidden>
<dl class="bench-stats">
<div><dt>RMSE</dt><dd id="bRmse"></dd></div>
<div><dt>Mean absolute error</dt><dd id="bMae"></dd></div>
<div><dt>Signed bias</dt><dd id="bBias"></dd></div>
<div><dt>Longest flat span</dt><dd id="bFlat"></dd></div>
</dl>
<p id="bNote"></p>
</div>
<div class="bench-key"><span>Model</span><span>Wall force off</span><span id="bRecorded" hidden>Recording</span><strong>Travel · mm</strong></div>
</div>
<div class="controls"><h2>Shell displacement</h2><button disabled id="csvRun">Trace CSV</button><button disabled id="saveRun">Study JSON</button></div>
<p id="summary"></p>
<canvas id="trace" height="185" aria-label="Shell travel in millimetres over two seconds"></canvas>
<section><h2>Which frequency moves the shell fastest?</h2>
<p>Search ten settings from 10–35 Hz. A Gaussian process uses three initial runs, then balances predicted speed with uncertainty. The best sampled setting loads above.</p>
<button id="find">Optimise frequency</button> <a href="/tools/Design">Plan physical repeats →</a>
<div id="scores"></div>
<details><summary>Practice diagnosing a stalled capsule</summary><p>The trace stays flat for half a second. What do you check first?</p><button id="raise">Increase drive</button> <button id="verify">Check an independent camera</button><p id="feedback"></p></details><details><summary>Assembly and model assumptions</summary>
<p>Explode the rig to identify the 10 g shell, 3 g moving mass, spring and right bumper. Reassemble and scrub the timeline. Watch the internal stroke reach the 1.5 mm gap while the shell moves independently. Geometry and radial deformation are illustrative.</p>
<p>The coupled mass solver uses a 65 mN sinusoidal drive, compliant bumper and Coulomb friction. The wall adds a prescribed travelling traction with a 60 mm wavelength. Its peak force is adjustable. The control disables this force. No pressure calibration, tissue mechanics or feedback from shell to wall is assumed.</p>
<p>Speed is signed shell travel over two seconds from rest. The Gaussian process uses a 3 Hz radial basis length, 10 mm/s prior SD and upper confidence weight 1.8. Results depend on this short observation window.</p>
<a href="/workbench">3D workbench</a> · <a href="/impact">Contact mechanics</a> · <a href="/tools/Actuator">Chamber sequencer</a></details></section>
<section hidden><h2>Can vibration reveal stiffness?</h2><p>Fit a ridge model using five synthetic vibration features and 14 spring settings. Test on eight settings per scenario. Only drive frequency and friction carry over. This separate model estimates spring stiffness in N/m. It cannot diagnose tissue.</p><button id="fit">Run sensing study</button><div id="senseResults"></div><details><summary>How to read the scores</summary><p>R² near 1 means the predictions closely follow the simulated stiffness values. A negative score means the test-set mean would give lower squared error. RMSE is the typical error scale in N/m.</p><p>The clean test uses the same compliant bumper as training. Cross-plant tests change to rigid impacts and higher static friction. Other tests add surface or noise changes, or move outside the training range of 30–70 N/m. The combined case changes all three. The simulation provides the labels.</p></details><p><a href="/tools/Stiffness">Explore synthetic signals →</a></p></section>
<section id="benchReview" hidden>
<div id="sampleReview" hidden>
<div class="bench-scan"><strong>Residual · mm</strong><button id="peakError">Largest error</button></div>
<canvas id="residualTrace" height="112" aria-label="Signed residuals in millimetres over time"></canvas>
<label for="inspectTrace" id="pointLabel">Inspect sample</label>
<input type="range" id="inspectTrace" min="0" max="1" step="1" value="0">
<dl class="bench-stats">
<div><dt>Time</dt><dd id="bTime"></dd></div>
<div><dt>Recorded</dt><dd id="bMeasured"></dd></div>
<div><dt>Simulated</dt><dd id="bPredicted"></dd></div>
<div><dt>Residual</dt><dd id="bError"></dd></div>
</dl>
</div>
<div class="controls"><button id="saveResiduals" disabled>Residuals CSV</button><button id="savePractice" hidden>Sample CSV</button><button id="removeTrace" disabled>Remove overlay</button></div>
<details><summary>CSV formats and alignment</summary>
<p>Import a Tracker Audit or Bench CSV, Logger CSV or a two-column file with the header <code>time_s,position_mm</code>. Tracker Audit CSV preserves rejected frames. Bench CSV omits them.</p>
<p>The first usable position and time set the origin. Compare up to two seconds of accepted measurements. A rejection, missing position or gap above 100 ms breaks the overlay and flat-span count.</p>
<p>Residual = recorded displacement − simulated displacement. RMSE gives more weight to large errors. Signed bias indicates the average direction of the mismatch. Check calibration, direction and trigger timing before interpreting a real trial.</p>
</details>
<details><summary>Read a displacement sensor</summary><div id="capture"></div></details>
<div class="bench-tools"><a href="/tools/Logger">Bench logger</a><a href="/tools/Tracker">Video tracker</a><a href="/validation/calibration">Calibration</a><a href="/tools/Challenge">Inject a freeze</a><a href="/tools/Runbook">Troubleshoot a trial</a></div>
</section>
<section hidden><h2>Published evidence</h2>
<a href="/research/capsule">Compare five runs with Zhang et al. · Figure 13 →</a>
<p>The published pulse sweeps use different excitation from this sinusoidal model. Their reported peaks are separate reference conditions.</p>
<a href="https://doi.org/10.1002/admt.71240">Bickerdike et al. · Programmable artificial colon ↗</a><br>
<a href="https://doi.org/10.1002/advs.202517936">Fang et al. · Capsule vibration sensing ↗</a>
<p><a href="/datasets">Trajectory datasets</a> · <a href="/tools/Research">Research guide</a></p>
<button id="refresh">Refresh papers and datasets</button><p>Europe PMC and DataCite · refreshes every 30 minutes while Evidence is visible. Search matches require review.</p><div id="papers"></div></section>
</div></article><script type="module" src="/exeter.js"></script>`
