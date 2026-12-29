(()=>{
const $=id=>document.getElementById(id), set=(id,v)=>$(id).textContent=v
let f,d,v,synthetic=false
function timing(){
 const x=+$('freq').value,y=+$('duty').value,w=y*1.7,t=1000/x
 set('hz',x+' Hz');set('pct',y+'%')
 $('wave').setAttribute('d',[42,212].map(a=>'M'+a+' 120V40h'+w+'V120H'+(a+170)).join(' '))
 set('mid',t.toFixed(2)+' ms');set('end',(2*t).toFixed(2)+' ms')
 set('timing',(t*y/100).toFixed(2)+' ms on · '+(t*(1-y/100)).toFixed(2)+' ms off'+(x===f&&y===d?'':' · Exploratory pulse only. Reference stays fixed. No speed prediction.'))
}
function reset(){
 $('freq').value=f;$('duty').value=d;timing()
}
function select(){
 ;[f,d,v]=$('condition').selectedIndex?[20,50,2.99]:[15,30,3.85]
 set('reason',f===15?'Duty was held at 30% while frequency varied.':'Frequency was held at 20 Hz while duty varied. Both inputs differ between the two peaks.')
 set('speed',v+' mm/s');set('advance',(v/f).toFixed(4)+' mm')
 reset(); analyze()
}
function analyze(){
 const raw=$('runs').value.trim(),rows=raw.split(/\r?\n/).map(line=>line.split(',').map(s=>s.trim()?Number(s):NaN))
 $('report').disabled=true;$('bars').replaceChildren()
 set('origin',synthetic?'Synthetic practice data, including edits. Clear before entering measurements.':raw?'Manual entry · verify conditions independently.':'')
 if(!raw||rows.length!==5||rows.some(r=>r.length!==2||!r.every(Number.isFinite)||r[1]<=0||Math.abs(r[0]/r[1])>1e8)){
 set('stats',raw?'Use five numeric pairs with positive durations.':'Load practice runs or enter your measurements.');return
 }
 const a=rows.map(([m,t])=>m/t),mean=a.reduce((x,y)=>x+y)/5,sd=Math.sqrt(a.reduce((s,x)=>s+(x-mean)**2,0)/4)
 const low=Math.min(0,...a),range=Math.max(v,...a)-low
 $('bars').innerHTML=[v,...a].map((x,i)=>'<div>'+(i?'R'+i:'Paper')+'<section style="display:block;border:none;background:var(--line)"><span style="display:block;left:'+100*(Math.min(0,x)-low)/range+'%;width:'+100*Math.abs(x)/range+'%"></span></section>'+x.toFixed(3)+'</div>').join('')
 const stats='Mean '+mean.toFixed(3)+' mm/s · Sample SD '+sd.toFixed(3)+' mm/s · Difference from paper '+((mean-v)/v*100).toFixed(2)+'%'
 set('stats',stats);$('report').disabled=false
 $('report').onclick=()=>{
 const body=['# Capsule progression','Zhang et al. Fig. 13 https://doi.org/10.1007/s11071-022-07539-8','Reference '+f+' Hz, '+d+'% duty, '+v+' mm/s',$('origin').textContent,'Travel (mm), duration (s), speed (mm/s)',...rows.map((r,i)=>[...r,a[i]].join(', ')),stats,'Descriptive comparison only. Setup equivalence and hardware accuracy unverified.'].join('\n\n')
 const link=document.createElement('a');link.href=URL.createObjectURL(new Blob([body],{type:'text/markdown'}));link.download='progression.md';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),2000)
 }
}
$('practice').onclick=()=>{synthetic=true;$('runs').value='36,10\n38,10\n37,10\n35,10\n39,10';analyze()}
$('clearRuns').onclick=()=>{synthetic=false;$('runs').value='';analyze()}
$('runs').oninput=analyze;$('freq').oninput=$('duty').oninput=timing
$('condition').onchange=select;$('resetPulse').onclick=reset;select()
})()
