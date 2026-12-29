import {ArrowUpRight,ArrowRight,ArrowDown,ArrowLeft,Sun,Moon,Menu,Search,Pause,Play} from 'lucide'
import {glyph as icon} from './workspace.mjs'
import {figure} from './figures.mjs'

export const publicHeader=logo=>`<a class="skip" href="#main-content">Skip to content</a>
<header><div class="bar width">${logo}
<nav id="nav" aria-label="Primary"><a href="#platform">Platform</a><a href="/research">Research</a><a href="/investigations">Studies</a><a href="/about">About</a><a class="to-desk" href="/workspace">Workspace ${icon(ArrowUpRight,15)}</a></nav>
<div class="utilities"><button id="search" aria-label="Search MicroMotion" aria-haspopup="dialog" aria-controls="palette" aria-keyshortcuts="Meta+K Control+K">${icon(Search,19)}</button>
<button id="theme" title="Change theme" aria-label="Change theme">${icon(Sun,19)}${icon(Moon,19)}</button>
<a class="mine" href="/workspace">Workspace ${icon(ArrowUpRight,15)}</a>
<button id="menu" aria-label="Navigation" aria-controls="nav" aria-expanded="false">${icon(Menu,20)}</button></div></div></header>`
const domains=[
 ['design','Design','Inspect assemblies and choose components.'],
 ['simulation','Simulate','Vary the drive, fluid and contact conditions.'],
 ['testing','Test','Track motion and log sensor readings.'],
 ['analysis','Analyse','Compare trials and quantify uncertainty.']
]
const evidence=[
 ['/research/exeter/transit','Capsule locomotion','Can a change in wall motion explain a change in transit?'],
 ['/research/trajectories','Microswimmer trajectories','Explore recorded paths from a public dataset.'],
 ['/research/world','Research atlas','Find labs and publications around the world.']
]
export const landing=`<section class="front-stage width" aria-label="MicroMotion">
 <div class="front-copy">
 <h1>Small-scale<br>robotics lab</h1>
 <p>Design micro- and nanorobots, simulate motion and compare predictions with real measurements.</p>
 <div class="front-cta"><a class="btn" href="/workspace">Enter laboratory ${icon(ArrowUpRight,17)}</a><a href="#platform">Explore platform ${icon(ArrowDown,16)}</a></div>
 </div>
 <figure aria-label="Motion illustrations" aria-roledescription="carousel">
 <canvas id="particles" aria-hidden="true"></canvas>
 <figcaption>
 <div aria-live="polite" aria-atomic="true"><span id="figNumber">01 / 03</span>
 <a id="figLink" href="/investigations/swarm"><span>Collective motion</span> ${icon(ArrowUpRight,14)}</a></div>
 <div class="front-controls"><button id="motion" aria-label="Pause animation">${icon(Pause,15)}${icon(Play,15)}</button><button id="prevFig" aria-label="Previous illustration">${icon(ArrowLeft,17)}</button><button id="nextFig" aria-label="Next illustration">${icon(ArrowRight,17)}</button></div>
 </figcaption>
 </figure>
</section>
<section id="platform" class="front-band" tabindex="-1"><div class="width">
 <div class="front-heading"><h2>Inside the lab</h2><a href="/tools">All lab tools ${icon(ArrowRight,16)}</a></div>
 <div class="front-domains">${domains.map(([slug,label,description])=>`<a href="/labs/${slug}">${figure(slug)}<strong>${label} ${icon(ArrowUpRight)}</strong><p>${description}</p></a>`).join('')}</div>
</div></section>
<section class="width front-evidence">
 <div class="front-heading"><h2>Research in focus</h2><a href="/research">Explore research ${icon(ArrowRight,16)}</a></div>
 ${evidence.map(([url,title,body])=>`<a class="item" href="${url}"><strong>${title}</strong><span>${body}</span>${icon(ArrowUpRight,17)}</a>`).join('')}
 <p>MicroMotion is an independent educational project. Illustrations are conceptual. Models require experimental validation. <a href="/about">Methods and limitations</a></p>
</section>
<script type="module" src="/landing.js"></script>`
