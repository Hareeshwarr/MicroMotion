import {ArrowUpRight,ArrowRight,MoveHorizontal,ChevronRight,ArrowLeft,Sun,Moon,Menu,Search,Pause,Play} from 'lucide'
import {glyph as icon} from './workspace.mjs'
import {excerpt} from './field-note.mjs'
import {figure} from './figures.mjs'

export const publicHeader=logo=>`<a class="skip" href="#main-content">Skip to content</a>
<header><div class="bar width">${logo}
<nav id="nav" aria-label="Primary"><a href="/research">Research</a><a href="/investigations">Studies</a><a href="#platform">Lab tools</a><a href="/about">About</a><a class="to-desk" href="/workspace">Workspace ${icon(ArrowUpRight,15)}</a></nav>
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
// Match the first two seconds in each track. The paths share one scale and origin.
const paths=excerpt.map(t=>t.samples)
const extent=Math.max(...paths.flat().map(([,x,y])=>Math.hypot(x,y)))
const traces=paths.map((points,i)=>{
 const scale=118/extent
 const d=points.map(([,x,y])=>[(155+x*scale).toFixed(2),(96-y*scale).toFixed(2)])
 const [x,y]=d.at(-1)
 return `<g opacity="${.44+i*.08}"><path d="M${d.join(' ')}" fill="none" stroke="currentColor" stroke-width="1.3"/><circle cx="${x}" cy="${y}" r="2.4" fill="currentColor"/></g>`
}).join('')
const waves=Array.from({length:11},(_,i)=>`<path transform="translate(0 ${i*7})" d="M-6 54${'q9 -54 18 0t18 0'.repeat(10)}" fill="none" stroke="currentColor" opacity="${.23+i*.075}"/>`).join('')
const capsule=`<svg viewBox="0 0 310 176" aria-hidden="true">
 <g transform="translate(155 88) rotate(-22)" fill="none" stroke="currentColor" stroke-width=".85">
 <path d="M-130 0H130" stroke-dasharray="7 4" opacity=".5"/>
 <rect x="-98" y="-36" width="196" height="72" rx="36"/>
 ${Array.from({length:13},(_,i)=>`<ellipse cx="${-68-i*1.8}" rx="${9-i*.5}" ry="${35*Math.cos(i*.103)}" opacity=".42"/><ellipse cx="${68+i*1.8}" rx="${9-i*.5}" ry="${35*Math.cos(i*.103)}" opacity=".42"/>`).join('')}
 <ellipse cx="-48" rx="10" ry="36"/><ellipse cx="48" rx="10" ry="36"/>
 <path d="M-48 -19H23M-48 19H23"/>
 ${Array.from({length:17},(_,i)=>`<ellipse cx="${-46+i*3.7}" rx="7" ry="19"/>`).join('')}
 <path d="M21 -23H38M21 23H38"/><ellipse cx="21" rx="7" ry="23"/><ellipse cx="38" rx="7" ry="23"/>
 <path d="M-62 -45V-59M62 -45V-59M-62 -53H62M-65 -50l6 -6M59 -50l6 -6" opacity=".6"/>
 </g></svg>`
const work=[
 ['/research/exeter/transit','Capsule locomotion','Model comparison','How does a moving wall change the speed of a capsule?',capsule],
 ['/research#hubNote','Microswimmer trajectories','Measured data','Compare the first two seconds of eight swims through a soft channel.',`<svg viewBox="0 0 310 176" aria-hidden="true">${traces}</svg>`],
 ['/research/experiment?doi=10.21227%2Ftk3a-1g56','Camera sampling','Simulation','Can a camera resolve a 300 Hz drive without mistaking it for slower motion?',`<svg viewBox="0 0 310 176" aria-hidden="true">${waves}</svg>`]
]
export const landing=`<section class="front-stage" aria-label="MicroMotion">
 <div class="front-copy width"><div>
 <h1>Robotics at the<br>microscale</h1>
 <p>Study how miniature robots move through fluids and confined spaces. Compare simulations with bench measurements.</p>
 <div class="front-cta"><a class="btn" href="/workspace">Open workspace ${icon(ArrowUpRight,17)}</a><a href="/research/exeter/analysis#bench">Try a bench test ${icon(ArrowRight,16)}</a></div>
 </div></div>
 <figure aria-label="Motion illustrations" aria-roledescription="carousel">
 <div class="front-plate">
 <canvas id="particles" role="slider" tabindex="0" aria-label="Rotate illustration" aria-valuemin="0" aria-valuemax="360" aria-valuenow="0" aria-valuetext="0 degrees" aria-describedby="turnHelp"></canvas>
 <span class="sr-only" id="turnHelp">Use the left and right arrows to turn the illustration. Home resets the view.</span>

 <div class="front-readout" aria-hidden="true"><span>${icon(MoveHorizontal,15)} <span id="angle">Drag to rotate</span></span></div>
 <button type="button" class="front-dial" id="resetView" aria-label="000° · Reset rotation" title="Reset rotation"><svg aria-hidden="true" width="81" height="12" viewBox="0 0 81 12" stroke="currentColor">
 ${Array.from({length:21},(_,i)=>`<path d="M${i*4+.5} 12V${i%5===0?1:7}"/>`).join('')}<path id="yawTick" d="M.5 0V12" stroke-width="2"/></svg><span id="degrees">000°</span></button>
 </div>
 <figcaption class="width">
 <a class="jump" href="#selected">${icon(ArrowRight,17)} Selected research</a>
 <span class="plate-no" aria-label="Illustration">Fig. <span id="figNumber">01 / 03</span></span>
 <div aria-live="polite" aria-atomic="true">
 <a id="figLink" href="/investigations/swarm"><strong><span>Collective motion</span> ${icon(ArrowUpRight,14)}</strong><span id="figQuestion">Can a swarm adapt to a new disturbance?</span></a></div>
 <div class="front-controls"><button id="motion" aria-label="Pause animation">${icon(Pause,15)}${icon(Play,15)}</button><button id="prevFig" aria-label="Previous illustration">${icon(ArrowLeft,17)}</button><button id="nextFig" aria-label="Next illustration">${icon(ArrowRight,17)}</button></div>
 </figcaption>
 </figure>
