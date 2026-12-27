
(()=>{
function identify(data){
 const n=data.length
 if(n<48||n>2048)throw Error('Use 48 to 2048 samples starting at release.')
 let t=[],x=[],gap=0,s=0,q=0
 const T=data[n-1][0]-data[0][0]
 for(let i=0;i<n;i++){
  let [u,v]=data[i]
  if(!Number.isFinite(u)||!Number.isFinite(v)||i&&u<=data[i-1][0])throw Error('Check timestamps and positions.')
  if(i)gap=Math.max(gap,u-data[i-1][0])
  t[i]=(u-data[0][0])/T;s+=t[i];x[i]=v;q+=v
 }
 s/=n;q/=n
 let a=0,b=0,V=0
 for(let i=0;i<n;i++){a+=(x[i]-q)*(t[i]-s);b+=(t[i]-s)**2}
 for(let i=0;i<n;i++){x[i]-=q+a*(t[i]-s)/b;V+=x[i]**2}
 if(!(V/n>1e-16))throw Error('No usable oscillation after removing drift.')
 const cap=Math.min(80,T/(5*gap)),tau=2*Math.PI
 if(cap<4)throw Error('Recording too sparse. Increase sample rate.')
 let best=-1,C,D
 function test(c,d){
  if(c<1||c>cap||d<0||d>4)return
  let p=0,r=0,h=0,j=0,u=0,v=0,w=0,l=0,m=0
  for(let i=0;i<n;i++){
   const z=c*t[i],e=Math.exp(-d*z),y=e*Math.cos(tau*z),f=e*Math.sin(tau*z)
   p+=y;r+=f;h+=y*(t[i]-s);j+=f*(t[i]-s)
   u+=y*y;v+=f*f;w+=y*f;l+=y*x[i];m+=f*x[i]
  }
  u-=p*p/n+h*h/b;v-=r*r/n+j*j/b;w-=p*r/n+h*j/b
  const gain=(v*l*l+u*m*m-2*w*l*m)/(u*v-w*w)
  if(gain>best){best=gain;C=c;D=d}
 }
 for(let c=1;c<=cap;c+=.25)for(let d of [0,.04,.15,.6,1.4,2.6,4])test(c,d)
 for(let i=0;i<23;i++){
  let c=C,d=D,g=.55*.53**i
  for(let k of [-g,0,g])for(let j of [-g,0,g])test(c+k,d+j)
 }
 const hz=C/T,zeta=D/Math.hypot(tau,D),kOverMass=(hz**2)*(tau**2+D**2),rms=Math.sqrt(Math.max(0,V-best)/n),warnings=[]
 if(!Number.isFinite(kOverMass))throw Error('Ill-conditioned recording.')
 if(C<3||cap-C<.3)warnings.push('Check duration and sampling frequency')
 if(D*C<.2||D>3.8)warnings.push('Decay unresolved or near model limit')
 if(best/V<.90)warnings.push('Weak single-mode fit')
 return {hz,zeta,kOverMass,rms,cycles:C,warnings}
}
;
function simulate(v,gap,k2,loss,fine=1,drive=true){
 const [grams,k,z,f,force]=v,m=grams*.001,M=.003,c=2*z*Math.sqrt(k*m),kw=25,cc=.09
 if(![m,k,z,f,force,gap,k2,loss].every(Number.isFinite)||f<5||f>100||m<.0005||k<=0||z<=0||k2<0||gap<0||loss<0)throw Error('Select a capsule between 5 and 100 Hz with positive stiffness and damping.')
 const w=2*Math.PI*f,n=Math.ceil(Math.max(12000/f,120))*fine,h=1/(f*n),N=n*18
 let X=[0,0,0,0,0,0],points=[],maxload=0,touch=0,min=Infinity,max=-Infinity,wall=0
 const energy=([x,u,y,b])=>.5*(m*u*u+k*x*x+M*b*b+kw*y*y+k2*Math.max(0,x-y-gap)**2)
 function field([x,u,y,b],t){
  const penetration=x-y-gap,elastic=k2*Math.max(0,penetration)
  const P=penetration>0?Math.max(0,elastic+loss*(u-b)):0
  const F=drive?force*Math.sin(w*t):0
  return [u,(F-k*x-c*u-P)/m,b,(P-kw*y-cc*b)/M,F*u,c*u*u+cc*b*b+(P-elastic)*(u-b)]
 }
 function shift(a,b,h){return a.map((v,i)=>v+h*b[i])}
 if(!drive)X[0]=1.05
 const init=energy(X)
 for(let i=0;i<N;i++){
  const t=i*h,a=field(X,t),b=field(shift(X,a,h/2),t+h/2),d=field(shift(X,b,h/2),t+h/2),e=field(shift(X,d,h),t+h)
  X=X.map((v,j)=>v+h*(a[j]+2*b[j]+2*d[j]+e[j])/6)
  if(i>=N-n*3){
   const [x,u,y,s]=X
   const P=x>gap+y?Math.max(0,k2*(x-y-gap)+loss*(u-s)):0
   maxload=Math.max(maxload,P);wall=Math.max(wall,Math.abs(y))
   if(P>0)touch++
   min=Math.min(min,x);max=Math.max(max,x)
   if(i%Math.ceil(n/230)===0)points.push([(i+1-N+3*n)/(3*n),x,y+gap,P])
  }
 }
 if(!X.every(Number.isFinite))throw Error('Divergent simulation.')
 const residual=energy(X)-init-X[4]+X[5]
 return {points,amp:(max-min)/2,load:maxload,wall,contact:touch/(3*n),energyIn:X[4],energyLost:X[5],residual,steps:N,h}
}
;
let acquisition="paste"
const lab={},root=document.getElementById('ml26'),g=k=>root.querySelector('#'+k)
const models={A:[2,46,.12,22,12],B:[2,37,.2,21,14],C:[2,32,.24,19,14]}
const num=n=>Number(n.toPrecision(5))
const read=k=>g(k).value?JSON.parse(g(k).value):null
const row=(k,v)=>'<tr><td>'+k+'</td><td class="text-end">'+v+'</td></tr>'
function checked(id,a,b){
 const s=g(id).value
 if(!s.trim()||!Number.isFinite(+s)||+s<a||+s>b)throw Error('Enter a value between '+a+' and '+b+' for '+id+'.')
 return +s
}
function stroke(v){
 const [m,k,z,f,F]=v,w=2*Math.PI*f/Math.sqrt(k/(m*.001))
 return F/k/Math.hypot(1-w*w,2*z*w)
}
function draw(data,container,pos=-1){
 const W=Math.max(225,root.clientWidth||560),max=Math.max(.001,...data.map(x=>Math.max(Math.abs(x[1]),Math.abs(x[2]))))
 const X=t=>10+t*(W-20),Y=x=>90-78*x/max
 function line(i){return data.map((p,j)=>(j?'L':'M')+X(p[0]).toFixed(2)+' '+Y(p[i]).toFixed(2)).join('')}
 const mark=pos<0?'':'<path d="M'+X(data[pos][0])+' 8V170" stroke="currentColor"/><circle cx="'+X(data[pos][0])+'" cy="'+Y(data[pos][1])+'" r="4" fill="var(--viz-series-1)"/>'
 g(container).innerHTML='<svg width="100%" height="180" fill="none" role="img" aria-label="Position against elapsed time"><path stroke="var(--border)" d="M10 90H'+(W-10)+'"/><path d="'+line(1)+'" stroke-width="2" stroke="var(--viz-series-1)"/><path d="'+line(2)+'" stroke-dasharray="4 3" stroke="currentColor"/>'+mark+'</svg>'
}
function clearCal(){
 if(g('variant').value==='cal')clearDynamics();lab.cal=null;g("calSim").hidden=true;g('calbox').hidden=g('calsrc').value!=='user';g('calplot').innerHTML='';g('fitstatus').textContent='';g('calnumbers').innerHTML=''
}
function fitDecay(){
 clearCal()
 try{
 const key=g('calref').value,v=models[key],demo=g('calsrc').value==='demo',m=demo?v[0]:checked('mass',.5,5)
 const omega=Math.sqrt(v[1]*1000/m),z=v[2],wd=omega*Math.sqrt(1-z*z)
 const data=demo?Array.from({length:251},(_,i)=>{const t=i/500;return [t,8+.35*t+Math.exp(-z*omega*t)*Math.cos(wd*t)+.004*Math.sin(i*1.756)]}):lab.parse(g('caldata').value)
 const r=identify(data),k=r.kOverMass*m*.001,selected=[m,k,r.zeta,v[3],v[4]],duration=data.at(-1)[0]-data[0][0]
 if(k<10||k>100||r.zeta<.02||r.zeta>1)r.warnings.push('Outside the permitted capsule range')
 const fitted=stroke(selected)
 g('fitstatus').textContent=r.warnings.length?'Withhold · '+r.warnings.join(' · '):(demo?'Simulated':'CSV')+' fit ready for contact simulation'
 g('calSim').hidden=!!r.warnings.length
 if(!r.warnings.length)lab.cal={source:demo?'synthetic':'user CSV',ref:key,selected,fit:r}
 g('calnumbers').innerHTML=[['Damped frequency',num(r.hz)+' Hz'],['Damping ratio',num(r.zeta)],['Spring rate',num(k)+' N/m'],['Residual RMS',num(r.rms)+' mm'],['Reference free stroke',num(stroke(v))+' mm'],['Fitted model free stroke',num(fitted)+' mm']].map(p=>row(...p)).join('')
 draw(data.map(([t,x])=>[(t-data[0][0])/duration,x-data.at(-1)[1],0]),'calplot')
 g('calplot').innerHTML+='<div class="text-small">Displacement relative to final sample · '+num(duration)+' s</div>'
 }catch(e){g('fitstatus').textContent=e.message}
}
g('calref').onchange=g('calsrc').onchange=g('caldata').oninput=g('mass').oninput=clearCal
g('identify').onclick=fitDecay
function clearDynamics(){
 lab.contact=null;lab.points=null;g('dynamic').hidden=true;g('msg2').textContent=''
}
function scrub(){
 if(!lab.points)return
 const i=Math.round((lab.points.length-1)*+g('position').value/1000),p=lab.points[i]
 draw(lab.points,'drawing',i)
 g('telemetry').textContent='Cycle '+(15+p[0]*3).toFixed(2)+' · mass '+p[1].toFixed(3)+' mm · stop '+p[2].toFixed(3)+' mm · force '+p[3].toFixed(2)+' mN'
}
function runDynamics(refine){
 clearDynamics()
 try{
 const key=g('variant').value,audit=read('log')
 let v=models[key]
 if(key==='import'&&audit?.reported===audit?.replay&&!audit?.nearBoundary)v=audit?.chosen
 if(key==='cal')v=lab.cal?.selected
 if(key==='search')v=lab.search
 if(!v)throw Error(({import:'Replay a matching Colab result first.',cal:'Run a successful ringdown fit first.',search:'Run Search designs first.'})[key])
 const gap=checked('clearance',0,5),stiff=checked('spring',1,500),damping=checked('damp',0,.5)
 const first=simulate(v,gap,stiff,damping)
 const {points,...r}=refine?simulate(v,gap,stiff,damping,2):first
 const change=refine?Math.abs(first.amp-r.amp):null
 const loadChange=refine?Math.abs(first.load-r.load):null
 const rows=[['Free amplitude',num(stroke(v))+' mm'],['Contact model amplitude',num(r.amp)+' mm'],['Peak stop displacement',num(r.wall)+' mm'],['Peak contact force',num(r.load)+' mN'],['Contact time',num(r.contact*100)+'%'],['Dissipation',num(r.energyLost)+' µJ'],['Energy residual',num(r.residual)+' µJ'],['Integration step',num(1e6*r.h)+' µs']]
 if(refine)rows.push(['Amplitude change',num(change)+' mm'],['Peak load change',num(loadChange)+' mN'])
 g('numbers').innerHTML=rows.map(p=>row(...p)).join('')
 const warn=refine&&(change>.005||loadChange>.1)?'Review timestep sensitivity. ':''
 g('msg2').textContent=warn+v.join(' / ')+' · g, N/m, ratio, Hz, mN · solid mass, dashed stop'
 lab.contact={key,source:key==='cal'?lab.cal.source:key==='import'?audit.source:'simulated',settings:v,gap,stiff,damping,change,loadChange,...r}
 lab.points=points;g('dynamic').hidden=false;scrub()
 }catch(e){g('msg2').textContent=e.message}
}
g('variant').onchange=g('clearance').oninput=g('spring').oninput=g('damp').oninput=clearDynamics
g('position').oninput=scrub;g('compute').onclick=()=>runDynamics(false);g('verify').onclick=()=>runDynamics(true)

;

(()=>{
function engine(){
 const N=16384,target=.943219,width=.09432
 const A=[2,46,.12,22,12],B=[2,37,.20,21,14]
 const fixture=[[5,5,5,5,5],[5,5,5,.1,1],[1,1,10,.1,1]]
 const labels=['Mass','Spring rate','Damping ratio','Frequency','Drive force']
 function noise(seed,n){
  const u=new Float64Array(n*5)
  for(let i=0;i<u.length;i++){
   seed=seed+0x6d2b79f5|0
   let t=Math.imul(seed^seed>>>15,1|seed)
   t=t+Math.imul(t^t>>>7,61|t)
   u[i]=((t^t>>>14)>>>0)/2147483648-1
  }
  return u
 }
 function stroke(m,k,z,f,d){
  const w=f*(2*Math.PI)/Math.sqrt(k/(m*.001))
  return d/k/Math.sqrt((1-w*w)**2+(2*z*w)**2)
 }
 function score(v,s,u,out){
  let k=0,sq=0
  for(let i=0;i<u.length;i+=5){
   const y=stroke(v[0]*(1+s[0]*u[i]/100),v[1]*(1+s[1]*u[i+1]/100),v[2]*(1+s[2]*u[i+2]/100),v[3]*(1+s[3]*u[i+3]/100),v[4]*(1+s[4]*u[i+4]/100))
   const e=y-target
   if(Math.abs(e)<=width)k++
   sq+=e*e
   if(out)out[i/5]=y
  }
  return {k,rms:Math.sqrt(sq*5/u.length),rate:500*k/u.length}
 }
 function compare(s,seed){
  const u=noise(seed,N),a=new Float64Array(N),b=new Float64Array(N)
  const x=score(A,s,u,a),y=score(B,s,u,b)
  let gain=0,loss=0
  for(let i=0;i<N;i++){
   let f=Math.abs(a[i]-target)<=width,g=Math.abs(b[i]-target)<=width
   if(!f&&g)gain++
   if(f&&!g)loss++
  }
  function limits(n){const z=2.241402728,d=N+z*z,c=n+z*z/2,h=z*Math.sqrt(n*(1-n/N)+z*z/4);return [(c-h)/d,(c+h)/d]}
  const G=limits(gain),L=limits(loss)
  const low=100*(G[0]-L[1]),high=100*(G[1]-L[0])
  return {x,y,low,high,gain,loss}
 }
 // Candidate C searches a discrete set of hardware settings against three separate stress profiles.
 function optimise(seed,selected){
  const cases=[...fixture,selected]
  const dev=noise(seed^0x29eb90,256)
  let best=null,total=0
  for(const m of [1.8,2,2.2])for(const k of [32,37,42,46,50,55])for(const z of [.10,.12,.16,.20,.24])for(let f=17;f<=27;f++)for(let force=8;force<=20;force++){
   total++
   const v=[m,k,z,f,force],t=stroke(...v)
   if(Math.abs(t-target)>width)continue
   const train=cases.map(c=>score(v,c,dev)),worst=Math.min(...train.map(x=>x.k)),rms=Math.max(...train.map(x=>x.rms))
   if(!best||worst>best.worst||worst===best.worst&&rms<best.rms)best={v,worst,rms}
  }
  const test=noise(seed^0x3921352,N)
  return {total,v:best.v,rows:cases.map(s=>[A,B,best.v].map(v=>score(v,s,test).rate))}
 }
 return {N,fixture,labels,target,width,compare,optimise,noise,score,A,B,stroke}
}
const E=engine(),root=document.getElementById('mm25'),find=id=>root.querySelector('#'+id),ranges=E.labels.map((_,i)=>find('s'+i))
const rate=x=>x.toFixed(2)+'%',delta=x=>(x>0?'+':'')+x.toFixed(2)
const get=()=>ranges.map(x=>+x.value)
function update(){
 const s=get(),seed=+find('seed').value
 ranges.forEach((v,i)=>find('v'+i).textContent='±'+s[i].toFixed(1)+'%')
 const k=E.fixture.findIndex(a=>a.every((v,i)=>v===s[i]))
 find('scenario').value=String(k<0?3:k)
 const {x,y,low,high}=E.compare(s,seed)
 find('rates').innerHTML=[x,y].map((r,i)=>'<div class="score"><span>'+(i?'B · Selected':'A · Start')+'</span><div class="track"><div class="present" style="width:'+r.rate+'%;background:var(--viz-series-'+(i+1)+')"></div></div><span class="num">'+rate(r.rate)+'</span></div>').join('')
 find('uncertainty').textContent='B − A  '+delta(y.rate-x.rate)+' percentage points · approximate 95% interval '+delta(low)+' to '+delta(high)
 if(g('variant').value==='search')clearDynamics();lab.search=null;g("searchSim").hidden=true;find('opt').replaceChildren()
 const u=E.noise(seed,E.N)
 find('ranks').innerHTML=E.labels.map((name,i)=>{
  const q=s.slice();q[i]=0
  return [name,E.score(E.A,q,u).rate-x.rate,E.score(E.B,q,u).rate-y.rate]
 }).sort((a,b)=>b[2]-a[2]).map(r=>'<tr><td>'+r[0]+'</td><td class="text-end">'+delta(r[1])+'</td><td class="text-end">'+delta(r[2])+'</td></tr>').join('')
}
function save(){
 try{localStorage.setItem('validation-variation',JSON.stringify({modelContent:{variation:get(),seed:+find('seed').value}}))}catch{}
}
function change(){
 if(+find('scenario').value<3)ranges.forEach((x,i)=>x.value=E.fixture[+find('scenario').value][i])
 update();save()
}
find('scenario').onchange=change
find('seed').onchange=()=>{update();save()}
ranges.forEach(x=>{x.oninput=update;x.onchange=save})
find('solve').onclick=()=>{
 const q=get(),seed=+find('seed').value
 const r=E.optimise(seed,q)
 lab.search=r.v;g("searchSim").hidden=false
 const [m,k,z,f,d]=r.v
 const duplicate=E.fixture.some(s=>q.every((a,i)=>s[i]===a))
 find('opt').innerHTML='<div class="line">C · '+m+' g · '+k+' N/m · damping '+z+' · '+f+' Hz · '+d+' mN</div><div class="text-small">Fresh holdout · 16,384 pairs per profile</div><table class="table table-sm"><thead><tr><th>Profile</th><th class="text-end">A</th><th class="text-end">B</th><th class="text-end">C</th></tr></thead><tbody>'+r.rows.slice(0,duplicate?3:4).map((row,i)=>'<tr><td>'+['All ±5%','Controlled drive','Damping dominates','Custom'][i]+'</td>'+row.map(v=>'<td class="text-end">'+rate(v)+'</td>').join('')+'</tr>').join('')+'</tbody></table><div class="text-small line">256 draws per profile for training. Only candidates with nominal stroke inside the band are eligible. Ties favour smaller worst-case RMS error. Simulated settings require a physical feasibility check.</div>'
}
function restore(state){
 const q=state?.modelContent
 if(q&&Array.isArray(q.variation)&&q.variation.length===5&&q.variation.every(v=>Number.isFinite(v)&&v>=0&&v<=20)&&[21,8388].includes(q.seed)){
  q.variation.forEach((v,i)=>ranges[i].value=v);find('seed').value=q.seed
 }
 update()
}

lab.study=()=>({variation:get(),seed:+find('seed').value,selected:lab.search});try{restore(JSON.parse(localStorage.getItem('validation-variation')))}catch{restore(null)}
})()

;

(()=>{
function traceEngine(){
 function parse(text){
  if(typeof text!=='string'||text.length>2000000)throw Error('Use a CSV under 2 million characters.')
  const lines=text.trim().split(/\r?\n/)
  if(lines.shift().trim()!=='time_s,position_mm')throw Error('Use time_s,position_mm as the column headers.')
  if(lines.length<48||lines.length>50000)throw Error('Use 48 to 50,000 samples.')
  const data=lines.map((l,i)=>{
   const pair=l.split(',').map(s=>s.trim())
   if(pair.length!==2||!pair.every(x=>/^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(x)&&Number.isFinite(+x)&&Math.abs(+x)<=1e10))throw Error('Invalid reading on row '+(i+2)+'.')
   return pair.map(Number)
  })
  return data
 }
 function synth(kind,freq){
  return Array.from({length:1001},(_,i)=>{
   const t=i/500
   let x=(kind==='fade'?1-.8*t/2:1)*.935*Math.sin(2*Math.PI*(freq+(kind==='off'?1:0))*t+.73)
   if(kind==='flat')return [t,8]
   if(kind==='clip')x=Math.max(-.51,Math.min(.51,x))
   return [t,8+.09*t+x+(kind==='distorted'?.33*Math.sin(4*Math.PI*freq*t):0)]
  })
 }
 function fit(data,f){
  const start=data[0][0],duration=data[data.length-1][0]-start
  const gram=Array.from({length:4},()=>[0,0,0,0,0])
  const rows=data.map(([t,x])=>{
   const phi=2*Math.PI*f*(t-start)
   const row=[1,(t-start)/duration-.5,Math.sin(phi),Math.cos(phi),x]
   for(let i=0;i<4;i++)for(let j=0;j<5;j++)gram[i][j]+=row[i]*row[j]
   return row
  })
  for(let k=0;k<4;k++){
   const p=gram[k][k]
   if(!(p>data.length*1e-9))throw Error('Sampling cannot resolve this fit.')
   for(let j=k;j<5;j++)gram[k][j]/=p
   for(let i=0;i<4;i++)if(i!==k){
    const a=gram[i][k]
    for(let j=k;j<5;j++)gram[i][j]-=a*gram[k][j]
   }
  }
  const c=gram.map(row=>row[4])
  const predicted=rows.map(r=>c.reduce((s,x,i)=>s+x*r[i],0))
  const err=rows.reduce((s,r,i)=>s+(predicted[i]-r[4])**2,0)
  const variance=rows.reduce((s,r)=>s+(r[4]-c[0]-c[1]*r[1])**2,0)
  return {predicted,stroke:Math.hypot(c[2],c[3]),drift:c[1]/duration,residual:Math.sqrt(err/data.length),fraction:variance>data.length*1e-16?Math.max(0,1-err/variance):0}
 }
 function inspect(data,f){
  if(!Number.isFinite(f)||f<=0||f>5000)throw Error('Enter a positive frequency up to 5,000 Hz.')
  const duration=data.at(-1)[0]-data[0][0]
  if(duration*f<6)throw Error('Use at least six drive cycles to compare both halves.')
  let gap=0
  for(let i=1;i<data.length;i++){
   const dt=data[i][0]-data[i-1][0]
   if(dt<=0)throw Error('Timestamps must increase strictly.')
   gap=Math.max(gap,dt)
  }
  if(gap*f>.25+1e-9)throw Error('Sampling gap exceeds a quarter cycle. Check timing or sample rate.')
  const mid=data.findIndex(r=>r[0]>=data[0][0]+duration/2)
  const full=fit(data,f)
  const early=fit(data.slice(0,mid),f).stroke,late=fit(data.slice(mid),f).stroke
  const variation=2*Math.abs(late-early)/Math.max(1e-10,late+early)
  const warnings=[]
  if(full.stroke<1e-7)warnings.push('No resolvable drive component')
  if(full.fraction<.95)warnings.push('Weak fit at the drive frequency')
  if(variation>.1)warnings.push('Amplitude changes between halves')
  if(full.residual>.15*full.stroke)warnings.push('Large residual relative to stroke')
  let flat=0,clip=false,maxError=0,peakIndex=0
  for(let i=0;i<data.length;i++){
   const err=Math.abs(data[i][1]-full.predicted[i])
   if(err>maxError){maxError=err;peakIndex=i}
   if(i<2)continue
   const a=data[i-2],b=data[i-1],c=data[i]
   const chord=a[1]+(c[1]-a[1])*(b[0]-a[0])/(c[0]-a[0])
   const curve=Math.min(1e-8,1e-3*f*f*(c[0]-a[0])**2)
   flat=Math.abs(b[1]-chord)<full.stroke*curve?flat+1:0
   if(flat>=2&&(data[i][0]-data[i-flat-1][0])*f>=.10)clip=true
  }
  if(full.stroke>1e-7&&clip)warnings.push('Linear span suggests clipping or interpolation')
  if(full.stroke>1e-7&&maxError>.55*full.stroke)warnings.push('Large local error at '+(data[peakIndex][0]-data[0][0]).toFixed(4)+' s')
  return {...full,maxError,peakIndex,variation,early,late,warnings,duration,fs:(data.length-1)/duration}
 }
 return {parse,synth,inspect}
}
const E=traceEngine(),root=document.getElementById('mm25trace'),el=k=>root.querySelector('#'+k)
const fmt=x=>x.toFixed(4)
lab.parse=E.parse;let last=null
function plot(){
 if(!last)return
 const {data,r,f}=last,start=data[0][0],end=Math.min(6/f,r.duration)
 const count=data.findLastIndex(d=>d[0]-start<=end+1e-10)+1
 const w=Math.max(225,Math.floor(root.clientWidth||580)),h=178
 const lo=Math.min(...data.slice(0,count).map(r=>r[1]),...r.predicted.slice(0,count))
 const hi=Math.max(...data.slice(0,count).map(r=>r[1]),...r.predicted.slice(0,count))
 const span=Math.max(.01,hi-lo),mid=(lo+hi)/2
 const left=w<345?59:76,right=w-9
 const x=t=>left+(right-left)*t/end,y=v=>75-(v-mid)*57/span
 function path(fit){
  let s=''
  for(let i=0;i<count;i+=Math.max(1,Math.floor(count/2000)))s+=(i?'L':'M')+x(data[i][0]-start).toFixed(2)+' '+y(fit?r.predicted[i]:data[i][1]).toFixed(2)
  return s
 }
 function tick(v){return Math.abs(v)>=1000?v.toExponential(0):v.toFixed(2)}
 const ticks=[mid+span*.5,mid,mid-span*.5].map(v=>'<path d="M'+left+' '+y(v)+'H'+right+'" stroke="var(--border)"/><text x="'+(left-6)+'" y="'+(y(v)+4)+'" text-anchor="end">'+tick(v)+'</text>').join('')
 el('wave').innerHTML='<svg width="100%" height="'+h+'" role="img" aria-label="First six cycles of the input and fitted signal" font-size="11" fill="currentColor">'+ticks+'<path d="'+path(false)+'" fill="none" stroke="var(--viz-series-1)" stroke-width="2.5"/><path d="'+path(true)+'" fill="none" stroke="var(--foreground)" stroke-width="1.6" stroke-dasharray="5 4"/><text x="'+left+'" y="157">0 s</text><text x="'+right+'" y="157" text-anchor="end">'+Number(end.toPrecision(4))+' s</text></svg>'
}
function clear(){last=null;g('transfer').hidden=true;g('transfermsg').textContent='';el('fitout').hidden=true;el('record').value='';el('status').textContent='Paste a recording and select Fit recording.'}
function fit(){
 clear()
 try{
  const kind=el('src').value,f=+el('freq').value
  const data=kind==='paste'?E.parse(el('raw').value):E.synth(kind,21),r=E.inspect(data,f)
  const decision=r.warnings.length?'Withhold · '+r.warnings.join(' · '):Math.abs(r.stroke-.943219)<=.09432?'Inside stroke band':'Outside stroke band'
  el('status').textContent=decision
  el('fitout').hidden=false
  const rows=[['Fitted peak',fmt(r.stroke)+' mm'],['Maximum error',fmt(r.maxError)+' mm'],['Residual RMS',fmt(r.residual)+' mm'],['Explained variation',(100*r.fraction).toFixed(2)+'%'],['First half',fmt(r.early)+' mm'],['Second half',fmt(r.late)+' mm'],['Drift',fmt(r.drift)+' mm/s'],['Mean sample rate',r.fs.toFixed(1)+' Hz'],['Samples',data.length]]
  el('metrics').innerHTML=rows.map(([k,v])=>'<tr><td>'+k+'</td><td class="text-end">'+v+'</td></tr>').join('')
  el('record').value=JSON.stringify({acquisition:kind==='paste'?acquisition:'simulation',source:kind==='paste'?'user CSV':'synthetic '+kind,frequency_Hz:f,time_s:r.duration,rows:data.length,target_mm:.943219,half_band_mm:.09432,fitted_peak_mm:r.stroke,max_error_mm:r.maxError,rms_mm:r.residual,drift_mm_s:r.drift,explained:r.fraction,half_peaks_mm:[r.early,r.late],decision},null,2)
  g('transfer').hidden=kind!=='paste'||r.warnings.length>0;last={data,r,f};plot()
 }catch(e){el('status').textContent=e.message}
}
el('src').onchange=()=>{const csv=el('src').value==='paste';el('custom').hidden=!csv;if(csv)clear();else fit()}
el('freq').oninput=()=>el('src').value==='paste'?clear():fit()
el('raw').oninput=()=>{acquisition='paste';clear()};el('apply').onclick=fit
if(typeof ResizeObserver!=='undefined')new ResizeObserver(plot).observe(root)
fit()
})()

;

(()=>{
function replayEngine(){
const limits=[[.5,5,.1],[10,100,1],[.02,1,.01],[0,100,1],[1,25,1]],sizes=[[512,256],[8192,1024],[65536,2048]]
const sample={version:'micromotion-batch-1',job:{robot:'capsule',output:0,v:[2,46,.12,22,12],locked:[false,false,false,false,false],spread:5,radius:12,target:.943219,band:.09432,seed:8388,size:2},index:46446,hits:1941,backend:'gpu'}
function uniform(seed,n){let result=new Float64Array(n);for(let i=0;i<n;i++){seed=(seed+0x6d2b79f5)|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t);result[i]=((t^t>>>14)>>>0)/4294967296}return result}
function candidate(j,index){
 if(!index)return j.v.slice()
 const u=uniform((j.seed^0x652ac37)+Math.imul((index-1)*j.v.length,0x6d2b79f5),j.v.length)
 return limits.map(([lo,hi,step],k)=>{if(j.locked[k])return j.v[k];const rad=(hi-lo)*j.radius/100;const first=Math.ceil((Math.max(lo,j.v[k]-rad)-lo)/step-1e-9),last=Math.floor((Math.min(hi,j.v[k]+rad)-lo)/step+1e-9);return first>last?j.v[k]:+(lo+step*(first+Math.floor(u[k]*(last-first+1)))).toFixed(9)})
}
function count(v,j,u,edge){
 const ranges=limits.map(([lo,hi],i)=>{const r=v[i]*j.spread/100,a=Math.max(lo,v[i]-r);return [a,Math.min(hi,v[i]+r)-a]})
 let hits=0
 const x=new Float64Array(5)
 for(let i=0;i<u.length;i+=5){
  for(let l=0;l<5;l++)x[l]=ranges[l][0]+ranges[l][1]*u[i+l]
  const w=x[3]*2*Math.PI/Math.sqrt(x[1]/(x[0]*.001))
  const amp=x[4]/x[1]/Math.hypot(1-w*w,2*x[2]*w)
  if(Math.abs(Math.abs(amp-j.target)-j.band)<=8*Number.EPSILON*Math.max(1,j.target,amp,j.band))edge.n++
   if(Math.abs(amp-j.target)<=j.band)hits++
 }
 return hits
}
function read(v){
 if(typeof v!=='string'||v.length>150000)throw Error('Use a result under 150,000 characters.')
 let a;try{a=JSON.parse(v)}catch{throw Error('Paste the full result JSON.')}
 const j=a?.job,ok=(n,lo,hi)=>Number.isFinite(n)&&n>=lo&&n<=hi,int=(n,m)=>Number.isInteger(n)&&ok(n,0,m)
 if(a?.version!=='micromotion-batch-1'||j?.robot!=='capsule'||j.output!==0)throw Error('Expected micromotion-batch-1 with capsule stroke output 0.')
 if(!Array.isArray(j.v)||j.v.length!==5||!j.v.every((x,i)=>ok(x,...limits[i]))||!Array.isArray(j.locked)||j.locked.length!==5||!j.locked.every(x=>typeof x==='boolean'))throw Error('Check the five inputs and lock settings.')
 if(!int(j.size,2)||!int(j.seed,4294967295)||!ok(j.radius,.01,100)||!ok(j.spread,0,50)||!ok(j.target,0,1e8)||!ok(j.band,1e-14,1e8))throw Error('Check the job size, seed, variation, radius and target band.')
 const [candidates,draws]=sizes[j.size]
 if(!int(a.index,candidates-1)||!int(a.hits,draws))throw Error('Index or hit count is outside the batch bounds.')
 const chosen=candidate(j,a.index)
 const extra=Object.keys(j).filter(k=>!Object.hasOwn(sample.job,k))
 if(extra.length)throw Error('Unexpected job fields. Verify the notebook version and job format.')
 if(a.reported!=null&&a.reported!==a.hits)throw Error('Conflicting hit counts in record.')
 for(const key of ['chosen','selected','settings','candidate','selected_settings']){
   if(Object.hasOwn(a,key)&&(!Array.isArray(a[key])||a[key].length!==5||a[key].some((v,i)=>!Number.isFinite(v)||Math.abs(v-chosen[i])>1e-6)))throw Error('Supplied settings conflict with the regenerated candidate.')
 }
 const edge={n:0},replay=count(chosen,j,uniform(j.seed^0x2f25a014,5*draws),edge)
 const hold=uniform(j.seed,5*16384)
 const base=count(j.v,j,hold,edge),test=count(chosen,j,hold,edge)
 const changes=Object.keys(sample.job).filter(k=>JSON.stringify(j[k])!==JSON.stringify(sample.job[k]))
 const job=Object.fromEntries(Object.keys(sample.job).map(k=>[k,j[k]]))
 return {version:a.version,job,chosen,nearBoundary:edge.n,index:a.index,hits:a.hits,reported:a.hits,replay,draws,candidates,base,test,n:16384,changes}
}
return {sample,read}
}
const E=replayEngine(),root=document.getElementById('mm25gpu'),el=k=>root.querySelector('#'+k)
function clear(){if(g('variant').value==='import')clearDynamics();el('summary').hidden=true;el('log').value='';el('verdict').textContent='Paste a capsule stroke result to check its settings and score.'}
const fmt=n=>n.toLocaleString('en-US')
function run(){
 clear()
 try{
  const demo=el('source').value==='demo',r=E.read(demo?JSON.stringify(E.sample):el('result').value)
  const s=r.chosen,j=r.job
  el('verdict').textContent=(r.reported===r.replay?'Training score reproduced.':'Score mismatch. Withhold this result until the job and numerical precision are checked.')+(demo?' Reference reconstructed from the reported run.':'')
  if(r.nearBoundary)el('verdict').textContent+=' Review '+r.nearBoundary+' precision-sensitive boundary evaluations.'
  const keys={v:'baseline settings',spread:'variation',band:'half-band',size:'batch size',radius:'search radius',locked:'locked inputs'}
  el('match').textContent=r.changes.length?'Different from the reference job · '+r.changes.map(k=>keys[k]||k).join(', ')+'. Keep these records separate.':r.index===E.sample.index?'Reference job and candidate match.':'Same job, different candidate index.'
  el('summary').hidden=false
  el('declared').textContent=fmt(r.reported)+' / '+fmt(r.draws)
  el('replayed').textContent=fmt(r.replay)+' / '+fmt(r.draws)
  el('settings').textContent='Index '+fmt(r.index)+' · '+s[0]+' g · '+s[1]+' N/m · damping '+s[2]+' · '+s[3]+' Hz · '+s[4]+' mN'
  for(const [name,bar] of [['base','barA'],['test','barB']]){
   const rate=100*r[name]/r.n
   el(name).textContent=fmt(r[name])+' / '+fmt(r.n)+' · '+rate.toFixed(2)+'%'
   el(bar).style.width=rate+'%'
  }
  const gain=100*(r.test-r.base)/r.n
  el('gain').textContent=(gain>0?'+':'')+gain.toFixed(2)+' percentage points at ±'+j.spread+'% variation. Target '+j.target+' ± '+j.band+' mm.'
  el('log').value=JSON.stringify({source:demo?'reconstructed':'pasted',provenance:'Local numerical replay only. Hardware and file origin unverified.',status:r.reported===r.replay?'reproduced':'mismatch',...r},null,2)
 }catch(e){el('verdict').textContent=e.message}
}
el('source').onchange=()=>{const own=el('source').value==='own';el('entry').hidden=!own;own?clear():run()}
el('result').oninput=clear;el('audit').onclick=run;run()
})()

;

(()=>{
function benchEngine(){
 const header='protocol,seed,blocks,block,order,A_mm,B_mm,C_mm'
 const code='stroke-ABC-8388-v1'
 function plan(seed,n){
  if(![8388,21,1001].includes(seed)||![6,12,24,60,120].includes(n))throw Error('Select a seed and block count.')
  let state=seed
  const a=[]
  for(let i=0;i<n;i+=6){
   const ord=['ABC','ACB','BAC','BCA','CAB','CBA']
   for(let k=5;k>0;k--){
    state=(1664525*state+1013904223)>>>0
    const j=Math.floor(state*(k+1)/4294967296)
    ;[ord[k],ord[j]]=[ord[j],ord[k]]
   }
   ord.forEach((order,k)=>a.push([code,seed,n,i+k+1,order].join(',')))
  }
  return a
 }
 function csv(seed,n,demo){
  return [header,...plan(seed,n).map((row,i)=>row+','+(demo?[(i%4===1?'FAIL':.922),(i%5===0?1.09:.967),(i===3?'NA':.94)].join(','): ',,'))].join(String.fromCharCode(10))
 }
 function parse(s){
  if(typeof s!=='string'||s.length>50000)throw Error('Use a sheet under 50,000 characters.')
  const rows=s.trim().split(/\r?\n/).map(row=>row.split(',').map(c=>c.trim()))
  if(rows.shift().join(',')!==header||!rows.length)throw Error('Keep the original eight-column CSV header and all planned blocks.')
  const seed=+rows[0][1],n=+rows[0][2],keys=plan(seed,n)
  if(rows.length!==n)throw Error('Keep all '+n+' blocks. Record unresolved readings as NA.')
  function score(x,i){
   if(x==='NA')return null
   if(x==='FAIL')return 0
   if(!/^(?:\d+(?:\.\d+)?|\.\d+)$/.test(x))throw Error('Enter a nonnegative peak in mm, FAIL or NA in block '+(i+1)+'.')
   if(+x>9.43219||(+x>0&&+x<.00943219))throw Error('Unexpected scale in block '+(i+1)+'. Confirm millimetres or record NA pending a calibration check.')
   return Math.abs(+x-.943219)<=.09432+1e-12?1:0
  }
  const data=rows.map((r,i)=>{
   if(r.length!==8||r.slice(0,5).join(',')!==keys[i])throw Error('Plan mismatch at block '+(i+1)+'. Check version, seed, count, block number and order.')
   return r.slice(5).map(x=>score(x,i))
  })
  const totals=[0,1,2].map(k=>{const hits=data.filter(r=>r[k]===1).length,missing=data.filter(r=>r[k]===null).length;const fails=rows.filter(r=>r[k+5]==="FAIL").length;return {hits,missing,fails,outside:n-hits-missing-fails,low:100*hits/n,high:100*(hits+missing)/n}})
  const pairs=[[2,0],[2,1],[1,0]].map(([a,b])=>{
   const d=data.filter(r=>r[a]!==null&&r[b]!==null)
   const wins=d.filter(r=>r[a]>r[b]).length,losses=d.filter(r=>r[a]<r[b]).length
   const count=wins+losses
   let term=2**-count,tail=term
   for(let k=1;k<=Math.min(wins,losses);k++){term*=(count-k+1)/k;tail+=term}
   return {pair:'ABC'[a]+' − '+'ABC'[b],complete:d.length,wins,losses,p:d.length?Math.min(1,6*tail):null}
  })
  return {seed,n,totals,pairs}
 }
 return {plan,csv,parse}
}
const root=document.getElementById('mm25bench'),el=k=>root.querySelector('#'+k),E=benchEngine()
const seed=()=>+el('rng').value,n=()=>+el('blocks').value,demo=()=>el('mode').value==='example'
function invalidate(){el('recordplan').value='';el('tablearea').hidden=true;el('checkstatus').textContent='Check the completed plan against the selected seed and block count.'}
function run(){
 invalidate()
 try{
  const r=E.parse(demo()?E.csv(seed(),n(),true):el('rawsheet').value)
  if(r.seed!==seed()||r.n!==n())throw Error('Select the seed and block count from the original plan.')
  const pending=r.totals.reduce((s,x)=>s+x.missing,0)
  el('checkstatus').textContent=(demo()?'Synthetic · ':'Imported · ')+r.n+' blocks · '+pending+' unresolved '+(pending===1?'reading':'readings')
  el('totals').innerHTML=r.totals.map((v,i)=>'<tr><td>'+'ABC'[i]+'</td><td class="text-end">'+v.hits+'</td><td class="text-end">'+v.fails+'</td><td class="text-end">'+v.missing+'</td><td class="text-end">'+v.low.toFixed(1)+(v.missing?'–'+v.high.toFixed(1):'')+'%</td></tr>').join('')
  el('pairs').innerHTML=r.pairs.map(v=>'<tr><td>'+v.pair+'</td><td class="text-end">'+v.complete+'</td><td class="text-end">'+v.wins+' / '+v.losses+'</td><td class="text-end">'+(v.p===null?'—':v.p<.001?'&lt;0.001':v.p.toFixed(3))+'</td></tr>').join('')
  el('recordplan').value=JSON.stringify({source:demo()?'synthetic':'user CSV',protocol:'stroke-ABC-8388-v1',units:['g','N/m','ratio','Hz','mN'],A:[2,46,.12,22,12],B:[2,37,.2,21,14],C:[2,32,.24,19,14],target_mm:.943219,half_band_mm:.09432,...r},null,2)
  el('tablearea').hidden=false
 }catch(e){el('checkstatus').textContent=e.message}
}
function change(){
 el('count').textContent=(3*n())+' runs · each of the six orders appears '+n()/6+' times'
 el('sheet').value=E.csv(seed(),n(),false);el('importer').hidden=demo();if(demo())run();else invalidate()
}
el('blocks').onchange=change;el('rng').onchange=change;el('mode').onchange=change;el('check').onclick=run;el('rawsheet').oninput=invalidate;change()
})()

;

(()=>{
function helixEngine(){
 const ref={fc:43.7,alpha:127.8/43.7}
 function response(f,fc){return f<=fc?f:fc*fc/(f+Math.sqrt((f-fc)*(f+fc)))}
 function parse(text){
  if(text.length>80000)throw Error('Use a shorter sweep.')
  const lines=text.trim().split(/\r?\n/)
  if(lines.shift().trim()!=='frequency_Hz,speed_um_s')throw Error('Expected frequency_Hz,speed_um_s.')
  if(lines.length<8||lines.length>1200)throw Error('Use 8 to 1,200 frequency points.')
  let prev=0
  return lines.map((line,i)=>{
   const cols=line.split(',').map(v=>v.trim())
   if(cols.length!==2||!cols.every(s=>/^(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(s)&&Number.isFinite(+s)))throw Error('Use positive frequencies and nonnegative speeds on row '+(i+2)+'.')
   const [f,y]=cols.map(Number)
   if(f<=prev||f<.01||f>10000||y>1e7)throw Error('Use increasing frequencies from 0.01 to 10,000 Hz and speeds up to 10⁷ µm/s.')
   prev=f;return [f,y]
  })
 }
 function fit(data){
  const train=data.filter((_,i)=>i%3!==1),test=data.filter((_,i)=>i%3===1)
  const first=train[0][0],last=train.at(-1)[0]
  function solve(fc){
   let xy=0,xx=0
   for(const [f,y] of train){const x=response(f,fc);xy+=x*y;xx+=x*x}
   const alpha=xy/xx
   const rms=rows=>Math.sqrt(rows.reduce((s,[f,y])=>s+(y-alpha*response(f,fc))**2,0)/rows.length)
   return {fc,alpha,train:rms(train),test:rms(test)}
  }
  let best=solve(last)
  const simple=solve(data.at(-1)[0])
  const shortlist=[]
  function consider(fc){const c=solve(fc);if(c.train<best.train)best=c;shortlist.push(c)}
  const step=Math.log(last/first)/400
  for(const [f] of train)consider(f)
  for(let i=1;i<400;i++)consider(first*Math.exp(i*step))
  for(const start of shortlist.sort((a,b)=>a.train-b.train).slice(0,12)){
   let span=step,local=start
   for(let k=0;k<8;k++){
    const centre=local.fc
    for(let i=-8;i<=8;i++){
     const x=centre*Math.exp(i*span/8)
     if(x<first||x>last)continue
     const r=solve(x);if(r.train<local.train)local=r
    }
    span/=8
   }
   if(local.train<best.train)best=local
  }
  const warnings=[]
  if(train.filter(([f])=>f<=best.fc).length<2||train.filter(([f])=>f>best.fc).length<2)warnings.push('Insufficient training coverage on both sides of step-out')
  if(!test.some(([f])=>f<best.fc)||!test.some(([f])=>f>best.fc))warnings.push('Holdout lacks both regimes')
  if(best.test>=simple.test-1e-10*Math.max(1,best.fc*best.alpha))warnings.push('No holdout improvement over a straight line')
  if(best.test>.15*best.alpha*best.fc)warnings.push('Holdout error exceeds 15% of the model peak')
  return {...best,warnings,linear:simple.test,points:train.length,held:test.length}
 }
 const example=Array.from({length:21},(_,i)=>{const f=4*(i+1);return [f,+(response(f,38)*2.6+1.8*Math.cos(i*1.9)).toFixed(3)]})
 return {ref,response,fit,parse,example}
}
const E=helixEngine(),root=document.getElementById('mm25helix'),el=k=>root.querySelector('#'+k)
let current
const fmt=v=>Number(v.toPrecision(4))
function plot(){
 if(!current)return
 const {data,r,max,paper}=current,fc=r.fc,speed=f=>r.alpha*E.response(f,fc),f=+el('drive').value
 const top=Math.max(1,speed(fc),...data.map(p=>p[1]))*1.08
 const width=Math.max(220,Math.floor(root.clientWidth||600)),left=55,right=width-16
 const X=v=>left+(right-left)*v/max,Y=v=>180-v/top*150
 const samples=Array.from({length:241},(_,i)=>max*i/240).concat(fc).sort((a,b)=>a-b)
 const path=samples.map((v,i)=>(i?'L':'M')+X(v).toFixed(2)+' '+Y(speed(v)).toFixed(2)).join('')
 const dots=data.map(([x,y],i)=>'<circle cx="'+X(x)+'" cy="'+Y(y)+'" r="'+(paper?4.5:3.1)+'" stroke="currentColor" stroke-width="1.25" fill="'+(!paper&&i%3===1?'none':'currentColor')+'"/>').join('')
 const yscale=[0,.5,1].map(k=>'<text x="'+(left-6)+'" y="'+(Y(k*top)+4)+'" text-anchor="end">'+fmt(k*top)+'</text><path d="M'+left+' '+Y(k*top)+'H'+right+'" stroke="var(--border)"/>').join('')
 el('chart').innerHTML='<svg width="100%" height="215" font-size="11" fill="currentColor" role="img" aria-label="Speed against frequency. Model peak at '+fmt(fc)+' Hz."><text x="'+left+'" y="14">Speed (µm/s)</text>'+yscale+'<path d="'+path+'" fill="none" stroke="var(--viz-series-1)" stroke-width="2.2"/>'+dots+'<path d="M'+X(f)+' 28V180" stroke="currentColor" stroke-dasharray="3 4"/><circle cx="'+X(f)+'" cy="'+Y(speed(f))+'" r="5.5" fill="none" stroke="var(--viz-series-2)" stroke-width="2.5"/><text x="'+left+'" y="201">0 Hz</text><text x="'+right+'" y="201" text-anchor="end">'+fmt(max)+' Hz</text></svg>'
 el('fread').textContent=fmt(f)+' Hz'
 el('pred').textContent=fmt(speed(f))+' µm/s · '+(f<=fc?'locked':'slipping')
}
function clear(){current=null;el('helout').hidden=true;el('helrecord').value='';el('msg').textContent='Paste a sweep and select Fit sweep.'}
function refresh(){
 const mode=el('kind').value,paper=mode==='paper'
 clear()
 try{
  const B=+el('field').value,eta=+el('eta').value
  el('bv').textContent=B+' mT';el('etav').textContent=eta+' mPa·s'
  const data=paper?[[43.7,127.8]]:mode==='demo'?E.example:E.parse(el('data').value)
  const r=paper?{...E.ref,fc:43.7*(B/8)*(2.5/eta),warnings:[]}:E.fit(data)
  const max=paper?Math.ceil(Math.max(90,1.7*r.fc)):data.at(-1)[0]
  el('drive').max=max;el('drive').step=Math.min(.001,max/10000);el('drive').value=Math.min(max,paper?+el('drive').value:r.fc)
  el('msg').textContent=r.warnings.length?'Withhold estimate · '+r.warnings.join(' · '):(paper?'Model':'Fitted')+' step-out '+fmt(r.fc)+' Hz · peak '+fmt(r.fc*r.alpha)+' µm/s'
  el('label').textContent=paper?'Filled point · published peak at 8 mT and 2.5 mPa·s. Line · model for selected conditions.':'Filled points · training. Open points · holdout. Line · fitted response.'
  el('stats').textContent=paper?'':r.held+' held-out points · RMS error '+fmt(r.test)+' µm/s · straight line '+fmt(r.linear)+' µm/s'
  el('helrecord').value=JSON.stringify({source:paper?'model anchored at one reported point':mode==='demo'?'synthetic':'user CSV',field_mT:paper?B:null,viscosity_mPa_s:paper?eta:null,...r},null,2)
  el('helout').hidden=false;current={data,r,max,paper};plot()
 }catch(e){el('msg').textContent=e.message}
}
el('kind').onchange=()=>{const kind=el('kind').value;el('sweep').hidden=kind!=='csv';el('params').hidden=kind!=='paper';if(kind==='csv')clear();else{el('drive').max=90;el('drive').value=43.7;refresh()}}
el('field').oninput=refresh;el('eta').oninput=refresh;el('drive').oninput=plot;el('fit').onclick=refresh;el('data').oninput=clear
if(typeof ResizeObserver!=='undefined')new ResizeObserver(plot).observe(root)
refresh()
})()

;
const samples=[]
function traceKey(csv){
 let a=5381,b=7
 for(const pair of lab.parse(csv))for(const c of pair.join(',')+';'){
  a=(Math.imul(33,a)^c.charCodeAt(0))>>>0
  b=(Math.imul(131,b)+c.charCodeAt(0))>>>0
 }
 return a+'-'+b
}
g('handoff').onclick=()=>{
 try{
 const fit=read('record')
 if(fit?.source!=='user CSV'||fit.decision.startsWith('Withhold'))throw Error('Use a recording that passed screening.')
 const key=Object.keys(models).find(k=>models[k][3]===fit.frequency_Hz)
 if(!key)throw Error('Fit at the actual reference drive of 22, 21 or 19 Hz.')
 if(fit.fitted_peak_mm>9.43219||fit.fitted_peak_mm<.00943219)throw Error('Check units before transferring this amplitude.')
 const block=checked('pair',1,+g('blocks').value),id=g('sampleID').value.trim()
 if(!Number.isInteger(block)||!id||id.length>48)throw Error('Use an integer block and a recording ID.')
 const recording=traceKey(g('raw').value)
 if(samples.some(x=>x.id===id||x.recording===recording))throw Error('Duplicate recording ID or trace.')
 const plan=g('sheet').value.split('\n'),lines=(g('rawsheet').value.trim()||g('sheet').value).split(/\r?\n/)
 if(lines.length!==plan.length||lines[0]!==plan[0]||lines.slice(1).some((l,i)=>l.split(',').length!==8||l.split(',').slice(0,5).join(',')!==plan[i+1].split(',').slice(0,5).join(',')))throw Error('Current bench input differs from the selected plan. Check order and seed.')
 const cells=lines[block].split(','),j=5+'ABC'.indexOf(key)
 if(cells[j].trim())throw Error('That cell is occupied. Review the bench CSV.')
 cells[j]=String(fit.fitted_peak_mm);lines[block]=cells.join(',')
 samples.push({block,key,id,fit,seed:+g('rng').value,blocks:+g('blocks').value,recording})
 g('rawsheet').value=lines.join('\n');g('mode').value='own';g('mode').onchange()
 g('transfermsg').textContent='Recorded '+key+' in block '+block+'. Open Bench trials to review.'
 }catch(e){g('transfermsg').textContent=e.message}
}
function navigate(){
 const v=g('route').value
 for(let i=1;i<=8;i++)g('view'+i).hidden=v!==String(i)
 if(v==='7'&&!lab.contact)runDynamics(false)
 if(v==='8'){g('bundle').value='';g('bookstatus').textContent=''}
}

g('compose').onclick=()=>{
 const packet={schema:'mm-research-2',study:lab.study(),reference:models,colab:read('log'),decay:lab.cal,contact:lab.contact,trace:read('record'),bench:read('recordplan'),swimmer:read('helrecord'),transfers:samples.map(({recording,...x})=>x)}
 g('bundle').value=JSON.stringify(packet,null,2)
 g('bookstatus').textContent='Record ready · '+samples.length+' trace transfers this session. Synthetic and imported results retain their source labels.'
}
if(typeof ResizeObserver!=='undefined')new ResizeObserver(()=>{if(g('route').value==='7')scrub()}).observe(root)
const menu=[...root.querySelectorAll('a[data-panel]')]
function openPanel(id,write=true){
 const a=menu.find(a=>a.dataset.panel===id)||menu[0]
 const n=a.dataset.panel
 if(write&&a.pathname!==location.pathname)history.pushState(null,'',a.pathname)
 for(const x of menu)if(x===a)x.setAttribute('aria-current','page');else x.removeAttribute('aria-current')
 if(n!=='2')g('device').querySelector('[data-stop]:enabled')?.click()
 g('route').value=n
 g('vtitle').textContent=a.lastChild.textContent
 document.title=g('vtitle').textContent+' · Validation lab · MicroMotion'
 g('vdesc').textContent=a.dataset.description
 g('notice').hidden=true
 navigate()
 if(n==='6'&&!lab.cal&&g('calsrc').value==='demo')fitDecay()
 if(n==='8')g('compose').click()
 if(write)window.scrollTo(0,0)
}
function fromLocation(){openPanel(menu.find(a=>a.pathname===location.pathname)?.dataset.panel,false)}
window.addEventListener('popstate',fromLocation)
for(const a of menu)a.onclick=e=>{
 if(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey||e.button!==0)return
 e.preventDefault();openPanel(a.dataset.panel)
}
g('route').onchange=()=>openPanel(g('route').value)
function model(key){g('variant').value=key;clearDynamics();openPanel('7')}
g('searchSim').onclick=()=>model('search')
g('calSim').onclick=()=>model('cal')
g('keepTrace').onclick=()=>{
 try{
  lab.parse(g('raw').value)
  download(g('raw').value,'MicroMotion-displacement.csv','text/csv')
 }catch(e){g('status').textContent=e.message}
}
function download(text,name,mime){
 const url=URL.createObjectURL(new Blob([text],{type:mime}))
 const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),3000)
}
g('downloadStudy').onclick=()=>{g('compose').click();download(g('bundle').value,'MicroMotion-validation.json','application/json')}
g('exportSheet').onclick=()=>download(g('sheet').value,'MicroMotion-ABC-'+g('rng').value+'.csv','text/csv')
function upload(id,limit,use){
 g(id).onchange=async e=>{
  const file=e.target.files[0];if(!file)return
  e.target.value=''
  try{
   g('notice').hidden=true
   if(file.size>limit)throw Error('File exceeds '+limit/1000+' kB.')
   const text=await file.text()
   use(text.replace(/^\uFEFF/,''))
  }catch(err){g('notice').hidden=false;g('notice').textContent=err.message}
 }
}
upload('uploadResult',150000,v=>{g('source').value='own';g('source').onchange();g('result').value=v;g('audit').click()})
upload('uploadBench',50000,v=>{g('mode').value='own';g('mode').onchange();g('rawsheet').value=v;g('check').click()})
upload('uploadDecay',180000,v=>{g('calsrc').value='user';g('calsrc').onchange();g('caldata').value=v;g('identify').click()})
fromLocation()
import('./validation-device.js').then(({mountDevice})=>{
 mountDevice(g('device'),(csvText,source)=>{
  g('src').value='paste';g('src').onchange();g('raw').value=csvText;acquisition=source
  g('apply').click()
 })
}).catch(()=>{g('device').textContent='Device input unavailable. Use Paste bench CSV below.'})
})()
