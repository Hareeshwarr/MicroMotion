// One-parameter identification on the model's discrete, physically bounded input grid.
// Keep replicate measurements together so a setpoint cannot leak into both groups.
import {coefficients} from '../model.js'
import {Download, Upload, Bookmark} from 'lucide'

const round = x => Number(x.toPrecision(12))
const fmt = x => !Number.isFinite(x) ? '—' : x === 0 ? '0' :
  Math.abs(x) < .001 || Math.abs(x) >= 1e5 ? x.toExponential(2) : String(+x.toPrecision(4))
const label = (name,unit) => name+(unit?' ('+unit+')':'')
const grid = ([,,lo,hi,h]) => Array.from({length:1+Math.round((hi-lo)/h)},(_,i)=>round(lo+h*i))
const number = /^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i
const fail = message => {throw Error(message)}

export function parseSweep(csv,input){
  if(csv.length>1024*1024)fail('CSV must be at most 1 MB.')
  const lines=csv.replace(/^\uFEFF/,'').trim().split(/\r\n?|\n/)
  const cells=line=>line.split(',').map(a=>a.trim().replace(/^"([^"]*)"$/,'$1').trim())
  const header=cells(lines.shift()).map(a=>a.toLowerCase())
  const [ix,iy]=['x','y'].map(s=>header.indexOf(s))
  if(ix<0||iy<0||ix!==header.lastIndexOf('x')||iy!==header.lastIndexOf('y'))
    fail('Use one x column and one y column with comma separators.')
  const rows=[]
  let missing=0
  lines.forEach((line,i)=>{
    if(!line.trim())return
    const row=cells(line),x=row[ix],y=row[iy]
    if(row.length!==header.length)fail('Row '+(i+2)+' has the wrong number of columns.')
    if(!y){missing++;return}
    if(!number.test(x)||!number.test(y)||!Number.isFinite(+x)||!(Math.abs(+y)<=1e12))
      fail('Row '+(i+2)+' needs decimal numbers. Maximum absolute y is 10¹².')
    if(+x<input[2]||+x>input[3]||(input[0]==='Bead count'&&!Number.isInteger(+x)))
      fail('Row '+(i+2)+' is outside the allowed sweep for '+input[0]+'.')
    rows.push([+x,+y])
  })
  if(rows.length>1000||new Set(rows.map(r=>r[0])).size<6)
    fail('Include at least 6 distinct x values with measurements and at most 1,000 measured rows.')
  return {rows,missing}
}

// Avoid allocating the full 161-sample helical curve for every candidate at every x.
function response(robot,v,out){
  if(robot.id!=='helix')return robot.solve(v)[out]
  const [f,field,viscosity,pitch,radius]=v
  const {stepout:s,advance}=coefficients({field,viscosity,pitch,radius,turns:4})
  return out?s:advance*(f<=s?f:s*s/(f+Math.sqrt(f*f-s*s)))
}

export const fitDefaults = {
  helix:2,capsule:1,gripper:2,janus:2,catheter:2,tracer:3,
  roller:2,acoustic:2,chain:1,light:1,biohybrid:2,electric:1
}
function levels(robot,axis) {
  const list=grid(robot.inputs[axis]),n=Math.min(24,list.length-1)
  return Array.from({length:n+1},(_,i)=>list[Math.round((list.length-1)*i/n)])
}
export function syntheticSweep(robot,values,axis,fit,out,seed=8388){
  let v=values.slice()
  const choices=grid(robot.inputs[fit])
  const shift=Math.max(1,Math.round(Math.abs(v[fit])/robot.inputs[fit][4]*.25))
  const index=choices.reduce((a,p,i)=>Math.abs(p-v[fit])<Math.abs(choices[a]-v[fit])?i:a,0)
  const truth=choices[index+shift]??choices[Math.max(0,index-shift)]
  v[fit]=truth
  const rows=levels(robot,axis).map(x=>{
    v[axis]=x
    return [x,response(robot,v,out)]
  })
  const span=Math.max(...rows.map(([,y])=>Math.abs(y)))
  for(const row of rows){
    seed=(Math.imul(1664525,seed)+1013904223)>>>0
    row[1]+=span*.025*(seed/2147483648-1)
  }
  return {rows,truth,missing:0}
}

