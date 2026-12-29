import {robots} from '../src/library.js'
const options=robots.map(r=>`<option value="${r.id}" ${r.id==='capsule'?'selected':''}>${r.name}</option>`).join('')
export default `<link rel="stylesheet" href="/explorer.css">
<div id="rx">
<div class="rx-head"><div><h1>Robot studio</h1></div>
<div class="rx-choose"><select aria-label="Robot model" id="rxRobot">${options}</select><a class="btn" id="rxLaunch" href="/workbench?family=capsule">Simulate</a></div></div>
<div class="rx-grid">
<div class="rx-main">
<div class="rx-field" id="rxField">
<img src="/models/capsule.webp" id="rxPoster" alt="Concept illustration of the capsule" width="840" height="456">
<canvas id="rxView" tabindex="0" aria-label="Interactive assembly. Use arrow keys to rotate and plus or minus to zoom." aria-describedby="rxHelp"></canvas>
<div class="rx-hud"><span id="rxDescriptor"></span><span id="rxRender">Concept view</span></div>
<svg id="rxLead" aria-hidden="true"><path fill="none" stroke="currentColor"/><circle r="3" fill="currentColor"/></svg>
<span id="rxCall" hidden></span><span id="rxScale"></span>
<span id="rxHelp">Drag to rotate · Select a part</span>
</div>
<div class="rx-tools">
<button id="rxBurst" aria-pressed="false">Explode</button><input type="range" aria-label="Component separation" min="0" max="100" step="1" value="0" id="rxSeparate">
<button id="rxSpin" aria-pressed="false">Orbit</button><button id="rxLess" aria-label="Zoom out">−</button><button id="rxMore" aria-label="Zoom in">+</button><button id="rxFit">Fit</button><button id="rxFocus" title="Expand viewport" aria-label="Expand viewport" aria-pressed="false"><svg width="17" height="17" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M2 7V2h5m6 0h5v5m0 6v5h-5m-6 0H2v-5"/></svg></button>
</div>
</div>
<aside aria-label="Assembly inspector">
<div class="rx-line"><h2>Components</h2><button id="rxSolo" aria-pressed="false">Isolate</button></div>
<div id="rxList"></div>
<div id="rxInspect" aria-live="polite"><p id="rxDescription"></p><a id="rxTest" href="/components/shuttle">Inspect response</a></div>
</aside>
</div>
<section class="rx-adjust">
<div><div class="rx-line"><h2>Model inputs</h2><button id="rxDefault">Reset inputs</button></div><div id="rxInputs"></div></div>
<div class="rx-output"><div class="rx-line"><h2>Predicted response</h2><button id="rxPin">Set baseline</button></div><div id="rxReadings"></div>
<div id="rxCompare" hidden><div id="rxDelta"></div><button id="rxRestore">Restore baseline</button><button id="rxClear">Clear</button></div>
<div class="rx-curve"><div class="rx-selects"><select id="rxMetric" aria-label="Plot response"></select><span>vs</span><select id="rxAxis" aria-label="Vary input"></select></div>
<svg id="rxPlot" role="img" viewBox="0 0 440 118"></svg>
<div class="rx-ends"><span id="rxLow"></span><span id="rxHigh"></span></div>
</div>
<p id="rxTransfer"></p><a id="rxBuild" href="/builder?robot=capsule">Edit in robot builder</a>
<details><summary>Geometry and model limits</summary><p id="rxNotes"></p><p id="rxLimits"></p><p>Concept geometry and model estimates. No hardware validation.</p></details>
</div>
</section>
</div><script type="module" src="/explorer.js"></script>`
