(function bridge(){
 const raf=window.requestAnimationFrame.bind(window),cancel=window.cancelAnimationFrame.bind(window),queue=new Map();let awake=true,serial=0;
 function schedule(i,r){r.handle=raf(t=>{if(!awake){r.handle=null;return}queue.delete(i);r.f(t)})}
 window.requestAnimationFrame=f=>{let i=++serial,r={f};queue.set(i,r);if(awake)schedule(i,r);return i};
 window.cancelAnimationFrame=i=>{let r=queue.get(i);if(r){if(r.handle)cancel(r.handle);queue.delete(i)}};
 function visible(el){return !!el.getClientRects().length}
 function collect(){
 const settings={};
 for(let e of document.querySelectorAll('input,select,textarea'))if(visible(e)&&e.type!=='file'&&e.type!=='password'){
 let key=e.id||e.name||e.getAttribute('aria-label');if(key)settings[key]=e.type==='checkbox'?e.checked:e.value.slice(0,250)}
 for(let b of document.querySelectorAll('button.active,button.on,button[aria-pressed="true"]'))if(visible(b))settings[b.innerText.slice(0,65)]=true;
 let results=[...document.querySelectorAll('#source,#stats,#summary,#notice,#note,#table,#totals,#mapStats,#inspect,#ratio,#result,#scoreboard,#readings,#aCount,#bCount,#conclusion,#sample,#count,#scope,.stats,.kpis,.metrics,.notice,output')].filter(visible).map(e=>e.innerText.trim()).filter(Boolean);
 return {settings,results:results.length?[...new Set(results)].join('\n').slice(0,4000):document.body.innerText.slice(0,2400),source:document.getElementById('source')?.innerText?.slice(0,140)}
 }
 window.addEventListener('message',e=>{
 if(e.source!==parent||!e.data||e.data.studio!==1)return;
 const {action,value}=e.data;
 if(action==='active'){awake=value;if(awake)for(let [i,r] of queue)if(!r.handle)schedule(i,r);return}
 if(action==='read'){try{const s=typeof window.snapshot==='function'?window.snapshot():collect();parent.postMessage({kind:'record',value:JSON.parse(JSON.stringify(s))},'*')}catch{parent.postMessage({kind:'record',value:collect()},'*')}}
 if(action==='restore'&&typeof window.restore==='function')window.restore(value)
 })
})();(()=>{
 const standalone=parent===window
 const style=document.createElement('style')
 style.textContent='html[data-theme=dark] body.legacy-light{background:#0f1c2c;color:#e2efff}html[data-theme=dark] .legacy-light :is(.card,.panel,details,.block,.pane,.wrap,section.box){background-color:#142336;border-color:#34475a;color:#e3effb}html[data-theme=dark] .legacy-light :is(p,small,.hint,.muted,.sub,.note,.legend,.cap,.tag,.desc,th){color:#aac5dc}html[data-theme=dark] .legacy-light :is(th,.note,.tag){background-color:#1d3045}html[data-theme=dark] .legacy-light :is(input:not([type=range]),textarea,select,button:not(.primary,.on,.sel,.active)){background-color:#21364d;color:#eaf2ff;border-color:#405571}html[data-theme=dark] .legacy-light a{color:#62e3cd}'
 document.head.append(style)
 if(!document.querySelector('#inspector')&&!['Atlas','Stiffness','Actuator','Runbook','Logger','Lab3D'].some(t=>location.pathname.endsWith('/'+t+'.html'))){
  const prior=getComputedStyle(document.body||document.documentElement).backgroundColor.match(/\d+/g)
  if(document.body&&prior&&+prior[0]>196&&!document.querySelector('[data-own-theme]'))document.body.classList.add('legacy-light')
 }
 addEventListener('message',e=>{if(e.source===parent&&e.data?.studio===1&&e.data.action==='theme')document.documentElement.dataset.theme=e.data.value==='light'?'light':'dark'})
 if(!standalone)addEventListener('keydown',e=>{
 if((e.metaKey||e.ctrlKey)&&e.key==='k'){e.preventDefault();parent.postMessage({kind:'palette'},'*')}
 if(!e.repeat&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&!/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)&&e.key.toLowerCase()==='f')parent.postMessage({kind:'pressF'},'*')
 })
})()
