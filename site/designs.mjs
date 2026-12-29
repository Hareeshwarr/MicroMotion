import {Upload,Plus} from 'lucide'
import {glyph} from './workspace.mjs'
export default `<link rel="stylesheet" href="/explorer.css">
<div id="rx" class="shelf">
<div class="rx-head"><h1>Saved designs</h1><div class="rx-choose">
<button id="rxImport">${glyph(Upload,16)} Import JSON</button><input type="file" accept=".json,application/json" hidden id="rxFile" aria-label="Import design JSON">
<a class="btn" href="/robots/explorer">${glyph(Plus,16)} New design</a></div></div>
<div id="rxStatus" role="status"></div>
<h2>On this device</h2>
<div id="rxShelf"></div>
<p>Revisions stay in this browser. Export design JSON in Robot studio to move a copy.</p>
<h2>Example comparisons</h2>
<div id="rxExamples"></div>
</div><script type="module" src="/design-shelf.js"></script>`
