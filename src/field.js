import {protocols,key,read,stepAt} from './investigations.js'
import catalog from './research-catalog.json' with {type:'json'}
const $=id=>document.getElementById(id),all=q=>[...document.querySelectorAll(q)]
function download(name,body){
 const a=document.createElement('a');a.download=name+'.md';a.href=URL.createObjectURL(new Blob([body],{type:'text/markdown'}));a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)
}
if($('protocol')){
 const plan=protocols.find(p=>p[0]===$('protocol').dataset.plan),[id,name,,q,steps]=plan
 const record=read()[id]||{}
 function status(){
 const j=stepAt(plan,record),n=steps.filter((_,i)=>record[i]?.done).length
 $('completion').textContent=n+' of '+steps.length+' completed';$('progressPlan').value=n
 $('continuePlan').hidden=j===-1
 if(j!==-1){$('continuePlan').href=steps[j][0];$('continuePlan').textContent='Open step '+(j+1)+' →';$('continuePlan').dataset.step=j}
 }
 function update(){
 record.time=Date.now()
 try{localStorage.setItem(key,JSON.stringify({...read(),[id]:record}));$('planStatus').textContent='Saved locally'}catch{$('planStatus').textContent='Storage unavailable. Export to keep your notes.'}
 status()
 }
 window.addEventListener('pageshow',e=>{if(e.persisted&&read()[id]?.time!==record.time)location.reload()})
 all('.fl-step').forEach((row,j)=>{
 const box=row.querySelector('input'),area=row.querySelector('textarea')
 box.checked=!!record[j]?.done;area.value=record[j]?.note||''
 if(record[j]?.result){
 const evidence=document.createElement('p');evidence.textContent=record[j].result;area.parentElement.before(evidence)
 const clear=document.createElement('button');clear.className='outline';clear.textContent='Remove result'
 clear.onclick=()=>{delete record[j].result;update();clear.remove();evidence.remove()};evidence.after(clear)
 }
 area.oninput=box.onchange=()=>{record[j]={...record[j],note:area.value,done:box.checked};update()}
 })
 status()
 all('#continuePlan,.fl-open').forEach(a=>a.onclick=()=>{
 try{sessionStorage.setItem('active-inquiry',JSON.stringify([id,+a.dataset.step]))}catch{}
 update()
 })
 $('exportPlan').onclick=()=>download(id,['# '+name,q,...steps.map(([href,t],i)=>'## '+(i+1)+'. '+t+'\n\n'+location.origin+href+'\n\n'+(record[i]?.done?'Completed':'Pending')+'\n\n'+(record[i]?.result||'')+'\n\n'+(record[i]?.note||''))].join('\n\n'))
}
if($('references')){
 let saved=new Set()
 try{saved=new Set(JSON.parse(localStorage.getItem('mm-source-urls')||'[]'))}catch{}
 const search=$('sourceSearch'),kind=$('sourceKind'),area=$('sourceArea')
 const type=r=>r.url.includes('github.com')?'Software':r.url.includes('figshare')?'Datasets':'Papers'
 function render(){
 const rows=catalog.filter(r=>(!area.selectedIndex||r.area===area.value)&&(!kind.selectedIndex||(kind.value==='Saved'?saved.has(r.url):type(r)===kind.value))&&Object.values(r).join(' ').toLowerCase().includes(search.value.trim().toLowerCase()))
 $('refCount').textContent=rows.length+' matches · '+catalog.filter(r=>saved.has(r.url)).length+' saved on this device'
 $('refList').replaceChildren();$('saveReferences').disabled=!saved.size
 for(const r of rows){
 const item=document.createElement('details')
 item.innerHTML='<summary><span>'+r.name+'</span><small>'+r.area+' / '+type(r)+'</small></summary><p>'+r.summary+'</p><p>'+r.use+'</p><div class="fl-row"><a class="btn" href="'+r.tool+'">Try related tool →</a><a class="outline" target="_blank" rel="noopener" href="'+r.url+'">Original source ↗</a><button class="outline"></button><code>'+r.license+'</code></div>'
 const b=item.querySelector('button');b.textContent=saved.has(r.url)?'Unsave':'Save'
 b.onclick=()=>{
 if(saved.has(r.url))saved.delete(r.url);else saved.add(r.url)
 try{localStorage.setItem('mm-source-urls',JSON.stringify([...saved]))}catch{}
 const y=scrollY;render();const next=$('refList').children[rows.indexOf(r)];if(kind.value!=='Saved'&&next)next.open=true;scrollTo(0,y)
 }
 $('refList').append(item)
 }
 }
 search.oninput=area.onchange=kind.onchange=render;render()
 $('saveReferences').onclick=()=>download('research-sources',catalog.filter(r=>saved.has(r.url)).map(r=>'## '+r.name+'\n'+r.url+'\n\n'+r.summary+'\n\n'+r.use+'\n\n'+location.origin+r.tool+' · '+r.license).join('\n\n'))
}
