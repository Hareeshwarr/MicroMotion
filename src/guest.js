import {vaultRecords} from './trials.js'
// No guest measurement or notebook data is written to the shared cloud database.
let opening
function connect(){
 return opening??=new Promise((resolve,reject)=>{
  const req=indexedDB.open('micromotion-guest',1)
  req.onupgradeneeded=()=>req.result.createObjectStore('records',{keyPath:'id'})
  req.onsuccess=()=>resolve(req.result)
  req.onerror=()=>reject(Error('This browser blocks local storage. Sign in to use cloud storage.'))
 })
}
export async function guestDB(path,data,method,request){
 const id=path.split('/')[1]
 if(id||data?.kind==='snapshot'){
  const result=await vaultRecords(path,data,method)
  if(result)return result
 }
 const snapshots=(!id&&!data)?await vaultRecords(path,data,method):[]
 if(data&&method==='POST'&&data.kind==='design')data={...data,payload:await request('design',data.payload)}
 if(data&&method==='POST'&&['run','study','sweep'].includes(data.kind)){
  data={...data,payload:await request(data.kind==='run'?'solve':data.kind,data.payload.settings)}
 }
 const db=await connect()
 return new Promise((resolve,reject)=>{
  const tx=db.transaction('records',data?'readwrite':'readonly'),table=tx.objectStore('records')
  let out=null
  tx.oncomplete=()=>resolve(out)
  tx.onabort=()=>reject(Error('Local storage failed. Export your notebook and check your browser storage.'))
  if(!id&&!data){
   const result=table.getAll()
   result.onsuccess=()=>{out=[...snapshots,...result.result].sort((a,b)=>b.created.localeCompare(a.created)).map(({payload,...item})=>({...item,metrics:payload?.metrics}))}
  }else if(!id){
   const key=crypto.randomUUID()
   table.put({...data,id:key,created:new Date().toISOString()});out={id:key}
  }else if(method==='DELETE'){
   table.delete(id);out={ok:true}
  }else{
   const result=table.get(id)
   result.onsuccess=()=>{
    if(!result.result){reject(Error('Local record unavailable.'));return}
    if(method==='PATCH'){table.put({...result.result,title:data.title,notes:data.notes});out={ok:true}}
    else out=result.result
   }
  }
 })
}
