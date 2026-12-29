// Accept the planner's CSV, including quoted commas, double quotes and line breaks.
// Keep only run outcomes and quality status. File paths and setup notes stay in the original.
function parseRows(text){
 if(typeof text!=='string'||text.length>2e6)throw Error('Choose a CSV smaller than 2 MB.')
 text=text.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n')
 const out=[]
 let field='',row=[],quoted=false,end=false
 for(let i=0;i<=text.length;i++){
  const c=text[i]??'\n'
  if(quoted){
   if(c!=='"')field+=c
   else if(text[i+1]==='"'){field+='"';i++}
   else{quoted=false;end=true}
  }else if(c===','||c==='\n'){
   row.push(field.trim());field='';end=false
   if(row.length>64)throw Error('Too many columns.')
   if(c==='\n'){
    if(row.length>1||row[0])out.push(row)
    if(out.length>241)throw Error('Too many rows for a trial plan.')
    row=[]
   }
  }else if(c==='"'&&!field&&!end)quoted=true
  else if(end||c==='"')throw Error('Check CSV quoting.')
  else field+=c
 }
 if(quoted||out.length<2)throw Error('Choose a planner CSV with a header and run rows.')
 return out
}
export function outcomeFor(v){
 if(v.measure.endsWith('(yes/no)'))return ['target_reached_yes_no','percentage points']
 if(v.measure.endsWith('(s)'))return ['stall_time_s','s']
 if(v.measure.endsWith('(mm)'))return ['net_displacement_mm','mm']
 throw Error('Unknown primary outcome.')
}
export function expectedRuns(record){
 const n=record.results.planned/record.settings.blocks
 const pad=k=>String(k).padStart(2,'0')
 return record.results.order.map((cell,i)=>{
  const b=1+Math.floor(i/n),j=1+i%n
  return {id:'B'+pad(b)+'-R'+pad(j),block:b,order:j,cell}
 })
}
function outcome(raw,unit,id){
 if(!raw)return null
 if(unit==='percentage points'){
  if(/^(yes|no)$/i.test(raw))return /^yes$/i.test(raw)?100:0
  throw Error(id+' requires yes or no.')
 }
 if(!/^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(raw)||!Number.isFinite(+raw)||Math.abs(+raw)>1e12||(unit==='s'&&+raw<0))throw Error('Check the '+unit+' reading at '+id+'.')
 return +raw
}
export function analyseSheet(text,record){
 const [head,...rows]=parseRows(text),v=record.settings,[col,unit]=outcomeFor(v)
 if(new Set(head).size!==head.length)throw Error('Duplicate column name.')
 for(const name of ['plan_id','seed','family','primary','run_id','block','order','D','W',col,'quality_flag']){
  if(!head.includes(name))throw Error('Missing column '+name+'.')
 }
 const expected=expectedRuns(record),lookup=new Map(expected.map(r=>[r.id,r])),seen=new Set()
 for(const fields of rows){
  if(fields.length!==head.length)throw Error('Inconsistent column count. Check commas and quotes.')
  const cell=k=>fields[head.indexOf(k)],id=cell('run_id')
  if(cell('plan_id')!==v.plan.id||cell('seed')!==String(v.seed)||cell('primary')!==v.measure||cell('family')!==v.family)throw Error('This sheet does not match the selected frozen plan.')
  const run=lookup.get(id)
  if(!run||seen.has(id))throw Error('Unknown or repeated run ID. Use one row per planned run.')
  if(cell('D')+'-'+cell('W')!==run.cell||cell('block')!==String(run.block)||cell('order')!==String(run.order))throw Error('Condition or order changed at '+id+'.')
  seen.add(id)
  run.value=outcome(cell(col),unit,id)
  run.status=!/^(ok|pass)?$/i.test(cell('quality_flag'))?'flagged':run.value===null?'missing':'accepted'
 }
 for(const r of expected)if(!r.status){r.status='missing';r.value=null}
 return summarise(expected,unit,'Imported CSV')
}
export function sample(record,flag){
 const [,unit]=outcomeFor(record.settings)
 return summarise(expectedRuns(record).map((r,i)=>{
  const d=Number(r.cell[1])||0,w=Number(r.cell.at(-1))||0
  const x=2*d+w+1.5*d*w+Math.sin(53*i+record.settings.seed)*.4
  return {...r,value:unit==='percentage points'?(x>5?100:0):+Math.max(0,x).toFixed(2),status:r.id===flag?'flagged':'accepted'}
 }),unit,'Synthetic example')
}
function summarise(runs,unit,source){
 const blocks=[]
 for(const b of new Set(runs.map(r=>r.block))){
  const items=runs.filter(r=>r.block===b&&r.status==='accepted')
  const four=['D2-W1','D2-Still','D1-W1','D1-Still'].map(key=>items.find(r=>r.cell===key)?.value)
  blocks.push(four.every(Number.isFinite)?(four[0]-four[1])-(four[2]-four[3]):null)
 }
 const good=blocks.filter(Number.isFinite),n=good.length
 const mean=n?good.reduce((a,v)=>a+v,0)/n:null
 const sd=n>1?Math.sqrt(good.reduce((s,v)=>s+(v-mean)**2,0)/(n-1)):null
 const counts=Object.fromEntries(['accepted','missing','flagged'].map(k=>[k,runs.filter(r=>r.status===k).length]))
 return {source,unit,contrast:'(D2 W1 − D2 Still) − (D1 W1 − D1 Still)',counts,blocks,n,mean,sd,runs}
}

// Reference order checked against the instrument itself in journey-test.mjs.
export const examplePlan={
 source:'Synthetic example',
 settings:{family:'capsule',drive:'2',wall:'1',off:false,blocks:3,seed:8388,measure:'Signed net displacement (mm)',
  hypo:'Does wall motion change capsule displacement more at D2 than at D1?',
  rules:'Illustrative values only. Use one reading per run. Exclude flagged readings from the contrast.',
  plan:{id:'example-8388',time:'Synthetic example'}},
 results:{planned:12,order:['D2-W1','D2-Still','D1-Still','D1-W1','D1-W1','D2-W1','D2-Still','D1-Still','D2-Still','D1-Still','D1-W1','D2-W1']}
}
