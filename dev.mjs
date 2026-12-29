import {DatabaseSync} from 'node:sqlite'
import fs from 'node:fs'
import http from 'node:http'
import {pathToFileURL} from 'node:url'
export function database(name){
 const db=new DatabaseSync(name)
 if(!db.prepare('PRAGMA user_version').get().user_version){db.exec(fs.readFileSync('drizzle/0000_lab.sql','utf8'));db.exec('PRAGMA user_version=1')}
 if(db.prepare('PRAGMA user_version').get().user_version<2){db.exec(fs.readFileSync('drizzle/0001_ownership.sql','utf8'));db.exec('PRAGMA user_version=2')}
 if(db.prepare('PRAGMA user_version').get().user_version<3){db.exec(fs.readFileSync('drizzle/0002_optical_projects.sql','utf8'));db.exec('PRAGMA user_version=3')}
 return {prepare(sql){
  const s=db.prepare(sql);let args=[]
  return {bind(...v){args=v;return this},first(){return s.get(...args)},all(){return {results:s.all(...args)}},run(){return {meta:s.run(...args)}}}
 },close(){db.close()}}
}
if(import.meta.url===pathToFileURL(process.argv[1]).href){
 const DB=database('data.sqlite');
 const {default:worker}=await import('./dist/server/index.js')
 http.createServer(async(req,res)=>{
 try{
  const chunks=[];for await(const c of req)chunks.push(c);
  const request=new Request('http://localhost'+req.url,{method:req.method,headers:{...req.headers,'oai-authenticated-user-id':'local-user'},body:chunks.length?Buffer.concat(chunks):undefined})
  const r=await worker.fetch(request,{DB});
  res.writeHead(r.status,Object.fromEntries(r.headers));res.end(Buffer.from(await r.arrayBuffer()))
 }catch{res.writeHead(500);res.end('Unavailable')}
 }).listen(+(process.argv.includes('--port')?process.argv[process.argv.indexOf('--port')+1]:process.env.PORT||3000),process.argv.includes('--host')?process.argv[process.argv.indexOf('--host')+1]:'127.0.0.1')
}
