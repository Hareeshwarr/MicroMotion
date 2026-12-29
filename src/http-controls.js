// Bound JSON bodies in bytes while reading. The caller supplies the route limit.
export class InputError extends Error {
 constructor(message,status=400){super(message);this.status=status}
}
export const requestIsJSON=req=>req.headers.get('x-motion')==='1'&&
 req.headers.get('content-type')?.split(';')[0].trim().toLowerCase()==='application/json'
export async function readObject(req,limit){
 const tooBig=()=>new InputError('Request exceeds '+limit+' bytes.',413)
 if(Number(req.headers.get('content-length'))>limit)throw tooBig()
 if(!req.body)throw new InputError('Choose a JSON object.')
 const stream=req.body.getReader(),decoder=new TextDecoder('utf-8',{fatal:true})
 let size=0,text=''
 try{
  while(true){
   const next=await stream.read()
   if(next.done)break
   size+=next.value.byteLength
   if(size>limit){stream.cancel().catch(()=>{});throw tooBig()}
   text+=decoder.decode(next.value,{stream:true})
  }
  const data=JSON.parse(text+decoder.decode())
  if(!data||typeof data!=='object'||Array.isArray(data))throw new InputError('Choose a JSON object.')
  return data
 }catch(e){
  if(e instanceof InputError)throw e
  throw new InputError('Check the JSON file and UTF-8 encoding.')
 }finally{stream.releaseLock()}
}
export const privateHeaders={'Cache-Control':'no-store','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff'}
