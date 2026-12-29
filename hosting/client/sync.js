import {projectBundle,readProject,projectStore} from '../../src/projects.js'
export function connection(url,key){
 if(!/^https:\/\/[a-z0-9]{20}\.supabase\.co\/?$/.test(url)||!/^sb_publishable_[a-zA-Z0-9_-]{14,120}$/.test(key))
  throw Error('Use your Supabase project URL and sb_publishable_ key. Secret keys are never accepted.')
 return {url:url.replace(/\/$/,''),key}
}
function unwrap(r){
 if(r.error){
  if(r.error.code==='PT409')throw Error('This copy changed on another device. Refresh and compare both versions.')
  if(r.error.message==='Project limit reached')throw Error('This account already has 50 projects.')
  if(['PGRST205','42P01','PGRST202'].includes(r.error.code))throw Error('The sync database has not been set up. Apply the SQL file from Connection settings.')
  throw Error('Could not reach your project. Check your connection and sign in again.')
 }
 return r.data
}
export const classify=(link,local,remote)=>{
 if(!link)return 'local'
 if(!remote||remote.id!==link.id)return 'removed'
 const edits=link.version!==local.version
 if(remote.revision!==link.revision)return edits?'conflict':'download'
 return edits?'upload':'current'
}
export function syncStore(client,storage,host,owner){
 const local=projectStore(storage)
 const prefix='mm-sync:68:'+host+':'+owner+':'
 const link=id=>JSON.parse(storage.getItem(prefix+id)||'null')
 const remember=(p,r)=>storage.setItem(prefix+p.id,JSON.stringify({id:r.id,revision:r.revision,version:p.version}))
 function fresh(p){
  const copy=local.read(p.id)
  if(copy.version!==p.version)throw Error('Project changed locally. Refresh before continuing.')
  return copy
 }
 function checked(row){
  if(!row||row.owner_id!==owner||!Number.isInteger(row.revision)||row.revision<1||typeof row.id!=='string')throw Error('Refresh and sign in again.')
  return readProject(JSON.stringify(row.bundle))
 }
 async function pull(r){
  const row=unwrap(await client.from('mm_projects').select('*').eq('id',r.id).eq('owner_id',owner).single())
  const details=checked(row)
  if(row.revision!==r.revision)throw Error('Cloud project changed. Refresh before continuing.')
  return details
 }
 return {
  async list(){
   const all=unwrap(await client.from('mm_projects').select('id,revision,modified,owner_id,name:bundle->project->>name').eq('owner_id',owner).order('modified',{ascending:false}))
   const cloud=new Map(all.filter(r=>r.owner_id===owner).map(r=>[r.id,r]))
   const linked=new Set()
   const result=local.list().map(p=>{
    const info=link(p.id),r=cloud.get(info?.id)
    if(r)linked.add(r.id)
    return {p,r,state:classify(info,p,r)}
   })
   for(const r of cloud.values())if(!linked.has(r.id))result.push({r,state:'remote'})
   return result
  },
  async upload({p,r,state},separate=false){
   const current=fresh(p),info=link(p.id)
   if(!separate&&(classify(info,p,r)!==state||!['upload','local'].includes(state)))throw Error('Refresh to compare changes first.')
   const row=unwrap(await client.rpc('mm_save_project',{p_id:separate?null:r?.id??null,p_revision:separate?0:r?.revision??0,p_bundle:JSON.parse(projectBundle(current))}).single())
   checked(row)
   remember(current,row)
  },
  async download({p,r,state},separate=false){
   const data=await pull(r)
   if(p&&!separate){
    const current=fresh(p)
    if(state!=='download'||classify(link(p.id),current,r)!=='download')throw Error('Local changes found. Save a separate copy instead.')
    const refs=new Map(current.items.filter(x=>x.local).map(x=>[JSON.stringify([x.kind,x.title,x.url]),x.local]))
    for(const x of data.items){const ref=refs.get(JSON.stringify([x.kind,x.title,x.url]));if(ref)x.local=ref}
   }
   const saved=local.write(p&&!separate?{...p,...data}:{...data,id:crypto.randomUUID()})
   if(separate&&p)storage.removeItem(prefix+p.id)
   remember(saved,r)
   return saved.id
  },
  async remove({r}){
   if(!unwrap(await client.rpc('mm_remove_project',{p_id:r.id,p_revision:r.revision})))throw Error('Refresh to check the current version.')
  }
 }
}
