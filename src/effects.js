import {offerEvidence} from './investigations.js'
import {robots} from './library.js'
import {encode,robotFor} from './tolerance-core.js'
import {config,analyse} from './effects-core.js'
const $=id=>document.getElementById(id),put=(id,v)=>$(id).textContent=v
const fmt=x=>Number(x.toPrecision(4)),score=x=>x===null?'—':x.toFixed(3),width=x=>Math.max(0,Math.min(100,100*x))
let s=config(new URLSearchParams(location.search)),r,report
const query=()=>new URLSearchParams(encode(s)).toString()
function setup(){
 r=robotFor(s.robot);$('effectRobot').value=r.id
 $('effectOutput').replaceChildren(...r.parts.map((t,i)=>new Option(t.out+' '+t.unit,i)))
 $('effectOutput').value=s.output;$('effectSeed').value=s.seed;$('effectN').value=s.n
 $('effectImg').src='/models/'+r.id+'.webp'
 put('effectName',r.name);put('effectTheory',r.model);put('effectScale',r.size+' · '+r.drive)
 $('effectInputs').innerHTML=r.inputs.map(([name,u,lo,hi],i)=>`<div class="inputGrid"><label for="x${i}">${name} ${u}</label><input id="x${i}" type="number" min="${lo}" max="${hi}" step="${r.id==='chain'&&i===2?'1':'any'}" value="${s.v[i]}" required><input aria-label="${name} tolerance percent" type="number" id="tol${i}" min="0" max="50" step="any" value="${s.tolerances[i]}" required></div>`).join('')
 compute()
}
function compute(){
 const data=report=analyse(s),unit=r.parts[s.output].unit
 $('effectResults').hidden=false
 put('effectStatus',data.evaluations.toLocaleString()+' model evaluations · '+r.parts[s.output].out)
 put('effectRange','Median '+fmt(data.quantiles[1])+' '+unit+' · central 90% from '+fmt(data.quantiles[0])+' to '+fmt(data.quantiles[2])+' '+unit)
 put('effectRead',data.ranks.length?'Select an input to halve its tolerance.':'Constant output. Variance shares are undefined. Increase a relevant tolerance or change a zero input.')
 put('effectChange','')
 $('effectBars').replaceChildren()
 for(const row of data.ranks){
 const {i,first,total,se}=row,b=document.createElement('button')
 b.className='fl-bar'
 b.innerHTML='<span>'+r.inputs[i][0]+'</span><code>'+[first,total,se].map(score).join(' / ')+'</code><i style="width:'+width(total)+'%"></i><i style="width:'+width(first)+'%"></i>'
 b.onclick=()=>{
 for(const other of $('effectBars').children)other.setAttribute('aria-pressed',other===b)
 const tolerances=s.tolerances.map((v,j)=>i===j?v/2:v)
 const alt=analyse({...s,tolerances})
 put('effectChange',r.inputs[i][0]+' · ±'+s.tolerances[i]+'% → ±'+tolerances[i]+'% changes output SD from '+fmt(data.sd)+' to '+fmt(alt.sd)+' '+unit+'.')
 }
 $('effectBars').append(b)
 }
 $('effectBars').firstChild?.click()
 offerEvidence('effectGo',r.name+' · '+r.parts[s.output].out+' · '+(data.ranks.length?'Leading total effect '+r.inputs[data.ranks[0].i][0]+' '+score(data.ranks[0].total):'No variance')+' · '+location.origin+location.pathname+'?'+query())
 $('effectGo').href='/tolerances?'+query()
 history.replaceState({},'',location.pathname+'?'+query())
}
$('effectRobot').onchange=$('effectDefault').onclick=()=>{s=config(new URLSearchParams({robot:$('effectRobot').value}));setup()}
$('effectForm').oninput=()=>{$('effectResults').hidden=true;put('effectRange','');put('effectStatus','Run to calculate the new settings.')}
$('effectOutput').onchange=()=>$('effectForm').requestSubmit()
$('effectForm').onsubmit=e=>{
 e.preventDefault()
 s={...s,v:r.inputs.map((_,i)=>+$('x'+i).value),tolerances:r.inputs.map((_,i)=>+$('tol'+i).value),n:+$('effectN').value,seed:+$('effectSeed').value,output:+$('effectOutput').value}
 compute()
}
$('effectShare').onclick=async()=>{try{await navigator.clipboard.writeText(location.href);put('effectStatus','Settings link copied.')}catch{put('effectStatus','Copy the current URL to share the settings.')}}
$('effectCSV').onclick=()=>{
 const arr=['model,response,input,centre,tolerance_pct,low,high,first,total,total_se,seed,pairs']
 r.inputs.forEach(([name],i)=>{const t=report.ranks.find(x=>x.i===i);arr.push([r.id,r.parts[s.output].out,name,s.v[i],s.tolerances[i],...report.ranges[i],t?.first,t?.total,t?.se,s.seed,s.n].join(','))})
 const a=document.createElement('a');a.download=r.id+'-sensitivity.csv';a.href=URL.createObjectURL(new Blob([arr.join('\n')],{type:'text/csv'}));a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000)
}
setup()
