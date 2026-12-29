import {$,el,download} from './world-ui.js'
import {lines,meters,num} from './scope.js'
import {stress,nominal,bounds,thresholds} from './optical-stress.js'
const ids=Object.keys(nominal)
let result,selected
function choose(i){
 selected=i
 const {spacing,limit,held:d}=result.grid[i]
 for(const b of $('oxGrid').querySelectorAll('button'))b.setAttribute('aria-pressed',String(+b.dataset.index===i))
 $('oxChoice').textContent=spacing+' px · '+limit+' px'
 const px=x=>x==null?'—':num(x)+' px'
 meters('oxMeters',[['Kept',d.kept+' / '+d.n],['Over 2 px',d.bad],['Cost / 100',(100*d.loss).toFixed(1)]])
 lines('oxResults',[['Raw RMSE',px(d.raw)],['Translation RMSE',px(d.shift)],['Two-point RMSE',px(d.rmse)],['Slips rejected',d.slipped?d.caught+' / '+d.slipped:'No slips'],['Other rejections',d.n-d.kept-d.caught]])
}
function draw(){
 const grid=$('oxGrid')
 grid.replaceChildren(el('span','px'),...thresholds.map(x=>el('span',x)))
 const max=Math.max(.01,...result.grid.map(r=>r.design.loss))
 result.grid.forEach(({spacing,limit,design},i)=>{
  if(i%6===0)grid.append(el('span',spacing))
  const value=(100*design.loss).toFixed(1),b=el('button',value)
  b.type='button';b.dataset.index=i
  b.title=spacing+' px spacing · '+limit+' px limit · cost '+value
  b.setAttribute('aria-label',b.title+(i===result.index?' · best design':''))
  b.style.setProperty('--level',Math.round(4+(1-design.loss/max)*30)+'%')
  if(i===result.index)b.className='ox-best'
  b.onclick=()=>choose(i);grid.append(b)
 })
 choose(result.index)
}
function run(){
 try{
  result=stress(Object.fromEntries(ids.map(k=>[k,$('ox-'+k).valueAsNumber])))
  draw()
  $('oxState').textContent='Selected on design trials. Inspect other cells to compare.'
  $('oxBest').disabled=$('oxExport').disabled=false
 }catch(e){$('opStatus').textContent=e.message}
}
function reset(){
 ids.forEach(k=>{const b=$('ox-'+k);b.min=bounds[k][0];b.max=bounds[k][1];b.value=nominal[k]})
 run()
}
$('opOrigin').textContent='Synthetic coordinates'
$('oxForm').oninput=()=>{
 $('oxState').textContent='Inputs changed. Run again to update the displayed results.'
 $('oxExport').disabled=true
}
$('oxForm').onsubmit=e=>{e.preventDefault();run()}
$('oxBest').onclick=()=>choose(result.index)
$('oxRestore').onclick=reset
$('oxExport').onclick=()=>download('reference-study.json',JSON.stringify({...result,selected},null,2))
reset()
