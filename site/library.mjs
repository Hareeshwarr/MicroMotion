import {glyph} from './workspace.mjs'
import {Search,RefreshCw,Bookmark,ArrowUpRight,Bell,FileText,Database,ChevronLeft,ChevronRight,ArrowLeft,ArrowDownWideNarrow} from 'lucide'
export default `<link rel="stylesheet" href="/scholar.css">
<link rel="stylesheet" href="/library.css">
<div class="intro"><h1>Paper library</h1><a href="/research/graph" class="outline">Research graph ${glyph(ArrowUpRight,15)}</a></div>
<div id="rl" inert aria-busy="true">
<form id="rlForm">
<label class="rl-search">${glyph(Search)}<input id="rlQuery" type="search" maxlength="120" placeholder="Title, author or DOI" aria-label="Title, author or DOI"></label>
<select id="rlTopic" aria-label="Research topic"><option value="">All topics</option></select>
<button id="rlFetch" type="submit">${glyph(RefreshCw,16)} Search online</button>
</form>
<div class="rl-tabs" role="group" aria-label="Library filters">
<button data-tab="all"><span>All<span class="rl-extra"> records</span></span></button><button data-tab="ready"><span>Ready<span class="rl-extra"> to run</span></span></button><button data-tab="data">Datasets</button>
<button data-tab="saved">${glyph(Bookmark,15)} Saved</button><button data-tab="watch">${glyph(Bell,15)} Following</button>
</div>
<div class="rl-bar"><span role="status" id="rlCount">Loading index…</span>
<label class="rl-sort">${glyph(ArrowDownWideNarrow,16)}<select id="rlSort" aria-label="Sort results">
<option value="">Default order</option><option value="year">Newest first</option><option value="citations">Most cited</option>
</select></label><button id="rlFollow">Follow search</button></div>
<div id="rlWatch" hidden></div>
<template id="rlPaper">${glyph(FileText,17)}</template><template id="rlData">${glyph(Database,17)}</template>
<div class="rl-stage">
<section id="rlResults" aria-label="Search results"><div id="rlRows"></div><button class="outline" id="rlMore" hidden>More results</button></section>
<aside id="rlDetail" hidden aria-label="Selected record" tabindex="-1">
<div class="rl-nav"><button id="rlBack">${glyph(ArrowLeft,17)} Results</button>
<span id="rlPosition" aria-live="polite"></span>
<button id="rlPrevious" aria-label="Previous record">${glyph(ChevronLeft)}</button>
<button id="rlNext" aria-label="Next record">${glyph(ChevronRight)}</button></div>
<div id="rlRecord"></div></aside>
</div>
<details id="rlInfo"><summary>Sources and search privacy</summary><p>The offline index combines curated studies, datasets and a Europe PMC snapshot. Online searches send your query to Europe PMC, with Crossref as a fallback. The Datasets tab searches DataCite, with Figshare as a fallback. Citation counts come from Semantic Scholar. Records without a count follow ranked records when sorting by citations.</p></details>
</div><script type="module" src="/library.js"></script>`
