const stages=[['video','Track'],['drift','Drift'],['events','Events'],['scale','Calibrate'],['uncertainty','Uncertainty'],['sync','Synchronise'],['review','Review']]
function layout(page,title,body){
 return `<link rel="stylesheet" href="/acquisition.css"><link rel="stylesheet" href="/optics.css"><article class="fieldlab aq op" id="op"><div class="fl-row"><a href="/optics">← Optical study</a><a href="/bench/capture">Camera timing →</a></div>
<div class="fl-row"><h1>${title}</h1><small id="opOrigin"></small></div>
<div class="op-path">${stages.map(([id,name],i)=>'<a '+(id===page?'aria-current="step"':'')+' href="/optics/'+id+'"><span>0'+(i+1)+'</span> '+name+'</a>').join('')}</div>
<div id="opBody">${body}</div><p id="opStatus" role="status"></p>
</article><script type="module" src="/optics-${page}.js"></script>`
}
export const video=()=>layout('video','Optical tracking',`
<div class="aq-layout"><section>
<div class="fl-row"><h2>Marker position</h2><small id="ovTime"></small></div>
<div class="op-screen"><canvas id="ovCanvas" width="800" height="404" aria-label="Motion frame and optical marker"></canvas></div>
<video id="ovMovie" muted playsinline hidden></video>
<div class="op-scrub"><button class="outline" id="ovPlay">Play</button><input type="range" aria-label="Trace frame" id="ovFrame" min="0" max="119" value="0"></div>
<div id="ovCompare" hidden><div class="aq-caption"><span>— Raw marker</span><span class="aq-data">● Corrected marker</span></div><div class="aq-note" id="ovCheck"></div></div>
<div class="aq-meters" id="ovStats"></div><div class="aq-stage" id="ovPlot"></div>
</section><aside><h2>Recording</h2>
<label>Local video<input id="ovFile" type="file" accept="video/*"></label>
<div class="aq-actions"><button class="outline" id="ovDemo">Steady camera</button><button class="outline" id="ovShake">Camera shake</button><button class="outline" id="ovCase">Fault study</button></div>
<div id="ovPicking" hidden><label>Choose a point, then click the image<select id="ovRole"><option>Target</option><option>Fixed reference A</option><option>Fixed reference B</option><option>Independent check C</option></select></label>
<button class="outline" id="ovClear">Clear references</button></div>
<p class="aq-note" id="ovHint"></p>
<label>Colour tolerance<input id="ovTol" type="number" min="5" max="180" value="55"></label>
<div class="aq-actions"><button class="btn" id="ovStart">Track marker</button><button id="ovStop" hidden class="outline">Stop</button></div>
<div class="aq-group" id="ovOutputs"><div class="aq-actions"><button class="outline" id="ovCSV">Trace CSV ↓</button><button class="outline" id="ovJSON">Recording JSON ↓</button></div><div class="aq-actions" id="ovNext"></div></div>
</aside></div>
<details><summary>Tracking method and limits</summary><p>Choose a small isolated marker with a distinct colour and a fixed reference scale in the same plane. For a moving camera, select a stationary reference A to remove translation. Add B for rotation and uniform scale, and C for an independent check. Use well-separated markers in the same plane. Corrections with more than 3 px check error are withheld. The detector selects a connected region near the last accepted position using colour distance, area and proximity. Ambiguous or missing regions leave gaps. Check for identity swaps.</p><p>Video stays in your browser. Analysis uses presented video frames at up to 800 pixels on the longest side and stops at 1,800 samples. Browser playback may skip frames. Coordinates refer to the analysis image. The first frame and trace are held in this tab for later steps. JSON includes the trace, without images.</p></details>`)
export const scale=()=>layout('scale','Scale calibration',`
<div class="aq-layout"><section>
<div class="fl-row"><h2>Reference frame</h2><small id="osCount"></small></div>
<div class="op-screen"><canvas id="osCanvas" width="800" height="404" aria-label="Click the row of reference markers"></canvas></div>
<p class="aq-note" id="osHint"></p>
<div class="aq-meters" id="osMetrics"></div><div class="aq-stage" id="osTrace"></div>
</section><aside><h2>Reference standard</h2>
<label>Method<select id="osMode"><option value="row">Detect horizontal marks</option><option value="two">Two horizontal points</option></select></label>
<label id="osThreshold">Dark threshold<input id="osDark" type="range" min="15" max="230" value="85"></label>
<label>Known horizontal spacing (mm)<input id="osPitch" type="number" min="0.000001" step="any"></label>
<div id="osResult" class="aq-group"></div><button class="btn" id="osApply" disabled>Apply calibration</button>
<div class="aq-actions" id="osOut"></div></aside></div>
<details><summary>Calibration assumptions</summary><p>Automatic detection fits a straight line to the centre positions of consecutive dark marks against their index. It rejects intervals differing by over 8% from the fitted spacing. Check the marked centres for skipped or false detections. Two-point mode measures the horizontal separation between clicks.</p><p>Use a fixed, level reference at the same depth as the object. Perspective, lens distortion and motion out of plane can invalidate the scale. The CSV contains accepted horizontal positions relative to the first detection. Timestamps retain gaps.</p></details>`)
export const uncertainty=()=>layout('uncertainty','Measurement uncertainty',`
<div class="aq-layout"><section>
<h2>Signed horizontal travel</h2><div id="ouStats" class="aq-meters"></div>
<div class="aq-stage" id="ouPlot"></div>
<p id="ouRange"></p><h2>Sources of variance</h2><div id="ouBudget"></div>
</section><aside>
<h2>Standard deviations</h2>
<label>Marker position (px)<input id="ouMarker" type="number" min="0" max="50" step="any"></label>
<label>Extra reference error per mark (px)<input id="ouReference" type="number" min="0" max="50" step="any"></label>
<label>Physical pitch (mm)<input id="ouPitch" type="number" min="0" step="any"></label>
<label>Random seed<input id="ouSeed" type="number" step="1" value="8388"></label>
<p class="aq-note" id="ouHint"></p>
<div class="aq-actions"><button class="btn" id="ouSave" disabled>Save estimate</button><button class="outline" id="ouExport" disabled>JSON ↓</button></div><div id="ouNext" class="aq-actions"></div>
</aside></div>
<details><summary>What the interval covers</summary><p>We draw 8,192 independent Gaussian perturbations of the first and last accepted horizontal coordinates. Each trial shares one random scale across both endpoints. The slope uncertainty combines the fitted standard error with extra independent mark error. Use zero extra error if the fit already captures all mark variability.</p>
<p>The range spans the 2.5th to 97.5th percentiles under these assumptions. The variance budget uses first-order derivatives. Neither calculation includes perspective bias, misidentified markers or displacement outside the observed endpoints. Two-point calibration has no residual estimate. Obtain uncertainty inputs from repeated measurements or instrument specifications.</p></details>`)
export const sync=()=>layout('sync','Twin synchronisation',`
<div class="aq-layout"><section>
<div class="fl-row"><h2>Trace comparison</h2><small id="oyPhase"></small></div>
<div class="aq-meters" id="oyStats"></div>
<div class="aq-stage" id="oyPlot"></div>
<div class="aq-caption"><span class="aq-data">● Tracked marker</span><span>— Model</span><span>┄ Holdout boundary</span></div>
<div id="oyReplay"></div>
<div class="op-scrub"><button class="outline" id="oyPlay">Play</button><input id="oyFrame" aria-label="Aligned sample" type="range" min="0" step="1"></div>
<div id="oyRead" class="op-summary"></div><div id="oyWarning" class="aq-warning"></div>
</section><aside><h2>Model input</h2>
<label>Source<select id="oyMode"><option value="formula">Drift and oscillation</option><option value="file">Simulation CSV</option></select></label>
<label id="oyUpload" hidden>Model CSV<input type="file" accept=".csv" id="oyFile"></label>
<div id="oyParams">
<label>Drift speed (mm/s)<input id="oySpeed" type="number" step="any" value="7.7"></label>
<label>Amplitude (mm)<input id="oyAmp" type="number" step="any" min="0" value="0.68"></label>
<label>Frequency (Hz)<input id="oyHz" type="number" step="any" min="0" value="1.26"></label></div>
<label>Lag search ± (ms)<input id="oyLag" type="number" min="0" max="10000" value="250"></label>
<div class="aq-group" id="oyErrors"></div>
<div class="aq-actions"><button class="btn" id="oySave">Save comparison</button><button class="outline" id="oyExport">CSV ↓</button></div>
<div class="aq-actions" id="oyNext"></div>
</aside></div>
<details><summary>Alignment and held-out error</summary>
<p>The illustrative model adds a sinusoid to a constant drift. You can supply your own simulation with columns <code>time_s,position_mm</code>. Time is relative to the first accepted observation. Only samples that overlap the entire lag range are retained. CSV positions are linearly interpolated.</p>
<p>We search 101 lags on the first 60% of retained samples, fitting one vertical offset per lag. A positive lag reads the model later than the observation time. The last 40% measures prediction error in millimetres. The zero-lag comparison also fits its offset on the first 60%. Manually tuning after viewing these results makes the holdout exploratory. Recheck on a fresh recording.</p>
<p>This is a recorded comparison. No live control or hardware connection is implied. Playback steps through retained samples at a fixed display rate.</p></details>`)
export const review=()=>layout('review','Project review',`
<div class="aq-layout">
<section><div class="fl-row"><h2 id="orTitle">Recording</h2><small id="orAccess"></small></div>
<div id="orEmpty"><p>Track a recording, open a review file or choose a saved project.</p><a href="/optics/video" class="btn">Track marker →</a></div>
<div id="orArea" hidden>
<div class="aq-meters" id="orStats"></div>
<div class="aq-stage" id="orPlot"></div>
<label id="orSlider">Frame<input id="orFrame" type="range" min="0" step="1"></label>
<div id="orPosition" class="op-summary"></div>
<div id="orDetails"></div>
<form id="orForm"><label>Note at selected frame<textarea id="orText" required rows="2" maxlength="800" placeholder="What should be checked?"></textarea></label>
<div class="fl-row"><button class="btn" id="orPost">Add note</button><span id="orCount"></span></div></form>
<div id="orNotes"></div></div></section>
<aside><h2>Review set</h2>
<label>Project<select id="orSelect"><option value="tab">Current recording</option></select></label>
<label>Open review JSON<input type="file" accept=".json" id="orFile"></label>
<div id="orActive" hidden><label>Project title<input id="orName" maxlength="100"></label>
<button class="outline" id="orExport">Review JSON ↓</button> <button class="outline" id="orReport">HTML report ↓</button></div>
<div class="aq-group"><h2>Collaboration</h2>
<div id="orAuth" class="aq-actions"></div><div id="orControls"></div>
<p id="orMsg" role="status"></p></div>
<p class="aq-note">Cloud projects contain trace coordinates, settings and notes. Video and images stay local. Anyone signed in with an enabled link can view, download and comment. Revocation blocks future access through that link.</p>
</aside></div>
<details><summary>What reviewers receive</summary><p>Each project is a fixed snapshot. Calibration, uncertainty estimates and alignment are recomputed from the included inputs where available. Select a note to inspect its frame. Owners can resolve questions, revoke the link or delete the project. Use Refresh to retrieve new comments.</p><p>Local notes are kept in this tab. Export a JSON file before leaving. Review files can be edited outside MicroMotion. Share only non-sensitive recordings and comments.</p></details>`)
export const drift=()=>layout('drift','Camera motion',`
<div class="aq-layout"><section>
<div class="fl-row"><h2>Travel on matched frames</h2><small id="odCount"></small></div>
<div class="aq-meters" id="odMetrics"></div>
<div id="odScene" class="op-screen"><canvas width="800" height="250" id="odTracks" aria-label="Horizontal displacement with all three correction methods"></canvas></div>
<div class="op-scrub"><button class="outline" id="odPlay">Play</button><input type="range" min="0" id="odIndex" value="0" aria-label="Sample"></div>
<div class="fl-row"><h2>Reference check</h2><small id="odTime"></small></div>
<div class="aq-stage" id="odPlot"></div>
<div id="odWhy" class="op-summary"></div>
</section><aside>
<h2>Correction method</h2>
<label>Reference frame<select id="odMode"><option value="raw">Camera coordinates</option><option value="shift">A · translation</option><option value="pair">A + B · rotation and scale</option></select></label>
<label>Maximum check error (px)<input id="odLimit" type="number" min=".1" max="100" step="any"></label>
<div id="odRows"></div><div class="aq-actions"><a href="/optics/stress">Test reference spacing →</a></div>
<div class="aq-actions"><button class="outline" id="odJump">Next gap</button><button class="outline" id="odCSV">Audit CSV ↓</button></div>
<p class="aq-note">Applying a new correction starts a fresh calibration. The recording and detected reference points are retained.</p>
<div class="aq-actions"><button class="btn" id="odKeep">Apply correction</button><a href="/optics/scale" id="odScale">Calibrate →</a></div>
</aside></div>
<details><summary>What the comparison tests</summary><p>The top values use the same first and last frames for all available methods. Translation uses A alone. The two-point method maps A and B to their initial positions with a uniform scale, translation and rotation. The comparison shows unfiltered translation as a baseline. Applying translation uses B as a check if present. For two-point correction only C is independent.</p><p>A moving, missing or misidentified reference can corrupt the result. With only two points, rotation and scale are estimates without a spare check. Perspective, out-of-plane motion and rolling shutter require other methods.</p></details>`)
export const stress=()=>layout('stress','Reference stress test',`
<div class="aq-layout"><section>
<div class="fl-row"><h2>Design cost</h2><small>512 shared trials</small></div>
<p class="aq-note">A–B spacing ↓ &nbsp; / &nbsp; Maximum C error → &nbsp; · &nbsp; pixels</p>
<div id="oxGrid" class="ox-grid"></div>
<div class="aq-caption"><span>Lower is better</span><span>◇ Best on design trials</span></div>
<div class="fl-row"><h2>Fresh trials</h2><small id="oxChoice"></small></div>
<div class="aq-meters" id="oxMeters"></div>
<div id="oxResults"></div>
</section><aside><h2>Camera conditions</h2>
<form id="oxForm">
<label>Position error SD (px)<input type="number" step="any" id="ox-noise" required></label>
<label>Maximum rotation (°)<input type="number" step="any" id="ox-rotation" required></label>
<label>Loose B marker probability (%)<input type="number" step="any" id="ox-slip" required></label>
<label>Cost of rejecting a frame (0–1)<input type="number" step="any" id="ox-reject" required></label>
<label>Seed<input type="number" step="1" id="ox-seed" required></label>
<div class="aq-actions"><button class="btn">Run study</button><button class="outline" type="button" id="oxRestore">Reset</button></div>
</form>
<p id="oxState" class="aq-note"></p>
<div class="aq-actions"><button class="outline" id="oxBest">Best design</button><button class="outline" id="oxExport">JSON ↓</button></div>
<a class="outline" href="/optics/drift">Check a recording →</a>
</aside></div>
<details><summary>What the heatmap measures</summary><p>Each cell shows cost per 100 simulated frames. Accepting a position over 2 px from truth costs 1. Every rejected frame incurs your selected cost. A low rejection cost can favour a design with little usable data. Check coverage as well as error.</p>
<p>All 36 choices share the same 512 design scenes. The lowest cost wins, with more accepted frames breaking ties. The second set of 512 uses another deterministic random stream. Choosing settings after inspecting those results makes the second set exploratory.</p>
<p>This coordinate model rotates and translates a planar scene. We add independent Gaussian position errors and occasional 12 px slips of reference B. A and B determine the transform. C tests it. All three RMSE values use the same accepted frames. The simulation assumes visible points and does not test the video detector or establish physical accuracy.</p></details>`)
export const events=()=>layout('events','Event timeline',`
<div class="aq-layout"><section>
<div class="fl-row"><h2>Recording</h2><small id="oeOrigin"></small></div>
<div class="aq-meters" id="oeStats"></div>
<div id="oeBar" aria-label="Timeline of flagged intervals"></div>
<div class="aq-caption"><span class="aq-data">■ Low motion</span><span class="aq-warning">■ Unavailable</span></div>
<div class="aq-stage" id="oePlot"></div>
<div id="oeList"></div>
</section><aside><h2>Screening rules</h2>
<label>Maximum spread (px)<input type="number" id="oeRadius" min=".01" step="any" value="2"></label>
<label>Minimum dwell (s)<input type="number" id="oeDwell" min=".01" step="any" value=".35"></label>
<label>Gap threshold × median interval<input type="number" id="oeGap" min="1.25" step="any" value="2.5"></label>
<div id="oeDetail" class="aq-group"></div>
<div class="aq-actions"><button class="outline" id="oeExport">Events CSV ↓</button><button class="outline" id="oeReset">Reset</button></div>
<p class="aq-note">Starting the fault study replaces the current trace in this tab.</p><a href="/optics/video?case=pause" class="outline">Start fault study →</a></aside></div>
<details><summary>How to interpret an event</summary>
<p>A low-motion interval needs at least three accepted samples, the specified dwell time and a bounding-box diagonal below the spread limit. The scan keeps the longest qualifying interval at each first match. Gaps split intervals. A rise and return cannot qualify by its endpoints alone.</p>
<p>A stationary trace could mean a genuine stop or repeated sensor values. Inspect a second measurement before interpreting it. Time gaps describe missing observations. They do not establish a camera fault. Missing targets and rejected corrections are never treated as stationary.</p></details>`)
export const caseStudy=`<link rel="stylesheet" href="/acquisition.css"><link rel="stylesheet" href="/optics.css">
<article class="fieldlab aq op" id="opCase"><div class="fl-row"><a href="/labs/testing">← Bench testing</a><a href="/optics/video">Track your own video →</a></div>
<div class="fl-row"><h1>Did the capsule stop?</h1><small>Synthetic bench · 30 fps</small></div>
<div class="aq-layout"><section>
<div class="op-screen"><canvas width="800" height="404" id="ocFrame" aria-label="Synthetic capsule in a guide with two reference points and an independent check marker"></canvas></div>
<div class="op-scrub"><button class="outline" id="ocPlay">Play</button><input type="range" aria-label="Select frame" min="0" max="119" value="61" id="ocSlider"></div>
<div class="fl-row"><small id="ocTime"></small><span id="ocPosition"></span></div>
<div class="aq-stage" id="ocPlot"></div>
<div class="aq-caption"><span>○ Camera</span><span class="aq-data">● Corrected position</span><span>┊ Selected frame</span></div>
</section><aside>
<small>Three intervals to inspect</small>
<div id="ocList"></div>
<h2 id="ocQuestion"></h2>
<div id="ocOptions"></div>
<p id="ocAnswer" role="status"></p>
<div class="aq-actions"><button id="ocNext" class="btn">Next interval →</button><button id="ocRestart" class="outline">Reset</button></div>
</aside></div>
<div class="fl-row"><h2>Inspect the evidence</h2><small id="ocProgress"></small></div>
<div class="aq-actions"><a class="btn" href="/optics/signals">Compare second sensor →</a><button id="ocReport" class="outline">HTML report ↓</button><button id="ocJSON" class="outline">Review JSON ↓</button><a class="outline" href="/optics/stress">Stress test →</a><a class="outline" href="/optics/video?case=pause">Run detector →</a></div>
<p>Drag the timeline to compare the target with the fixed markers. A and B estimate camera motion. C checks the estimate. The example uses simulated frames and a 5 mm reference pitch. Playback is slowed to one third of the original rate. Running the detector replaces the active trace in this tab.</p></article><script type="module" src="/optics-case.js"></script>`
