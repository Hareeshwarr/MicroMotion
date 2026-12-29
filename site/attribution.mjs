const fields=[['mu','Friction μ',.15,.45,.01],['k','Spring N/m',30,70,1],['f','Drive Hz',10,35,1],['drive','Force mN',0,80,1],['load','Traction mN',0,60,1],['rate','Wave Hz',.2,2,.1]]
export default `<link rel="stylesheet" href="/attribution.css">
<article id="attr">
<a class="back" href="/research/exeter/transit">← Wall transport</a>
<h1>How much motion comes from the wall?</h1>
<p>Change the surface, wave and mechanism together. For each setup, compare four runs that differ only in which forces are active.</p>
<div class="aDeck">
<section>
<div class="aRow"><small>Matched simulations</small><select id="aMetric" aria-label="Effect to display"></select></div>
<h2 id="aHeadline"></h2><p id="aFormula"></p>
<div id="aPlot" role="group" aria-label="Sorted trial effects. Select a dot to inspect a matched set."></div>
<p id="aReadout"></p>
<div class="aRow"><button id="aPrev" aria-label="Previous matched set">←</button><output id="aSet"></output><button id="aNext" aria-label="Next matched set">→</button><a id="aReplay" href="/research/exeter/transit">Replay this set →</a></div>
<div id="aArms"></div><p id="aDetails"></p>
</section>
<form id="aForm">
<small>Experimental design</small>
${[['surface','Friction'],['wave','Traction & wave rate'],['mechanical','Spring & drive force']].map(([name,label])=>`<label for="factor-${name}">${label}<output id="a-${name}"></output><input id="factor-${name}" type="range" min="0" max="40" step="1" name="${name}"></label>`).join('')}
<div class="aPair"><label>Matched sets<select name="count"><option>6</option><option>12</option><option>24</option><option>48</option></select></label>
<label>Seed<input name="seed" type="number" min="1" max="2147483647" required></label></div>
<details><summary>Nominal settings</summary>
<div class="aPair">${fields.map(([key,label,min,max,step])=>`<label>${label}<input type="number" name="${key}" min="${min}" max="${max}" step="${step}" required></label>`).join('')}</div>
<label><input type="checkbox" name="reverse"> Reverse wave</label>
<button type="button" id="aLoad">Use last testbed settings</button></details>
<div class="aRow"><button class="btn" id="aRun">Run study</button><button type="button" id="aStop" hidden>Stop</button><button type="button" id="aReset">Example</button></div>
<progress id="aProgress" max="12" value="12" aria-label="Matched sets completed"></progress>
<p id="aStatus" role="status"></p>
</form></div>
<div class="aRow"><h2>Trial record</h2><button id="aCSV">Export CSV</button><button id="aJSON">Study JSON</button></div>
<p id="aRecord"></p>
<div class="aRead">
<div><h2>What the contrasts mean</h2>
<p>Adding the wall compares both forces with drive alone. Adding the drive compares both with the wall alone. Interaction measures how much the combined response departs from adding the two separate effects. A nonzero interaction means that a unique percentage split would be misleading.</p>
<a href="https://doi.org/10.1002/admt.71240" target="_blank" rel="noopener">Bickerdike et al. · Programmable artificial colon ↗</a>
<p>The paper motivates the question. MicroMotion applies prescribed axial traction with a 60 mm wavelength. This independent study has no pressure calibration or experimental validation.</p></div>
<div><h2>How to repeat the study</h2>
<p>Each arm starts at rest and reports signed shell travel divided by two seconds. A seeded Latin hypercube independently samples each input across the allowed discrete settings within its tolerance. Bounds truncate the ranges. Frequency stays fixed. Zero tolerance repeats the same input.</p>
<p>The dots show individual sets. The shaded band spans the interpolated 10th to 90th percentiles. This describes the sampled scenarios only. It gives no confidence interval for real hardware. Repeat with different seeds and larger sets to assess sampling variation.</p>
<a href="/research/exeter/analysis#bench">Compare with a recorded trace →</a></div>
</div>
</article><script type="module" src="/attribution.js"></script>`