</section>
<section id="selected" class="front-evidence width" tabindex="-1">
 <div class="front-heading"><h2>Selected research</h2><a href="/research">All research ${icon(ArrowRight,16)}</a></div>
 <div class="front-studies">${work.map(([url,title,type,question,picture])=>`<a href="${url}"><div class="front-study-art" aria-hidden="true">${picture}</div>
 <span>${type}</span><h3>${title} ${icon(ArrowUpRight,19)}</h3><p>${question}</p></a>`).join('')}</div>
</section>
<section id="platform" class="front-band" tabindex="-1"><div class="width">
 <div class="front-heading"><h2>Lab tools</h2><a href="/tools">Browse all tools ${icon(ArrowRight,16)}</a></div>
 <div class="front-domains">${domains.map(([slug,label,links])=>`<div class="front-domain"><a class="front-door" href="/labs/${slug}"><strong>${label} ${icon(ArrowUpRight,18)}</strong>${figure(slug)}</a>
 <div class="front-fast">${links.map(([tool,path])=>`<a href="/${path}">${tool} ${icon(ChevronRight,15)}</a>`).join('')}</div></div>`).join('')}</div>
</div></section>
<section class="width front-evidence">
 <div class="front-heading"><h2>Sources</h2></div>
 <a class="item" href="/research/library"><strong>Paper library</strong><span>Follow citations and open reproducible examples.</span>${icon(ArrowUpRight,17)}</a>
 <a class="item" href="/research/world"><strong>Research atlas</strong><span>Find laboratories and publications around the world.</span>${icon(ArrowUpRight,17)}</a>
 <p>MicroMotion is an independent educational project. The motion illustrations are conceptual. Swimmer tracks come from <a href="https://doi.org/10.6084/m9.figshare.33424420.v2">Smita Sontakke’s Figshare dataset</a> (CC0). <a href="/about">Methods and limitations</a></p>
</section>
<script type="module" src="/landing.js"></script>`
