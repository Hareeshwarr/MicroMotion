import {initialValues} from './library.js'
// Planar Langevin drift-diffusion in µm and seconds. The deterministic velocity
// is axial. All paths use independent samples from the same seeded generator.
export function transport(r,v,seed=8388,count=400){
 const [a,b]=r.solve(v),tau=r.id==='janus'?v[2]:0
 const radius=tau?v[3]:v[3]*v[2],eta=v[4]
 const D=r.id==='tracer'?a:1.380649e-23*298.15/(6*Math.PI*eta*.001*radius*1e-9)*1e12
 const velocity=tau?v[1]*2.5/eta:r.id==='chain'?b:0
 const T=tau?v[0]:r.id==='tracer'?v[4]:5,dt=T/100,sigma=Math.sqrt(2*D*dt)
 const X=new Float64Array(count),Y=new Float64Array(count)
 let state=seed>>>0,limit=.001
 const rand=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)+.5)/4294967296
 const frames=[],rows=[]
 let prev=0
 for(let j=0;j<=100;j++){
  const t=j*dt,expected=tau?velocity*tau*(1-Math.exp(-t/tau)):velocity*t
  let mean=0,m2=0
  for(let k=0;k<count;k++){
   if(j){
    const amp=sigma*Math.sqrt(-2*Math.log(rand())),theta=2*Math.PI*rand()
    X[k]+=expected-prev+amp*Math.cos(theta);Y[k]+=amp*Math.sin(theta)
   }
   mean+=X[k];m2+=(X[k]-expected)**2+Y[k]**2
   limit=Math.max(limit,Math.abs(Y[k]),Math.abs(X[k]-expected))
  }
  prev=expected
  frames.push({x:X.slice(),y:Y.slice()})
  rows.push([t,mean/count,expected,Math.sqrt(m2/count),Math.sqrt(4*D*t)])
 }
 return {D,frames,rows,limit}
}
export function transportPage({r,q,sliders,read,settings,paint,tab,robots,act,swap,save,download,n,Play,Bookmark,Download,RotateCcw}){
 const v=read(q,r.inputs,initialValues(r))
 let seed=Number(q.get('seed'))>>>0||8388,frame=100,result,raf
 const state=()=>settings(v,{particle:r.id,seed})
 paint(`<div class="title12"><h1>Nano transport</h1><div class="actions12">${act('save12',Bookmark,'Save trial')}${act('resample12',RotateCcw,'Resample','primary')}</div></div>
 <nav class="rigs12">${robots.filter(x=>x.scale==='Nano').map(x=>tab(x.name,'/transport?particle='+x.id,x===r)).join('')}</nav>
 <div class="bench12"><div><div class="panel12">
 <div class="line12"><h2>400 trajectories</h2><output id="timestamp12"></output></div>
 <canvas id="cloud12" width="1120" height="660" aria-label="Particle distribution centred on expected drift"></canvas>
 <div class="line12">${act('animate12',Play,'Replay')}<input id="frame12" aria-label="Trajectory time" type="range" min="0" max="100" value="100">${act('export12',Download,'CSV')}</div>
 <p>The crosshair follows the expected axial drift. The ring marks the theoretical root mean square spread in two dimensions.</p></div>
 <div id="scores12"></div>
 <details class="model12" open><summary>Motion model</summary><p>Overdamped, independent particles in an unbounded fluid. Each time step adds prescribed drift and two normal displacements with variance 2DΔt. D follows Stokes–Einstein. The plotted spread is measured from the expected centre.</p><p>${r.id==='chain'?'The beads remain aligned. The chain uses its half-length as a spherical diffusion proxy, with slender-body drag for axial drift.':r.id==='janus'?'The motor maintains a fixed heading while the drive decays. Rotational diffusion is excluded.':'The coated core contributes its full hydrodynamic radius. There is no imposed drive.'} No interactions or hardware measurements.</p></details></div>
 <div><div class="panel12"><div class="line12"><h2>Parameters</h2><a href="/robots/${r.id}" id="model12">Robot model ↗</a></div><div id="controls12"></div><label class="line12">Seed <input id="seed12" type="number" min="1" max="4294967295" step="1" value="${seed}"></label></div></div></div>`)
 const $=id=>document.getElementById(id),canvas=$('cloud12'),ctx=canvas.getContext('2d')
 function draw(){
  const {D,frames,rows,limit}=result,{x,y}=frames[frame],s=295/limit
  const [time,mean,expected,spread,target]=rows[frame]
  const light=document.documentElement.dataset.theme==='light'
  $('frame12').value=frame;$('timestamp12').textContent='T+'+time.toFixed(2)+' s'
  ctx.clearRect(0,0,1120,660)
  ctx.lineWidth=1.5;ctx.strokeStyle=light?'#0002':'#fff2'
  ctx.beginPath()
  for(let j=-5;j<=5;j++){
   ctx.moveTo(560+j*100,0);ctx.lineTo(560+j*100,660)
   ctx.moveTo(0,330+j*100);ctx.lineTo(1120,330+j*100)
  }
  ctx.stroke()
  ctx.strokeStyle=light?'#0008':'#fff8'
  ctx.beginPath();ctx.arc(560,330,target*s,0,Math.PI*2);ctx.stroke()
  ctx.fillStyle=light?'#155077ad':'#c1e5ffcb'
  for(let k=0;k<x.length;k++){
   ctx.beginPath();ctx.arc(560+(x[k]-expected)*s,330-y[k]*s,4,0,Math.PI*2);ctx.fill()
  }
  ctx.fillStyle=light?'#111':'#fff'
  ctx.fillRect(548,329,24,2);ctx.fillRect(559,318,2,24)
  ctx.font='23px monospace';ctx.fillText(n(100/s)+' µm',22,606);ctx.fillRect(22,622,100,3)
  $('scores12').innerHTML=[['D',n(D)+' µm²/s'],['Mean axial travel',n(mean)+' µm'],['Expected axial travel',n(expected)+' µm'],['Sample RMS spread',n(spread)+' µm'],['Expected RMS spread',n(target)+' µm']].map(([label,x])=>`<div class="line12">${label}<output>${x}</output></div>`).join('')
 }
 const stop=()=>{cancelAnimationFrame(raf);raf=null;$('animate12').textContent='Replay'}
 const refresh=()=>{stop();result=transport(r,v,seed);frame=100;draw();swap(state());$('model12').href='/robots/'+r.id+'?'+new URLSearchParams(settings(v,{}))}
 sliders(r.inputs,v,refresh)
 $('frame12').oninput=e=>{stop();frame=+e.target.value;draw()}
 $('animate12').onclick=()=>{
  if(raf){stop();return}
  const start=performance.now()
  $('animate12').textContent='Pause'
  function step(now){frame=Math.max(0,Math.min(100,Math.floor((now-start)/40)));draw()
   if(frame===100)stop();else raf=requestAnimationFrame(step)}
  raf=requestAnimationFrame(step)
 }
 $('seed12').onchange=e=>{seed=(+e.target.value>>>0)||8388;e.target.value=seed;refresh()}
 $('resample12').onclick=()=>{seed=(seed+1)>>>0||1;$('seed12').value=seed;refresh()}
 const table=()=>[['time_s','mean_x_um','expected_x_um','rms_um','expected_rms_um'],...result.rows]
 $('export12').onclick=()=>download(r.id+'-'+seed+'.csv',table().map(row=>row.join(',')).join('\n'))
 $('save12').onclick=()=>save('snapshot',r.name+' · seed '+seed,{module:'ParticleBench',state:{settings:state(),source:'Planar drift and diffusion',table:table(),results:result.rows.at(-1)}},'400 simulated trajectories. Quantities in µm and seconds.')
 refresh()
 const obs=new MutationObserver(draw);obs.observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']})
 return ()=>{stop();obs.disconnect()}
}
