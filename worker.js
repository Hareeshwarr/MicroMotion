import {design} from './design.js'
import {solve,sweep,fields} from './model.js'
import {asset,feed,motion} from './generated.js'
const json=(v,status=200)=>Response.json(v,{status,headers:{'Cache-Control':'no-store'}});
function requireValue(ok,error='Invalid input'){if(!ok)throw new Error(error)}
function settings(s){
 const data={};
 for(let [k,[label,a,b]] of Object.entries(fields)){
  requireValue(Number.isFinite(s?.[k])&&s[k]>=a&&s[k]<=b&&(k!=='turns'||Number.isInteger(s[k])), 'Check '+label);
  data[k]=s[k]
 }
 return data
}
function validate(cfg){
 let {rho,sigma,drift,frames}=cfg;
 requireValue([rho,sigma,drift,frames].every(Number.isFinite)&&rho>=0&&rho<=.99&&sigma>=.1&&sigma<=10&&Math.abs(drift)<=30&&[7,13,25].includes(frames));
 // Exact endpoint variance for a stationary AR(1) error. Draw only final difference noise.
 let v=0;for(let i=0;i<3;i++)for(let j=0;j<3;j++)v+=2*sigma*sigma/9*(rho**Math.abs(i-j)-rho**(frames-3+j-i));
 let seed=2808388;
 function uniform(){seed=(Math.imul(1664525,seed)+1013904223)>>>0;return (seed+.5)/4294967296}
 const all=motion();
 const cuts=[sigma*Math.sqrt(-4*Math.log(.05)/3),Math.sqrt(-2*v*Math.log(.05))];
 const byfile=all.map(rec=>{
  const rates=cuts.map(c=>({cut:c,hits:0,false:0}));let n=0;
  for(let [x,y] of rec.delta[frames])for(let k=0;k<32;k++){
    const m=Math.sqrt(-2*v*Math.log(uniform())),t=2*Math.PI*uniform();
    const a=m*Math.cos(t)+drift*(frames-3)/25,b=m*Math.sin(t);
    for(const r of rates){if(a*a+b*b>r.cut**2)r.false++;if((a+x)**2+(b+y)**2>r.cut**2)r.hits++}n++
  }
  return {name:rec.name,n,rates:rates.map(r=>({detection:r.hits/n,alerts:r.false/n}))}
 });
 return {settings:{rho,sigma,drift,frames},byfile,rates:cuts.map((cut,i)=>({cut,detection:byfile.reduce((a,r)=>a+r.rates[i].detection,0)/all.length,alerts:byfile.reduce((a,r)=>a+r.rates[i].alerts,0)/all.length}))}
}
const types=['design','run','note','paper','dataset','study','sweep','snapshot']
function record(d){
 const {kind,title,notes,payload:p}=d;
 requireValue(types.includes(kind)&&p&&typeof p==='object'&&typeof title==='string'&&title.trim()&&title.length<=140&&typeof notes==='string'&&notes.length<=10000,'Enter a title and check the notes length.');
 let payload=p;
 if(kind==='design')payload=design(settings(p.settings),p.options);
 if(kind==='run')payload=solve(settings(p.settings));
 if(kind==='sweep')payload=sweep(settings(p.settings));
 if(kind==='study')payload=validate(p.settings);
 if(kind==='dataset'){
  const samples=p.samples;
  requireValue(Array.isArray(samples)&&samples.length>=2&&samples.length<=20000&&samples.every((r,i)=>Array.isArray(r)&&r.length===3&&r.every(x=>Number.isFinite(x)&&Math.abs(x)<1e12)&&(!i||r[0]>samples[i-1][0])),'Expected increasing time and finite x and y coordinates.');
  payload={samples}
 }
 if(kind==='paper')requireValue(/^https:\/\/europepmc\.org\/article\//.test(p.url),'Only Europe PMC records are supported.');
 requireValue(JSON.stringify(payload).length<1100000,'Save a smaller record.');
 return [crypto.randomUUID(),kind,title.trim(),notes,new Date().toISOString(),JSON.stringify(payload)]
}
async function papers(url){
 const q=(url.searchParams.get('q')||'').trim().slice(0,120),topic=url.searchParams.get('topic'),embedded=feed();
 const basic=Object.hasOwn(embedded.topics,topic)?embedded.topics[topic]:Object.values(embedded.topics).map(x=>'('+x+')').join(' OR ');
 const query='('+basic+') AND HAS_ABSTRACT:Y'+(q?' AND "'+q.replace(/["\\]/g,' ')+'"':'');
 const args=new URLSearchParams({format:'json',pageSize:'40',sort:'FIRST_PDATE_D desc',query});
 const res=await fetch('https://www.ebi.ac.uk/europepmc/webservices/rest/search?'+args,{signal:AbortSignal.timeout(10000)});
 if(!res.ok)throw Error('Europe PMC is unavailable')
 const data=await res.json();return json({results:data.resultList.result,stamp:new Date().toISOString()})
}
async function api(req,env,url){
 const path=url.pathname.slice(5),method=req.method;
 const owner=req.headers.get('oai-authenticated-user-id')
 if(path==='session')return json({signedIn:!!owner})
 if((path==='records'||path.startsWith('records/'))&&!owner)return json({error:'Sign in to access cloud records.'},401)
 if(method==='GET'){
  if(path==='library')return json(feed());
  if(path==='tracks')return json(motion().map(({delta,...rest})=>rest));
  if(path==='papers'){try{return await papers(url)}catch{return json({error:'Europe PMC is unavailable. The bundled collection is still available.'},503)}}
  if(path==='records'){
   const r=await env.DB.prepare("SELECT id,kind,title,substr(notes,1,350) AS notes,created,json_extract(payload,'$.metrics') AS metrics FROM records WHERE owner=? ORDER BY created DESC").bind(owner).all();
   return json(r.results.map(x=>({...x,metrics:x.metrics?JSON.parse(x.metrics):null})));
  }
  if(path.startsWith('records/')){
   let r=await env.DB.prepare('SELECT id,kind,title,notes,created,payload FROM records WHERE owner=? AND id=?').bind(owner,path.slice(8)).first();
   return r?json({...r,payload:JSON.parse(r.payload)}):json({error:'Record unavailable'},404)
  }
 }else{
  if(req.headers.get('X-Motion')!=='1'||!req.headers.get('content-type')?.startsWith('application/json'))return json({error:'Request rejected'},403);
  const body=await req.text();
  requireValue(body.length<1300000,'Input is too large.');
  const d=JSON.parse(body);
  if(method==='POST'){
   if(path==='design')return json(design(settings(d.settings),d.options));
   if(path==='solve')return json(solve(settings(d)));
   if(path==='sweep')return json(sweep(settings(d)));
   if(path==='study')return json(validate(d));
   if(path==='records'){
    let row=record(d);
    await env.DB.prepare('INSERT INTO records(id,kind,title,notes,created,payload,owner) VALUES (?,?,?,?,?,?,?)').bind(...row,owner).run();
    return json({id:row[0]},201)
   }
  }
  if(path.startsWith('records/')){
   if(method==='DELETE'){const result=await env.DB.prepare('DELETE FROM records WHERE owner=? AND id=?').bind(owner,path.slice(8)).run();return result.meta?.changes===0?json({error:'Record unavailable'},404):json({ok:true})}
   if(method==='PATCH'){
    requireValue(typeof d.title==='string'&&d.title.trim()&&d.title.length<=140&&typeof d.notes==='string'&&d.notes.length<=10000);
    const result=await env.DB.prepare('UPDATE records SET title=?,notes=? WHERE owner=? AND id=?').bind(d.title.trim(),d.notes,owner,path.slice(8)).run();return result.meta?.changes===0?json({error:'Record unavailable'},404):json({ok:true})
   }
  }
 }
 return json({error:'Unknown API endpoint'},404)
}
export default {async fetch(req,env){
 const url=new URL(req.url),path=url.pathname;
 if(path.startsWith('/api/')){
  try{return await api(req,env,url)}catch(e){return json({error:e.message.includes('D1_')?'Database unavailable':e.message},400)}
 }
 const file=asset(path)||(!path.includes('.')&&asset('/index.html'));
 if(!file)return new Response('Missing file',{status:404});
 const [content,type]=file;
 return new Response(type==='font/woff2'?Uint8Array.from(atob(content),c=>c.charCodeAt(0)):content,{headers:{'Content-Type':type,'X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Cache-Control':'no-cache'}})
}}
