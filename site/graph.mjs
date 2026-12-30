export default `<link rel="stylesheet" href="/scholar.css">
<link rel="stylesheet" href="/graph.css">
<article id="rg">
<div class="rg-head"><a href="/research">← Research</a><a href="/research/world">Observatory ↗</a><a href="/research/sources">Source library ↗</a></div>
<div class="rg-head"><h1>Research graph</h1><button id="rgExport">Export JSON ↓</button></div>
<div class="rg-settings">
<label>Focus record<select id="rgFocus"></select></label>
<label>Connections<select id="rgMode"><option value="all">All connections</option><option value="citations">Citations in library</option><option value="metadata">Metadata only</option><option value="related">Related records</option><option value="tools">Suggested tools</option></select></label>
</div>
<p role="status" hidden id="rgNotice"></p>
<div class="rg-shell">
<div class="rg-map"><div class="rg-legend"><span>Record metadata</span><span>Suggested links</span></div><svg id="rgScene" aria-label="Select any node to inspect its source or matching rule" role="group"></svg></div>
<aside id="rgInspect" aria-live="polite"></aside>
</div>
<p class="rg-foot">Solid links use record or catalogue fields. Dashed links use curated workflows and topic matches. They provide leads to investigate and imply neither citation nor use by the authors.</p>
<h2>Dataset discovery</h2>
<form id="rgForm">
<input aria-label="Dataset keywords or DOI" id="rgQuery" required maxlength="180" type="search" value="microrobot" placeholder="Dataset keywords or DOI">
<button class="rg-primary" id="rgSubmit">Search</button>
</form>
<p id="rgStatus" role="status"></p><div id="rgRecords"></div>
<details><summary>How suggestions work</summary>
<p>Topic rules scan the record title, observatory topic and source library summary. Related records rank by shared topic count, then DOI. Software suggestions use a topic-to-tool lookup. The graph shows up to four suggested links. Only records loaded in this tab participate.</p>
<p>Search results provide metadata. Check the DOI landing page for files, calibration, sample provenance and reuse terms. Export saves the displayed graph and matching fields.</p></details>
</article><script type="module" src="/graph.js"></script>`
