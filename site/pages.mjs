import {validation,routes as validations} from './validation.mjs'
import {bench} from './bench-study.mjs'
import {compute} from './compute.mjs'
import {robots} from '../src/library.js'
import {labs,guides,personal,research} from './directory.mjs'
import {figure} from './figures.mjs'
import {ArrowUpRight,ArrowRight,ArrowLeft,Search,ChevronRight,Sun,Moon,Menu,Folder,Box,X,Download,Grid2x2,List} from 'lucide'
const icon=(ic,size=18)=>`<svg width="${size}" height="${size}" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" fill="none" aria-hidden="true">${ic[2].map(([tag,p])=>'<'+tag+' '+Object.entries(p).map(([k,v])=>k+'="'+v+'"').join(' ')+'/>').join('')}</svg>`
const origin='https://micromotion-lab-studio.hareeshwarr.chatgpt.site'
const nav=[['robots','Robots'],['tools','Lab tools'],['research','Research'],['guides','Guides']]
const group=p=>p.startsWith('/validation')||p==='/bench-study'||p==='/compute'||p.startsWith('/labs/')?'tools':p.split('/')[1]
const links=p=>nav.map(([path,t])=>`<a href="/${path}" ${path===group(p)?'aria-current="page"':''}>${t}</a>`).join('')
const logo=`<a class="wordmark" href="/"><img width="31" height="31" alt="" src="/brand.svg">MicroMotion</a>`
const myLab=`<a class="mine" href="/my-lab">${icon(Folder,16)}My lab</a>`
export const studioNav=logo+'<nav id="studioLinks">'+links('')+'</nav>'+myLab
const header=p=>`<header><div class="width bar">${logo}<nav id="nav">${links(p)}</nav>
<div class="utilities"><button id="search" aria-label="Search MicroMotion">${icon(Search)}<kbd>⌘ K</kbd></button><button id="theme" title="Change theme" aria-label="Change theme">${icon(Sun,19)}${icon(Moon,19)}</button>${myLab}<button id="menu" aria-label="Navigation" aria-controls="nav" aria-expanded="false">${icon(Menu,20)}</button></div></div></header>`
const footer=`<footer class="width"><span>MicroMotion &nbsp; / &nbsp; Robotics Lab</span><a href="/about">About & methods</a><a href="/my-lab#offline">Offline access</a><a href="/tools/Workbench?view=tour">Guided tour ${icon(ArrowUpRight,14)}</a></footer>
<dialog id="palette"><div class="bar">${icon(Search)}<input id="term" placeholder="Find robots, tools or guides" aria-label="Search"><button id="close" aria-label="Close search">${icon(X)}</button></div><nav id="results"></nav></dialog>`
const rows=(data)=>data.map(([path,name,desc])=>`<a class="item" href="/${path}"><strong>${name}</strong><span>${desc}</span>${icon(ChevronRight,16)}</a>`).join('')
const list=(title,data)=>`<section class="block"><h2>${title}</h2><div class="list">${rows(data)}</div></section>`
const intro=(name,action='')=>`<div class="intro"><h1>${name}</h1>${action}</div>`
const back=(p,t)=>`<a class="back" href="/${p}">${icon(ArrowLeft,15)} ${t}</a>`
const cta=(path,label,ic=ArrowRight)=>`<a class="btn" href="/${path}">${label}${icon(ic,16)}</a>`
const tools=()=>`<div class="cards">${labs.map(([id,title,desc])=>`<a href="/labs/${id}">${figure(id)}<div><strong>${title}</strong>${icon(ArrowUpRight)}<span>${desc}</span></div></a>`).join('')}</div>`
const tour=guides.map(([slug,name,cat,desc])=>['guides/'+slug,name,desc])
const featured=[['capsule','Vibro-impact <br>capsule','Explore how a vibrating mass drives a miniature capsule through repeated impacts.'],['helix','Helical <br>swimmer','Find the frequency where a magnetic helix falls out of sync with its rotating field.'],['gripper','Microgripper','Adjust flexure geometry and measure the effect on jaw travel.']]
const spotlight=`<section class="spot" aria-label="Featured robots" aria-roledescription="carousel"><div aria-live="polite">${featured.map(([id,title,desc],index)=>{
 const r=robots.find(x=>x.id===id)
 return `<article ${index?'hidden':''}><div class="copy"><a class="label" href="/robots">Robot library ${icon(ChevronRight,13)} ${r.scale}scale</a>
 <h1>${title}</h1><p>${desc}</p><div class="actions"><a class="btn" href="/builder?robot=${id}">${icon(Box,17)} Open in builder</a><a class="outline" href="/robots/${id}">View model${icon(ArrowUpRight,16)}</a></div></div>
 <div class="stage"><i></i><i></i><i></i><i></i><img ${index?'loading="lazy"':'fetchpriority="high"'} src="/models/${id}.webp" alt="${r.name} illustration" width="1400" height="820"><span class="scale">${r.size}</span></div></article>`
}).join('')}</div>
<div class="pager"><button aria-label="Previous robot">${icon(ArrowLeft,17)}</button><span><b>01</b> / 03</span><button aria-label="Next robot">${icon(ArrowRight,17)}</button></div></section>`
const documents={}
function add(p,title,content,description=title+' in the MicroMotion lab for small-scale robot design, simulation and prototype testing.'){
 const name=title+' · MicroMotion'
 documents[p]=`<!doctype html><html lang="en" data-theme="dark"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${name}</title><meta name="description" content="${description}"><meta property="og:title" content="${name}"><meta property="og:description" content="${description}"><meta property="og:url" content="${origin+p}"><link rel="canonical" href="${origin+p}"><link rel="icon" href="/brand.svg"><link rel="manifest" href="/manifest.webmanifest"><link rel="preload" href="/inter.woff2" as="font" type="font/woff2" crossorigin><link rel="stylesheet" href="/site.css">${["/compute","/bench-study"].includes(p)?'<link rel="stylesheet" href="/batch.css">':""}${p.startsWith('/validation')?'<link rel="stylesheet" href="/validation.css">':''}<script src="/appearance.js"></script><script src="/site.js" defer></script></head><body>${header(p)}<main class="width">${content}</main>${footer}</body></html>`
}
add('/','Robotics Lab',spotlight+`<div class="sectionTitle"><h2>Lab workspaces</h2><a href="/validation">Validation lab ${icon(ArrowRight,16)}</a></div>`+tools()+list('Practical guides',tour))
const filter=ph=>`<label class="filter">${icon(Search,16)}<input type="search" placeholder="${ph}" aria-label="${ph}" id="filter"></label>`
const empty='<p id="empty" hidden>No matches. Try a different search.</p>'
add('/robots','Robot library',intro('Robot library',cta('components','Component tests'))+`<div class="toolbar">${filter('Find a robot')}<select aria-label="Robot scale" id="scale"><option value="">All scales</option><option>Nano</option><option>Micro</option><option>Milli</option></select><button id="grid" aria-label="Grid layout">${icon(Grid2x2)}</button><button id="list" aria-label="List layout">${icon(List)}</button></div>
<section class="models">${robots.map(r=>`<a class="model" data-scale="${r.scale}" href="/robots/${r.id}"><img loading="lazy" src="/models/${r.id}.webp" width="400" height="220" alt=""><div><strong>${r.name}</strong><span>${r.drive}</span></div><small>${r.size}</small></a>`).join('')}</section>`+empty)
const directory=labs.map(([,n,,d])=>list(n,d)).join('')+list('Research',research.flatMap(x=>x[1]))+list('My lab',personal)
const shortcuts=['validation','builder','compute','tools/Tracker','tools/Design','tools/Logger','tools/Workbench'].map(p=>labs.flatMap(x=>x[3]).find(r=>r[0]===p))
add('/tools','Lab tools',intro('Lab tools',cta('tools/all','All tools'))+tools()+list('Quick access',shortcuts))
add('/tools/all','All tools',back('tools','Lab tools')+intro('All tools',filter('Filter tools'))+directory+empty)
for(const [slug,name,,data] of labs)add('/labs/'+slug,name,back('tools','Lab tools')+intro(name,cta(data[0][0],'Open '+data[0][1].toLowerCase()))+`<div class="list">${rows(data)}</div>`)
for(const [path,title,description,n] of validations)add(path,title+' · Validation lab',validation(n),description)
add('/bench-study','Bench comparison',bench,'Compare paired readings from two designs against the predicted yield and extract capsule amplitude from calibrated position traces.')
add('/compute','Batch design',compute,'Search robot designs in a browser worker or Google Colab, then compare performance on held-out simulated trials.')
add('/research','Research',intro('Research',cta('papers','Search papers',Search))+research.map(([name,data])=>list(name,data)).join(''))
add('/guides','Guides',intro('Guides',cta('tools/Workbench?view=tour','Guided tour'))+`<div class="guides">${guides.map(([slug,name,cat,desc])=>`<a href="/guides/${slug}"><small>${cat}</small><h2>${name}</h2><p>${desc}</p>${icon(ArrowUpRight,22)}</a>`).join('')}</div>`)
for(const [slug,name,cat,desc,steps] of guides)add('/guides/'+slug,name,back('guides','Guides')+`<article class="reading"><small>${cat}</small><h1>${name}</h1><p>${desc}</p>${steps.map(([title,text,href,label],i)=>`<section><small>0${i+1}</small><div><h2>${title}</h2><p>${text}</p><a class="outline" href="/${href}">${label}${icon(ArrowUpRight,16)}</a></div></section>`).join('')}</article>`,desc)
add('/my-lab','My lab',intro('My lab','<a class="outline" id="account" hidden target="_top"></a>')+`<section id="recent" class="block" hidden><div class="sectionTitle"><h2>Recently opened</h2><button id="clear">Clear history</button></div><div class="list"></div></section>`+list('Saved work',[...personal,['compute','Batch design','Reopen recent searches on this device or audit a Colab result.']])+`<section class="block" id="offline"><h2>Offline access</h2><p>Save the public lab, models and practice data on this device. Live search and account services require a connection.</p><button id="install" class="btn">${icon(Download,16)}Download offline lab</button><p role="status" id="message"></p></section>`)
add('/about','About MicroMotion',`<article class="reading"><h1>About MicroMotion</h1><p>A browser-based lab for designing small robots and testing how they move. Built with AI assistance for learning and prototype development.</p>
<h2>What the results mean</h2><p>The illustrations show conceptual assemblies. The numerical tools use simplified models with different assumptions. Check each model’s units and limits before comparing runs. The lab has no clinical or hardware validation.</p>
<h2>Evidence</h2><p>The trajectory tools include measurements of artificial microswimmers from Smita Sontakke’s CC0 dataset. They can test a tracking pipeline. Capsule contact, controller trials and stiffness exercises use simulated data unless you provide measurements.</p>
<h2>Storage</h2><p>Guest records are stored in this browser. Export important work before clearing site data. Recently opened tools are listed by name on this device without their settings or files.</p>${cta('research','Explore the studies')}</article>`)
export const searchIndex=[...nav,...validations.slice(1).map(([path,name,d])=>[path.slice(1),name,d]),['tools/all','All tools'],['my-lab','My lab'],['about','About & methods'],...labs.flatMap(([slug,name,,tools])=>[['labs/'+slug,name],...tools]),...research.flatMap(r=>r[1]),...personal,...tour,...robots.map(r=>['robots/'+r.id,r.name,r.drive])].map(([p,n,d])=>['/'+p,n,d||''])
export default documents
