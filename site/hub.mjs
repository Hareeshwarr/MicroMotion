import seed from '../src/world-seed.json' with {type:'json'}
import {research} from './directory.mjs'
import {glyph,ui} from './workspace.mjs'
const {ArrowUpRight,ChevronRight,Search}=ui
const sites=[...new Map(seed.map(x=>[x.name,x])).values()]
const articles=[...new Map(seed.map(x=>[x.doi,x])).values()].sort((a,b)=>b.year-a.year)
const esc=text=>text.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const map=`<svg class="hub-map" viewBox="0 0 1080 510" aria-hidden="true"><image width="1080" height="510" href="/earth.svg"/>${sites.map(r=>`<circle cx="${540+r.lon*3}" cy="${255-r.lat*3}" r="6" fill="currentColor"/>`).join('')}</svg>`
const feature=(path,title,note,art)=>`<a href="/research/${path}"><div><strong>${title} ${glyph(ArrowUpRight,17)}</strong><span>${note}</span></div>${art}</a>`
const sections=research.map(([name,items],i)=>`<section data-group="${i}" class="hub-group"><h2>${name}</h2>${items.map(([url,t,d])=>`<a class="item" href="/${url}"><strong>${t}</strong><span>${d}</span>${glyph(ChevronRight,16)}</a>`).join('')}</section>`)
const papers=articles.map(r=>{
 const org=seed.filter(x=>x.doi===r.doi).map(x=>x.name).join(' · ')
 return `<article class="hub-paper" data-group="paper" data-key="${esc(r.doi+' '+r.authors.join(' '))}"><a href="/research/graph?doi=${encodeURIComponent(r.doi)}"><span>${r.year} · ${r.topic} · ${esc(org)}</span><strong>${esc(r.title)}</strong><span>${esc(r.authors.slice(0,4).join(', '))}${r.authors.length>4?' et al.':''}</span></a><a href="https://doi.org/${r.doi}" target="_blank" rel="noopener noreferrer" aria-label="Open DOI for ${esc(r.title)}">DOI ${glyph(ArrowUpRight,15)}</a></article>`
})
export default `<link href="/hub.css" rel="stylesheet">
<div class="intro"><h1>Research hub</h1><a class="outline" href="/research/library">Paper library ${glyph(ArrowUpRight,16)}</a></div>
<div id="hub">
<div class="hub-features">
${feature('exeter','Exeter studies','Capsule dynamics and contact','<img src="/models/capsule.webp" alt="" width="400" height="220">')}
${feature('world','Global observatory',sites.length+' research institutions',map)}
</div>
<div class="hub-filter"><label>${glyph(Search)}<input type="search" id="hubQuery" aria-label="Search research" placeholder="Find a paper, method or institution"></label><select id="hubType" aria-label="Research collection"><option value="">All collections</option><option value="paper">Papers (${articles.length})</option>${research.map(([n],i)=>`<option value="${i}">${n}</option>`).join('')}</select></div>
<div class="hub-filterline"><span id="hubCount" role="status"></span><button id="hubClear" hidden>Clear filters</button></div>
<div class="hub-data">
<aside class="hub-nav"><button data-kind="">All collections</button><button data-kind="paper">Papers</button>${research.map(([n],i)=>`<button data-kind="${i}">${n}</button>`).join('')}</aside>
<div class="hub-results">${sections.join('')}<button class="outline" id="hubTools" hidden>Show all research tools</button><section id="hubPapers"><h2>Indexed papers</h2>${papers.join('')}</section><p id="hubEmpty" hidden>No matches in the offline index. Try a different keyword or search Europe PMC.</p><button id="hubMore" class="outline" hidden>Show more papers</button></div>
</div></div>
<script src="/hub.js" type="module"></script>`
