// No Sites identity provider exists on the portable origin. Pass only physics
// and public metadata requests into the worker. Never forward identity headers.
import worker from '../worker.js'
import {privateHeaders} from '../src/http-controls.js'
const reply=(body,status=200)=>Response.json(body,{status,headers:privateHeaders})
const get=new Set(['library','tracks','world','capsule-sources','papers'])
const post=new Set(['design','study','solve','sweep'])
export async function dispatch(request){
 const url=new URL(request.url)
 const path=url.pathname.slice(5)
 if(!url.pathname.startsWith('/api/'))return reply({error:'Not found'},404)
 if(path==='session'&&request.method==='GET')return reply({signedIn:false,localOnly:true})
 if(path==='health'&&request.method==='GET')return reply({service:'micromotion',mode:'local-first',version:'68',sync:'supabase-client'})
 if(path==='records'||path.startsWith('records/')||path==='optical-projects')return reply({error:'Account services unavailable on this preview.'},401)
 if(!get.has(path)&&!post.has(path))return reply({error:'Not found'},404)
 if(request.method!==(get.has(path)?'GET':'POST'))return reply({error:'Method not allowed'},405)
 const headers=new Headers()
 for(const name of ['content-type','content-length','x-motion'])if(request.headers.has(name))headers.set(name,request.headers.get(name))
 const safe=new Request('https://lab.invalid'+url.pathname+url.search,{method:request.method,headers,body:request.body,duplex:'half'})
 return worker.fetch(safe,{})
}
export default async function handler(req,res){
 try{
  const url=new URL(req.url,'https://lab.invalid')
  const options={method:req.method,headers:req.headers}
  if(!['GET','HEAD'].includes(req.method))Object.assign(options,{body:req,duplex:'half'})
  const response=await dispatch(new Request(url,options))
  res.writeHead(response.status,Object.fromEntries(response.headers))
  res.end(Buffer.from(await response.arrayBuffer()))
 }catch{
  res.writeHead(500,{...privateHeaders,'Content-Type':'application/json'})
  res.end(JSON.stringify({error:'Request could not be processed.'}))
 }
}
