const esc=x=>String(x??'').replace(/[<>&"']/g,m=>({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;',"'":'&#39;'})[m])
const text=v=>typeof v==='object'?JSON.stringify(v,null,2):String(v??'')
function flatten(item,key='',out=[]){
 if(item&&typeof item==='object'){
  for(const [k,v] of Object.entries(item))if(k!=='image')flatten(v,key?key+'.'+k:k,out)
 }else out.push([key,item])
 return out
}
function samples(r){
 const p=r.payload,s=p.state||p
 if(['SwarmBench','ForecastBench','DesignBench','ComponentBench','SolverBench','ParticleBench'].includes(p.module)&&Array.isArray(s.table))return s.table
 if(p.module==='Workbench'){
  if(s.settings.tab==='logger'&&s.logger?.samples?.length)return [['time_ms','pressure_kpa','displacement_mm','imu_g','current_ma'],...s.logger.samples.map(r=>[r.t_ms,r.pressure_kpa,r.disp_mm,r.imu_g,r.current_ma])]
  if(s.sweep?.length)return [['frequency_hz','mean_speed_m_s','direction','regime','period','impacts_per_period','stick_duty'],...s.sweep.map(r=>[r.f,r.vMean,r.direction,r.regime,r.period,r.impactsPerPeriod,r.stickDuty])]
  if(s.settings.tab==='overlay'&&s.external&&s.settings.source==='logger')return [['second','position_mm'],...s.external.data.t.map((t,i)=>[t,s.external.data.x[i]*1000])]
  return [['property','value'],...flatten({settings:s.settings,results:s.results})]
 }
 if(p.module==='Lab3D'&&s.frames?.length)return [['t_s','x_A_mm','v_A_mm_s','acc_A_mm_s2','force_A_mN','work_A_uJ','x_B_mm','v_B_mm_s','work_B_uJ','observed_mm','filtered_mm','status','faults'],...s.frames.map(f=>[f.t,f.a.x,f.a.v,f.a.acc,f.a.force,f.a.energy,f.b?.x,f.b?.v,f.b?.energy,f.measurement,f.estimate,f.flag,f.a.faults.join(' ')])]
 if(p.module==='Tracker'&&s.samples?.length)return [['second','position_mm','offset_mm','area_px','flag'],...s.samples]
 if(p.module==='Design'&&s.results?.order)return [['run','condition'],...s.results.order.map((v,i)=>[i+1,v])]
 if(p.module==='Logger')return [['second','pressure_kpa','imu_m_s2','position_mm','current_ma'],...s.rows]
 if(p.module==='Bench'&&s.data?.length)return [['setting','trial','net_mm'],...s.data.map(d=>[d.setting,d.trial,d.positions.at(-1)-d.positions[0]])]
 if(s.trace?.length)return [['second','position_mm'],...s.trace.map(d=>[d.t,d.p])]
 if(r.kind==='dataset')return [['second','x_um','y_um'],...p.samples]
 if(r.kind==='run')return [['frequency_Hz','net_speed_um_s','rotation_Hz'],...p.curve.map(d=>[d.frequency,d.speed,d.rate])]
 if(r.kind==='sweep')return [['field_mT','frequency_hz','speed_um_s'],...p.cells.flatMap((row,y)=>row.map((u,x)=>[y+1,x,u]))]
 if(r.kind==='design')return [['field_mT','nominal_um_s','worst_um_s'],...p.frontier.map(d=>[d.settings.field,d.nominal,d.lower])]
 if(r.kind==='study')return [['file','original_hit','original_false','adjusted_hit','adjusted_false'],...p.byfile.map(d=>[d.name,...d.rates.flatMap(q=>[q.detection,q.alerts])])]
 return [['property','value'],...flatten(s)]
}
const fmt=x=>Number.isFinite(x)?Number(x.toPrecision(5)):'n/a'
export function stats(a){
 let n=a.length;if(n<2)return ''
 const sorted=[...a].sort((x,y)=>x-y)
 function q(k){const i=k*(n-1),j=Math.floor(i);return sorted[j]+(sorted[Math.ceil(i)]-sorted[j])*(i-j)}
 const avg=a.reduce((sum,v)=>sum+v,0)/n,sd=Math.sqrt(a.reduce((sum,v)=>sum+(v-avg)**2,0)/(n-1))
 const iqr=q(.75)-q(.25),lo=q(.25)-1.5*iqr,hi=q(.75)+1.5*iqr
 return n+' observations · mean '+fmt(avg)+' · sample SD '+fmt(sd)+' · IQR '+fmt(iqr)+' · '+sorted.filter(v=>v<lo||v>hi).length+' outside the 1.5 IQR fences'
}
function exportFile(name,value,type){
 const link=document.createElement('a');link.download=name;link.href=URL.createObjectURL(new Blob([value],{type}));link.click();setTimeout(()=>URL.revokeObjectURL(link.href),3000)
}
export function report(r,format){
 const name='MicroMotion-'+r.id.slice(0,8),s=r.payload.state||r.payload
 const [keys,...rows]=samples(r)
 const quote=v=>{let x=String(v??'');if(typeof v==='string'&&/^\s*[=+@-]/.test(x))x="'"+x;return '"'+x.replaceAll('"','""')+'"'}
 if(format==='csv')return exportFile(name+'.csv',[keys,...rows].map(a=>a.map(quote).join(',')).join('\r\n'),'text/csv')
 const index=keys.findIndex(k=>/^(position_mm|x_A_mm|net_mm|x_um|net_speed_um_s|worst_um_s|original_hit)/.test(k))
 const a=rows.map(z=>z[index]).filter(Number.isFinite)
 const sections=[['Trial',r.created+' · '+(r.payload.module||r.kind)+' · '+(s.source||s.model||'Saved trial')],['Observations',r.notes],
 ['Configuration',text(s.settings||r.payload.options)],['Results',text(s.results||s.metrics||s.rates||s.suggested)],['Events',s.events?.length?text(s.events):''],['Limitations',s.scope||'Interpret with the source conditions. Simulations have no hardware or clinical validation.']]
 if(a.length>1)sections.push([keys[index]+' · descriptive statistics',stats(a)+'\nRepeated samples within one run are correlated. Use independent replicate trials for repeatability.'])
 if(r.payload.module==='Bench'&&s.data){
  for(const key of new Set(rows.map(z=>z[0])))sections.push([key+' · replicate net travel (mm)',stats(rows.filter(z=>z[0]===key).map(z=>z[2]))||'Only one run'])
 }
 const images=[]
 if(typeof s.image==='string'&&/^data:image\/jpeg;base64,[a-zA-Z0-9+/=]+$/.test(s.image))images.push(s.image)
 if(a.length>1){
  const el=document.createElement('canvas');el.width=1024;el.height=300
  const c=el.getContext('2d'),lo=Math.min(...a),hi=Math.max(...a)
  c.fillStyle='#f2f6fa';c.fillRect(0,0,1024,300);c.fillStyle='#26445c';c.font='20px sans-serif';c.fillText(keys[index]+' by observation order · '+fmt(lo)+' to '+fmt(hi)+' · gaps omitted',24,33)
  c.beginPath();a.forEach((v,i)=>c.lineTo(24+i/(a.length-1)*970,268-205*(v-lo)/(hi-lo||1)));c.strokeStyle='#007e76';c.lineWidth=3;c.stroke();images.push(el.toDataURL())
 }
 if(format==='md'){
  const clean=x=>String(x).replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('`','\\`')
  const md='# '+clean(r.title)+'\n\n'+sections.filter(a=>a[1]).map(([t,v])=>'## '+clean(t)+'\n\n'+clean(v)).join('\n\n')+'\n\n'+images.map(x=>'![Trial]('+x+')').join('\n')
  return exportFile(name+'.md',md,'text/markdown')
 }
 const pop=window.open('','_blank')
 if(!pop)throw Error('Allow the report window for print or PDF.')
 pop.opener=null
 pop.document.write('<!doctype html><meta charset="utf-8"><title>'+esc(r.title)+'</title><style>body{margin:auto;padding:30px;max-width:850px;color:#102638;font:15px/1.46 Arial}h2{font-size:17px;color:#066962;border-top:1px solid #abc;padding-top:12px;break-after:avoid}pre{font:inherit;white-space:pre-wrap;overflow-wrap:anywhere}img{width:100%;max-height:360px;object-fit:contain;break-inside:avoid}button{padding:10px}@media print{button{display:none}}</style><button>Print / Save PDF</button><h1>'+esc(r.title)+'</h1>'+sections.filter(x=>x[1]).map(([t,v])=>'<h2>'+esc(t)+'</h2><pre>'+esc(v)+'</pre>').join('')+images.map(x=>'<img src="'+x+'">').join(''))
 pop.document.close();pop.document.querySelector('button').onclick=()=>pop.print()
 Promise.all([...pop.document.images].map(x=>x.decode())).then(()=>pop.print()).catch(()=>{})
}
