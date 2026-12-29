export function modelCSV(text){
 const lines=text.trim().split(/\r?\n/)
 if(!/^time_s,position_mm$/i.test(lines.shift().trim()))throw Error('Use a time_s,position_mm header.')
 const rows=lines.map(s=>s.split(',').map(x=>x.trim()?Number(x):NaN))
 validateModel(rows)
 return rows
}
export function validateModel(rows){
 if(!Array.isArray(rows)||rows.length<3||rows.length>20000||rows.some((r,i)=>!Array.isArray(r)||r.length!==2||!r.every(x=>Number.isFinite(x)&&Math.abs(x)<1e7)||i&&r[0]-rows[i-1][0]<1e-8))throw Error('Use 3–20,000 increasing time and position pairs.')
}
function lookup(rows,t){
 let a=0,b=rows.length-1
 if(t<rows[a][0]||t>rows[b][0])return null
 while(b-a>1){const m=(a+b)>>1;if(rows[m][0]<t)a=m;else b=m}
 return rows[a][1]+(rows[b][1]-rows[a][1])*(t-rows[a][0])/(rows[b][0]-rows[a][0])
}
export function align(pts,config){
 const {speed,amp,hz,lag,model}=config
 if(!Number.isFinite(lag)||lag<0||lag>10)throw Error('Lag range must be 0 to 10 seconds.')
 if(model)validateModel(model)
 else if(![speed,amp,hz].every(Number.isFinite)||Math.abs(speed)>10000||amp<0||amp>10000||hz<0||hz>10000)throw Error('Enter speed, amplitude and frequency within range.')
 const predict=model?t=>lookup(model,t):t=>speed*t+amp*Math.sin(2*Math.PI*hz*t)
 const rows=pts.map(([t,y])=>[t-pts[0][0],y]).filter(([t])=>predict(t-lag)!=null&&predict(t+lag)!=null)
 if(rows.length<12)throw Error('Need 12 overlapping samples across the full search. Reduce the lag range or extend the model.')
 const split=Math.floor(.6*rows.length)
 function fit(dt){
  const delta=rows.map(([t,y])=>y-predict(t+dt))
  const bias=delta.slice(0,split).reduce((a,b)=>a+b,0)/split
  const err=delta.map(v=>v-bias)
  const rms=r=>Math.sqrt(r.reduce((s,v)=>s+v*v,0)/r.length)
  return {dt,bias,train:rms(err.slice(0,split)),test:rms(err.slice(split)),err}
 }
 const base=fit(0)
 let best=base,worst=base.train
 if(lag)for(let j=-50;j<=50;j++){
  const candidate=fit(lag*j/50)
  worst=Math.max(worst,candidate.train)
  if(candidate.train<best.train-1e-10)best=candidate
 }
 const flat=!!lag&&worst-best.train<1e-8
 const warnings=[]
 if(flat)warnings.push('Lag is indistinguishable from a position offset. Kept zero lag.')
 else if(lag&&Math.abs(best.dt)>=lag-1e-10)warnings.push('Best lag is on the search boundary.')
 if(best.test>base.test+1e-8)warnings.push('Alignment increased held-out error.')
 return {dt:best.dt,bias:best.bias,train:best.train,test:best.test,baseline:base.test,split,warnings,points:rows.map(([t,y],i)=>[t,y,y-best.err[i],best.err[i]])}
}
