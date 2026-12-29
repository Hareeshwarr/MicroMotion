import {phases,pulse} from './witness-phase.js'
import {$,download,el} from './world-ui.js'
import {meters,scope,button,num} from './scope.js'
const fields=['Rate','Duty','Duration','Amp','Threshold'].map(k=>$('ws'+k)),slider=$('wsPhase')
let sweep,rows
function render(){
 if(!sweep)return
 const i=+slider.value,[hz,duty,d,h,limit]=fields.map(x=>+x.value)
 const {period,peaks,samples,width}=sweep
 const pad=Math.max(width/2,Math.min(period*1.2,d)),lo=-pad,hi=d+pad
 const points=Array.from({length:401},(_,j)=>{const t=lo+(hi-lo)*j/400;return [t,pulse(t,d,h)]})
 const dots=samples(i).filter(([t])=>t>=lo&&t<=hi)
 $('wsRead').textContent='Phase '+i+' / 256 · '+(peaks[i]>limit?'Detected':'Missed')
 scope('wsPlot',[{points},{points:[[lo,limit],[hi,limit]],dash:'4 4',color:'var(--secondary)'},{points:dots,dots:true,color:'var(--signal)'}],'Time (ms) · displacement (mm)','Simulated round trip and exposure-averaged samples',[lo,hi])
 meters('wsValues',[['Recorded peak',num(peaks[i])+' mm'],['Exposure',num(width)+' ms'],['Missed phases',256-sweep.hits+' / 256']])
 $('wsDecision').textContent=sweep.hits===256?'All tested phases detect this pulse. Check sensitivity to smaller excursions.':sweep.hits===0?'Every phase misses this pulse. Check the threshold and exposure time.':'This rate misses some start times. Select a row to compare another rate.'
}
function update(){
 sweep=null;rows=[];$('wsTable').replaceChildren()
 const invalid=fields.find(x=>x.value===''||x.validity.rangeUnderflow||x.validity.rangeOverflow||!Number.isFinite(+x.value))
 for(const k of ['wsBest','wsWorst','wsExport','wsPhase'])$(k).disabled=!!invalid
 if(invalid){
  for(const k of ['wsPlot','wsValues','wsRead'])$(k).replaceChildren()
  $('wsDecision').textContent='Enter a value between '+invalid.min+' and '+invalid.max+' for '+invalid.parentElement.textContent+'.';return
 }
 const [hz,...args]=fields.map(x=>+x.value)
 for(const rate of [...new Set([15,30,60,120,240,500,1000,hz])].sort((a,b)=>a-b)){
  const s=phases(rate,...args);if(rate===hz)sweep=s
  const row=button('',()=>{fields[0].value=rate;update()})
  row.className='wt-row';row.setAttribute('aria-pressed',String(hz===rate))
  const bar=el('progress');bar.value=s.hits;bar.max=256;bar.setAttribute('aria-label','Detected phases')
  row.append(el('span',rate+' Hz'),bar,el('span',(100*s.hits/256).toFixed(1)+'%'))
  $('wsTable').append(row)
  s.peaks.forEach((peak,i)=>rows.push([rate,...args,i,peak,Number(peak>args[3])]))
 }
 render()
}
fields.forEach(x=>x.oninput=update);slider.oninput=render
$('wsWorst').onclick=()=>{slider.value=sweep.worst;render()}
$('wsBest').onclick=()=>{slider.value=sweep.best;render()}
$('wsExport').onclick=()=>download('simulated-phase-sweep.csv','hz,exposure_percent,duration_ms,peak_mm,threshold_mm,phase_index,recorded_mm,detected\n'+rows.join('\n'),'text/csv')
window.addEventListener('resize',render)
update()
