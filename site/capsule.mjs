export default `<link rel="stylesheet" href="/progression.css">
<article id="progression">
<a href="/research/exeter">← Capsule research suite</a>
<h1>Capsule progression</h1>
<p>How far does the shell travel in one drive cycle? Explore two reported peaks from <a href="https://doi.org/10.1007/s11071-022-07539-8">Zhang et al. · Fig. 13 ↗</a></p>
<section>
<div><small>01 / Published condition</small>
<select id="condition" aria-label="Published condition"><option>Frequency sweep · 15 Hz / 30%</option><option>Duty sweep · 20 Hz / 50%</option></select>
<p id="reason"></p>
<small>Reported speed</small><strong id="speed"></strong>
<small>Mean net advance per cycle</small><strong id="advance"></strong></div>
<div><small>Drive timing · reconstructed</small>
<svg viewBox="0 0 410 170" role="img" aria-label="Two cycles of a rectangular drive pulse"><g stroke="currentColor" opacity=".2"><path d="M42 40H390M42 120H390M42 15V133M212 15V133M382 15V133"/></g>
<path id="wave" stroke="currentColor" stroke-width="2.5" fill="none"/>
<g fill="currentColor" font-size="12"><text x="4" y="44">ON</text><text x="4" y="124">OFF</text><text x="42" y="150">0</text><text id="mid" x="212" y="150" text-anchor="middle"/><text id="end" x="390" y="150" text-anchor="end"/></g></svg>
<label for="freq">Explore frequency <output id="hz"></output><input type="range" id="freq" min="5" max="40"></label>
<label for="duty">Duty cycle <output id="pct"></output><input type="range" id="duty" min="10" max="90"></label>
<p id="timing"></p><button id="resetPulse">Restore published timing</button></div>
</section>
<h2>Compare five runs</h2>
<p>Track the shell against a fixed ruler. Enter signed net travel in millimetres and elapsed seconds, one run per line. Match the selected published setup before interpreting differences.</p>
<section><div>
<label for="runs">Travel (mm), time (s)</label>
<textarea id="runs" rows="5" placeholder="Enter five pairs"></textarea>
<button id="practice">Load synthetic runs</button> <button id="clearRuns">Clear</button>
<p id="origin"></p></div>
<div><small>Speed · mm/s</small><div id="bars"></div><p id="stats" aria-live="polite"></p><button id="report" disabled>Download report ↓</button></div></section>
<h2>From the bench to the paper</h2>
<details open><summary>How does movement arise?</summary><p>The actuator drives an internal mass. Impacts transfer momentum to the shell. Friction can hold the shell during part of the return motion, allowing a net step. Internal stroke alone cannot tell you how far the shell moved.</p><a href="/impact">Inspect stick, slip and impact →</a></details>
<details><summary>What could explain a mismatch?</summary><p>Check scale and timestamps first. Review flat sections against an independent recording. Then compare surface, lubrication, drive amplitude and starting position. Repeat under matched conditions and retain failed trials.</p><a href="/tools/Tracker">Video tracker →</a> · <a href="/tools/Runbook">Calibration log →</a></details>
<details><summary>What if the wall moves?</summary><p>Record chamber timing alongside video. Repeat with a stationary wall to separate wall transport from self-propulsion. Friction changes can also alter vibration signals used to estimate stiffness.</p><a href="/tools/Actuator">Pneumatic sequencer →</a> · <a href="/tools/Stiffness">Synthetic stiffness study →</a></details>
<p>Independent teaching exercise based on Exeter research. Only the two published summary speeds are used. Original trial traces and hardware validation are unavailable here.</p>
</article><script defer src="/progression.js"></script>`
