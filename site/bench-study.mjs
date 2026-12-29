export const bench=`
<div class="intro"><h1>Bench comparison</h1><div class="actions">
<a class="outline" id="batchLink" href="/compute">Batch design</a><button class="outline" id="exportPlan">Blank run sheet</button><button class="btn" id="readMeasurements">Import CSV</button><input id="sheetFile" aria-label="Import measurements" type="file" accept=".csv,text/csv" hidden></div></div>
<p id="invalidStudy" role="alert" hidden></p>
<div class="batch comparison" id="comparison">
<div class="output">
<section class="instrument">
<small id="studyTitle"></small><h2 id="studyResponse"></h2><p id="studyBand"></p>
<div class="tablebox"><table><thead><tr><th>Setting</th><th>A</th><th>B</th></tr></thead><tbody id="studySettings"></tbody></table></div>
<form id="studyPlan"><fieldset id="planInputs"><div class="duo">
<label>Pairs<input id="nPairs" type="number" min="6" max="256" required value="24"></label>
<label>Order seed<input id="studySeed" type="number" min="0" max="4294967295" value="8389" required></label></div>
<button class="outline" id="setPlan">Update plan</button></fieldset></form>
<p id="order"></p>
</section>
<details class="instrument" id="fitTrace"><summary>Extract stroke from a trace</summary>
<p>Choose the matching run. Use calibrated internal mass displacement relative to the shell, in steady state. The first line must be <code>time_s,position_mm</code>.</p>
<div class="duo"><label>Pair<input id="tracePair" type="number" min="1" value="1"></label><label>Design<select id="traceArm"><option value="0">A</option><option value="1">B</option></select></label></div>
<div class="actions"><button id="readSignal" class="outline">Load signal CSV</button><input id="signalFile" aria-label="Import sensor signal" type="file" hidden accept=".csv,text/csv"></div>
<p id="signalInfo" role="status"></p>
<button id="applySignal" class="btn" hidden>Use amplitude</button>
<p>Fit a sinusoid at the specified drive frequency with offset and linear drift. Check the residual before accepting the peak amplitude. Impacts and harmonics can distort this measure.</p>
</details>
<details class="instrument"><summary>Study method</summary>
<p>Within each pair, test both designs under matched conditions in the listed order. Use an independent setup for each pair. Repeated video frames are not independent builds.</p>
<p>Pass means the response falls within the target band. Complete the fixed sample before reading the 95% Wilson intervals or the exact paired test. The latter compares A against B, not against the model.</p>
<p id="benchAssumptions"></p>
<p>Values stay in this tab. Download a filled CSV to resume later with the same design, pair count and order seed. Export your data before leaving.</p>
</details>
</div>
<div class="output">
<section class="instrument">
<div class="line"><h2>In-band response</h2><small id="benchSource"></small></div>
<div id="barChart"></div>
<div id="benchSummary" aria-live="polite"></div>
<div class="actions"><button class="outline" id="demoToggle">Try synthetic data</button><button class="outline" id="saveReport">Download report</button></div>
<label for="shift" id="shiftBox" hidden>Shift design B by <output id="shiftValue"></output><input type="range" id="shift" min="-3" max="3" step=".1" value="1"></label>
<p id="stressInfo" hidden></p>
<details id="referenceEffect" hidden><summary>Capsule sensitivity study</summary>
<p>With ±5% input variation and ten fresh seeds, A averaged 56.38% in band and B averaged 94.84%. Adding a hypothetical +0.09432 mm offset only to B reduced its mean to 44.10%. Check for a change in calibration between setups.</p>
<p>Each seed has 16,384 matched simulations. Offsets reuse the same draws. <a class="studyData" download href="/capsule-sensitivity.csv">Download sensitivity CSV</a></p></details>
<p id="benchAlert" role="status"></p>
</section>
<section class="instrument">
<div class="line"><h2>Run sheet</h2><button id="exportData" class="outline">Save CSV</button></div>
<p id="progressText"></p>
<div class="runScroll"><table><thead><tr><th>Pair</th><th>First</th><th id="unitA">A</th><th id="unitB">B</th></tr></thead><tbody id="entries"></tbody></table></div>
</section>
</div>
</div><script type="module" src="/bench-study.js"></script>`
