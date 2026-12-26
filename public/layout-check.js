const theme=new URLSearchParams(location.search).get('theme')==='light'?'light':'dark'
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
async function inspect(i){
 select(i)
 const [w,h]=sizes[i],root=host.contentDocument,lab=root.querySelector('#tools iframe'),doc=lab.contentDocument
 const q=s=>doc.querySelector(s)
 await until(()=>host.contentWindow.innerWidth===w&&host.contentWindow.innerHeight===h,1800)
 await sleep(140)
 const errors=[]
 if(root.documentElement.dataset.theme!==theme||doc.documentElement.dataset.theme!==theme)errors.push('Theme')
 if(!q('#measurements')||!root.querySelector('.mobilebrand'))errors.push('Stale version')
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
  }
 }else if(!onScreen(q('#family')))errors.push('Inspector')
 return errors
}
function mark(i,text,issue=false){
 rows[i].lastElementChild.textContent=text
 rows[i].lastElementChild.classList.toggle('issue',issue)
}
async function run(){
 $('run').disabled=true
 rows.forEach((el,i)=>{el.disabled=true;mark(i,'Waiting')})
 select(0);$('outcome').textContent='Loading workbench…'
 let passed=0
 try{
  const previous=host.contentDocument
  host.src='/workbench?layout-check=1&theme='+theme
  await until(()=>host.contentDocument!==previous,12000)
  await until(()=>host.contentDocument?.querySelector('#tools iframe')?.contentDocument?.querySelector('#play:enabled'),18000)
  for(let i=0;i<rows.length;i++){
   mark(i,'Checking…');$('outcome').textContent='Checking '+(i+1)+' of '+rows.length
   const errors=await inspect(i)
   if(!errors.length)passed++
   mark(i,errors.join(', ')||'Passed',!!errors.length)
  }
  $('outcome').textContent=passed+' of '+sizes.length+' sizes passed'
 }catch(e){
  $('outcome').textContent='Check incomplete. '+e.message+'. Retry when connected.'
  rows.forEach((el,i)=>{if(/Waiting|Checking/.test(el.lastElementChild.textContent))mark(i,'Incomplete',true)})
 }finally{
  select(0);rows.forEach(el=>el.disabled=false);$('run').disabled=false
 }
}
$('run').onclick=run
run()
