import {fieldNote} from './field-note.mjs'
import seed from '../src/world-seed.json' with {type:'json'}
import {examples} from '../src/paper-core.js'
import {index} from '../src/library-core.js'
import {experimentLink} from '../src/research-project.js'
import {research} from './directory.mjs'
import {glyph,ui} from './workspace.mjs'
const {ArrowUpRight,ChevronRight,Search}=ui
const articles=[...new Map(seed.map(x=>[x.doi,x])).values()].sort((a,b)=>b.year-a.year)
const esc=text=>text.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
// Small schematic diagrams identify the type of experiment. They are not plots of its results.
const drawings={
 capsule:'<rect x="8" y="13" width="68" height="28" rx="14"/><path d="M26 13v28m32-28v28M27 27h3l3-8 5 16 5-16 4 8h4"/><rect x="50" y="20" width="6" height="14" fill="currentColor"/><path d="M36 6h31l-4-4m4 4-4 4"/>',
 mobility:'<path d="M9 24h60M10 40v6m26-6v6m35-6v6M10 43h61"/><circle cx="11" cy="24" r="8"/><circle cx="36" cy="24" r="8"/><circle cx="71" cy="24" r="8"/><path d="m16 7-5 4 5 4m-5-4h18m24 0h18l-5-4m5 4-5 4"/>',
 track:'<path d="M4 6h74M4 48h74"/><path d="m7 38 11-11 8 3 4-10 11-4 5 10 9 5 6-8 11-5" stroke-dasharray="3 3"/><circle cx="7" cy="38" r="3"/><circle cx="30" cy="20" r="3"/><circle cx="55" cy="31" r="3"/><circle cx="72" cy="18" r="5" fill="currentColor"/>',
 sampling:'<path d="M4 27h74M5 27q9-37 18 0t18 0 18 0 18 0"/><path d="M14 9v36m18-36v36M50 9v36m18-36v36" stroke-dasharray="3 3"/><circle cx="14" cy="9" r="3"/><circle cx="32" cy="45" r="3"/><circle cx="50" cy="9" r="3"/><circle cx="68" cy="45" r="3"/>'
}
const titles={
 capsule:['Capsule progression','Compare repeats with Zhang et al.'],
 mobility:['Three-sphere swimmer','Check reported travel'],
 sampling:['Camera sampling','Simulate a 300 Hz drive'],
 'P2.8':['Soft microchannel','Reanalyse measured tracks at 25 fps'],
 'P5':['Rigid microchannel','Reanalyse measured tracks at 25 fps']
}
const order=['capsule','P2.8','mobility','sampling','P5']
const rank=r=>order.indexOf(r.group||r.mode)
const studies=Object.entries(examples).sort(([,a],[,b])=>rank(a)-rank(b)).map(([doi,r],i)=>{
 const record=index.get(doi)
 const [title,note]=titles[r.group||r.mode]||[r.label,r.locator]
 const key=[doi,r.label,r.locator,r.evidence,record?.title,record?.authors.join(' '),record?.year,record?.kind].join(' ')
 return `<a class="hub-run" data-group="ready" data-key="${esc(key)}" href="${experimentLink(doi)}" ${i>=3?'hidden':''}>
 <svg class="hub-drawing" viewBox="0 0 82 54" aria-hidden="true" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" fill="var(--surface)">${drawings[r.mode]||''}</svg>
 <div><strong>${esc(title)}</strong><span>${esc(note)}</span></div>${glyph(ArrowUpRight,16)}</a>`
})
let n=0
const sections=research.map(([name,items],i)=>`<section data-group="${i}" class="hub-group" ${n>=7?'hidden':''}><h2>${name}</h2>${items.map(([url,t,d])=>`<a class="item" href="/${url}" ${n++>=7?'hidden':''}><strong>${t}</strong><span>${d}</span>${glyph(ChevronRight,16)}</a>`).join('')}</section>`)
const papers=articles.map((r,i)=>{
 const sites=seed.filter(x=>x.doi===r.doi)
 const org=sites.map(x=>x.name).join(' · ')
 const key=[r.doi,r.pmid,...r.authors,...sites.flatMap(s=>[s.city,s.country])].join(' ')
 return `<article class="hub-paper" data-group="paper" data-key="${esc(key)}" ${i>=3?'hidden':''}><a href="/research/graph?doi=${encodeURIComponent(r.doi)}"><span>${r.year} · ${r.topic} · ${esc(org)}</span><strong>${esc(r.title)}</strong><span>${esc(r.authors.slice(0,4).join(', '))}${r.authors.length>4?' et al.':''}</span></a><a href="https://doi.org/${r.doi}" target="_blank" rel="noopener noreferrer" aria-label="DOI for ${esc(r.title)}">DOI ${glyph(ArrowUpRight,15)}</a></article>`
})
export default `<link href="/hub.css" rel="stylesheet">
<div class="intro"><h1>Research</h1><a class="outline" href="/research/library">Paper library ${glyph(ArrowUpRight,16)}</a></div>
<div id="hub">
<div class="hub-filter"><label>${glyph(Search)}<input type="search" id="hubQuery" maxlength="120" aria-label="Search research" placeholder="Search by topic, author or DOI" aria-keyshortcuts="Control+/" aria-controls="hubResults"><kbd aria-hidden="true">Ctrl /</kbd></label><select id="hubType" aria-label="Research collection" aria-controls="hubResults"><option value="">All collections</option><option value="ready">Ready to run</option><option value="paper">Indexed papers</option>${research.map(([name,i])=>`<option value="${i}">${name}</option>`).join('')}</select></div>
<div class="hub-filterline"><span id="hubCount" role="status"></span><button id="hubClear" hidden>Clear filters</button></div>
${fieldNote}
<div id="hubResults">
<section id="hubReady"><div class="hub-head"><h2>Ready to run</h2><a id="hubAll" aria-label="All ${studies.length} experiments" href="/research?collection=ready">All ${studies.length} ${glyph(ChevronRight,15)}</a></div><div class="hub-runs">${studies.join('')}</div></section>
<div class="hub-data"><div id="hubGroups">${sections.join('')}<button class="outline" id="hubTools">All ${n} tools</button></div>
<section id="hubPapers"><h2>Indexed papers</h2>${papers.join('')}<button id="hubMore" class="outline">More papers</button></section></div>
<div id="hubEmpty" hidden><h2>No matching records</h2><p>Try another term or search the larger paper library.</p><a class="outline" id="hubLibrary" href="/research/library">Search paper library ${glyph(ArrowUpRight,16)}</a></div>
</div></div><script src="/hub.js" type="module"></script>`
