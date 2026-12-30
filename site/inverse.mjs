import {ArrowUpRight,ArrowRight,Download,RotateCcw} from 'lucide'
import {glyph} from './workspace.mjs'
import {robots} from '../src/library.js'
export default `<link rel="stylesheet" href="/inverse.css">
<div id="iv">
<div class="iv-top"><h1>Inverse design</h1><a id="ivBase" href="/robots/explorer">Edit starting design ${glyph(ArrowUpRight,16)}</a></div>
<div class="iv-layout">
<form id="ivForm">
<div class="iv-hero"><img id="ivImage" src="/models/capsule.webp" width="252" height="118" alt=""><span id="ivSize"></span></div>
<label>Robot<select id="ivRobot">${robots.map(r=>'<option value="'+r.id+'" '+(r.id==='capsule'?'selected':'')+'>'+r.name+'</option>').join('')}</select></label>
<label>Response<select id="ivMetric"><option>Stroke amplitude</option></select></label>
<div class="iv-pair">
<label>Target<span class="iv-number"><input required id="ivTarget" type="number" step="any" min="-10000000000" max="10000000000"><span class="iv-unit"></span></span></label>
<label>Band ±<span class="iv-number"><input required id="ivBand" type="number" step="any" min="0.0000000001" max="10000000000"><span class="iv-unit"></span></span></label>
</div>
<div class="iv-pair">
<label>Variation ±<span class="iv-number"><input required id="ivSpread" type="number" step="any" min="0" max="25"><span>%</span></span></label>
<label>Seed<input required id="ivSeed" type="number" min="0" max="4294967295" step="1"></label>
</div>
<details id="ivControls"><summary>Adjustable inputs <span id="ivCount"></span></summary><div id="ivFields"></div></details>
<div id="ivMessage" role="status"></div>
<div class="iv-buttons"><button type="submit" id="ivRun">Run search ${glyph(ArrowRight,17)}</button><button type="button" id="ivReset" aria-label="Reset search settings" title="Reset search settings">${glyph(RotateCcw,16)}</button></div>
</form>
<div class="iv-results" id="ivResults" aria-busy="true">
<div id="ivWaiting">Evaluating designs…</div>
<div id="ivReport" hidden>
<div class="iv-heading"><h2>Candidate comparison</h2><span id="ivMethod"></span></div>
<p id="ivHeadline" role="status"></p>
<div class="iv-plot">
<div class="iv-grid iv-labels"><span>Design</span><span id="ivNominal">Nominal</span><span>5–95% range</span><span>In band¹</span></div>
<div id="ivRows"></div>
<div class="iv-grid iv-axis"><div id="ivTicks"></div></div>
<div class="iv-key"><span><i></i> Target band</span><span>● Nominal</span><span>━ Simulated range</span></div>
</div>
<p id="ivFoot" class="iv-foot">¹ Share of 256 new simulations in band with no model warnings.</p>
<div id="ivDetail">
<div class="iv-heading"><h2 id="ivSelection"></h2><a class="btn" id="ivOpen" href="/robots/explorer">Open in studio ${glyph(ArrowUpRight,16)}</a></div>
<div id="ivChange"></div>
<p id="ivComments"></p>
</div>
<details id="ivAudit"><summary>Search history and assumptions</summary><div id="ivCurve"></div>
<p id="ivStats"></p><ul id="ivReasons"></ul><p id="ivScope"></p><p id="ivLimits"></p>
<p>Nominal designs with warnings are excluded. In-band designs rank first. Within each group the score weighs error, variation, warnings and number of changes. It uses 32 shared simulations per design. The independent 256-case check does not change the order.</p>
<p>Variation applies independent uniform relative changes to all continuous inputs, including locked settings, clipped at model limits. The clipping count includes any case where at least one input was limited. The 5–95% range uses nearest-rank percentiles across all cases, including warnings. Bead count stays fixed. With 0% variation, each simulation repeats the nominal case. Results are model estimates without hardware validation.</p>
</details>
<div class="iv-export"><button id="ivJSON">${glyph(Download,15)} Search JSON</button><button id="ivCSV">${glyph(Download,15)} Trials CSV</button></div>
</div>
</div></div></div><script type="module" src="/inverse.js"></script>`
