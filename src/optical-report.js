import {events,labels,criteria} from './optical-events.js'
import {snapshot,replay} from './optical-project.js'
const escape=x=>String(x).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const num=x=>String(+x.toPrecision(5))
const table=(heads,rows)=>'<table><thead><tr>'+heads.map(t=>'<th>'+escape(t)+'</th>').join('')+'</tr></thead><tbody>'+rows.map(row=>'<tr>'+row.map(t=>'<td>'+escape(t)+'</td>').join('')+'</tr>').join('')+'</tbody></table>'
export function reportHTML(project){
 const s=snapshot(project.snapshot),c=s.clip,{path,units,estimate,comparison}=replay(s)
 const rules=s.rules||criteria,{issues}=events(c,rules)
 const start=c.rows[0][0],end=c.rows.at(-1)[0],xs=path.map(a=>a[1]),lo=Math.min(...xs),hi=Math.max(...xs)
 const x=t=>65+690*(t-start)/(end-start),y=v=>175-148*(v-lo)/(hi-lo||1)
 const graph='<svg viewBox="0 0 790 225" role="img" aria-label="Signed horizontal movement">'+
 issues.map(e=>'<rect x="'+x(e.start)+'" y="16" width="'+Math.max(2,x(e.end)-x(e.start))+'" height="170" fill="'+(e.kind==='stop'?'#d4e8f9':'#fce1b5')+'"/>').join('')+
 [0,.5,1].map(t=>'<path stroke="#bcc4cc" d="M65 '+(175-t*148)+'h690"/><text x="60" y="'+(179-t*148)+'" text-anchor="end">'+num(lo+t*(hi-lo))+'</text>').join('')+
 [0,.25,.5,.75,1].map(t=>'<text x="'+(65+690*t)+'" y="207" text-anchor="middle">'+num(start+t*(end-start))+' s</text>').join('')+
 path.map(([t,v])=>'<circle cx="'+x(t)+'" cy="'+y(v)+'" r="2" fill="#155684"/>').join('')+'</svg>'
 const m=c.motion
 const body=['<header>MicroMotion &nbsp; / &nbsp; Optical study &nbsp; · &nbsp; '+(c.synthetic?'Synthetic recording':'Video trace · unverified')+'</header>',
 '<h1>'+escape(project.title)+'</h1><p>Recording '+escape(c.id)+'</p>',
 table(['Net travel','Accepted','Missing or rejected','Correction'],[[num(path.at(-1)[1])+' '+units,path.length,c.rows.length-path.length,m?({pair:'Two references',shift:'Translation',raw:'None'})[m.method]:'None']]),
 '<h2>Horizontal displacement ('+units+')</h2>',graph,
 '<p>Blue intervals indicate low motion. Amber intervals indicate an unavailable observation. Markers show accepted positions relative to the first accepted sample.</p>',
 '<h2>Screening rules</h2><p>Maximum spread '+rules.radius+' px · minimum dwell '+rules.dwell+' s · gap threshold '+rules.gap+' times the median interval.'+(m&&m.method!=='raw'?' Reference check limit '+m.limit+' px when a spare reference is present.':'')+'</p>',
 issues.length?table(['Event','Frames','Start (s)','End (s)'],issues.map(e=>[labels[e.kind],(e.i+1)+'–'+(e.j+1),num(e.start),num(e.end)])):'<p>No flagged intervals under these settings.</p>',
 '<p>A stationary trace can reflect either a physical stop or repeated sensor readings. Check an independent measurement before drawing a conclusion.</p>']
 if(s.calibration)body.push('<h2>Calibration</h2><p>'+s.calibration.xs.length+' marks · '+s.calibration.pitch+' mm pitch. A fixed reference in the plane of motion is assumed.</p>')
 if(estimate)body.push('<p>Modelled 95% range '+estimate.interval.map(num).join(' to ')+' mm from 8,192 trials, seed '+s.errors.seed+'. Standard deviations for marker and reference positions are '+s.errors.marker+' and '+s.errors.reference+' px. Pitch SD is '+s.errors.pitchSD+' mm. Camera correction errors and perspective bias are outside this interval.</p>')
 if(comparison)body.push('<h2>Model alignment</h2>'+table(['Lag (ms)','Training RMSE (mm)','Holdout RMSE (mm)','Zero-lag holdout (mm)'],[[num(1000*comparison.dt),num(comparison.train),num(comparison.test),num(comparison.baseline)]])+'<p>First 60% of retained samples used to fit lag and position offset. '+escape(comparison.warnings.join(' '))+'</p>')
 if(project.notes.length)body.push('<h2>Review notes</h2>'+table(['Frame','Status','Note'],project.notes.map(n=>[n.frame+1,n.closed?'Resolved':'Open',n.text])))
 return '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>MicroMotion · Optical study</title><style>body{margin:36px auto;padding:0 4%;max-width:860px;color:#16191f;font:15px/1.5 system-ui,sans-serif;overflow-wrap:anywhere}header{font:12px monospace;text-transform:uppercase;letter-spacing:.06em;border-bottom:1px solid;padding-bottom:12px}h1{font-size:26px;letter-spacing:-.03em;margin-bottom:0}h2{font-size:18px;margin:22px 0 10px}p{font-size:14px;color:#414955}table{border-collapse:collapse;width:100%;font-size:14px}th,td{padding:8px;border-bottom:1px solid #ced3dc;text-align:left;max-width:50vw}th{font-weight:600;background:#f2f4f6}svg{display:block;width:100%;font:13px monospace}tr,svg{break-inside:avoid}h2{break-after:avoid}@media print{body{margin:0;padding:0}td,th,p{font-size:11px}svg{max-height:175px}*{print-color-adjust:exact}}@media(max-width:550px){td,th{padding:5px 3px;font-size:11px}}</style></head><body>'+body.join('')+'<p>Independent educational analysis. Verify against the original recording and calibrated hardware.</p></body></html>'
}
