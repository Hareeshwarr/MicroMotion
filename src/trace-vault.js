function open(){
 return new Promise((resolve,reject)=>{
  const r=indexedDB.open('mm.signal.v1',1)
  r.onupgradeneeded=()=>r.result.createObjectStore('runs',{keyPath:'id'}).createIndex('plan','plan.id')
  r.onsuccess=()=>resolve(r.result)
  r.onerror=()=>reject(r.error)
 })
}
export async function vault(mode,value){
 const db=await open()
 try{
  return await new Promise((resolve,reject)=>{
   const t=db.transaction('runs',mode==='list'?'readonly':'readwrite'),s=t.objectStore('runs')
   const request=mode==='list'?s.index('plan').getAll(value):mode==='add'?s.add(value):s.delete(value)
   t.oncomplete=()=>resolve(request.result);t.onabort=()=>reject(t.error)
  })
 }finally{db.close()}
}
export async function availablePlans(){
 const db=await open()
 try{
  return await new Promise((resolve,reject)=>{
   const t=db.transaction('runs'),out=[]
   const q=t.objectStore('runs').index('plan').openCursor(null,'nextunique')
   q.onsuccess=()=>{const cur=q.result;if(cur){out.push(cur.value.plan);cur.continue()}}
   t.oncomplete=()=>resolve(out);t.onabort=()=>reject(t.error)
  })
 }finally{db.close()}
}
