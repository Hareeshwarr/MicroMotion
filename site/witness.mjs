const tabs=[['signals','Replay'],['pair','Align clocks'],['sampling','Sampling'],['audit','Review intervals'],['evidence','Report']]
export const witness=(page,title,body)=>`<link rel="stylesheet" href="/acquisition.css"><link rel="stylesheet" href="/optics.css"><link rel="stylesheet" href="/witness.css"><article class="fieldlab aq op wt">
<div class="fl-row"><a href="/optics">← Optical study</a><small>Two-channel measurement</small></div>
<h1>${title}</h1><nav class="op-path">${tabs.map(([k,t])=>'<a href="/optics/'+k+'" '+(page===k?'aria-current="page"':'')+'>'+t+'</a>').join('')}</nav>${body}<p id="opStatus" role="status"></p></article><script type="module" src="/optics-${page}.js"></script>`
export const signals=()=>witness('signals','Did the tracker freeze?',`
<div class="aq-layout"><section>
<div class="fl-row"><h2>Same camera trace</h2><small id="wtTime"></small></div>
<div class="op-screen"><canvas id="wtScene" width="800" height="240" aria-label="Magnified axial displacement of the camera marker and second sensor relative to their starting positions"></canvas></div>
<div class="op-scrub"><button id="wtPlay" class="outline">Play</button><input aria-label="Time within possible stop" type="range" min="0" max="80" value="40" id="wtFrame"></div>
<div class="aq-caption"><span>○ Camera · 30 Hz</span><span class="aq-data">● Probe · 120 Hz</span><span>Simulated · 1/6 speed</span></div>
<div id="wtPlot" class="aq-stage"></div><div class="aq-meters" id="wtValues"></div>
</section><aside><h2>Change the evidence</h2><div id="wtModes"></div>
<div aria-live="polite"><h2 id="wtVerdict"></h2><p id="wtExplain"></p></div>
<div class="aq-actions"><a class="btn" href="/optics/audit">Open separate interval study →</a><button class="outline" id="wtSave">Traces CSV ↓</button></div>
</aside></div>
<details><summary>How to read this experiment</summary><p>The camera channel uses the corrected optical study samples at 0.0625 mm per pixel. Each probe trace is a hypothetical second measurement over the same 0.667 seconds. The two quiet scenarios deliberately give identical readings. One assumes an independent probe and the other assumes both channels share a failing recorder. Check the wiring and clock logs before relying on agreement.</p><p>Excursion is maximum minus minimum. Net change uses only the endpoints. This example uses a 0.15 mm excursion threshold and requires probe gaps of at most 25 ms. These are teaching assumptions. No hardware was measured.</p></details>`)
export const pair=()=>witness('pair','Align two recordings',`
<div class="aq-layout"><section><div class="fl-row"><h2>Position · mm</h2><small id="wpOrigin"></small></div>
<div id="wpPlot" class="aq-stage"></div><div class="aq-caption"><span>○ Camera</span><span class="aq-data">● Probe</span><span id="wpN"></span></div>
<div class="aq-meters" id="wpMetrics"></div>
<div id="wpFit"></div><p id="wpMessage" role="status"></p>
<div class="aq-actions"><a class="btn" id="wpReview" href="/optics/audit">Review intervals →</a><button id="wpToggle" class="outline">Show raw time</button><button class="outline" id="wpCSV">Aligned CSV ↓</button><button class="outline" id="wpDemo">Restore example</button></div></section>
<aside><h2>Input channels</h2><label>Camera CSV<input type="file" id="wpA" accept=".csv"></label><button id="wpLocal" class="outline">Use calibrated video</button>
<label>Probe CSV<input type="file" id="wpB" accept=".csv"></label>
<label>Sync pulses · camera s, probe s<textarea id="wpPulses" rows="4" spellcheck="false"></textarea></label>
<label>Max timing error · ms<input type="number" id="wpLimit" value="5" min=".001" max="1000" step="any"></label>
<button class="btn" id="wpApply">Align recordings</button><p id="wpError" class="aq-warning" role="alert"></p>
</aside></div>
<details><summary>File format and timing checks</summary><p>Use separate files with the header <code>time_s,position_mm</code> and 3–30,000 finite rows in increasing time order. Use the same axis, sign and origin. Your video channel uses displacement from the first accepted frame. Files stay in this tab.</p><p>Match at least two distinct shared pulses, one pair per line. The first and last fix the offset and clock rate. Interior pulses check that correction independently. Only samples between the outer pulses enter the aligned view. No interpolation fills gaps. With only two pulses the clock fit remains unchecked.</p>
<div class="aq-actions"><button id="wpExampleA" class="outline">Example camera ↓</button><button id="wpExampleB" class="outline">Example probe ↓</button></div></details>`)
export const sampling=()=>witness('sampling','Sampling blind spots',`
<div class="aq-layout"><section><div class="fl-row"><h2>One round trip</h2><small id="wsRead"></small></div>
<div class="aq-stage" id="wsPlot"></div>
<div class="aq-caption"><span>— True position</span><span class="aq-data">● Recorded mean</span><span>┄ Detection threshold</span></div>
<label>Shift the exposure timing<input type="range" min="0" max="255" id="wsPhase" value="120"></label>
<div class="aq-actions"><button id="wsWorst" class="outline">Worst phase</button><button id="wsBest" class="outline">Best phase</button></div>
<div id="wsValues" class="aq-meters"></div>
<h2>Detection across 256 phases</h2><div id="wsTable"></div></section>
<aside><h2>Acquisition settings</h2>
<label>Sampling rate · Hz<input type="number" id="wsRate" value="30" min="1" max="2000"></label>
<label>Exposure · % of sample period<input type="number" id="wsDuty" min="0" max="100" value="20"></label>
<label>Round trip · ms<input type="number" id="wsDuration" value="18" min="1" max="250"></label>
<label>Peak displacement · mm<input type="number" id="wsAmp" value=".8" min=".001" max="100" step="any"></label>
<label>Detection threshold · mm<input type="number" id="wsThreshold" value=".15" min=".001" max="100" step="any"></label>
<button class="outline" id="wsExport">Phase sweep CSV ↓</button><p id="wsDecision" role="status"></p>
</aside></div>
<details><summary>Model and limits</summary><p>Position follows a single squared sine pulse from rest and back. Each reading is its exact average over one exposure, or an instantaneous sample at 0% exposure. Phase shifts the first sample centre relative to pulse onset. Detection requires one reading above threshold relative to a known zero baseline.</p><p>The percentages cover 256 equally spaced phases. They exclude noise, dropped frames and timing jitter. Rates shown are candidates for a bench test. Verify the actual frame intervals with <a href="/bench/capture">Camera timing</a>.</p></details>`)
export const audit=()=>witness('audit','Review quiet intervals',`
<div class="aq-layout"><section>
<div class="fl-row"><h2 id="waCount">Camera intervals</h2><small id="waSource"></small></div>
<div id="waList"></div><div id="waPager" class="aq-actions"></div>
<div id="waDetail" hidden><div class="aq-stage" id="waPlot"></div><div class="aq-caption"><span>○ Camera</span><span class="aq-data">● Probe</span><span>Sampled positions · mm</span></div>
<div id="waValues" class="aq-meters"></div><p id="waNote" role="status"></p></div>
</section><aside><h2>Review criteria</h2>
<label>Camera range ceiling · mm<input type="number" id="wa-camera" step="any"></label>
<label>Probe range ceiling · mm<input type="number" id="wa-probe" step="any"></label>
<label>Minimum duration · s<input type="number" id="wa-dwell" step="any"></label>
<label>Max camera gap · ms<input type="number" id="wa-cameraGap" step="any"></label>
<label>Max probe gap · ms<input type="number" id="wa-probeGap" step="any"></label>
<label class="wt-check"><input type="checkbox" id="wa-independent">Independent recording paths</label>
<div class="aq-actions"><a class="btn" id="waReport" href="/optics/evidence">Report →</a><button id="waReset" class="outline">Defaults</button><button class="outline" id="waSave">Events CSV ↓</button></div>
<p class="aq-note" id="waMessage"></p><a href="/optics/pair">Change recordings →</a>
</aside></div>
<details><summary>How intervals are selected</summary><p>Starting with the earliest eligible camera sample, the scan extends a window until a frame gap or the total position range would exceed its limit. It keeps non-overlapping windows that meet the duration requirement. Each channel needs at least three samples. Probe coverage includes the gaps at both ends of the interval.</p><p>Timing checks and probe coverage take precedence. Only confirm independent recording paths after checking the acquisition chains for common faults. The synthetic example assumes separate paths. Disagreement requires a probe range above both limits. If only the probe limit is exceeded, the difference may come from the chosen thresholds alone.</p></details>`)
export const evidence=()=>witness('evidence','Paired measurement report',`
<div class="aq-layout"><section><div class="fl-row"><h2>Interval findings</h2><small id="weOrigin"></small></div>
<div id="wePlot" class="aq-stage"></div><div class="aq-caption"><span>○ Camera</span><span class="aq-data">● Probe</span><span>Position · mm</span></div>
<div id="weList"></div><p id="weInfo"></p>
<div class="aq-actions"><a href="/optics/audit" class="outline">Review criteria →</a><a href="/optics/pair" class="outline">Clock checks →</a></div></section>
<aside><h2>Record a decision</h2>
<label>Run name<input id="weName" maxlength="90" value="Paired displacement"></label>
<label>Observations and next test<textarea rows="5" maxlength="3000" id="weNotes" placeholder="What would you check on the bench?"></textarea></label>
<div class="aq-actions"><button id="wePrint" class="btn">Printable report ↓</button><button id="weJSON" class="outline">Reopenable JSON ↓</button></div>
<p class="aq-note">JSON includes both recordings and your notes. Review before sharing.</p>
<div class="aq-group"><label>Open a paired study<input type="file" id="weFile" accept=".json"></label>
<p class="aq-note" id="wePreview">A new file is checked before replacing this tab’s pair.</p>
<button id="weRestore" class="outline" disabled>Replace pair and recalculate</button></div></aside></div>`)
