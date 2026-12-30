import {Upload,Plus} from 'lucide'
import {glyph} from './workspace.mjs'
export default `<link rel="stylesheet" href="/explorer.css">
<div id="rx" class="shelf">
<div class="rx-head"><h1>Saved designs</h1><div class="rx-choose">
<button id="rxImport">${glyph(Upload,16)} Import JSON</button><input type="file" accept=".json,application/json" hidden id="rxFile" aria-label="Import design JSON">
<a class="btn" id="rxNew" href="/robots/explorer">${glyph(Plus,16)} New design</a></div></div>
<div id="rxStatus" role="status"></div>
<div class="rx-scope"><label>Collection<select id="rxCollection"><option value="">This device</option></select></label>
<a id="rxProject" hidden>Open project →</a></div>
<form hidden id="rxAttach"><h2 id="rxTitle">Add to project</h2><div class="rx-form">
<label>Save to<select id="rxDest"></select></label><label hidden>Project name<input id="rxProjectName" maxlength="100"></label>
<div><button type="submit" class="rx-primary">Add design</button> <button type="button" id="rxCancel">Cancel</button></div></div></form>
<div id="rxShelf"></div>
<p id="rxInfo">Revisions stay in this browser. Add a design to a project to transfer it with the project.</p>
<h2>Example comparisons</h2>
<div id="rxExamples"></div>
</div><script type="module" src="/design-shelf.js"></script>`
