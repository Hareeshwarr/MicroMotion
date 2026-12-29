const nav=[['capture','Capture plan'],['signal','Signal audit'],['repeats','Repeatability']]
export function layout(id,name,body){
 return '<link rel="stylesheet" href="/acquisition.css"><article class="fieldlab aq" id="aq"><div class="fl-row"><a href="/labs/testing">← Bench testing</a><a href="/research/experiment">Paper to experiment →</a></div><div class="fl-row"><h1>'+name+'</h1><div class="aq-steps">'+nav.map(([k,t],i)=>'<a '+(id===k?'aria-current="page"':'')+' href="/bench/'+k+'">0'+(i+1)+' · '+t+'</a>').join('')+'</div></div>'+body+'</article><script type="module" src="/'+id+'.js"></script>'
}
export const capture=()=>layout('capture','Camera timing',`
<div class="aq-layout"><section>
<div class="fl-row"><h2>Optical sampling</h2><small>Synthetic · sinusoid</small></div>
<div id="aqMeters" class="aq-meters"></div>
<div class="aq-stage" id="aqStage"></div>
<div class="aq-caption"><span>— Drive</span><span class="aq-data">● Exposure average</span><span>┄ Folded signal</span></div>
<div class="fl-row"><h2>First eight exposures</h2><small>Simulated marker</small></div>
<div id="aqStrip"></div>
<p id="aqVerdict" role="status"></p><div class="fl-row" id="aqPresets"></div>
</section><aside>
<h2>Capture settings</h2>
<form id="aqForm">${[['hz','Drive','Hz'],['fps','Frame rate','fps'],['us','Exposure','µs'],['seconds','Duration','s'],['tolerance','Frequency error','% max'],['loss','Missing frames','% max']].map(([k,t,u])=>'<label class="aq-input">'+t+'<input id="aq-'+k+'" type="number" required step="any"><span>'+u+'</span></label>').join('')}
<div id="aqSummary"></div><button id="aqLock" class="btn">Freeze plan</button></form>
<div id="aqSaved" class="aq-saved"></div>
</aside></div>
<details><summary>How the camera model works</summary><p>Each point averages a unit cosine over a rectangular exposure centred on a frame. The amplitude factor is sin(πfT)/(πfT), where T is exposure time in seconds. An ideal uniform camera folds f to its distance from the nearest integer multiple of the frame rate. A negative factor reverses phase. The marker strip samples the exposure path.</p><p>The suggested preset uses at least four frames per cycle, ten cycles and at most 95% of one frame interval for exposure. These are planning rules for a single tone. Verify actual timestamps, exposure, lighting and bandwidth on your camera.</p><p>The 300 Hz example uses the frequency in <a href="https://doi.org/10.21227/tk3a-1g56">Bickerdike and colleagues’ video description ↗</a>. All other settings are illustrative.</p></details>`)
export const signal=()=>layout('signal','Signal audit',`
<div class="aq-layout"><section>
<div class="fl-row"><h2 id="sgName">Trace</h2><small id="sgOrigin"></small></div>
<div class="aq-meters" id="sgMeters"></div>
<div id="sgTrace" class="aq-stage"></div>
<div class="aq-caption"><span class="aq-data">— Signal</span><span>┄ Fitted sinusoid</span><span id="sgChannel"></span></div>
<div class="fl-row"><h2>Frequency scan</h2><small>Explained variance</small></div>
<div id="sgPower" class="aq-stage"></div>
<p id="sgFindings" role="status"></p>
</section><aside>
<h2>Reference plan</h2>
<div id="sgRef"></div><label>Open plan JSON<input type="file" id="sgPlan" accept=".json"></label>
<div class="aq-group"><h2>Trace source</h2><label>Open CSV<input type="file" id="sgFile" accept=".csv,.txt"></label>
<label>Practice signal<select id="sgType"><option value="clean">Steady drive</option><option value="gap">Missing frames</option><option value="drift">Frequency shift +8%</option><option value="flat">Frozen sensor</option></select></label>
<button class="outline" id="sgNew">Generate repeat</button></div>
<div class="aq-group" id="sgQuality"></div>
<div class="aq-actions"><button class="btn" id="sgSave">Save run</button><button class="outline" id="sgExport">Run JSON ↓</button><button class="outline" id="sgCSV">Trace CSV ↓</button></div>
<p id="sgStatus" role="status"></p>
<a href="/bench/repeats" class="outline">Review repeats →</a>
</aside></div>
<details><summary>CSV and calculation details</summary>
<p>Use 24 to 20,000 ordered samples from one trial. Use a header of <code>time_s,signal</code> or <code>time_ms,signal</code>. A <a href="/tools/Tracker">Tracker</a> Bench CSV also works. The fit accepts signed positions, voltages or arbitrary scalar values. Keep the unit fixed within a trial.</p>
<p>Median time spacing estimates the nominal cadence. Missing frames are inferred from whole gaps. RMS timing jitter measures the remaining interval error. Regularly missing every other frame can be indistinguishable from a slower camera.</p>
<p>A floating-offset least-squares scan uses up to the first 1,536 samples and tests frequencies below half the median cadence. The strongest candidate is refined over the full trace. The fit assumes one dominant stationary tone. Harmonics, trends, long gaps and aliasing may mislead it. The time plot shows the first 24 to 240 samples.</p>
<p>Screening uses the frozen plan and four additional checks. Frame rate must be within 2%, duration within 5%, jitter at most 5% and fitted R² at least 0.8. Exposure comes from the plan and cannot be verified from the CSV. Data is processed on this device.</p></details>`)
export const repeats=()=>layout('repeats','Repeatability review',`
<div class="aq-layout"><section>
<div class="fl-row"><h2 id="rpTitle">Compare repeats</h2><small id="rpTag"></small></div>
<div id="rpMeters" class="aq-meters"></div>
<div id="rpChart" class="aq-stage"></div>
<div class="aq-caption"><span class="aq-data">● Fitted peak</span><span>┄ Plan limits</span><span>— Drive</span></div>
<div id="rpFinding" role="status"></div>
<div id="rpList"></div>
</section><aside>
<h2>Recordings</h2>
<label>Review set<select id="rpSets"><option value="demo">Practice · frame loss</option><option value="stable">Practice · stable drive</option></select></label>
<label>Import run or review JSON<input id="rpFiles" type="file" accept=".json" multiple></label>
<label id="rpSourceLabel">Source<select id="rpSource"><option value="practice">Synthetic</option><option value="import">Imported · unverified</option></select></label>
<p role="status" id="rpStatus"></p>
<div id="rpPlan"></div>
<div class="aq-actions"><a class="outline" id="rpResume" href="/bench/signal">Add run →</a></div>
<label>Observation<textarea id="rpNote" rows="3" maxlength="2400"></textarea></label>
<div class="aq-actions"><button id="rpReport" class="btn" disabled>Report ↓</button><button id="rpExport" class="outline" disabled>Raw bundle ↓</button></div>
<p class="aq-note">Bundles include samples, filenames and notes. Review before sharing.</p>
</aside></div>
<details><summary>How the decision is made</summary>
<p>Runs share one frozen plan and one source type. The review recalculates each fit from raw samples. Exact duplicate time and value arrays count once. Repeated recordings with small edits can still be dependent. A changed stored summary prompts inspection.</p>
<p>The mean and sample SD include every resolved peak, including flagged runs. A flat trace has no peak and blocks a favourable decision. With at least three distinct, resolved and unflagged runs, the approximate 95% Student t interval for the mean must fit inside the planned band. The calculation caps degrees of freedom at 30. It assumes independent, approximately normal repeats. This interval does not bound future individual measurements.</p>
<p>The review cannot establish where a file came from, verify exposure settings or certify hardware. Synthetic practice uses generated data and the same screening rules.</p></details>`)
