import clip from './optical-example.json'
import {drawAnchors,drawBench} from './optical-render.js'
import {svgMarker} from './optic-ui.js'
import {applyMotion} from './optical-motion.js'
import {events,criteria} from './optical-events.js'
import {reportHTML} from './optical-report.js'
import {$,el,download} from './world-ui.js'
import {button,num,scope} from './scope.js'
const ctx=$('ocFrame').getContext('2d'),slider=$('ocSlider'),list=$('ocList'),choices=$('ocOptions')
const {issues}=events(clip),{audit}=applyMotion(clip,clip.motion)
const prompts=[
 ['The target goes missing. What can you infer?','Its speed is zero','Its position is unknown',1,'The marker is hidden for two frames. Leave the gap visible and check identity when it returns.'],
 ['Why does the blue trace flatten?','The corrected marker barely moves','The camera has stopped',0,'The camera still moves. A and B remove that motion and C stays within tolerance. A second measurement would help distinguish a real stop from a frozen tracker.'],
 ['Why are these positions excluded?','The target leaves the image','The reference check fails',1,'Reference B shifts while the target remains visible. Correcting against B makes C appear to move, so the check rejects the positions.']
]
let index=1,answers=[],timer
function pause(){clearInterval(timer);timer=null;$('ocPlay').textContent='Play'}
function paint(){
 const i=+slider.value,[t,x]=clip.rows[i],marks=clip.motion.samples[i]
 drawBench(ctx,clip,i);drawAnchors(ctx,marks.slice(1))
 if(marks[0])svgMarker(ctx,...marks[0])
 $('ocTime').textContent='Frame '+(i+1)+' / 120 · '+num(t)+' s'
 $('ocPosition').textContent=x==null?'No accepted position':num(x)+' px · C error '+num(audit[i].residual)+' px'
 const raw=clip.rows.flatMap(([a],j)=>{const p=clip.motion.samples[j][0];return p?[[a,p[0]]]:[]})
 const corrected=clip.rows.flatMap(([a,b])=>b==null?[]:[[a,b]])
 scope('ocPlot',[{points:raw,dots:true,color:'var(--secondary)'},{points:corrected,dots:true,color:'var(--signal)'},{points:[[t,100],[t,700]],dash:'3 4'}],'Time (s) · horizontal position in px','Camera and corrected marker position')
}
function question(i){
 pause();index=i;const e=issues[i]
 slider.value=Math.floor((e.i+e.j)/2);paint()
 for(const [j,b] of Array.from(list.children).entries()){
  b.setAttribute('aria-pressed',String(i===j))
  b.lastChild.textContent=answers[j]===prompts[j][3]?'✓':'›'
 }
 const [title,left,right,correct,explanation]=prompts[i]
 $('ocQuestion').textContent=title
 choices.replaceChildren(...[left,right].map((text,j)=>{
  const b=button(text,()=>{answers[i]=j;question(i)})
  b.setAttribute('aria-pressed',String(answers[i]===j));return b
 }))
 $('ocAnswer').textContent=answers[i]==null?'':answers[i]===correct?explanation:'Check the fixed markers and compare the traces, then try again.'
 const count=prompts.filter((p,k)=>p[3]===answers[k]).length
 $('ocProgress').textContent=count+' of 3 explained'
 $('ocNext').textContent=count===3?'HTML report ↓':'Next interval →'
}
const project={schema:'mm.review.1',title:'Did the capsule stop?',snapshot:{clip,rules:criteria,calibration:{xs:[120,200,280,360,440,520,600,680],pitch:5}},notes:issues.map((e,i)=>({frame:e.i,role:'Study',closed:false,text:prompts[i][4]}))}
issues.forEach((e,i)=>{
 const b=button('',()=>question(i));b.append(el('span','0'+(i+1)),el('span','Frames '+(e.i+1)+'–'+(e.j+1)),el('span','›'));list.append(b)
})
$('ocReport').onclick=()=>download('capsule-study.html',reportHTML(project),'text/html')
$('ocJSON').onclick=()=>download('capsule-review.json',JSON.stringify(project))
$('ocNext').onclick=()=>{if(prompts.every((p,k)=>p[3]===answers[k]))$('ocReport').click();else question((index+1)%3)}
$('ocRestart').onclick=()=>{answers=[];question(0)}
$('ocPlay').onclick=()=>{
 if(timer)return pause()
 $('ocPlay').textContent='Pause'
 timer=setInterval(()=>{slider.value=(+slider.value+1)%clip.rows.length;paint()},100)
}
slider.oninput=()=>{pause();paint()}
window.addEventListener('resize',paint)
question(index)
