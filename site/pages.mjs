import library from './library.mjs'
import hub from './hub.mjs'
import {desk,hasDesk} from './workspace.mjs'
import syncPage from './sync.mjs'
import studyRecord from './study.mjs'
import shelf from './designs.mjs'
import inverse from './inverse.mjs'
import explorer from './explorer.mjs'
import {evidence,audit,sampling,pair,signals} from './witness.mjs'
import {caseStudy,video,scale,uncertainty,sync,review,drift,stress,events} from './optics.mjs'
import {capture,signal,repeats} from './acquisition.mjs'
import experiment from './experiment.mjs'
import graphPage from './graph.mjs'
import world from './world.mjs'
import roadmap from './roadmap.mjs'
import {protocols} from '../src/investigations.js'
import {pathways,protocol,sources} from './field.mjs'
import effects from './effects.mjs'
import attribution from './attribution.mjs'
import trajectories from './trajectories.mjs'
import {station,stations} from './atlas-lab.mjs'
import exeter from './exeter.mjs'
import capsuleStudy from './capsule.mjs'
import {validation,routes as validations} from './validation.mjs'
import {bench} from './bench-study.mjs'
import {compute} from './compute.mjs'
import {robots} from '../src/library.js'
import {labs,guides,personal,research} from './directory.mjs'
import {landing,publicHeader} from './landing.mjs'
import home from './home.mjs'
import {figure} from './figures.mjs'
import {ArrowUpRight,ArrowRight,ArrowLeft,Search,ChevronRight,Sun,Moon,Menu,Folder,Box,X,Download,Grid2x2,List} from 'lucide'
const icon=(ic,size=18)=>`<svg width="${size}" height="${size}" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" fill="none" aria-hidden="true">${ic[2].map(([tag,p])=>'<'+tag+' '+Object.entries(p).map(([k,v])=>k+'="'+v+'"').join(' ')+'/>').join('')}</svg>`
const origin='https://micromotion-lab-studio.hareeshwarr.chatgpt.site'
const nav=[['robots','Robots'],['tools','Lab tools'],['research','Research'],['investigations','Studies'],['guides','Guides']]
const group=p=>/^\/(validation|bench|bench-study|compute|labs|optics)(?:\/|$)/.test(p)?'tools':p.split('/')[1]
const links=p=>`<a href="/workspace" class="workspace-link" aria-label="Workspace" title="Workspace">${icon(Grid2x2,17)}<span>Workspace</span></a>`+nav.map(([path,t])=>`<a href="/${path}" ${path==="investigations"?"data-inquiry":""} ${path===group(p)?'aria-current="page"':''}>${t}</a>`).join('')
const logo=`<a class="wordmark" href="/"><img width="31" height="31" alt="" src="/brand.svg">MicroMotion</a>`
const myLab=`<a class="mine" aria-label="My lab" href="/my-lab">${icon(Folder,16)}<span>My lab</span></a>`
const header=p=>`<a class="skip" href="#main-content">Skip to content</a><header><div class="width bar">${logo}<nav id="nav" aria-label="Primary">${links(p)}</nav>
<div class="utilities"><button id="search" aria-label="Search MicroMotion" aria-haspopup="dialog" aria-controls="palette" aria-keyshortcuts="Meta+K Control+K">${icon(Search)}<span>Search</span><kbd>⌘ K</kbd></button><button id="theme" title="Change theme" aria-label="Change theme">${icon(Sun,19)}${icon(Moon,19)}</button>${myLab}<button id="menu" aria-label="Navigation" aria-controls="nav" aria-expanded="false">${icon(Menu,20)}</button></div></div></header>`
const footer=`<footer class="width"><span>MicroMotion &nbsp; / &nbsp; Robotics Lab</span><a href="/about">About & methods</a><a href="/my-lab#offline">Offline access</a><a href="/tools/Workbench?view=tour">Guided tour ${icon(ArrowUpRight,14)}</a></footer>
<dialog id="palette" aria-label="Search MicroMotion"><div class="bar">${icon(Search)}<input id="term" placeholder="Try “measure a video” or “plan a trial”" aria-label="Search" aria-controls="results"><button id="close" aria-label="Close search">${icon(X)}</button></div><span class="sr-only" id="result-count" role="status"></span><nav id="results" aria-label="Search results"></nav></dialog>`
const rows=(data)=>data.map(([path,name,desc])=>`<a class="item" href="/${path}"><strong>${name}</strong><span>${desc}</span>${icon(ChevronRight,16)}</a>`).join('')
const list=(title,data)=>`<section class="block"><h2>${title}</h2><div class="list">${rows(data)}</div></section>`
const intro=(name,action='')=>`<div class="intro"><h1>${name}</h1>${action}</div>`
const back=(p,t)=>`<a class="back" href="/${p}">${icon(ArrowLeft,15)} ${t}</a>`
const cta=(path,label,ic=ArrowRight)=>`<a class="btn" href="/${path}">${label}${icon(ic,16)}</a>`
const tools=()=>`<div class="cards">${labs.map(([id,title,desc])=>`<a href="/labs/${id}">${figure(id)}<div><strong>${title}</strong>${icon(ArrowUpRight)}<span>${desc}</span></div></a>`).join('')}</div>`
const tour=guides.map(([slug,name,cat,desc])=>['guides/'+slug,name,desc])
const documents={}
function add(p,title,content,description=title+' in the MicroMotion lab for small-scale robot design, simulation and prototype testing.'){
 const name=title+' · MicroMotion'
 documents[p]=`<!doctype html><html lang="en" data-theme="dark"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${name}</title><meta name="description" content="${description}"><meta property="og:title" content="${name}"><meta property="og:description" content="${description}"><meta property="og:url" content="${origin+p}"><link rel="canonical" href="${origin+p}"><link rel="icon" href="/brand.svg"><link rel="manifest" href="/manifest.webmanifest"><link rel="preload" href="/inter-core.woff2" as="font" type="font/woff2" crossorigin><link rel="stylesheet" href="/site.css"><link rel="stylesheet" href="/identity.css">${["/compute","/bench-study"].includes(p)?'<link rel="stylesheet" href="/batch.css">':""}${p.startsWith('/validation')?'<link rel="stylesheet" href="/validation.css">':''}<link rel="stylesheet" href="/field.css">${hasDesk(p)?'<link rel="stylesheet" href="/desk.css">':''}${p==='/'?'<link rel="stylesheet" href="/landing.css">':''}<script type="module" src="/plan-nav.js"></script><script src="/appearance.js"></script><script src="/site.js" defer></script></head><body${p==='/'?' class="landing"':hasDesk(p)?' class="desk"':''}>${p==='/'?publicHeader(logo):hasDesk(p)?desk(p,logo):header(p)}<main class="width" id="main-content" tabindex="-1">${content}</main>${footer}</body></html>`
}
add('/','Small-scale robotics lab',landing,'Design micro- and nanorobots, simulate motion and compare predictions with real measurements.')
add('/workspace','Workspace',home,'Explore small robots, plan experiments and compare simulated motion with measurements.')
const filter=ph=>`<label class="filter">${icon(Search,16)}<input type="search" placeholder="${ph}" aria-label="${ph}" id="filter"></label>`
const empty='<p id="empty" role="status" hidden>No matches. Try a different search.</p>'
add('/robots/designs','Saved designs',shelf)
add('/robots/inverse','Inverse design',inverse)
add('/robots/explorer','Robot studio',explorer)
add('/robots','Robot library',intro('Robot library',cta('robots/explorer','Explore in 3D'))+back('components','Component tests')+`<div class="toolbar">${filter('Find a robot')}<select aria-label="Robot scale" id="scale"><option value="">All scales</option><option>Nano</option><option>Micro</option><option>Milli</option></select><button id="grid" aria-label="Grid layout">${icon(Grid2x2)}</button><button id="list" aria-label="List layout">${icon(List)}</button></div>
<section class="models">${robots.map(r=>`<a class="model" data-scale="${r.scale}" href="/robots/${r.id}"><img loading="lazy" src="/models/${r.id}.webp" width="400" height="220" alt=""><div><strong>${r.name}</strong><span>${r.drive}</span></div><small>${r.size}</small></a>`).join('')}</section>`+empty)
const directory=labs.map(([,n,,d])=>list(n,d)).join('')+list('Research',research.flatMap(x=>x[1]).filter(([path])=>!labs.some(l=>l[3].some(([p])=>p===path))))+list('My lab',personal)
const shortcuts=['validation','builder','compute','tools/Tracker','tools/Design','tools/Logger','tools/Workbench'].map(p=>labs.flatMap(x=>x[3]).find(r=>r[0]===p))
const savedTools='<section class="block" id="savedTools" hidden><h2>Favourites</h2><div class="list"></div></section><section class="block" id="recentTools" hidden><h2>Recently opened</h2><div class="list"></div></section>'
const tasks=[['tools/Design','Plan a trial','Choose factors and export a randomised run sheet.'],['tools/Tracker','Measure a video','Calibrate a recording and extract marker positions.'],['research/exeter/transit','Compare four runs','Separate capsule drive and wall motion.'],['optics/signals','Check a frozen signal','Use a second measurement to distinguish a stop from a fault.']]
add('/tools','Lab tools',intro('Lab tools',cta('tools/all','All tools'))+'<nav class="tool-links" aria-label="Workspaces">'+labs.map(([id,title])=>'<a href="/labs/'+id+'">'+title+'</a>').join('')+'</nav>'+savedTools+list('Start a task',tasks)+list('Quick access',shortcuts.filter(t=>!tasks.some(a=>a[0]===t[0]))))
const groups=[...labs.map(l=>l[1]),'Research','My lab']
const toolLinks='<nav aria-label="Jump to category" class="tool-links">'+groups.map((title,i)=>'<a href="#group-'+i+'">'+title+'</a>').join('')+'</nav>'
let groupId=0
add('/tools/all','All tools',back('tools','Lab tools')+intro('All tools',filter('Find a tool or describe a task'))+toolLinks+'<div id="directory">'+directory.replaceAll('<section class="block">',()=>'<section class="block" id="group-'+(groupId++)+'">')+'</div>'+empty+'<div role="status" id="pinStatus" class="sr-only"></div>')
for(const [slug,name,,data] of labs)add('/labs/'+slug,name,back('tools','Lab tools')+intro(name,cta(data[0][0],'Open '+data[0][1].toLowerCase()))+`<div class="list">${rows(data)}</div>`)
for(const [path,title,description,n] of validations)add(path,title+' · Validation lab',validation(n),description)
add('/optics','Optical study',caseStudy)
add('/optics/signals','Second measurement',signals())
add('/optics/evidence','Paired measurement report',evidence())
add('/optics/audit','Review quiet intervals',audit())
add('/optics/sampling','Sampling blind spots',sampling())
add('/optics/pair','Align two recordings',pair())
add('/optics/video','Optical tracking',video())
add('/optics/events','Event timeline',events())
add('/optics/stress','Reference stress test',stress())
add('/optics/drift','Camera motion',drift())
add('/optics/review','Project review',review())
add('/optics/sync','Twin synchronisation',sync())
add('/optics/uncertainty','Measurement uncertainty',uncertainty())
add('/optics/scale','Scale calibration',scale())
add('/bench/capture','Camera timing',capture())
add('/bench/signal','Signal audit',signal())
add('/bench/repeats','Repeatability review',repeats())
add('/bench-study','Bench comparison',bench,'Compare paired readings from two designs against the predicted yield and extract capsule amplitude from calibrated position traces.')
add('/compute','Batch design',compute,'Search robot designs in a browser worker or Google Colab, then compare performance on held-out simulated trials.')
add('/investigations','Investigations',pathways)
for(const p of protocols)add('/investigations/'+p[0],p[1]+' study',protocol(p),p[3])
add('/research/world','Global observatory',world)
add('/research/graph','Research graph',graphPage)
add('/research/experiment','Paper to experiment',experiment)
add('/research/plan','Research plan',roadmap)
add('/research/sources','Source library',sources)
add('/research/sensitivity','Global sensitivity',effects)
add('/research/trajectories','Trajectory analysis',trajectories)
add('/research/exeter/attribution','Wall attribution',attribution)
add('/research/capsule','Capsule progression study',capsuleStudy)
stations.forEach(([slug,n,title],i)=>add('/research/exeter'+slug,title,station(i)))
add('/research/exeter/analysis','Advanced capsule analysis',exeter)
add('/research/library','Paper library',library)
add('/research','Research',hub)
add('/guides','Guides',intro('Guides',cta('investigations','Guided studies'))+`<div class="guides">${guides.map(([slug,name,cat,desc])=>`<a href="/guides/${slug}"><small>${cat}</small><h2>${name}</h2><p>${desc}</p>${icon(ArrowUpRight,22)}</a>`).join('')}</div>`)
for(const [slug,name,cat,desc,steps] of guides)add('/guides/'+slug,name,back('guides','Guides')+`<article class="reading"><small>${cat}</small><h1>${name}</h1><p>${desc}</p>${steps.map(([title,text,href,label],i)=>`<section><small>0${i+1}</small><div><h2>${title}</h2><p>${text}</p><a class="outline" href="/${href}">${label}${icon(ArrowUpRight,16)}</a></div></section>`).join('')}</article>`,desc)
add('/study','Study record',studyRecord)
const localPreview=process.env.MM_HOST==='portable'
if(localPreview)add('/sync','Project sync',syncPage)
add('/my-lab','My lab',intro('My lab',localPreview?cta('sync','Project sync'):'<a class="outline" id="account" hidden target="_top"></a>')+`${localPreview?'<p>Records stay in this browser until you choose to transfer a project. Your original lab is unchanged.</p>':''}<section id="recent" class="block" hidden><div class="sectionTitle"><h2>Recently opened</h2><button id="clear">Clear history</button></div><div class="list"></div></section>`+list('Saved work',[['study','Study record','Reopen frozen plans and export your notes with a capsule comparison.'],['investigations','Studies','Resume a protocol and export your observations.'],...personal,['compute','Batch design','Reopen recent searches on this device or audit a Colab result.']])+`<section class="block" id="offline"><h2>Offline access</h2><p>Save the public lab, models and practice data on this device. ${localPreview?'Live search requires a connection.':'Live search and account services require a connection.'}</p><button id="install" class="btn">${icon(Download,16)}Download offline lab</button><p role="status" id="message"></p></section><section class="block"><h2>Display</h2><a class="outline" href="/layout-check.html?view=signals">Check workspace layouts</a></section>`)
add('/about','About MicroMotion',`<article class="reading"><h1>About MicroMotion</h1><p>A browser-based lab for designing small robots and testing how they move. Built with AI assistance for learning and prototype development.</p>
<h2>What the results mean</h2><p>The illustrations show conceptual assemblies. The numerical tools use simplified models with different assumptions. Check each model’s units and limits before comparing runs. The lab has no clinical or hardware validation.</p>
<h2>Evidence</h2><p>The trajectory tools include measurements of artificial microswimmers from Smita Sontakke’s CC0 dataset. They can test a tracking pipeline. Capsule contact, controller trials and stiffness exercises use simulated data unless you provide measurements.</p>
<h2>Storage</h2><p>Guest records are stored in this browser. Export important work before clearing site data. Recently opened tools are listed by name on this device without their settings or files.</p>${cta('research','Explore the studies')}</article>`)
export const searchIndex=[['','MicroMotion home','Platform and research highlights.'],['research/library','Paper library','Follow topics, find papers and datasets, and open a comparison.'],['workspace','Workspace overview','Recent projects and featured investigations.'],...nav,...(localPreview?[['sync','Project sync','Transfer, sign in and sync research projects.']]:[]),['study','Study record','Reopen a frozen plan and report your comparison.'],['robots/designs','Saved designs','Compare revisions and import robot designs.'],['robots/inverse','Inverse design','Find components for a target response with Bayesian optimisation.'],['robots/explorer','Robot studio','Robot explorer. Inspect 3D assemblies, isolate components and launch a simulation.'],...validations.slice(1).map(([path,name,d])=>[path.slice(1),name,d]),['tools/all','All tools'],...protocols.map(([id,n,,q])=>['investigations/'+id,n,q]),['my-lab','My lab'],['about','About & methods'],...labs.flatMap(([slug,name,,tools])=>[['labs/'+slug,name],...tools]),...research.flatMap(r=>r[1]).filter(([path])=>!labs.some(l=>l[3].some(([p])=>p===path))),...personal,...tour,...robots.map(r=>['robots/'+r.id,r.name,r.drive])].map(([p,n,d])=>['/'+p,n,d||''])
// Embed the front-page routes in the studio HTML so routing and search work before any fetch.
const studioPages=searchIndex.filter(([path])=>Object.hasOwn(documents,path))
export const studioNav=logo+'<nav id="studioLinks" aria-label="Primary">'+links('')+'</nav>'+myLab+
 '<script type="application/json" id="studioPages">'+JSON.stringify(studioPages).replaceAll('<','\\u003c')+'</script>'
export default documents
