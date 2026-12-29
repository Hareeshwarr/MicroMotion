import {scan,defaults} from './witness-audit.js'
import {decimate} from './witness-clock.js'
export const noteKey='mm.pair.notes.1'
export function study(source,criteria,name,notes){
 const {events,f}=scan(source,criteria)
 if(typeof name!=='string'||name.length>90||typeof notes!=='string'||notes.length>3000)throw Error('Check the study title and notes.')
 return {schema:'mm.paired.1',source,criteria,name,notes,results:{events,rate:f.rate,offset:f.offset,errors:f.errors}}
}
export function reopen(text){
 if(typeof text!=='string'||text.length>5e6)throw Error('Choose a paired JSON file below 5 MB.')
 const s=JSON.parse(text)
 if(s?.schema!=='mm.paired.1'||!s.source||!s.criteria)throw Error('Expected a MicroMotion paired study.')
 const {a,b,pulses,limit,origin}=s.source
 // Retain declared provenance without treating a file's label as a verified source.
 const label=String(origin).replace(/^Reopened · /,'')
 const known=['Synthetic','Synthetic video + CSV','Local video + CSV','Imported CSV','synthetic label','user data']
 const source={a,b,pulses,limit,origin:'Reopened · '+(known.includes(label)?label:'source unspecified')}
 const criteria=Object.fromEntries(Object.keys(defaults).map(k=>[k,s.criteria[k]]))
 const fresh=study(source,criteria,s.name,s.notes)
 return {fresh,matches:JSON.stringify(s.results)===JSON.stringify(fresh.results)}
}
const esc=t=>String(t).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const fmt=v=>v==null?'—':String(+v.toPrecision(6))
function graph(a,b){
 const p=decimate(a),q=decimate(b),all=[...p,...q]
 const min=Math.min(...all.map(x=>x[1])),max=Math.max(...all.map(x=>x[1]))
 const t0=Math.min(a[0][0],b[0][0]),t1=Math.max(a.at(-1)[0],b.at(-1)[0])
 const points=(rows,c,r)=>rows.map(([t,x])=>'<circle cx="'+(88+690*(t-t0)/(t1-t0)).toFixed(2)+'" cy="'+(208-181*(x-min)/(max-min||1)).toFixed(2)+'" r="'+r+'" fill="'+c+'"/>').join('')
 const labels=Array.from({length:5},(_,i)=>'<path d="M88 '+(208-181*i/4)+'h690" stroke="#ddd"/><text text-anchor="end" x="81" y="'+(212-181*i/4)+'">'+fmt(min+(max-min)*i/4)+'</text><text x="'+(88+690*i/4)+'" y="232" text-anchor="middle">'+fmt(t0+(t1-t0)*i/4)+'</text>').join('')
 return '<svg viewBox="0 0 830 245" role="img" aria-label="Aligned camera and probe positions" style="font:11px monospace">'+labels+points(q,'#2781a8',2.5)+points(p,'#151719',1.8)+'</svg>'
}
export function printable(s){
 const {source,criteria:c,name,notes}=s,{f,events}=scan(source,c)
 const columns=['Start (s)','End (s)','Camera (mm)','Probe (mm)','Net probe (mm)','Gap (ms)','Finding']
 const table=events.map(e=>'<tr>'+[e.start,e.end,e.cameraRange,e.probeRange,e.probeNet,e.gap].map(x=>'<td>'+fmt(x)+'</td>').join('')+'<td>'+esc(e.verdict)+'</td></tr>').join('')
 return `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(name)}</title><style>body{font:15px/1.5 system-ui;margin:4% auto;padding:0 4%;max-width:880px;color:#161619;overflow-wrap:anywhere}header{letter-spacing:.14em;font-size:12px;padding-bottom:10px;border-bottom:1px solid}h1{line-height:1.15}h2{font-size:18px;margin-top:24px}p{margin:.7em 0}article{overflow:auto}table{border-collapse:collapse;width:100%;font-size:13px;font-variant-numeric:tabular-nums}td,th{text-align:right;padding:9px 5px;border-bottom:1px solid #ccc}tr,svg{break-inside:avoid}svg{display:block;width:100%}small{color:#51565c}section{white-space:pre-wrap}@media print{body{font-size:11pt}article{overflow:visible}td,th{font-size:9pt}}</style>
<header>MICROMOTION　 /　 PAIRED MEASUREMENT　 /　 01</header>
<h1>${esc(name)}</h1><p>${esc(source.origin)} · ${source.a.length} camera samples · ${source.b.length} probe samples</p>
${graph(f.a,f.b)}<small>Position (mm) against camera time (s). Black camera points and blue probe points. Dense traces show bin extrema.</small>
<h2>${events.length} quiet camera intervals</h2>
<article><table><thead><tr>${columns.map(k=>'<th>'+k+'</th>').join('')}</tr></thead><tbody>${table}</tbody></table></article>
<p>Camera and probe columns show ranges. Net change uses the first and last available probe positions. Gap includes uncovered edges. Disagreement means the probe range exceeds both limits. A threshold mismatch means it exceeds only the probe limit. Neither identifies a fault on its own.</p>
<h2>Clock and criteria</h2>
<p>Camera time = ${fmt(f.rate)} × probe time + (${fmt(f.offset)}) s. ${source.pulses.length} pulse pairs. Maximum interior error ${fmt(f.worst)} ms against ${fmt(source.limit)} ms. ${f.ok?'Within tolerance.':'Timing unverified.'}</p>
<p>Camera range ≤ ${c.camera} mm for ≥ ${c.dwell} s. Probe threshold ${c.probe} mm. Maximum gaps ${c.cameraGap} ms (camera) and ${c.probeGap} ms (probe). Independent paths ${c.independent?'assumed':'unconfirmed'}. Only samples bounded by timing pulses enter the scan.</p>
<h2>Observations and next test</h2><section>${esc(notes||'No notes recorded.')}</section><hr><small>Educational analysis. Verify calibration, sampling and recording independence on the bench. Reopen the companion JSON to repeat the calculation.</small></html>`
}
