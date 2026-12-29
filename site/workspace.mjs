import {PanelLeft,LayoutDashboard,Box,Boxes,FlaskConical,BookOpen,ScanLine,Folder,Orbit,LibraryBig,NotebookPen,FileText,Search,Menu,Sun,Moon,Cloud,Plus,ChevronRight,ArrowUpRight,ArrowLeft,ArrowRight,Move3d,ClipboardList,Layers3,Activity,Globe2,Network,ScanSearch,SlidersHorizontal,Maximize2,Minimize2,Rotate3d,Focus} from 'lucide'
export const glyph=(ic,size=18)=>`<svg width="${size}" height="${size}" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" fill="none" aria-hidden="true">${ic[2].map(([tag,p])=>'<'+tag+' '+Object.entries(p).map(([k,v])=>k+'="'+v+'"').join(' ')+'/>').join('')}</svg>`
export const ui={ArrowUpRight,ArrowLeft,ArrowRight,Move3d,ClipboardList,Folder,Layers3,Activity,Globe2,Network,ScanSearch,Search,ChevronRight,SlidersHorizontal,Maximize2,Minimize2,Rotate3d,Focus,Box}
const portable=process.env.MM_HOST==='portable'
const links=[
 ['/workspace',LayoutDashboard,'Overview'],
 ['/robots/explorer',Box,'Robot studio'],
 ['/robots',Boxes,'Robot library'],
 ['/tools',FlaskConical,'Lab tools'],
 ['/investigations',NotebookPen,'Studies'],
 ['Research'],
 ['/research',Orbit,'Research hub'],
 ['/research/exeter',ScanLine,'Exeter lab'],
 ['/papers',FileText,'Papers'],
 ['/research/sources',LibraryBig,'Sources'],
 ['Personal'],
 ['/my-lab',Folder,'My lab'],
 ...(portable?[['/sync',Cloud,'Project sync']]:[]),
 ['/guides',BookOpen,'Guides']
]
export const hasDesk=p=>['/workspace','/research','/robots/explorer','/robots','/my-lab','/sync','/guides','/tools','/tools/all','/investigations'].includes(p)
export function desk(p,logo){
 const path=p==='/tools/all'?'/tools':p
 const label=links.find(([url])=>url===path)[2]
 return `<a class="skip" href="#main-content">Skip to content</a><header class="desk-top">
 <div class="desk-brand">${logo}</div>
 <button id="menu" aria-label="Navigation" aria-controls="nav" aria-expanded="false">${glyph(Menu,21)}</button>
 <nav id="nav" aria-label="Primary">${links.map(([href,ic,title])=>ic?`<a href="${href}" title="${title}" aria-label="${title}" ${href===path?'aria-current="page"':''}>${glyph(ic)}<span>${title}</span></a>`:`<small>${href}</small>`).join('')}</nav>
 <button type="button" id="foldDesk" aria-label="Toggle sidebar" aria-controls="nav">${glyph(PanelLeft,19)}</button>
 <div class="desk-path">Workspace ${glyph(ChevronRight,14)}<strong>${label}</strong></div>
 <div class="utilities"><button id="search" aria-label="Search MicroMotion" aria-haspopup="dialog" aria-controls="palette" aria-keyshortcuts="Meta+K Control+K">${glyph(Search,17)}<span>Search</span><kbd>⌘ K</kbd></button>
 <button id="theme" title="Change theme" aria-label="Change theme">${glyph(Sun,19)}${glyph(Moon,19)}</button>
 <a class="desk-create" href="/projects?new=1" aria-label="New project">${glyph(Plus,17)}<span>New project</span></a></div></header>`
}
