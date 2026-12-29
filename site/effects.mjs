import {robots} from '../src/library.js'
export default `<article class="fieldlab" id="effects">
<div class="fl-row"><a href="/robots">← Robot library</a><a href="/investigations">Investigations →</a></div>
<h1>Which input matters most?</h1>
<div class="fl-panel">
<aside><label>Model<select id="effectRobot">${robots.map(r=>`<option value="${r.id}">${r.name}</option>`).join('')}</select></label>
<label>Response<select id="effectOutput"></select></label>
<form id="effectForm"><div class="inputGrid"><small>Input</small><small>Centre</small><small>± %</small></div>
<div id="effectInputs"></div><div class="fl-row"><label>Seed<input type="number" value="8388" required min="0" max="4294967295" id="effectSeed"></label><label>Pairs<select id="effectN"><option>1024</option><option>4096</option><option>16384</option></select></label></div>
<button class="btn">Run sensitivity study</button></form>
<button class="outline" id="effectDefault">Restore model defaults</button></aside>
<section><div class="fl-robot"><img id="effectImg" alt="" width="200" height="118"><div><small id="effectScale"></small><h2 id="effectName"></h2><p id="effectRange"></p></div></div>
<p role="status" id="effectStatus"></p>
<div id="effectResults"><div class="fl-row"><h2>Variance by input</h2><small>First / Total / SE</small></div><div id="effectBars"></div>
<p id="effectRead"></p><p id="effectChange"></p>
<div class="fl-row"><a class="outline" id="effectGo">Test tolerances →</a><button id="effectCSV" class="outline">CSV ↓</button><button class="outline" id="effectShare">Copy setup link</button></div></div>
</section></div>
<details open><summary>Interpret the results</summary><p>Each horizontal bar shows a total Sobol index, including interactions. The narrow line beneath shows the first-order effect of that input alone. Select a row to model halving its tolerance with the same random draws. The comparison measures change in output spread, not manufacturing cost.</p><p id="effectTheory"></p></details>
<details><summary>Sampling and limits</summary><p>Independent uniform inputs are bounded by each model’s limits. Bead count is rounded. Zero centres remain fixed. Each pair of input vectors contributes two baseline responses and one hybrid response per input. The range shown spans the 5th to 95th percentiles of the pooled baselines.</p><p>Jansen squared differences estimate variance shares. SE approximates Monte Carlo error for total effects from eight disjoint batches. Sampling noise can push estimates beyond 0–1. Only bar widths are clipped. First and total estimates can overlap. No hardware measurements are used.</p><a href="https://doi.org/10.1016/S0010-4655(98)00154-4">Jansen, 1999 ↗</a></details></article><script type="module" src="/effects.js"></script>`
