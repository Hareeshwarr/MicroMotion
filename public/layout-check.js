const query=new URLSearchParams(location.search)
const views={
 rig:['/workbench','#tools iframe'],home:['/workspace','main h1'],tools:['/tools/all','main .item'],
 bench:['/labs/testing','main .item'],case:['/optics','#ocPlot svg'],
 signals:['/optics/signals','#wtPlot svg'],sampling:['/optics/sampling','#wsTable button'],world:['/research/world','#wInfo h2'],
 explorer:['/robots/explorer','#rxList button'],wall:['/research/exeter/transit','#trialPicker button'],
 study:['/study','#studyNotes'],library:['/robots','.models a']
}
let theme=query.get('theme')==='light'?'light':'dark'
let view=Object.hasOwn(views,query.get('view'))?query.get('view'):'rig'
let report
document.documentElement.dataset.theme=theme
const sizes=[[390,844],[320,568],[844,390],[768,1024],[1024,768],[1440,900]]
const $=id=>document.getElementById(id)
const host=document.querySelector('iframe')
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms))
let selected=0
function fit(){
 const [w,h]=sizes[selected],zoom=Math.min(1,$('preview').clientWidth/w,Math.max(540,innerHeight-105)/h)
 host.style.transform='scale('+zoom+')'
 $('bounds').style.cssText='width:'+w*zoom+'px;height:'+h*zoom+'px'
}
function select(i){
 selected=i
 const [w,h]=sizes[i]
 host.width=w;host.height=h
 rows.forEach((b,j)=>b.setAttribute('aria-pressed',String(j===i)))
 fit()
}
const rows=sizes.map(([w,h],i)=>{
 const el=document.createElement('button')
 el.append(w+' × '+h,document.createElement('span'))
 el.onclick=()=>select(i)
 $('rows').append(el);return el
})
window.addEventListener('resize',fit)
async function until(fn,timeout=12000){
 const end=performance.now()+timeout
 do{if(fn())return;await sleep(65)}while(performance.now()<end)
 throw Error('Load timeout')
}
const rect=el=>el.getBoundingClientRect()
const visible=el=>el&&rect(el).width>0&&el.ownerDocument.defaultView.getComputedStyle(el).visibility!=='hidden'
function onScreen(el){
 if(!visible(el))return false
 const r=rect(el),w=el.ownerDocument.defaultView
 return r.x>=-1&&r.y>=-1&&r.right<=w.innerWidth+1&&r.bottom<=w.innerHeight+1
}
const fits=doc=>doc.documentElement.scrollWidth<=doc.defaultView.innerWidth+1
async function inspectPage(i){
 select(i)
 const [width,height]=sizes[i],doc=host.contentDocument
 await until(()=>host.contentWindow.innerWidth===width&&host.contentWindow.innerHeight===height,1800)
 await sleep(180)
 const errors=[]
 if(!fits(doc))errors.push('Page width '+doc.documentElement.scrollWidth+' px')
 if(doc.documentElement.dataset.theme!==theme)errors.push('Appearance')
 if(!visible(doc.querySelector(views[view][1])))errors.push('Workspace missing')
 if(!onScreen(doc.querySelector('#search')))errors.push('Search')
 if(view==='study'){
  const action=doc.querySelector('#flagExample')
  if(!visible(action)||height>=740&&!onScreen(action))errors.push('Flag control')
  if(!doc.querySelector('#effect')?.textContent.includes('1.23 mm'))errors.push('Example mean')
  if(i===0&&action){
   action.click()
   if(!doc.querySelector('#effect')?.textContent.includes('0.56 mm'))errors.push('Flagged mean')
   action.click()
  }
 }
 if(view==='explorer'){
  const model=doc.querySelector('#rxView')
  if(!model||rect(model).width<210||!doc.querySelector('#rxList [aria-pressed=true]'))errors.push('3D model')
 }
 if(view==='wall'){
  if(doc.querySelectorAll('#trialPicker button').length!==4||doc.querySelector('#toStudy')?.disabled)errors.push('Comparison unavailable')
 }
 if(view==='home'){
  const action=doc.querySelector('.hm-study:not([hidden]) a.btn')
  if(action?.pathname!=='/research/exeter/transit'||!visible(action))errors.push('Launch comparison')
  const text=rect(doc.querySelector('.hm-study:not([hidden]) h2'))
  const controls=rect(doc.querySelector('.hm-nav'))
  if(text.top<controls.bottom&&controls.top<text.bottom&&text.left<controls.right&&controls.left<text.right)errors.push('Study controls overlap')
 }
 for(const el of doc.querySelectorAll('main button,main input,main select,main a,main canvas,main h1')){
  if(!visible(el))continue
  const r=rect(el)
  if(r.left< -1||r.right>width+1){
   const rail=el.closest('[data-scroll]')||el.parentElement
   if(['auto','scroll'].includes(doc.defaultView.getComputedStyle(rail).overflowX))continue
   errors.push('Clipped '+(el.id||el.textContent.trim().slice(0,24)||el.tagName))
   break
  }
 }
 return errors
}
async function inspect(i){
 select(i)
 const [w,h]=sizes[i],root=host.contentDocument,lab=root.querySelector('#tools iframe'),doc=lab.contentDocument
 const q=s=>doc.querySelector(s)
 await until(()=>host.contentWindow.innerWidth===w&&host.contentWindow.innerHeight===h,1800)
 // Wait for the instrument to acknowledge *this* nested viewport. A fixed
 // timer can inspect the previous size when rendering a heavy scene.
 const fitted=()=>{
  const v=q('#view'),plate=q('#plate')
  return v&&plate&&doc.defaultView.innerWidth===lab.clientWidth&&
   plate.dataset.fitted===[v.clientWidth,v.clientHeight,q('.overlay').offsetTop,q('.projection').offsetTop].join('/')&&
   q('#assembly img')?.naturalWidth>0
 }
 await until(fitted,2800)
 await sleep(100)
 const errors=[]
 if(!fitted())errors.push('Viewport changed during check')
 if(root.documentElement.dataset.theme!==theme||doc.documentElement.dataset.theme!==theme)errors.push('Theme')
 if(!onScreen(root.querySelector('header .wordmark[href="/"]')))errors.push('Home link')
 // The tall phone overlay mirrors the values in the Inspector. The
 // Inspector is always open on wide screens and is a separate tab on compact ones.
 const numeric=el=>el&&/\d/.test(el.textContent)
 const inspectorReadouts=()=>['distance','velocity'].every(id=>onScreen(q('#'+id))&&numeric(q('#'+id)))
 const overlay=['mDrive','mPosition','mVelocity'].map(id=>q('#measurements #'+id))
 if(!overlay.every(numeric)||overlay[1].textContent!==q('#distance')?.textContent||
    overlay[2].textContent!==q('#velocity')?.textContent)errors.push('Readout data')
 if(doc.defaultView.matchMedia('(max-width:540px) and (min-height:621px)').matches&&
    !overlay.every(onScreen))errors.push('Phone readouts')
 if(!fits(root)||!fits(doc)||!onScreen(lab))errors.push('Page overflow')
 const section=q('#view'),art=q('#assembly img'),stage=rect(section),box=rect(art)
 if(!art.naturalWidth||box.width<112||box.left<stage.left-1||box.right>stage.right+1||box.top<stage.top-1||box.bottom>stage.bottom+1)errors.push('Capsule bounds')
 if(!onScreen(q('#play'))||q('#play').disabled)errors.push('Run')
 if(!onScreen(q('.overlay'))||box.bottom>rect(q('.overlay')).top+1)errors.push('Toolbar')
 if(!onScreen(q('#scope'))||rect(q('#scope')).height<30||!q('#reading').textContent||!onScreen(q('#speed')))errors.push('Telemetry')
 if(visible(q('#editor'))){
  for(const [key,target] of [['editor','#family'],['triggers','#faultBox button'],['stage','#play']]){
   q('#'+key).click()
   if(!onScreen(q(target))||!fits(doc))errors.push(key)
   if(key==='editor'&&!inspectorReadouts())errors.push('Inspector readouts')
  }
 }else{
  if(!onScreen(q('#family')))errors.push('Inspector')
  if(!inspectorReadouts())errors.push('Inspector readouts')
 }
 return errors
}
function mark(i,text,issue=false){
 rows[i].lastElementChild.textContent=text
 rows[i].lastElementChild.classList.toggle('issue',issue)
}
async function run(oneOfMany=false){
 view=$('target').value;theme=$('appearance').value
 const [path,ready]=views[view]
 const disable=value=>{for(const id of ['run','target','appearance','suite'])$(id).disabled=value}
 disable(true);$('report').disabled=true
 document.documentElement.dataset.theme=theme
 if(!oneOfMany){
  $('results').replaceChildren()
  history.replaceState(null,'','?'+new URLSearchParams({view,theme}))
 }
 report={path,theme,created:new Date().toISOString(),sizes:[],complete:false}
 rows.forEach((el,i)=>{el.disabled=true;mark(i,'Waiting')})
 select(0);$('outcome').textContent='Loading workspace…'
 let passed=0
 try{
  const previous=host.contentDocument
  host.src=path+'?layout-check=1&theme='+theme+(view==='study'?'&example=1':'')
  await until(()=>host.contentDocument!==previous&&host.contentDocument?.readyState==='complete'&&host.contentDocument.querySelector(ready),18000)
  if(view==='study')await until(()=>host.contentDocument.querySelectorAll('#effectPlot>div').length===3)
  if(view==='wall')await until(()=>host.contentDocument.querySelector('#toStudy:enabled'),8500)
  if(view==='rig')await until(()=>host.contentDocument?.querySelector(ready)?.contentDocument?.querySelector('#play:enabled'),18000)
  if(host.contentDocument.fonts)await Promise.race([host.contentDocument.fonts.ready,sleep(2000)])
  for(let i=0;i<rows.length;i++){
   mark(i,'Checking…');$('outcome').textContent='Checking '+(i+1)+' of '+rows.length
   let errors
   try{errors=await (view==='rig'?inspect(i):inspectPage(i))}
   catch(e){errors=['Incomplete · '+e.message]}
   if(!errors.length)passed++
   report.sizes.push({width:sizes[i][0],height:sizes[i][1],errors})
   mark(i,errors.join(', ')||'Passed',!!errors.length)
  }
  report.complete=report.sizes.every(s=>!s.errors.some(e=>e.startsWith('Incomplete')))
  $('outcome').textContent=passed+' of '+sizes.length+' sizes passed'
 }catch(e){
  report.error=e.message
  $('outcome').textContent='Check incomplete. '+e.message+'. Retry when connected.'
  rows.forEach((el,i)=>{if(/Waiting|Checking/.test(el.lastElementChild.textContent))mark(i,'Incomplete',true)})
 }finally{
  select(0);if(!oneOfMany)unlock()
 }
}
function unlock(){
 rows.forEach(el=>el.disabled=false)
 for(const id of ['run','target','appearance','suite','report'])$(id).disabled=false
}
async function suite(){
 const tests=[],start=new Date().toISOString()
 $('results').replaceChildren()
 history.replaceState(null,'','?'+new URLSearchParams({suite:'all',theme:$('appearance').value}))
 try{
  for(const name of Object.keys(views)){
   $('target').value=name
   await run(true)
   const item=report,errors=item.sizes.filter(x=>x.errors.length)
   tests.push(item)
   const line=document.createElement('div')
   line.textContent=$('target').selectedOptions[0].textContent+' · '+(item.sizes.length-errors.length)+'/'+sizes.length
   if(!item.complete||errors.length){
    line.className='issue'
    line.textContent+=' · '+(item.error||errors.map(x=>x.width+' px '+x.errors.join(', ')).join(' / '))
   }
   $('results').append(line)
  }
 }finally{
  const passed=tests.flatMap(t=>t.sizes).filter(s=>!s.errors.length).length
  const total=sizes.length*Object.keys(views).length
  report={theme,created:start,tests,passed,total,complete:tests.length===Object.keys(views).length&&tests.every(t=>t.complete)}
  $('outcome').textContent=passed+' of '+total+' layout checks passed'
  unlock()
 }
}
$('report').onclick=()=>{
 const a=document.createElement('a')
 a.download='layout-'+(report.tests?'all':view)+'-'+theme+'.json'
 a.href=URL.createObjectURL(new Blob([JSON.stringify(report,null,2)],{type:'application/json'}))
 a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2500)
}
$('target').value=view;$('appearance').value=theme
$('target').onchange=$('appearance').onchange=$('run').onclick=()=>run()
$('suite').onclick=suite
if(query.get('suite')==='all')suite()
else run()
