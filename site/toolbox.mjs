import {labs,research,personal} from './directory.mjs'
import {figure} from './figures.mjs'
import {glyph} from './workspace.mjs'
import {ChevronRight,ArrowRight,ArrowUpRight,Search,Star,ArrowLeft,RotateCcw} from 'lucide'

const categories=[...labs.map(([slug,title,,tools])=>[slug,title,tools]),
 ['research','Research',research.flatMap(x=>x[1]).filter(([path])=>!labs.some(l=>l[3].some(([p])=>p===path)))],
 ['personal','My lab',personal]]
const stages=[
 ['testing','Measure a prototype',[
  ['tools/Design','Plan a trial','Choose factors and randomise the run order.'],
  ['tools/Tracker','Track a marker','Calibrate a video or start with the sample recording.'],
  ['tools/Logger','Log a signal','Capture a bench sensor or replay a test signal.'],
  ['research/exeter/analysis#bench','Bench check','Compare a recording with the capsule model and export residuals.'],
  ['optics/signals','Check a frozen signal','Use a second measurement to distinguish a stop from a fault.']
 ]],
 ['design','Build a robot',[
  ['robots/explorer','Robot studio','Inspect the assembly and swap components.'],
  ['components','Component tests','Check actuators, sensors and materials.'],
  ['robots/inverse','Inverse design','Choose a target and search for a suitable assembly.'],
  ['tolerances','Tolerance analysis','See which variations affect performance.'],
  ['robots/designs','Saved designs','Compare revisions or import a design.']
 ]],
 ['simulation','Simulate motion',[
  ['workbench','3D workbench','Explore a mechanism in section and replay motion.'],
  ['impact','Capsule contact','Inspect sticking, sliding and impacts.'],
  ['simulator','Helical swimmer','Change the field, drive and fluid conditions.'],
  ['tools/Live','Flow navigation','Edit the channel and compare control strategies.'],
  ['tools/Swarm','Swarm control','Explore collective motion under feedback delays.']
 ]],
 ['analysis','Interpret results',[
  ['tools/Bench','Data bench','Check repeated trials for gaps and outliers.'],
  ['research/trajectories','Microswimmer trajectories','Explore recorded data from the open dataset.'],
  ['research/sensitivity','Sensitivity analysis','Identify which inputs matter most.'],
  ['tools/Stiffness','Stiffness estimation','Examine the effect of confounding on synthetic signals.'],
  ['research/experiment','Compare results','Explore the methods behind a research comparison.']
 ]]
]
const row=([path,name,desc],number)=>`<a class="item" href="/${path}">${number?'<small>'+String(number).padStart(2,'0')+'</small>':''}<strong>${name}</strong><span>${desc}</span>${glyph(ChevronRight,16)}</a>`
const heading=(name,action)=>`<div class="box-head"><h1>${name}</h1>${action}</div>`
const style='<link rel="stylesheet" href="/toolbox.css">'
export const labTools=style+`<div class="toolbox">
${heading('Lab tools','<a class="btn" href="/tools/all">All tools '+glyph(ArrowRight,16)+'</a>')}
<div class="tool-switch" role="group" aria-label="Choose a workspace">${stages.map(([slug],i)=>{
 const [,title,tools]=categories.find(c=>c[0]===slug)
 return `<button aria-pressed="${i===0}" aria-controls="route-${slug}" data-route="${slug}">${figure(slug)}<span>${title}</span><small>${tools.length} tools</small></button>`
}).join('')}</div>
${stages.map(([slug,title,steps],i)=>`<section class="tool-path" id="route-${slug}" ${i?'hidden':''}>
<div class="box-head"><h2>${title}</h2><a href="/labs/${slug}">See all ${glyph(ArrowUpRight,16)}</a></div>
<div class="list">${steps.map((step,i)=>row(step,i+1)).join('')}</div></section>`).join('')}
<section id="savedTools" hidden><div class="box-head"><h2>Favourites</h2><a href="/tools/all?group=saved">Manage ${glyph(ArrowRight,15)}</a></div><div class="list"></div></section>
<section id="recentTools" hidden><div class="box-head"><h2>Recently opened</h2></div><div class="list"></div></section>
</div>`
export const allTools=style+`<div class="toolbox catalogue">
<a class="back" href="/tools">${glyph(ArrowLeft,15)} Lab tools</a>
${heading('All tools','<button type="button" id="starredOnly" aria-pressed="false">'+glyph(Star,16)+' Favourites</button>')}
<div class="catalog-controls">
<label class="filter">${glyph(Search)}<input id="filter" type="search" aria-label="Find a tool" placeholder="Find a tool or task"></label>
<nav class="tool-links" aria-label="Jump to category"><button data-group="" aria-pressed="true">All</button>${categories.map(([slug,name],i)=>`<button aria-pressed="false" aria-controls="group-${i}" data-group="${slug}">${name}</button>`).join('')}</nav>
<div class="catalog-status"><output id="tool-count"></output><button id="resetTools" hidden>${glyph(RotateCcw,14)} Reset</button></div>
</div>
<div id="directory">${categories.map(([slug,name,items],i)=>`<section class="block" id="group-${i}" data-category="${slug}"><h2>${name}</h2><div class="list">${items.map(item=>row(item)).join('')}</div></section>`).join('')}</div>
<p id="empty" role="status" hidden></p><div role="status" id="pinStatus" class="sr-only"></div>
</div>`
