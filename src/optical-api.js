import {InputError,requestIsJSON,readObject,privateHeaders} from './http-controls.js'
import {annotation,snapshot} from './optical-project.js'
const send=(data,status=200)=>Response.json(data,{status,headers:privateHeaders})
const now=()=>new Date().toISOString()
export async function reviews(req,db,owner){
 if(!owner)return send({error:'Sign in to use shared reviews.'},401)
 if(req.method==='GET'){
  const list=await db.prepare('SELECT id,title,created,revision FROM optical_projects WHERE owner=? ORDER BY created DESC LIMIT 200').bind(owner).all()
  return send({list:list.results})
 }
 if(req.method!=='POST'||!requestIsJSON(req))return send({error:'Request rejected.'},403)
 let d
 try{d=await readObject(req,850000)}catch(e){
  if(e instanceof InputError)return send({error:e.message},e.status)
  throw e
 }
 const uuid=()=>crypto.randomUUID()
 let id=d.id
 if(d.action==='create'){
  if(typeof d.title!=='string'||!d.title.trim()||d.title.length>100)return send({error:'Enter a project title.'},400)
  const snap=snapshot(d.snapshot)
  const notes=Array.isArray(d.notes)?d.notes.slice(0,150).map(x=>({...annotation(x,snap),role:'Imported',id:uuid(),closed:!!x.closed,created:now()})):[]
  id=uuid()
  await db.prepare('INSERT INTO optical_projects(id,owner,title,snapshot,notes,created) VALUES(?,?,?,?,?,?)').bind(id,owner,d.title.trim(),JSON.stringify(snap),JSON.stringify(notes),now()).run()
 }
 if(typeof id!=='string'||id.length!==36)return send({error:'Invalid project.'},400)
 const row=await db.prepare('SELECT * FROM optical_projects WHERE id=?').bind(id).first()
 const mine=row?.owner===owner
 if(!row||!mine&&(!row.invite||row.invite!==d.invite))return send({error:'Project unavailable or link revoked.'},404)
 const snap=JSON.parse(row.snapshot),notes=JSON.parse(row.notes)
 const response=()=>send({id,title:row.title,snapshot:snap,created:row.created,notes,mine,revision:row.revision,invite:mine?row.invite:undefined})
 if(['create','open'].includes(d.action))return response()
 if(!mine&&d.action!=='comment')return send({error:'Owner only.'},403)
 const conflict=()=>send({error:'Project changed. Refresh before retrying.'},409)
 if(d.revision!==row.revision)return conflict()
 if(d.action==='delete'){
  const r=await db.prepare('DELETE FROM optical_projects WHERE id=? AND owner=? AND revision=?').bind(id,owner,row.revision).run()
  return r.meta.changes?send({deleted:true}):conflict()
 }
 if(d.action==='comment'){
  if(notes.length>=150)return send({error:'This review has reached its 150-note limit.'},400)
  notes.push({...annotation(d,snap),id:uuid(),role:mine?'Owner':'Reviewer',created:now(),closed:false})
 }else if(d.action==='resolve'){
  const note=notes.find(x=>x.id===d.note)
  if(!note)return send({error:'Unknown note.'},400)
  note.closed=!note.closed
 }else if(d.action==='enable')row.invite=uuid()
 else if(d.action==='revoke')row.invite=null
 else return send({error:'Unknown action.'},400)
 const update=await db.prepare('UPDATE optical_projects SET notes=?, invite=?, revision=revision+1 WHERE id=? AND revision=?').bind(JSON.stringify(notes),row.invite,id,row.revision).run()
 if(!update.meta.changes)return conflict()
 row.revision++
 return response()
}
