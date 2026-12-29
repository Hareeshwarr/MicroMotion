export default `<link rel="stylesheet" href="/world.css"><article class="fieldlab" id="world">
<div class="fl-row"><a href="/research">← Research</a><a href="/research/graph">Research graph ↗</a><a href="/research/sources">Source library ↗</a></div>
<div class="fl-row"><h1>Global observatory</h1><select aria-label="Research topic" id="wTopic"><option value="All">All topics</option><option>Capsule</option><option>Magnetic</option><option>Soft</option><option>Swarm</option><option>Transport</option></select></div>
<div class="wr-shell"><section>
<div id="wChart"><div id="wLand"></div></div>
<div class="fl-row wr-meta"><span id="wCount"></span><span>Natural Earth · 110m</span></div>
<label>Institution<select id="wPlace"></select></label>
</section><section id="wInfo" aria-live="polite"></section></div>
<p>Each pin represents an institution listed in an author affiliation. The collection is curated and available offline. Select a pin or choose an institution from the list for closely spaced sites.</p>
<div class="fl-row"><h2>Publication trends</h2><label class="tick"><input id="wAuto" type="checkbox">Refresh every 15 min</label></div>
<form class="fl-row" id="wSearch"><input aria-label="Optional publication keywords" id="wTerm" type="search" maxlength="80" placeholder="Filter Europe PMC by keyword"><button class="btn">Refresh index</button></form>
<p id="wNote" role="status"></p><div id="wBars"></div><div id="wResults"></div>
<details><summary>Coverage and sources</summary><p>Map records come from Europe PMC author affiliation matches. Locations are approximate campus coordinates. One paper can have more than one affiliation. Topic labels are editorial. Map outlines use Natural Earth via world-atlas.</p><p>Refresh counts title matches across the full index for six complete calendar years, independent of the pins. Optional keywords search across fields. Yearly counts include all matching index entries. The recent list groups the latest 40 matches by DOI and omits entries without one. Missing years are shown with a dash. Indexing delays and query vocabulary affect coverage.</p><code id="wQuery"></code></details>
</article><script type="module" src="/world.js"></script>`
