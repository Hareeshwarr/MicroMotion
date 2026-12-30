import {glyph} from './workspace.mjs'
import {Search,RefreshCw,Bookmark,ArrowUpRight,Bell} from 'lucide'
export default `<link rel="stylesheet" href="/scholar.css">
<link rel="stylesheet" href="/library.css">
<div class="intro"><h1>Paper library</h1><a href="/research/graph" class="outline">Research graph ${glyph(ArrowUpRight,15)}</a></div>
<div id="rl">
<form id="rlForm">
<label class="rl-search">${glyph(Search)}<input id="rlQuery" type="search" maxlength="120" placeholder="Title, author or DOI" aria-label="Title, author or DOI"></label>
<select id="rlTopic" aria-label="Research topic"><option value="">All topics</option></select>
<button id="rlFetch" type="submit">${glyph(RefreshCw,16)} Search online</button>
</form>
<div class="rl-tabs" aria-label="Library filters">
<button data-tab="all">All records</button><button data-tab="ready">Ready to run</button><button data-tab="data">Datasets</button>
<button data-tab="saved">${glyph(Bookmark,15)} Saved</button><button data-tab="watch">${glyph(Bell,15)} Following</button>
</div>
<div class="rl-bar"><span role="status" id="rlCount">Loading index…</span><button id="rlFollow">Follow search</button></div>
<div id="rlWatch" hidden></div>
<div class="rl-stage">
<section id="rlResults" aria-label="Search results"><div id="rlRows"></div><button class="outline" id="rlMore" hidden>More results</button></section>
<aside id="rlDetail" aria-label="Selected record" tabindex="-1"></aside>
</div>
<p id="rlInfo">The offline index combines curated studies, datasets and a Europe PMC snapshot. Online searches send your query to Europe PMC, with Crossref as a fallback. The Datasets tab searches DataCite, with Figshare as a fallback.</p>
</div><script type="module" src="/library.js"></script>`
