// Stochastic grid surrogate for navigation. One state per 10 × 10 µm tile.
// World (x,y) maps to (floor(x/10), floor(y/10)), clamped to the channel.
// Heading is propulsion direction, measured clockwise from +x in radians.
const cols=60,rows=27,size=cols*rows,cell=10,dirs=8,tau=2*Math.PI
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x))
const valid=(v,d,a,b)=>Number.isFinite(+v)?clamp(+v,a,b):d
const rand=key=>()=>((key=(Math.imul(1664525,key)+1013904223)>>>0)+.5)/4294967296
const X=s=>cell*(s%cols+.5),Y=s=>cell*(Math.floor(s/cols)+.5)
const limit=160
function settings(cfg){
 return {...cfg,rlEpisodes:Math.round(valid(cfg.rlEpisodes,1800,0,5000)),rlRate:valid(cfg.rlRate,.24,.05,.8),rlGamma:valid(cfg.rlGamma,.98,.9,.999),rlRisk:valid(cfg.rlRisk,5,0,20)}
}
const heading=i=>tau*i/dirs
function greedy(q,state){
 const z=state*dirs
 let a=z
 for(let i=1;i<dirs;i++)if(q[z+i]>q[a])a=z+i
 return a-z
}
export function policyTrainer(input){
 const cfg=settings(input),{rlRate,rlGamma,rlRisk,obs,target:[tx,ty,r],speed,flow,noise,diffusion}=cfg
 const rng=rand(cfg.seed>>>0),q=new Float32Array(size*dirs),n=new Uint32Array(size)
 const clear=new Float32Array(size),distance=new Float32Array(size),direct=new Uint8Array(size),goal=new Uint8Array(size),free=[],starts=[]
 const dt=cell/Math.max(1,speed+Math.abs(flow))
 const dx=new Float32Array(dirs),dy=dx.slice()
 for(let a=0;a<dirs;a++){
  dx[a]=(speed*Math.cos(heading(a))+flow)*dt/cell
  dy[a]=speed*Math.sin(heading(a))*dt/cell
 }
 for(let s=0;s<size;s++){
  const x=X(s),y=Y(s)
  let gap=Math.min(y,rows*cell-y)
  for(const [a,b,radius] of obs)gap=Math.min(gap,Math.hypot(x-a,y-b)-radius-4)
  clear[s]=gap
  distance[s]=Math.hypot(x-tx,y-ty)/cell
  goal[s]=+(distance[s]*cell<=r)
  const b=Math.atan2(ty-y,tx-x)
  direct[s]=(Math.round(b*dirs/tau)+dirs)%dirs
  if(gap>0&&!goal[s]){free.push(s);if(x>=10&&x<=65&&Math.abs(y-135)<=80)starts.push(s)}
  // Progress prior breaks ties in favour of steering toward the target.
  for(let a=0;a<dirs;a++)q[s*dirs+a]=.3*(Math.cos(b-heading(a))-1)
 }
 if(!starts.length||!goal.some((v,s)=>v&&clear[s]>0))throw Error('Move the target or clear the inlet to train.')
 const slip=Math.min(.45,.35*noise)
 const randomWalk=Math.min(.5,2*diffusion*dt/(cell*cell))
 const step=(s,a,rnd)=>{
  const w=rnd(),u=rnd(),v=rnd(),bx=rnd(),by=rnd()
  const act=w<slip?(a+(w<slip/2?1:7))%dirs:a
  const x=s%cols+Math.floor(dx[act]+u)+(bx<randomWalk?(bx<randomWalk/2?1:-1):0)
  const y=Math.floor(s/cols)+Math.floor(dy[act]+v)+(by<randomWalk?(by<randomWalk/2?1:-1):0)
  const z=x+y*cols
  return x<0||x>=cols||y<0||y>=rows||clear[z]<=0?-1:z
 }
 const visits=[],curve=[]
 let episode=0
 function advance(count){
  const end=clamp(episode+Math.floor(count),episode,5000)
  while(episode<end){
   const atInlet=episode%4!==0
   const start=atInlet?starts:free
   let s=start[Math.floor(start.length*rng())],hit=false
   const epsilon=.06+.52*Math.exp(-episode/600)
   for(let j=0;j<limit;j++){
    const a=rng()<epsilon?Math.floor(rng()*dirs):greedy(q,s)
    const z=step(s,a,rng),touch=z===-1,next=touch?s:z
    const penalty=rlRisk*Math.max(0,1-clear[next]/20)
    const reward=goal[next]?60:touch?-7-rlRisk:2*(distance[s]-distance[next])-1-penalty
    const future=goal[next]?0:rlGamma*q[next*dirs+greedy(q,next)]
    q[s*dirs+a]+=rlRate*(reward+future-q[s*dirs+a])
    n[s]++
    s=next
    if(goal[s]){hit=true;break}
   }
   episode++
   if(atInlet)visits.push(+hit)
   if(episode%50===0){
    curve.push({episode,rate:visits.reduce((a,b)=>a+b,0)/visits.length})
    visits.length=0
   }
  }
 }
 function table(){
  const angles=new Float32Array(size)
  for(let s=0;s<size;s++)angles[s]=heading(greedy(q,s))
  return {cols,rows,angles}
 }
 function evaluate(useQ,count=128){
  let hits=0,contacts=0,example
  for(let k=0;k<count;k++){
   const test=rand((Math.imul(k+1,0x85ebca6b)^cfg.seed^0x985221b9)>>>0)
   let s=starts[Math.floor(test()*starts.length)],contact=false
   const path=k===0?[s]:null
   for(let j=0;j<limit;j++){
    const z=step(s,useQ?greedy(q,s):direct[s],test)
    if(z<0)contact=true
    else s=z
    path?.push(s)
    if(goal[s]){hits++;break}
   }
   if(contact)contacts++
   if(path)example=path
  }
  return {hits,contacts,count,example}
 }
 return {cfg,advance,table,get episode(){return episode},clear,goal,direct,q,n,curve,evaluate,dt}
}
export function trainPolicy(cfg){
 const trainer=policyTrainer(cfg)
 trainer.advance(trainer.cfg.rlEpisodes)
 return trainer.table()
}

