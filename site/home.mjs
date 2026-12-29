import {protocols} from '../src/investigations.js'
import {figure} from './figures.mjs'
const choices=[
 ['/robots/explorer','design','Explore robots','Inspect parts and mechanisms'],
 ['/tools/Design','testing','Plan an experiment','Set up a randomised run sheet'],
 ['/my-lab','analysis','Continue research','Open saved trials and projects']
]
const arrow='<svg aria-hidden="true" viewBox="0 0 20 20" width="18" height="18" stroke="currentColor" stroke-width="1.5" fill="none"><path d="M7 4l6 6-6 6"/></svg>'
const studies=protocols.map(([slug,title,model,q,steps],i)=>{
 const url=i?steps[0][0]:'/research/exeter/transit'
 return `<article class="hm-study" ${i?'hidden':''}>
 <div class="hm-art"><img src="/models/${model}.webp" width="800" height="420" ${i?'loading="lazy"':'fetchpriority="high"'} alt="${title} concept"><small>Concept illustration</small></div>
 <div class="hm-text"><small>${title}</small><h2>${q}</h2>
 <div class="hm-actions"><a class="btn" href="${url}">${i?'Open experiment':'Compare four runs'}</a><a class="outline" href="/investigations/${slug}">View protocol</a></div></div>
 </article>`
})
export default `<link rel="stylesheet" href="/home.css">
<div class="hm-head"><h1>Research bench</h1><a href="/investigations">All studies ${arrow}</a></div>
<section class="hm-hero" aria-label="Featured studies" aria-roledescription="carousel">
<div aria-live="polite" aria-atomic="true">${studies.join('')}</div>
<div class="hm-nav">
<button aria-label="Previous study" id="previousStudy">${arrow}</button><output id="studyPosition">01 / 08</output><button aria-label="Next study" id="nextStudy">${arrow}</button>
</div></section>
<div class="hm-heading"><h2>Workspace</h2><a href="/tools">Lab tools ${arrow}</a></div>
<section aria-label="Lab workspaces" class="hm-choices">${choices.map(([url,id,t,desc])=>`<a href="${url}">${figure(id)}<div><strong>${t}</strong><span>${desc}</span></div>${arrow}</a>`).join('')}</section>
<script type="module" src="/home.js"></script>`