function score(rows){
  const rmse=key=>Math.sqrt(rows.reduce((a,r)=>a+(r[key]-r.y)**2,0)/rows.length)
  return {
    n:rows.length,baseline:rmse('base'),rmse:rmse('pred'),
    mae:rows.reduce((a,r)=>a+Math.abs(r.error),0)/rows.length,
    bias:rows.reduce((a,r)=>a+r.error,0)/rows.length
  }
}
export function estimate(robot,values,{axis,fit,out},rows,split='interleave'){
  const xs=[...new Set(rows.map(r=>r[0]))].sort((a,b)=>a-b)
  if(xs.length<6||axis===fit)fail('Choose different inputs for fitting and sweeping with six or more x values.')
  const held=new Set(xs.filter((x,i)=>split==='upper'?i>=Math.floor(xs.length*.75):i%4===1))
  const train=rows.filter(([x])=>!held.has(x))
  const v=values.slice(),predict=(x,a)=>{
    v[axis]=x;v[fit]=a
    return response(robot,v,out)
  }
  const candidates=grid(robot.inputs[fit])
  if(!candidates.includes(round(values[fit])))candidates.push(values[fit])
  let best=Infinity,p=values[fit]
  const losses=candidates.map(a=>{
    let mse=0
    for(const [x,y] of train)mse+=(predict(x,a)-y)**2
    mse/=train.length
    if(mse<best){best=mse;p=a}
    return mse
  })
  const magnitude=Math.max(...train.map(([x,y])=>Math.max(Math.abs(y),Math.abs(predict(x,p)))))
  const tol=Math.max(magnitude**2*1e-24,best*1e-10)
  const ties=losses.filter(loss=>loss<=best+tol).length
  const ambiguous=ties>1
  // A flat or tied minimum cannot justify applying a new design setting.
  if(ambiguous)p=values[fit]
  const boundary=p===robot.inputs[fit][2]||p===robot.inputs[fit][3]
  const points=rows.map(([x,y])=>{
    const pred=predict(x,p)
    return {x,y,held:held.has(x),base:predict(x,values[fit]),pred,error:pred-y}
  })
  const fitValues=values.slice()
  fitValues[fit]=p
  return {fitValues,p,ambiguous,boundary,ties,count:candidates.length,points,
    train:score(points.filter(a=>!a.held)),test:score(points.filter(a=>a.held))}
}

// Curves only connect observed setpoints. Residuals are prediction minus observation.
function graphic(points,residual,width){
  const w=Math.max(235,Math.floor(width)||500),h=residual?135:214
  const xs=points.map(a=>a.x),ys=points.flatMap(a=>residual?[a.error]:[a.y,a.pred,a.base])
  const l=Math.min(...xs),r=Math.max(...xs)
  const extent=Math.max(...ys.map(Math.abs))||1
  const lo=residual?-extent:Math.min(...ys),hi=residual?extent:Math.max(...ys)
  const lower=lo===hi?lo-extent*.05:lo,upper=lo===hi?hi+extent*.05:hi
  const X=x=>+(70+(x-l)/(r-l)*(w-90)).toFixed(2)
  const Y=y=>+(h-29-(y-lower)/(upper-lower)*(h-44)).toFixed(2)
  let svg='<svg role="img" aria-label="'+(residual?'Residuals':'Response curves and observations')+'" viewBox="0 0 '+w+' '+h+'">'
  const ny=residual?2:4,nx=Math.max(1,Math.min(6,Math.floor((w-90)/83)))
  for(let i=0;i<=ny;i++){
    const y=lower+(upper-lower)*i/ny
    svg+='<path class="calRule" d="M70 '+Y(y)+'H'+(w-20)+'"/><text x="62" y="'+(Y(y)+4)+'" text-anchor="end">'+fmt(y)+'</text>'
  }
  for(let i=0;i<=nx;i++){
    const x=l+(r-l)*i/nx
    svg+='<text x="'+X(x)+'" y="'+(h-5)+'" text-anchor="'+(i===nx?'end':i===0?'start':'middle')+'">'+fmt(x)+'</text>'
  }
  if(!residual){
    const sorted=[...points].sort((a,b)=>a.x-b.x)
    for(const k of ['base','pred'])svg+='<polyline class="calCurve '+k+'" points="'+sorted.map(q=>X(q.x)+','+Y(q[k])).join(' ')+'"/>'
  }
  for(const p of points){
    const x=X(p.x),y=Y(residual?p.error:p.y)
    const title='<title>'+(p.held?'Held out':'Training')+' · x '+fmt(p.x)+' · observed '+fmt(p.y)+' · estimate '+fmt(p.pred)+' · residual '+fmt(p.error)+'</title>'
    svg+=p.held?'<path class="calDiamond" d="M'+x+' '+(y-5)+'l5 5 -5 5 -5 -5Z">'+title+'</path>':
      '<circle cx="'+x+'" cy="'+y+'" r="2.8">'+title+'</circle>'
  }
  return svg+'</svg>'
}

