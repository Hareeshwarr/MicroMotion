import {audit,reference,paper} from './replication-core.js'
import {msd} from './trajectories-core.js'
export const examples={
 '10.21227/tk3a-1g56':{mode:'sampling',label:'Shear waves · camera timing',locator:'DataCite title and abstract',evidence:'300 Hz magnetic actuation',note:'The video compares microrobot-induced shear waves in a microchannel. The sampled sinusoid tests acquisition settings only. It does not reconstruct a measured displacement field.',path:'/bench/capture'},
 '10.1103/physreve.69.062901':{mode:'mobility',label:'Three-sphere swimmer · net travel',locator:'arXiv cond-mat/0402070v1 · Fig. 2 and Eqs. 4–7',evidence:'D = 10 R · stroke = 4 R · reported net = 0.16 R',note:'Integrate the four forward strokes using midpoint steps and Oseen mobility. Geometry stays fixed. Rounded stroke values may disagree with the reported total. A small step error alone cannot explain a mismatch.',path:'/replication'},
 '10.1007/s11071-022-07539-8':{mode:'capsule',label:'Capsule · progression repeats',locator:'Zhang et al. · Figure 13, separate sweeps',evidence:'15 Hz, 30%, 3.85 mm/s • 20 Hz, 50%, 2.99 mm/s',note:'Compare signed travel over elapsed time with one published peak. Each sweep fixed a different input. Matching frequency and duty alone cannot establish equivalent test conditions.',path:'/research/capsule'},
 ...Object.fromEntries([['10.6084/m9.figshare.33424420.v2','P2.8'],['10.6084/m9.figshare.33389575.v1','P5']].map(([id,group])=>[id,{mode:'track',group,label:'Microswimmers · '+group+' sampling',locator:'Sontakke · '+group+' trajectory subset · CC0',evidence:'25 fps · 0.2802 µm/px',note:'Compare mean squared displacement using every start frame and a thinned set at the same lag. Overlapping pairs are correlated. This reanalysis uses calibrated experimental tracks. The baseline is calculated here.',path:'/research/trajectories'}]))
}
export function extract(text){
 const re=/(?<![\p{L}\d.,])([−+-]?(?:\d+(?:\.\d+)?|\.\d+)(?:e[+-]?\d+)?)\s*(µm\/px|mm\/s|[µμu]m\/s|m\/s|mm|[µμu]m|nm|kHz|Hz|fps|ms|s|kPa|MPa|Pa|mN|N\/m|%|R)(?![\p{L}\d/])/gu
 const matches=[]
 for(const m of text.matchAll(re)){
  const value=Number(m[1].replace('−','-'))
  if(!Number.isFinite(value))continue
  matches.push({value,unit:m[2],literal:m[0],offset:m.index,context:text.slice(Math.max(0,m.index-34),m.index+m[0].length+34)})
  if(matches.length===60)break
 }
 return matches
}
export function convert({value,unit},target){
 const units={Hz:{Hz:1,kHz:1000},fps:{fps:1},mm:{mm:1,µm:.001,μm:.001,um:.001,nm:1e-6},s:{s:1,ms:.001},'mm/s':{'mm/s':1,'µm/s':.001,'μm/s':.001,'um/s':.001,'m/s':1000}}
 const factor=units[target]?.[unit]
 return typeof factor==='number'?value*factor:null
}
function check(value,min,max,integer=false){
 if(!Number.isFinite(value)||value<min||value>max||(integer&&!Number.isInteger(value)))throw Error('Check the input ranges and units.')
 return value
}
function compare(label,unit,baseline,observed,origin,detail,points,extra={}){
 if(!Number.isFinite(observed)||!Number.isFinite(baseline))throw Error('The comparison exceeds the numeric range.')
 const difference=observed-baseline
 return {label,unit,baseline,observed,difference,percent:baseline?100*difference/Math.abs(baseline):null,origin,detail,points,...extra}
}
export function run(mode,p,track){
 if(mode==='sampling'){
  const f=check(p.hz,.1,100000),fps=check(p.fps,1,1e6)
  const alias=Math.abs(f-fps*Math.round(f/fps))
  const samples=Array.from({length:Math.min(100,Math.floor(fps*4/f)+1)},(_,i)=>[i/fps,Math.cos(2*Math.PI*f*i/fps)])
  return compare('Apparent frequency','Hz',f,alias,'Synthetic cosine · ideal instantaneous frames',fps<=2*f?'At or below the Nyquist limit. Increase the camera rate above twice the drive frequency.':'Above the ideal sampling threshold. Check exposure, motion blur and harmonics separately.',samples,{samplesPerCycle:fps/f,nyquistHz:fps/2})
 }
 if(mode==='mobility'){
  const steps=check(p.steps,1,2048,true),r=audit({...reference,steps})
  return compare('Net displacement','R',paper[4],r.net,'Model vs published value','Absolute change after doubling resolution · '+r.convergence.toExponential(3)+' R',r.table.slice(1,5).map(([i,y,z])=>[i,y,z]),{convergence:r.convergence,geometry:{...reference,steps}})
 }
 if(mode==='track'){
  const lag=check(p.lag,8,32,true),stride=check(p.stride,2,8,true)
  if(!track||![2,4,8].includes(stride)||lag%8)throw Error('Select a source track and compatible lag.')
  const full=msd(track.samples,lag),thin=msd(track.samples,lag,stride)
  return compare('Mean squared displacement','µm²',full.value,thin.value,'Reanalysis · '+track.name,full.n+' full pairs and '+thin.n+' thinned pairs at '+lag/25+' s lag.',Array.from({length:lag/stride},(_,i)=>{const k=(i+1)*stride;return [k/25,msd(track.samples,k,stride).value,msd(track.samples,k).value]}),{full,thin,source:track.url})
 }
 if(mode==='capsule'){
  const [hz,duty,peak]=[[15,30,3.85],[20,50,2.99]][check(p.condition,0,1,true)]
  const rows=p.rows.trim().split(/\r?\n/).map(r=>r.split(',').map(x=>x.trim()?+x:NaN))
  if(rows.length!==5||rows.some(r=>r.length!==2||!r.every(Number.isFinite)||r[1]<=0||Math.abs(r[0]/r[1])>1e8))throw Error('Enter five rows with signed millimetres, then positive seconds, separated by a comma.')
  const v=rows.map(([x,t])=>x/t),avg=v.reduce((a,b)=>a+b,0)/5
  const sd=Math.sqrt(v.reduce((a,b)=>a+(b-avg)**2,0)/4)
  return compare('Mean progression','mm/s',peak,avg,p.synthetic?'Synthetic practice · includes any edits':'Manual entries · conditions unverified',hz+' Hz · '+duty+'% duty · sample SD '+sd.toPrecision(4)+' mm/s',v.map((y,i)=>[i+1,y,peak]),{sd,hz,duty})
 }
 if(mode!=='speed')throw Error('Unknown calculation')
 const v=check(p.travel,-1e7,1e7)/check(p.duration,1e-6,1e7),target=check(p.target,-1e8,1e8)
 return compare('Mean speed along axis','mm/s',target,v,'Manual comparison · conditions unverified','Signed displacement divided by elapsed time. The line is a constant-speed interpolation.',[[0,0,0],[p.duration,p.travel,target*p.duration]])
}
