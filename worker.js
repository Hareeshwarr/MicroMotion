import {InputError,requestIsJSON,readObject,privateHeaders} from './src/http-controls.js'
import {reviews} from './src/optical-api.js'
import {world} from './src/world-api.js'
import {sources} from './src/capsule-sources.js'
import {validate} from './study.js'
import {design} from './design.js'
import {solve,sweep,fields} from './model.js'
import {asset,feed,motion} from './generated.js'
const json=(v,status=200)=>Response.json(v,{status,headers:privateHeaders});
function requireValue(ok,error='Invalid input'){if(!ok)throw new Error(error)}
function settings(s){
 const data={};
 for(let [k,[label,a,b]] of Object.entries(fields)){
  requireValue(Number.isFinite(s?.[k])&&s[k]>=a&&s[k]<=b&&(k!=='turns'||Number.isInteger(s[k])), 'Check '+label);
  data[k]=s[k]
 }
 return data
}
const types=['project','design','run','note','paper','dataset','study','sweep','snapshot']
function record(d){
 const {kind,title,notes,payload:p}=d;
 requireValue(types.includes(kind)&&p&&typeof p==='object'&&typeof title==='string'&&title.trim()&&title.length<=140&&typeof notes==='string'&&notes.length<=10000,'Enter a title and check the notes length.');
 let payload=p;
 if(kind==='design')payload=design(settings(p.settings),p.options);
 if(kind==='run')payload=solve(settings(p.settings));
 if(kind==='sweep')payload=sweep(settings(p.settings));
 if(kind==='study')payload=validate(p.settings,motion);
 if(kind==='project'){
  const b=p.project
  requireValue(p.schema==='micromotion.project/1'&&typeof b?.name==='string'&&b.name.length<=100&&typeof b.notes==='string'&&b.notes.length<=20000&&Array.isArray(b.items)&&b.items.length<=120&&b.items.every(x=>x&&typeof x.title==='string'&&!Object.hasOwn(x,'local')),'Choose a valid project bundle.')
 }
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
 if(path==='optical-projects')return reviews(req,env.DB,owner)
 if(path==='session')return json({signedIn:!!owner})
 if((path==='records'||path.startsWith('records/'))&&!owner)return json({error:'Sign in to access cloud records.'},401)
 if(method==='GET'){
  if(path==='world'){try{return json(await world(url))}catch{return json({error:'Metadata unavailable. Try another search.'},503)}}
  if(path==='capsule-sources')return json(await sources())
  if(path==='library')return json(feed());
  if(path==='tracks')return json(motion().map(({delta,...rest})=>rest));
  if(path==='papers'){try{return await papers(url)}catch{return json({error:'Europe PMC is unavailable. The bundled collection is still available.'},503)}}
  if(path==='records'){
   const r=await env.DB.prepare("SELECT id,kind,title,substr(notes,1,350) AS notes,created,json_extract(payload,'$.metrics') AS metrics, CASE WHEN json_extract(payload,'$.module') IN ('DesignBench','ComponentBench') THEN json_extract(payload,'$.state.settings') END AS bench FROM records WHERE owner=? ORDER BY created DESC").bind(owner).all();
   return json(r.results.map(x=>({...x,bench:typeof x.bench==='string'&&x.bench.startsWith('{')?JSON.parse(x.bench):null,metrics:x.metrics?JSON.parse(x.metrics):null})));
  }
  if(path.startsWith('records/')){
   let r=await env.DB.prepare('SELECT id,kind,title,notes,created,payload FROM records WHERE owner=? AND id=?').bind(owner,path.slice(8)).first();
   return r?json({...r,payload:JSON.parse(r.payload)}):json({error:'Record unavailable'},404)
  }
 }else{
  if(!requestIsJSON(req))return json({error:'Request rejected'},403);
  const d=await readObject(req,1300000);
  if(method==='POST'){
   if(path==='design')return json(design(settings(d.settings),d.options));
   if(path==='solve')return json(solve(settings(d)));
   if(path==='sweep')return json(sweep(settings(d)));
   if(path==='study')return json(validate(d,motion));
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
import {heads,pages} from './generated.js'
function decode(content){
 const raw=atob(content),out=new Uint8Array(raw.length)
 for(let i=0;i<raw.length;i++)out[i]=raw.charCodeAt(i)
 return out
}
export default {async fetch(req,env){
 const url=new URL(req.url),path=url.pathname;
 if(path.length>1&&path.endsWith('/')&&!path.startsWith('/api/')){url.pathname=path.replace(/\/+$/,'');return Response.redirect(url.href,308)}
 if(path==='/favicon.ico')return new Response(asset('/brand.svg')[0],{headers:{'Content-Type':'image/svg+xml'}})
 if(path.startsWith('/api/')){
  try{return await api(req,env,url)}catch(e){
   if(e instanceof InputError)return json({error:e.message},e.status)
   if(e instanceof TypeError||e instanceof SyntaxError)return json({error:'Check the supplied data.'},400)
   if(e.message?.includes('D1_'))return json({error:'Database unavailable'},503)
   return json({error:e.message||'Unable to complete request.'},400)
  }
 }
 const doc=Object.hasOwn(pages,path)?pages[path]:null
 const file=asset(doc||path)||(!path.includes('.')&&asset('/studio.html'));
 if(!file)return new Response('Missing file',{status:404});
 let [content,type]=file
 const extra=type==='font/woff2'?{'Access-Control-Allow-Origin':'*'}:{}
 if(type.startsWith('text/html')){
  extra['Content-Security-Policy-Report-Only']="default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; media-src 'self' blob:; connect-src 'self' https://www.ebi.ac.uk https://europepmc.org blob: data:; worker-src 'self' blob:; object-src 'none'; base-uri 'none'"
  extra['Permissions-Policy']='geolocation=(), microphone=(), payment=()'
  extra['Content-Security-Policy']="script-src 'self' 'wasm-unsafe-eval'; script-src-attr 'none'; worker-src 'self' blob:; object-src 'none'; base-uri 'none'; form-action 'self'"
  if(!doc&&heads[path])content=content.replace(/<head>.*?(?=<link rel="stylesheet")/s,()=>'<head>'+heads[path])
 }
 return new Response(['font/woff2','image/png','image/webp','application/wasm'].includes(type)?decode(content):content,{headers:{...extra,'Content-Type':type,'X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Cache-Control':'no-cache'}})
}}
