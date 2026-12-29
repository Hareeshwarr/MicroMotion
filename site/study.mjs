export default `<link rel="stylesheet" href="/study.css">
<article id="recordPage">
<a href="/my-lab" class="back">My lab</a>
<div class="intro"><h1>Study record</h1><div class="sr-actions"><button id="studyJson" class="outline">JSON</button><button id="studyExport" class="btn">Export report</button></div></div>
<p id="studyStatus" role="status">Saved in this browser. Export a copy before clearing local data.</p>
<div class="sr-grid">
<div>
<section><div class="sr-top"><h2>Trial plan</h2><a class="outline" href="/tools/Design">New plan</a></div>
<p id="noPlan">Choose the robot family and randomise the run order. Freeze the plan, then select Add to study.</p><a href="/study?example=1" id="tryStudy" class="outline">Try a 12-run example</a>
<div id="planDetail" hidden>
<select id="choosePlan" aria-label="Saved trial plan"></select>
<p id="hypothesis"></p><div id="planInfo"></div>
<details><summary>Run order and decisions</summary><p id="decisions"></p><ol id="trialOrder"></ol></details>
<div class="sr-actions"><a id="openPlan" class="btn">Reopen plan</a><button id="dropPlan">Remove plan</button></div>
</div></section>
<section id="runAnalysis" hidden>
<h2>Analyse run sheet</h2>
<p id="analysisOutcome"></p>
<div class="sr-actions"><button class="outline" id="importSheet">Import CSV</button><button id="sampleSheet">Try example</button><button id="clearSheet" hidden>Clear</button></div>
<input type="file" accept=".csv,text/csv" id="sheetFile" hidden aria-label="Completed run sheet CSV">
<p id="sheetStatus" role="status"></p>
<div id="sheetResult" hidden>
<div id="exampleAction" hidden><button class="btn" id="flagExample" aria-pressed="false">Flag run B02-R01</button></div>
<div class="sr-readout"><span>Mean interaction</span><strong id="effect"></strong></div>
<div id="effectPlot"></div>
<p id="spread"></p><p id="effectChange" hidden aria-live="polite"></p>
<details><summary>Check the arithmetic</summary><div id="blockMath"></div></details><details><summary id="exceptions">Run checks</summary><ol id="runChecks"></ol></details>
</div>
<details><summary>How the calculation works</summary>
<p>Fill in the planner CSV. Leave quality_flag blank or use OK or Pass for usable readings. Other flags exclude a row. Missing outcomes stay missing.</p>
<p>Within each block, subtract the W1 effect at D1 from the W1 effect at D2. Both use Still as the reference. A positive result means a larger signed change at D2. Only blocks with all four usable readings count. The spread is the sample standard deviation across these contrasts.</p></details>
</section>
<section><h2>Observations</h2>
<label for="studyNotes" id="noteLabel">Study notes</label><textarea id="studyNotes" rows="5" maxlength="5000" placeholder="Record trial IDs, measurements with units, exclusions and limitations."></textarea>
</section>
</div>
<div>
<section id="independentResult"><div class="sr-top"><h2>Capsule comparison</h2><a href="/research/exeter/transit" class="outline">Compare runs</a></div>
<p id="noRun">Compare drive and wall motion in four simulated conditions. Choose Add to study to bring the result here.</p>
<div id="wallDetail" hidden><p id="wallMeta"></p><dl id="wallInfo"></dl>
<div class="sr-actions"><a id="openWall" class="btn">Reproduce settings</a><button id="dropWall">Remove result</button></div></div>
<p class="sr-muted">The latest capsule simulation is separate from your trial plans. Saving a new comparison replaces it.</p>
</section>
<section><h2>Next steps</h2><div class="sr-links">
<a href="/tools/Runbook">Check setup and calibration</a>
<a href="/tools/Tracker">Track a video marker</a>
<a href="/tools/Bench">Review repeatability</a>
<a href="/research/exeter/attribution">Test model sensitivity</a>
<a href="/notebook">Open trial vault</a></div></section>
</div></div>
</article><script type="module" src="/study.js"></script>`