export function calibrate({root,robot,values,icon,download,link,save,set}){
  const inputs=robot.inputs,parts=robot.parts
  const q=new URLSearchParams(location.search)
  const idx=(key,list,d)=>/^\d+$/.test(q.get(key))&&list[+q.get(key)]?+q.get(key):d
  let out=idx('vOut',parts,0),axis=idx('vAxis',inputs,parts[out].input)
  let fit=idx('vFit',inputs,fitDefaults[robot.id])
  const adjust=()=>{if(fit===axis)fit=inputs.findIndex((_,i)=>i!==axis)}
  adjust()
  let dataset=null,mode=q.get('vSource')==='csv'?'await':'sample',counter=0,seed=8388,observer
  const base=q.get('vBase')
  if(base&&Number.isFinite(+base)&&+base>=inputs[fit][2]&&+base<=inputs[fit][3]&&
    (inputs[fit][0]!=='Bead count'||Number.isInteger(+base))){
    values=values.slice()
    values[fit]=+base
  }
  if(/^\d{1,9}$/.test(q.get('vSeed')))seed=+q.get('vSeed')
  const get=k=>root.querySelector('[data-ca="'+k+'"]')
  const options=(items,sel,exclude=-1)=>items.map((s,i)=>i===exclude?'':'<option value="'+i+'" '+(i===sel?'selected':'')+'>'+s+'</option>').join('')
  const param=inputs.map(x=>label(...x)),metric=parts.map(p=>label(p.out,p.unit))
  const name='micromotion-'+robot.id
  const button=(key,glyph,title,cls='')=>'<button data-ca="'+key+'" class="'+cls+'">'+(glyph?icon(glyph,16):'')+title+'</button>'
  root.innerHTML=`<div class="cal14">
    <section class="panel12 calSettings">
      <h2>Fit settings</h2>
      <label>Swept input<select data-ca="axis">${options(param,axis)}</select></label>
      <label>Measured output<select data-ca="out">${options(metric,out)}</select></label>
      <label>Parameter to fit<select data-ca="fit">${options(param,fit,axis)}</select></label>
      <label>Holdout rule<select data-ca="split"><option value="interleave">Every fourth setpoint</option><option value="upper">Upper quarter of sweep</option></select></label>
      <h2>Observations</h2>
      <p data-ca="dataInfo"></p>
      <div class="calActions">${button('upload',Upload,'Import CSV')}${button('template',Download,'Template')}<input hidden type="file" accept=".csv,text/csv" data-ca="file"></div>
      <p role="alert" data-ca="issue"></p>
      <div class="calActions">${button('sample',null,'Resample')}</div>
      <details><summary>CSV format</summary><p data-ca="format"></p><p>Use 6 or more distinct setpoints with up to 1,000 measured rows. Decimal points only. Empty y cells are omitted. Uploads stay in this tab.</p></details>
    </section>
    <div class="calResults" data-ca="results"></div>
  </div>`
  const split=get('split')
  if(q.get('vSplit')==='upper')split.value='upper'
  const state=()=>({vAxis:axis,vFit:fit,vOut:out,vSource:mode==='sample'?'sample':'csv',vSplit:split.value,vSeed:seed,vBase:values[fit]})
  function run(){
    set?.(values,state())
    const sample=mode==='sample'
    const res=get('results')
    observer?.disconnect()
    get('sample').textContent=sample?'Resample':'Use synthetic sample'
    get('format').textContent='Columns x,y. Enter '+param[axis]+' in x, from '+inputs[axis][2]+' to '+inputs[axis][3]+', and '+metric[out]+' in y.'
    if(mode==='await'){
      get('dataInfo').textContent='No CSV attached.'
      res.innerHTML='<section class="panel12"><h2>Attach measurements</h2><p>Import your CSV for these settings. Trial links exclude raw observations.</p></section>'
      return
    }
    if(sample)dataset=syntheticSweep(robot,values,axis,fit,out,seed)
    get('dataInfo').textContent=(sample?'Synthetic sample':'Local CSV')+' · '+dataset.rows.length+' measurements'+(dataset.missing?' · '+dataset.missing+' blank rows omitted':'')
    const result=estimate(robot,values,{axis,fit,out},dataset.rows,split.value)
    const {fitValues,p,ambiguous,boundary,train,test,points,ties,count}=result
    const unit=inputs[fit][1],yUnit=parts[out].unit
    const gridInfo='Tested '+count+' candidate settings from '+inputs[fit][2]+' to '+inputs[fit][3]+' '+unit+' in steps of '+inputs[fit][4]+', including the original setting.'
    const flags=[]
    if(ambiguous)flags.push(ties+' settings tie for lowest error. The data cannot identify a unique parameter. Showing the baseline. Change the measurement or swept range.')
    else{
      if(boundary)flags.push('Estimate reached a parameter limit. Check the model range and units.')
      if(test.rmse>test.baseline)flags.push('The fitted model has higher error on unseen settings. Review before applying.')
    }
    const source=sample?'Synthetic data':'Local CSV'
    const scoreCells=(title,k)=>'<div><span>'+title+'</span><output>'+fmt(train[k])+'</output><output>'+fmt(test[k])+'</output></div>'
    res.innerHTML=`<section class="panel12 calChart">
      <div class="line12"><h2>${metric[out]}</h2><span>${source} · ${dataset.rows.length} rows</span></div>
      <div class="calLegend"><span class="calBase">Baseline</span><span class="calPred">${ambiguous?'No fit':'Fitted'}</span><span>● &nbsp;Training</span><span>◇ &nbsp;Held out</span></div>
      <div data-ca="response"></div>
      <div class="calResidual">Residual · predicted − observed${yUnit?' ('+yUnit+')':''}</div>
      <div data-ca="errors"></div>
      <div class="calLabel">${param[axis]}</div>
    </section>
    <section class="panel12">
      <div class="line12" aria-live="polite"><h2>${inputs[fit][0]}</h2><output>${ambiguous?'Unresolved':fmt(p)+' '+unit}</output></div>
      <p>Baseline ${fmt(values[fit])} ${unit}${sample?' · Synthetic target '+fmt(dataset.truth)+' '+unit:''}</p>
      ${flags.length?'<p class="calWarning">'+flags.join(' ')+'</p>':''}
      <div class="calScores">
        <div><span>${yUnit?'Error ('+yUnit+')':'Error'}</span><span>Train (${train.n})</span><span>Test (${test.n})</span></div>
        ${scoreCells('Baseline RMSE','baseline')}
        ${ambiguous?'':scoreCells('Fitted RMSE','rmse')+scoreCells('Fitted MAE','mae')+scoreCells('Mean bias','bias')}
      </div>
      <div class="calActions">
      ${ambiguous?'':'<a class="button primary" data-ca="apply">Open in builder</a><a class="button" data-ca="opt">Optimise</a>'+button('save',Bookmark,'Save fit')}
      ${button('csv',Download,'Residuals CSV')}${button('report',Download,'Report JSON')}
      </div>
      <details><summary>Method and limits</summary>
        <p>${robot.model}</p>
        <p>${gridInfo} Fit minimises mean squared error on training rows. The split groups repeats at each x, sorted from low to high. Interleaved holdouts start at the second distinct x. Curves join sampled settings.</p>
        <p>RMSE is root mean squared error. MAE is mean absolute error. Other inputs stay fixed, so an improved fit can still reflect missing physics or a sensor bias.</p>
        <p>${sample?'Seed '+seed+'. Synthetic observations use the same model with a shifted parameter and uniform noise up to 2.5% of peak magnitude. These test the fitting method only.':'This comparison only covers the attached measurements. Saved fits retain parameters and summary statistics. Reattach the CSV to repeat the fit.'}</p>
      </details>
    </section>`
    const draw=()=>{
      const box=get('response')
      if(!box)return
      const w=box.clientWidth
      box.innerHTML=graphic(points,false,w)
      get('errors').innerHTML=graphic(points,true,w)
    }
    draw()
    if(typeof ResizeObserver!=='undefined'){
      let last=get('response').clientWidth
      observer=new ResizeObserver(([entry])=>{if(entry.contentRect.width!==last){last=entry.contentRect.width;draw()}})
      observer.observe(get('response'))
    }
    if(!ambiguous){
      get('apply').href=link('builder',fitValues)
      get('opt').href=link('optimize',fitValues)
      get('save').onclick=()=>save(fitValues,source+' · '+inputs[fit][0]+' fit',
        {holdoutRMSE:test.rmse,baselineRMSE:test.baseline,trainingRMSE:train.rmse,holdoutMAE:test.mae},
        state())
    }
    get('csv').onclick=()=>download(name+'-'+mode+'-residuals.csv',
      ['x,y,subset,baseline,prediction,residual',...points.map(a=>[a.x,a.y,a.held?'test':'train',a.base,a.pred,a.error].join(','))].join('\n'),'text/csv')
    get('report').onclick=()=>download(name+'-'+mode+'-calibration.json',JSON.stringify({
      robot:robot.id,model:robot.model,source,...(sample?{seed,syntheticTarget:dataset.truth}:{}),
      x:param[axis],y:metric[out],fit:param[fit],baseline:Object.fromEntries(param.map((s,i)=>[s,values[i]])),
      estimate:ambiguous?null:p,warnings:flags,search:gridInfo,split:split.value,training:train,test,points,
      residual:'prediction minus observation',missing:dataset.missing
    },null,2),'application/json')
  }
  const refresh=()=>{
    counter++
    get('issue').textContent=''
    run()
  }
  get('axis').onchange=get('out').onchange=()=>{
    axis=+get('axis').value
    out=+get('out').value
    adjust()
    get('fit').innerHTML=options(param,fit,axis)
    if(mode==='csv'){mode='await';dataset=null}
    refresh()
  }
  get('fit').onchange=()=>{fit=+get('fit').value;refresh()}
  split.onchange=refresh
  get('sample').onclick=()=>{seed=mode==='sample'?seed+1:8388;mode='sample';refresh()}
  get('template').onclick=()=>download(name+'-template.csv',['x,y',...levels(robot,axis).map(x=>x+',')].join('\n'),'text/csv')
  get('upload').onclick=()=>get('file').click()
  get('file').onchange=async e=>{
    const file=e.target.files?.[0]
    if(!file)return
    const load=++counter
    e.target.value=''
    try {
      if(file.size>1024*1024)fail('CSV must be at most 1 MB.')
      const text=await file.text()
      if(load!==counter)return
      dataset=parseSweep(text,inputs[axis])
      mode='csv'
      refresh()
    }catch(err){
      if(load===counter)get('issue').textContent='Import failed. '+err.message+' Current results unchanged.'
    }
  }
  run()
  return ()=>{counter++;observer?.disconnect()}
}
