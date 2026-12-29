import {protocols} from '../src/investigations.js'
import {robots} from '../src/library.js'
import {glyph,ui} from './workspace.mjs'
const {ArrowUpRight,ArrowLeft,ArrowRight,Move3d,ClipboardList,Folder,ChevronRight,Box}=ui
const choices=[
 ['/robots/explorer',Move3d,'Robot studio','Inspect a 3D assembly'],
 ['/tools/Design',ClipboardList,'Plan an experiment','Build a randomised run sheet'],
 ['/my-lab',Folder,'My lab','Open saved trials and projects']
]
const studies=protocols.map(([slug,title,model,q,steps],i)=>{
 const url=i?steps[0][0]:'/research/exeter/transit'
 const robot=robots.find(r=>r.id===model)
 return `<article class="hm-study" ${i?'hidden':''}>
 <a class="hm-art" href="/robots/explorer?robot=${model}" aria-label="Explore ${robot.name} in 3D">
 <span class="hm-grid"></span><img src="/models/${model}.webp" width="800" height="420" ${i?'loading="lazy"':'fetchpriority="high"'} alt="${robot.name} concept">
 <span class="hm-view">${glyph(Box,16)} View in 3D</span>
 <span class="hm-scale">${robot.size} nominal</span>
 </a>
 <div class="hm-text"><h2>${title}</h2><p>${q}</p>
 <div class="hm-actions"><a class="btn" href="${url}">${i?'Open experiment':'Compare four runs'} ${glyph(ArrowUpRight,16)}</a><a class="outline" href="/investigations/${slug}">View protocol</a></div></div>
 </article>`
})
export default `<link rel="stylesheet" href="/home.css">
<div class="hm-heading hm-start"><h1>Workspace</h1><a href="/projects">All projects ${glyph(ArrowRight,15)}</a></div>
<section class="hm-choices" aria-label="Quick actions">${choices.map(([url,ic,t,desc])=>`<a href="${url}">${glyph(ic,22)}<div><strong>${t}</strong><span>${desc}</span></div>${glyph(ChevronRight,16)}</a>`).join('')}</section>
<a class="hm-updates" id="researchUpdates" href="/research/library?tab=watch" hidden></a>
<section id="localProjects" hidden><div class="hm-heading"><h2>Recent projects on this device</h2></div><div class="hm-library"></div></section>
<section id="recentTools" hidden><div class="hm-heading"><h2>Recently opened</h2><a href="/my-lab">My lab ${glyph(ArrowRight,15)}</a></div><div class="list"></div></section>
<section class="hm-hero" aria-label="Featured studies" aria-roledescription="carousel">
<a class="hm-index" href="/investigations">Featured study ${glyph(ChevronRight,14)}</a>
<div aria-live="polite" aria-atomic="true">${studies.join('')}</div>
<div class="hm-nav"><button aria-label="Previous study" id="previousStudy">${glyph(ArrowLeft)}</button>
<output id="studyPosition">01 / 08</output><button aria-label="Next study" id="nextStudy">${glyph(ArrowRight)}</button>
</div></section>
<div class="hm-heading"><h2>Robot library</h2><a href="/robots">All robots ${glyph(ArrowRight,15)}</a></div>
<section class="hm-shelf" aria-label="Explore robot models">${['helix','gripper','janus','catheter'].map(id=>{
 const r=robots.find(x=>x.id===id)
 return `<a href="/robots/explorer?robot=${id}"><div><span>${r.scale}</span>${glyph(ArrowUpRight,17)}</div><img width="400" height="200" loading="lazy" alt="" src="/models/${id}.webp"><strong>${r.name}</strong><span>${r.size}</span></a>`
}).join('')}</section>
<div class="hm-heading"><h2>Studies</h2><a href="/investigations">All studies ${glyph(ArrowRight,15)}</a></div>
<div class="hm-library">${protocols.map(([slug,title,,q],i)=>`<a class="item" href="/investigations/${slug}"><strong>${title}</strong><span>${q}</span>${glyph(ChevronRight,16)}</a>`).join('')}</div>
<script type="module" src="/home.js"></script>`
