import {protocols} from '../src/investigations.js'
import {robots} from '../src/library.js'
import {glyph,ui} from './workspace.mjs'
const {ArrowUpRight,ArrowLeft,ArrowRight,ScanLine,Activity,ClipboardList,Folder,ChevronRight,Box}=ui
const choices=[
 ['/tools/Design',ClipboardList,'Plan a trial','Randomise the run order'],
 ['/tools/Tracker',ScanLine,'Track a marker','Measure travel from video'],
 ['/research/exeter/analysis#bench',Activity,'Bench check','Compare data with a model'],
 ['/my-lab',Folder,'My lab','Open saved trials and projects']
]
const number=n=>String(n).padStart(2,'0')
const studies=protocols.map(([slug,title,model,q,steps],i)=>{
 const url=i?steps[0][0]:'/research/exeter/transit'
 const robot=robots.find(r=>r.id===model)
 return `<article class="hm-study" data-study="${slug}" data-steps="${steps.length}" ${i?'hidden':''}>
 <a class="hm-art" href="/robots/explorer?robot=${model}">
 <span class="hm-grid"></span><img src="/models/${model}.webp" width="800" height="420" ${i?'loading="lazy"':'fetchpriority="high"'} alt="${robot.name} concept">
 <span class="hm-view">${glyph(Box,16)} View in 3D</span>
 <span class="hm-caption"><span>${robot.name}</span><span>${robot.size} nominal</span></span>
 </a>
 <div class="hm-text"><h2>${title}</h2><p>${q}</p>
 <div class="hm-actions"><a class="btn" href="${url}">${i?'Open experiment':'Compare four runs'} ${glyph(ArrowUpRight,16)}</a><a class="outline" href="/investigations/${slug}">View protocol</a></div></div>
 </article>`
})
const featured=['helix','gripper','janus','catheter']
const models=[...featured.map(id=>robots.find(r=>r.id===id)),...robots.filter(r=>!featured.includes(r.id))]
export default `<link rel="stylesheet" href="/home.css">
<div class="hm-heading hm-start"><h1>Workspace</h1><a href="/projects">All projects ${glyph(ArrowRight,15)}</a></div>
<section class="hm-choices" aria-label="Quick actions">${choices.map(([url,ic,t,desc])=>`<a href="${url}">${glyph(ic,22)}<div><strong>${t}</strong><span>${desc}</span></div>${glyph(ChevronRight,16)}</a>`).join('')}</section>
<a class="hm-updates" id="researchUpdates" href="/research/library?tab=watch" hidden></a>
<section id="localProjects" hidden><div class="hm-heading"><h2>Recent projects on this device</h2></div><div class="hm-library"></div></section>
<section id="recentTools" hidden><div class="hm-heading"><h2>Recently opened</h2><a href="/my-lab">My lab ${glyph(ArrowRight,15)}</a></div><div class="list"></div></section>
<section class="hm-hero" aria-label="Featured studies" aria-roledescription="carousel">
<a class="hm-index" href="/investigations">All studies ${glyph(ChevronRight,14)}</a>
<div aria-live="polite" aria-atomic="true">${studies.join('')}</div>
<div class="hm-nav"><button aria-label="Previous study" id="previousStudy" disabled>${glyph(ArrowLeft)}</button>
<div class="hm-picker"><span>Study</span><output id="studyPosition">01 / ${number(studies.length)}</output>${glyph(ChevronRight,15)}
<select id="pickStudy" disabled aria-label="Choose study">${protocols.map(([slug,title],i)=>`<option value="${slug}">${number(i+1)} · ${title}</option>`).join('')}</select></div>
<button aria-label="Next study" id="nextStudy" disabled>${glyph(ArrowRight)}</button>
</div></section>
<div class="hm-heading hm-library-title"><h2>Robot library</h2>
<div class="hm-sizes" role="group" aria-label="Filter models by scale">${['Featured','Nano','Micro','Milli'].map((s,i)=>`<button type="button" disabled aria-pressed="${!i}">${s}</button>`).join('')}</div>
<a href="/robots">All robots ${glyph(ArrowRight,15)}</a></div>
<section class="hm-shelf" aria-label="Explore robot models">${models.map((r,i)=>`<a href="/robots/explorer?robot=${r.id}" data-size="${r.scale}" ${i>=featured.length?'hidden':'data-featured'}><div><span>${r.scale}</span>${glyph(ArrowUpRight,17)}</div><img width="400" height="200" loading="lazy" alt="" src="/models/${r.id}.webp"><strong>${r.name}</strong><span>${r.size}</span></a>`).join('')}</section>
<script type="module" src="/home.js"></script>`
