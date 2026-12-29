export const compute=`
<div class="intro"><h1>Batch design</h1><div class="actions"><button class="outline" id="loadBatch">Import result</button><input id="batchFile" aria-label="Import batch result" type="file" accept=".json,application/json" hidden><button class="btn" id="getBook">Download Colab notebook</button></div></div>
<div class="batch">
 <form id="batchForm" class="instrument">
 <fieldset id="inputs">
 <label>Robot<select id="robot"></select></label>
 <label>Response<select id="output"></select></label>
 <div class="duo"><label>Target<input type="number" step="any" required id="target"></label><label>Band ±<input type="number" step="any" required min="1e-14" id="band"></label></div>
 <div class="duo"><label>Variation ± %<input type="number" step="any" required min="0" max="50" id="spread" value="5"></label><label>Search radius %<input type="number" step="any" required min=".01" max="100" id="radius" value="12"></label></div>
 <details id="baseSettings"><summary>Starting settings & locks</summary><div id="variables"></div></details>
 <div class="duo"><label>Candidates<select id="size"><option value="0">512</option><option value="1">8,192</option><option value="2">65,536</option></select></label><label>Seed<input type="number" required min="0" max="4294967295" id="seed" value="8388"></label></div>
 </fieldset>
 <div class="line"><span>Training evaluations</span><b id="work"></b></div>
 <button class="btn" type="submit" id="runBatch">Run in browser</button><button type="button" class="outline" id="stopBatch" hidden>Cancel run</button>
 <progress id="meter" max="1" hidden aria-label="Batch progress"></progress>
 <button id="exampleRun" class="example" type="button">Load 65,536-design capsule study →</button>
 <p id="jobStatus" role="status"></p>
 </form>
 <div class="output">
 <section class="instrument" id="auditView">
 <div class="line"><h2>Held-out yield</h2><small id="source"></small></div>
 <div id="outcome" aria-live="polite"></div>
 <div id="detail" hidden>
 <div id="hist"></div>
 <div id="counts"></div>
 <div class="tablebox"><table><thead><tr><th>Parameter</th><th>Start</th><th>Selected</th></tr></thead><tbody id="values"></tbody></table></div>
 <div class="actions"><a id="buildDesign" class="btn">Open in builder</a><a class="outline" id="compareBench">Compare on bench</a><a class="outline" id="tolerance">Check tolerances</a><button id="saveResult" class="outline">Result JSON</button><button id="samples" class="outline">Audit CSV</button></div>
 </div>
 </section>
 <details class="instrument" id="colab"><summary>Run on Google Colab</summary>
 <ol><li>Choose a model and budget, then download its notebook. It includes the numerical settings and Python code.</li>
 <li>Open <a target="_blank" rel="noopener noreferrer" href="https://colab.research.google.com/">Google Colab ↗</a> and choose File → Upload notebook. Select a GPU or TPU under Runtime → Change runtime type if available. Check compute costs before running.</li>
 <li>Run all cells. Follow the audit link or import the downloaded result JSON here. The browser regenerates the selected design and scores it against new samples.</li></ol>
 <p>JAX uses the runtime you select. CPU works too. Nothing is sent to Google from this page.</p></details>
 <details class="instrument"><summary>Model & sampling method</summary>
 <p id="modelNote"></p>
 <p>The first candidate is your starting design. Others use uniform grid draws within the search radius, expressed as a percentage of each input’s full range. Locks freeze nominal settings. Independent uniform variation still applies to each input, clipped at model limits.</p>
 <p>Every candidate faces the same training draws. We maximise the share within the target band, breaking ties by RMS error rounded to 0.0001 band widths, then total change in input steps and candidate order. Search samples can repeat.</p>
 <p>We test both designs on 16,384 matched draws from a separate stream. The approximate 95% interval subtracts simultaneous Wilson bounds for gains and losses. It covers sampling uncertainty under the assumed model only. Reusing the audit to optimise settings can bias the estimate.</p>
 <p>Colab uses float32. The browser uses float64. Imported files report their own backend and training score. The browser checks the selected candidate, without verifying device identity or replaying every competitor. Use a fresh seed before making a decision.</p></details>
 <section id="recentRuns" class="instrument" hidden><div class="line"><h2>Recent runs</h2><button id="clearRuns">Clear</button></div><div id="runs"></div></section>
 </div>
</div>
<script type="module" src="/compute.js"></script>`