const pct=v=>Number((100*v).toFixed(1))+'%'
function wilson({hits,count}){
 const p=hits/count,z=1.959964,d=1+z*z/count,c=(p+z*z/(2*count))/d
 const radius=z*Math.sqrt((p*(1-p)+z*z/(4*count))/count)/d
 return pct(c-radius)+' – '+pct(c+radius)
}
function vectorField(tr,cfg,direct,learned){
 const {angles}=tr.table()
 const arrows=['','']
 for(let s=0;s<size;s++){
  if(tr.clear[s]<=0||tr.goal[s]||s%2||Math.floor(s/cols)%2)continue
  const vx=Math.round(4*Math.cos(angles[s])),vy=Math.round(4*Math.sin(angles[s])),x=X(s),y=Y(s)
  arrows[+(tr.n[s]>0)]+='M'+(x-vx)+' '+(y-vy)+'L'+(x+vx)+' '+(y+vy)+'l'+(-vx*.8-vy*.7)+' '+(-vy*.8+vx*.7)+'M'+(x+vx)+' '+(y+vy)+'l'+(-vx*.8+vy*.7)+' '+(-vy*.8-vx*.7)
 }
 const line=p=>p.map(j=>X(j)+','+Y(j)).join(' ')
 const [tx,ty,r]=cfg.target
 return `<svg viewBox="0 0 600 270" role="img" aria-label="Action arrows with paths from the first paired test">
 <g stroke="var(--g3)" fill="none" stroke-width="1.15" stroke-linejoin="round"><path opacity=".35" d="${arrows[0]}"/><path d="${arrows[1]}"/></g>
 <g fill="var(--raised)" stroke="var(--g4)">${cfg.obs.map(([x,y,r])=>`<circle cx="${x}" cy="${y}" r="${r}"/>`).join('')}</g>
 <g fill="none" stroke="var(--trace)"><circle cx="${tx}" cy="${ty}" r="${r}"/><circle cx="${tx}" cy="${ty}" r="${r*.75}" opacity=".6"/></g>
 <polyline fill="none" stroke="var(--g1)" stroke-width="2.3" stroke-dasharray="5 4" points="${line(direct.example)}"/>
 <polyline fill="none" stroke="var(--trace)" stroke-width="2.6" stroke-linejoin="round" points="${line(learned.example)}"/>
 <circle cx="${X(learned.example[0])}" cy="${Y(learned.example[0])}" r="4" fill="var(--g1)"/></svg>`
}
function trainingCurve(curve,budget){
 const end=Math.max(budget,50)
 return `<svg viewBox="0 0 545 142" role="img" aria-label="Training arrival rate by 50 episode block">
 ${[0,.5,1].map(y=>`<path d="M49 ${116-102*y}H528" stroke="var(--border)"/><text x="43" y="${120-102*y}" text-anchor="end">${pct(y)}</text>`).join('')}
 <text x="49" y="138">0</text><text x="285" y="138" text-anchor="middle">Episodes</text><text x="528" text-anchor="end" y="138">${end}</text>
 <polyline fill="none" stroke-width="2" stroke="var(--trace)" points="${curve.map(c=>(49+479*c.episode/end)+','+(116-102*c.rate)).join(' ')}"/>
 ${curve.length?`<circle cx="${49+479*curve.at(-1).episode/end}" cy="${116-102*curve.at(-1).rate}" r="3" fill="var(--trace)"/>`:''}</svg>`
}
export function policyPage({root,cfg,toast,download,save,link,nav}){
 const input=settings({...cfg,seed:cfg.trainingSeed||cfg.seed,trainingSeed:undefined,events:[]})
 const fields=[['rlEpisodes','Episodes',1,5000,1],['rlRate','Learning rate',.05,.8,.01],['rlGamma','Discount',.9,.999,.001],['rlRisk','Contact penalty',0,20,.1],['seed','Seed',1,4294967295,1]]
 root.innerHTML=`<div class="policy15">
 <section class="panel12 polmap"><div class="line12"><h2>Steering policy</h2><span data-pol="status" role="status"></span></div>
 <div data-pol="field"></div>
 <div class="pollegend"><span>Q-learning</span><span>Goal seeking</span><small>600 × 270 µm</small></div>
 <div class="line12 polactions"><a class="button primary" data-pol="replay">Test in arena</a><div class="actions12"><button data-pol="save">Save policy</button><button data-pol="csv">CSV</button></div></div>
 </section>
 <form class="panel12 polsettings"><h2>Training</h2>
 ${fields.map(([k,label,min,max,step])=>`<label>${label}<input data-pol="${k}" type="number" required min="${min}" max="${max}" step="${step}" value="${k==='rlEpisodes'&&!input[k]?1800:input[k]}"></label>`).join('')}
 <div class="actions12"><button class="primary" type="submit" data-pol="train">Train</button><button type="button" data-pol="reset">Reset</button></div>
 <p data-pol="config"></p><a data-pol="editor" class="button">Edit arena</a>
 </form>
 <section class="panel12 polchart"><div class="line12"><h2>Training success</h2><output data-pol="progress"></output></div><div data-pol="curve"></div>
 <p>Arrival rate from the inlet per block of 50 training episodes. Every fourth start explores the wider channel and is excluded from this curve.</p>
 </section>
 <section class="panel12 poltest"><h2>Held-out trials</h2><div data-pol="metrics"></div>
 <p>128 paired runs on the same grid with separate random seeds. Intervals are 95% Wilson estimates for arrival probability.</p></section>
 <details class="model12 polnotes"><summary>Method and limitations</summary>
 <p>Tabular Q-learning on a 60 × 27 grid. Eight headings, a 160-step horizon and a weak goal-facing prior. The arrow field shows every second cell. Faded arrows mark unvisited cells. The example paths use the first paired evaluation seed.</p>
 <p>One step earns twice the progress in grid units minus one, with a linearly increasing penalty inside 20 µm of a barrier. A rejected step scores −7 minus the contact penalty. Arrival earns 60. Exploration declines from 58% toward 6%.</p>
 <p>The grid uses uniform flow, stochastic rounding, random heading slips and discrete diffusion. Positions are cell centres. It omits pair interactions, mid-run events and the arena’s spatial flow solution. Its travel horizon differs from the arena. Test the policy there to measure transfer.</p>
 <p>Evaluation uses the same geometry and is exploratory after tuning. CSV exports the policy at cell centres. Heading angles are in radians clockwise from right. The saved seed and episode count reproduce the table.</p></details>
 </div>`
 const get=key=>root.querySelector('[data-pol="'+key+'"]')
 const form=root.querySelector('form')
 let tr,baseline,result,training=false,timer,budget,dirty=false
 const current=()=>({...tr.cfg,rlEpisodes:tr.episode,controller:'learned'})
 const summary=run=>({hits:run.hits,contacts:run.contacts,count:run.count})
 function update(){
  result=tr.evaluate(true)
  const score=(name,run)=>`<div><span>${name}</span><output>${run.hits}/${run.count}</output></div><small>${wilson(run)} · ${run.contacts} with contact</small>`
  get('metrics').innerHTML=score('Q-learning',result)+score('Goal seeking',baseline)
  get('field').innerHTML=vectorField(tr,tr.cfg,baseline,result)
  get('progress').textContent=tr.episode+' / '+budget
  get('curve').innerHTML=trainingCurve(tr.curve,budget)
  if(!training&&tr.episode&&!dirty){
   nav(current())
   history.replaceState({},'',link('policy',current()))
  }
  get('editor').href=link('arena',{...current(),controller:'guided'})
  get('replay').href=link('arena',current())
  get('replay').hidden=get('save').disabled=get('csv').disabled=dirty||training||!tr.episode
  get('train').textContent=training?'Pause':dirty||tr.episode>=budget||!tr.episode?'Train':'Resume'
  get('status').textContent=dirty?'Settings changed':training?'Training':tr.episode>=budget?'Complete':tr.episode?'Paused':'Untrained'
 }
 function halt(){
  clearTimeout(timer)
  training=false
 }
 function advance(){
  tr.advance(Math.min(100,budget-tr.episode))
  if(tr.episode>=budget)halt()
  update()
  if(training)timer=setTimeout(advance,36)
 }
 function begin(){
  training=true
  advance()
 }
 function initialise(opts){
  halt()
  dirty=false
  tr=policyTrainer(opts)
  budget=tr.cfg.rlEpisodes||1800
  baseline=tr.evaluate(false)
  get('config').textContent='Swim '+Number(tr.cfg.speed.toPrecision(4))+' µm/s · Flow '+tr.cfg.flow+' µm/s · '+Number((limit*tr.dt).toPrecision(3))+' s grid horizon'+(tr.cfg.speed===0?' · No active propulsion':'')
  update()
 }
 form.onsubmit=e=>{
  e.preventDefault()
  if(training){halt();update();return}
  if(dirty||tr.episode>=budget){
   initialise({...input,...Object.fromEntries(fields.map(([key])=>[key,+get(key).value]))})
  }
  begin()
 }
 form.oninput=()=>{halt();dirty=true;update()}
 get('reset').onclick=()=>{
  fields.forEach(([key])=>get(key).value=key==='rlEpisodes'&&!input[key]?1800:input[key])
  initialise(input)
 }
 get('save').onclick=()=>{
  const table=[['Method','Arrivals','Trials','Contact trials'],['Q-learning',result.hits,result.count,result.contacts],['Goal seeking',baseline.hits,baseline.count,baseline.contacts]]
  save(current(),'Steering policy · '+tr.episode+' episodes',{learned:summary(result),direct:summary(baseline),environment:'10 µm grid surrogate'},table)
 }
 get('csv').onclick=()=>{
  const {angles}=tr.table()
  const rows=['x_um,y_um,cell,updates,heading_rad,'+Array.from({length:8},(_,i)=>'q_'+i*45+'deg').join(',')]
  angles.forEach((a,s)=>rows.push([X(s),Y(s),tr.clear[s]<=0?'wall':tr.goal[s]?'goal':'open',tr.n[s],a,...tr.q.slice(8*s,8*s+8)].join(',')))
  download('swarm-policy-'+tr.episode+'.csv',rows.join('\n'),'text/csv')
 }
 initialise(input)
 if(input.rlEpisodes)begin()
 return halt
}
