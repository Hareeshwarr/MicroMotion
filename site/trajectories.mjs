export default `<link rel="stylesheet" href="/trajectories.css">
<article id="pathsLab">
<a href="/research">← Research</a>
<div class="pl-title"><h1>Trajectory analysis</h1><button id="plImport">Import XY</button><input id="plFile" aria-label="Import XY coordinates" type="file" hidden accept=".csv,text/csv"><button class="pl-primary" id="plExport" disabled>Export analysis ↓</button></div>
<p id="plStatus" role="status">Reading calibrated positions…</p>
<div class="pl-grid">
<div class="pl-pane">
<div class="pl-row"><small>XY path · µm</small><output id="plLength"></output></div>
<canvas id="plPath" aria-label="Planar trajectory with the selected start and end points joined"></canvas>
<div class="pl-row"><button id="plPlay" disabled>Play</button><input id="plStart" type="range" min="0" value="0" aria-label="Starting frame" disabled><output id="plFrame"></output></div>
</div>
<div class="pl-pane">
<div class="pl-row"><small>Mean squared displacement</small><output>µm²</output></div>
<canvas id="plChart" aria-label="Logarithmic plot of average squared displacement against lag time. Select a lag using the slider."></canvas>
<div class="pl-row"><span>— All frames</span><span class="pl-blue" id="plLegend"></span></div>
</div>
</div>
<fieldset disabled id="plForm"><label>Track<select id="plTrack"></select></label>
<label>Sampling interval<select id="plStride"><option value="2">Every 2 frames</option><option value="4" selected>Every 4 frames</option><option value="8">Every 8 frames</option></select></label>
<label for="plLag">Time lag <output id="plLagText"></output><input type="range" min="1" id="plLag" value="4"></label>
</fieldset>
<div id="plStats"></div>
<p id="plInsight"></p>
<details open><summary>Compare published tracks</summary>
<p id="plGroups"></p><div id="plBars"></div></details>
<details><summary>Method and limitations</summary>
<p>Lag is the elapsed time between the two marked positions. The graph shows the mean of squared planar distances across all overlapping pairs at that lag. The blue series keeps every second, fourth or eighth position starting at frame zero. Both curves use the same elapsed times wherever they overlap.</p>
<p>Local slope is the change in log MSD divided by the change in log lag between roughly half and twice the selected lag, clipped to available frames. A slope near 1 is consistent with ideal diffusion and 2 with steady translation. Drift, confinement and localisation error can mimic changes. Zero values have no log coordinate and are omitted from the plot.</p>
<p>We cap lags at one quarter of each trace or 256 frames, whichever is shorter. Overlapping pairs are correlated. File counts do not establish independent replicates. The two groups differ in both wall type and confinement. A comparison cannot isolate a wall stiffness effect. These trajectories describe microswimmers and cannot validate a capsule model.</p>
<p>Sources · Smita Sontakke, CC0, Figshare <a href="https://doi.org/10.6084/m9.figshare.33424420.v2">P2.8 ↗</a> and <a href="https://doi.org/10.6084/m9.figshare.33389575.v1">P5 ↗</a>. Positions calibrated at 0.2802 µm per pixel, 25 frames/s. <a href="https://doi.org/10.1016/S0006-3495(91)82125-7">Qian, Sheetz and Elson on single-particle tracking ↗</a></p>
</details>
<details><summary>Files and reproducibility</summary>
<p>Use time_s,x_um,y_um with 40–20,000 regular samples and no more than 1.6 MB. Allowed spacing variation is 1%. Local files stay in this tab. Export includes all lags and slope windows. The thinned columns are blank for unobserved lag intervals.</p>
<button id="plMcap" disabled>Download MCAP</button> <button id="plRaw" disabled>Download XY CSV</button> <button id="plBundle" disabled>Save study JSON</button></details>
<div class="pl-row"><a href="/trajectory-fit">Fit drift and diffusion →</a><a href="/track-benchmark">Test a forecast →</a></div>
</article><script type="module" src="/trajectories.js"></script>`
