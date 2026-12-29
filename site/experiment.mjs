export default `<link rel="stylesheet" href="/experiment.css"><article class="fieldlab" id="px">
<div class="fl-row"><a id="pxLibrary" href="/research/library">← Paper library</a><input id="pxFile" aria-label="Experiment JSON" type="file" hidden accept=".json,application/json"><button class="outline" id="pxImport">Open JSON</button><a href="/research/graph" id="pxGraph">Research graph →</a></div>
<div class="fl-row"><h1>Paper to experiment</h1><select aria-label="Example study" id="pxStudy"></select></div>
<div class="fl-panel"><aside>
<small>01 &nbsp; Source</small>
<form class="fl-row" id="pxLookup"><input type="search" id="pxDoi" aria-label="DOI or DOI link" required maxlength="230" placeholder="DOI or DOI link"><button class="outline">Find</button></form>
<div id="pxStatus" role="status"></div>
<div id="pxSource"></div>
<details id="pxExtract"><summary>Review source values</summary>
<label>Source notes or pasted methods<textarea rows="5" id="pxText" maxlength="24000" placeholder="Paste a short methods excerpt"></textarea></label>
<p id="pxHint"></p><div id="pxValues"></div></details>
<small>02 &nbsp; Calculation</small>
<label>Method<select id="pxMethod"></select></label>
<div id="pxFields"></div>
</aside>
<section><div class="fl-row"><small>03 &nbsp; Comparison</small><a id="pxNext"></a></div>
<h2 id="pxTitle"></h2><div id="pxResult" aria-live="polite"></div>
<div id="pxChart"></div><div id="pxLegend"></div>
<p id="pxMeaning"></p><div id="pxPresets" class="fl-row"></div>
<details open><summary>Assumptions and limits</summary><p id="pxLimit"></p><p id="pxOrigin"></p></details>
<label>Observation<textarea id="pxNotes" rows="2" maxlength="3000" placeholder="Record what changed and what you would check next"></textarea></label>
<div id="pxProject"></div>
<div class="fl-row"><button class="btn" id="pxReport">Download report ↓</button><button class="outline" id="pxJson">JSON ↓</button><button class="outline" id="pxCsv">CSV ↓</button></div>
</section></div>
<p>Independent educational analysis. Save run keeps inputs and observations on this device. Project sync and project exports carry only the source link and comparison title. Download the experiment report for the full result. A DOI lookup sends only the identifier to metadata services.</p>
</article><script type="module" src="/experiment.js"></script>`
