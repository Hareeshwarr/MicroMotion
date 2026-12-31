import {ArrowUpRight,ArrowRight,MoveHorizontal,ChevronRight,ArrowLeft,Sun,Moon,Menu,Search,Pause,Play} from 'lucide'
import {glyph as icon} from './workspace.mjs'
import {figure} from './figures.mjs'

export const publicHeader=logo=>`<a class="skip" href="#main-content">Skip to content</a>
<header><div class="bar width">${logo}
<nav id="nav" aria-label="Primary"><a href="#platform">Lab tools</a><a href="/research">Research</a><a href="/investigations">Studies</a><a href="/about">About</a><a class="to-desk" href="/workspace">Workspace ${icon(ArrowUpRight,15)}</a></nav>
<div class="utilities"><button id="search" aria-label="Search MicroMotion" aria-haspopup="dialog" aria-controls="palette" aria-keyshortcuts="Meta+K Control+K">${icon(Search,19)}</button>
<button id="theme" title="Change theme" aria-label="Change theme">${icon(Sun,19)}${icon(Moon,19)}</button>
<a class="mine" href="/workspace">Workspace ${icon(ArrowUpRight,15)}</a>
<button id="menu" aria-label="Navigation" aria-controls="nav" aria-expanded="false">${icon(Menu,20)}</button></div></div></header>`
const domains=[
 ['design','Design robots',[['Robot studio','robots/explorer'],['Inverse design','robots/inverse']]],
 ['simulation','Simulate motion',[['3D workbench','workbench'],['Flow navigation','tools/Live']]],
 ['testing','Run a test',[['Video tracker','tools/Tracker'],['Experiment planner','tools/Design']]],
 ['analysis','Analyse data',[['Data bench','tools/Bench'],['Trajectory explorer','research/trajectories']]]
]
const evidence=[
 ['/research/exeter/transit','Capsule locomotion','Can a change in wall motion explain a change in transit?'],
 ['/research/trajectories','Microswimmer trajectories','Explore recorded paths from a public dataset.'],
 ['/research/library','Paper library','Follow citations and open studies with reproducible examples.'],
 ['/research/world','Research atlas','Find labs and publications around the world.']
]
export const landing=`<section class="front-stage width" aria-label="MicroMotion">
 <div class="front-copy">
 <h1>Small-scale<br>robotics lab<span>.</span></h1>
 <p>Design miniature robots, simulate their motion and compare it with bench measurements.</p>
 <div class="front-cta"><a class="btn" href="/workspace">Open workspace ${icon(ArrowUpRight,17)}</a><a href="/research/exeter/analysis#bench">Try a bench test ${icon(ArrowRight,16)}</a></div>
 </div>
 <figure aria-label="Motion illustrations" aria-roledescription="carousel">
 <div class="front-plate">
 <canvas id="particles" role="slider" tabindex="0" aria-label="Rotate illustration" aria-valuemin="0" aria-valuemax="360" aria-valuenow="0" aria-valuetext="0 degrees" aria-describedby="turnHelp"></canvas>
 <span class="sr-only" id="turnHelp">Use the left and right arrows to turn the illustration. Home resets the view.</span>
 <div class="plate-ticks" aria-hidden="true"></div>
 <div class="front-readout" aria-hidden="true"><span class="plate-no">Fig. <span id="figNumber">01 / 03</span></span><span>${icon(MoveHorizontal,15)} <span id="angle">Drag to rotate</span></span></div>
 <div class="front-axis" aria-hidden="true">
 <svg viewBox="0 0 50 42" width="50" height="42" fill="none" stroke="currentColor">
 <path id="axisLines" d="M23 3v23m0 0 20 10M23 26 4 36" stroke-width="1"/><circle cx="23" cy="26" r="2" fill="currentColor"/>
 <g stroke="none" fill="currentColor" font-size="9" font-family="Geist,monospace"><text x="28" y="9">Z</text><text id="axisY" x="2" y="31">Y</text><text id="axisX" x="41" y="31">X</text></g></svg>
 </div>
 <button type="button" class="front-dial" id="resetView" aria-label="000° · Reset rotation" title="Reset rotation"><svg aria-hidden="true" width="81" height="12" viewBox="0 0 81 12" stroke="currentColor">
 ${Array.from({length:21},(_,i)=>`<path d="M${i*4+.5} 12V${i%5===0?1:7}"/>`).join('')}<path id="yawTick" d="M.5 0V12" stroke-width="2"/></svg><span id="degrees">000°</span></button>
 </div>
 <figcaption>
 <div aria-live="polite" aria-atomic="true">
 <a id="figLink" href="/investigations/swarm"><strong><span>Collective motion</span> ${icon(ArrowUpRight,14)}</strong><span id="figQuestion">Can a swarm adapt to a new disturbance?</span></a></div>
 <div class="front-controls"><button id="motion" aria-label="Pause animation">${icon(Pause,15)}${icon(Play,15)}</button><button id="prevFig" aria-label="Previous illustration">${icon(ArrowLeft,17)}</button><button id="nextFig" aria-label="Next illustration">${icon(ArrowRight,17)}</button></div>
 </figcaption>
 </figure>
</section>
<section id="platform" class="front-band" tabindex="-1"><div class="width">
 <div class="front-heading"><h2>Lab tools</h2><a href="/tools">Browse all tools ${icon(ArrowRight,16)}</a></div>
 <div class="front-domains">${domains.map(([slug,label,links])=>`<div class="front-domain"><a class="front-door" href="/labs/${slug}"><strong>${label} ${icon(ArrowUpRight,18)}</strong>${figure(slug)}</a>
 <div class="front-fast">${links.map(([tool,path])=>`<a href="/${path}">${tool} ${icon(ChevronRight,15)}</a>`).join('')}</div></div>`).join('')}</div>
</div></section>
<section class="width front-evidence">
 <div class="front-heading"><h2>Research</h2><a href="/research">Explore research ${icon(ArrowRight,16)}</a></div>
 ${evidence.map(([url,title,body])=>`<a class="item" href="${url}"><strong>${title}</strong><span>${body}</span>${icon(ArrowUpRight,17)}</a>`).join('')}
 <p>MicroMotion is an independent educational project. Illustrations are conceptual. Models require experimental validation. <a href="/about">Methods and limitations</a></p>
</section>
<script type="module" src="/landing.js"></script>`
