import {controls,flat,link} from './arena-config.js'
import {runGrid,summary,settings} from './swarm-run.js'
const $=id=>document.getElementById(id)
const fmt=x=>x==null?'—':Number(x.toFixed(2))
const sign=x=>(x>.005?'+':'')+fmt(x)
const storeKey='swarm-queue-v15'
const state={worker:null,rows:[],tasks:[],key:'',error:'',notify:()=>{}}
function checkpoint(){
 try{sessionStorage.setItem(storeKey,JSON.stringify({key:state.key,rows:state.rows}))}catch{}
}
function pause(error=''){
 state.worker?.terminate();state.worker=null;state.error=error
 checkpoint();state.notify()
}
function run(){
 if(state.worker)return
 const next=()=>{
  if(state.rows.length===state.tasks.length)return pause()
  const index=state.rows.length
  state.worker.postMessage({cfg:state.tasks[index],index,record:false})
 }
 try{
  state.error=''
  const w=state.worker=new Worker('/swarm-worker.js',{type:'module'})
  w.onmessage=({data})=>{
   if(state.worker!==w||data.index!==state.rows.length)return
   if(data.error)return pause('Could not solve this configuration. Adjust inputs and retry.')
   const task=state.tasks[data.index]
   state.rows.push({...data.result,level:task[state.axis],seed:task.seed})
   checkpoint();state.notify();next()
  }
  w.onerror=()=>pause('The simulation worker failed. Reload or retry.')
  state.notify();next()
 }catch{pause('This browser could not start a worker.')}
}
const heading=mode=>mode==='learned'?'Learned':'Flow guide'
function table(rows,axis,c){
 return [[axis,'seed','direct_arrived',c.controller+'_arrived','direct_touch',c.controller+'_touch','direct_time_s',c.controller+'_time_s'],...rows.map(r=>[r.level,r.seed,r.direct.hit,r.guided.hit,r.direct.contacts,r.guided.contacts,r.timeA,r.timeB])]
}
export function campaignPage({root,cfg,q,icon,save,go,download,nav}){
 const axis=Object.hasOwn(settings,q.get('factor'))?q.get('factor'):'flow'
 const repeats=[4,8,16,32].includes(+q.get('runs'))?+q.get('runs'):4
 const c={...cfg,events:[]},key=link('campaigns',c,{factor:axis,runs:repeats})
 const tasks=runGrid(c,axis,repeats),name=heading(c.controller),label=controls[axis][0],unit=controls[axis][4]
 if(!state.key){
  try{const saved=JSON.parse(sessionStorage.getItem(storeKey))
   if(saved&&typeof saved.key==='string'&&saved.key.startsWith('/campaigns?')&&Array.isArray(saved.rows)&&saved.rows.length<=160){state.key=saved.key;state.rows=saved.rows}
  }catch{}
 }
 if(state.key===key&&!state.tasks.length){state.tasks=tasks;state.axis=axis}
 root.innerHTML=`<div class="grid15">
 <div class="left15">
 <section class="panel12">
 <div class="line12"><h2>Arrivals by ${label.toLowerCase()}</h2><span id="progress15" role="status"></span></div>
 <progress id="track15" max="${tasks.length}" value="0"></progress>
 <div class="legend15"><span>Direct</span><span>${name}</span><span>Arrivals · %</span></div>
 <div id="group15"></div><p id="result15"></p>
 <div class="tools15"><button id="saveBatch15">Save results</button><button id="csvBatch15">CSV</button><button id="jsonBatch15">JSON</button></div></section>
 <section class="panel12"><h2>Paired differences</h2><p>${name} minus direct. Arrivals and contacts use percentage points. Negative time means faster arrival.</p><div id="diff15"></div></section>
 <section class="panel12"><div class="line12"><h2>Trial replays</h2><span>Choose a pair to inspect</span></div><div id="runs15"></div></section></div>
 <div class="right15">
 <section class="panel12"><h2>Experiment plan</h2>
 <label class="control15">Vary<select id="axis15">${Object.keys(settings).map(k=>`<option value="${k}" ${axis===k?'selected':''}>${controls[k][0]}</option>`).join('')}</select></label>
 <label class="control15">Comparison<select id="against15"><option value="guided">Flow guide</option><option value="learned">Learned policy</option></select></label>
 <label class="control15">Seeds per level<select id="repeat15">${[4,8,16,32].map(n=>`<option ${n===repeats?'selected':''}>${n}</option>`).join('')}</select></label>
 <div class="read14"><span>Agents per group</span><output>${c.count}</output></div>
 <div class="read14"><span>Trial duration</span><output>20 s</output></div>
 <div class="read14"><span>Total pairs</span><output>${tasks.length}</output></div>
 <div class="tools15"><button class="primary" id="batch15">Run batch</button><a href="${link('arena',c)}">Edit arena</a></div><p id="msg15"></p><button id="old15" hidden>Current batch</button>
 </section>
 <details class="model12" open><summary>Experiment method</summary>
 <p>Every level reuses the same ${repeats} seeds. Each pair shares one initial distribution and noise sequence. Arrivals and contacts are averaged per seed. SD describes the paired arrival difference across seeds.</p>
 <p>Time is the mean over agents, counting those still outside the target at 20 seconds as 20 seconds. Contact counts agents touching at least one barrier.</p>
 <p>${c.controller==='learned'?'The grid policy is trained once per level using the same training seed. Evaluation seeds vary within each level. ':''}The sweep uses fixed geometry and full power. Live edits are excluded. Jobs run in this tab and pause when closed.</p></details>
 </div></div>`
 $('against15').value=c.controller
 function change(){
  go(link('campaigns',{...c,controller:$('against15').value},{factor:$('axis15').value,runs:$('repeat15').value}))
 }
 for(const id of ['axis15','repeat15','against15'])$(id).onchange=change
 function draw(){
  if(!root.isConnected)return
  const own=state.key===key,rows=own?state.rows:[],total=rows.length,other=!own&&state.key,finished=total===tasks.length
  const data=summary(rows,axis,c.count)
  $('track15').value=total;$('progress15').textContent=total+' / '+tasks.length+' pairs'
  $('batch15').textContent=own&&state.worker?'Pause':finished?'Run again':total?'Resume':other&&state.rows.length?'Start new batch':'Run batch'
  $('batch15').disabled=!!other&&!!state.worker
  $('old15').hidden=!other
  $('old15').onclick=()=>go(state.key)
  $('msg15').textContent=other?(state.worker?'Another experiment is running in this tab.':'Starting a new batch replaces the local results. Save them first to keep a copy.'):state.error||(!total?'Runs in a background worker on this device.':finished?'All pairs complete.':state.worker?'Running. You can visit another page in this tab.':'Paused. Progress is stored in this tab.')
  const bar=n=>`<div><i style="width:${n}%"></i></div>`
  $('group15').innerHTML=settings[axis].map(level=>{
   const g=data.find(r=>r.level===level)
   return `<div class="bars15"><span>${level} ${unit}</span><div>${bar(g?.a||0)}${bar(g?.b||0)}</div><output>${g?fmt(g.a)+' / '+fmt(g.b):'—'}</output></div>`
  }).join('')
  $('result15').textContent=total?name+' delivered more agents in '+rows.filter(r=>r.guided.hit>r.direct.hit).length+' pairs, tied in '+rows.filter(r=>r.guided.hit===r.direct.hit).length+' and delivered fewer in '+rows.filter(r=>r.guided.hit<r.direct.hit).length+'.':'Run the batch to measure both controllers.'
  const line=(...cols)=>'<div>'+cols.map(z=>'<span>'+z+'</span>').join('')+'</div>'
  $('diff15').innerHTML=line('Level','Arrivals','SD','Contact','Time · s')+data.map(d=>line(d.level,sign(d.paired),fmt(d.sd),sign(d.contact),sign(d.time))).join('')
  $('runs15').innerHTML=rows.length?rows.map((row,i)=>`<a href="${link('arena',tasks[i],{cursor:120})}"><span>${Number(row.level)} ${unit}</span><span>Seed ${Number(row.seed)}</span><span>${Number(row.direct.hit)} vs ${Number(row.guided.hit)}</span></a>`).join(''):'<p>Completed pairs will appear here.</p>'
  $('saveBatch15').disabled=!finished
  $('csvBatch15').disabled=$('jsonBatch15').disabled=!total
  $('csvBatch15').onclick=()=>download('paired-'+axis+'.csv',table(rows,axis,c).map(r=>r.join(',')).join('\n'),'text/csv')
  $('jsonBatch15').onclick=()=>download('paired-'+axis+'.json',JSON.stringify({settings:flat(c),axis,repeats,results:rows,summary:data},null,2),'application/json')
  $('saveBatch15').onclick=()=>save(c,name+' · '+label+' · '+total+' pairs',{axis,repeats,data},table(rows,axis,c),{factor:axis,runs:repeats,repeatBatch:1})
 }
 $('batch15').onclick=()=>{
  if(state.worker){if(state.key===key)pause();return}
  if(state.key!==key||state.rows.length===tasks.length)Object.assign(state,{key,rows:[],tasks,axis})
  run()
 }
 state.notify=draw
 history.replaceState({},'',key)
 draw()
 if(!state.worker&&(!state.key||q.get('repeatBatch')==='1'&&(state.key!==key||state.rows.length!==tasks.length)))$('batch15').click()
 return ()=>{state.notify=()=>{}}
}
