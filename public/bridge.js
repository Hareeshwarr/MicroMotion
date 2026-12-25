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
})()