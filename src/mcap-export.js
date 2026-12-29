import {McapWriter,TempBuffer} from '@mcap/core'
const bytes=value=>new TextEncoder().encode(JSON.stringify(value))
export async function archive(channels,meta){
 const dest=new TempBuffer(),w=new McapWriter({writable:dest})
 await w.start({profile:'',library:'MicroMotion / @mcap/core'})
 await w.addMetadata({name:'MicroMotion',metadata:new Map(Object.entries({...meta,clock:'relative nanoseconds from first sample'}).map(([k,v])=>[k,String(v)]))})
 const queue=[]
 for(const {topic,fields,rows} of channels){
 const properties=Object.fromEntries(fields.map(key=>[key,{type:'number'}]))
 const schemaId=await w.registerSchema({name:'MicroMotion.'+topic,encoding:'jsonschema',data:bytes({type:'object',properties,required:fields})})
 const channelId=await w.registerChannel({topic:'/micromotion/'+topic,schemaId,messageEncoding:'json',metadata:new Map()})
 rows.forEach((r,sequence)=>{
 if(r.length!==fields.length||!r.every(Number.isFinite)||sequence&&r[0]<=rows[sequence-1][0])throw Error('Invalid trajectory.')
 const t=BigInt(Math.round((r[0]-rows[0][0])*1e9))
 queue.push({channelId,sequence,logTime:t,publishTime:t,data:bytes(Object.fromEntries(fields.map((k,i)=>[k,r[i]])))})
 })
 }
 queue.sort((a,b)=>Number(a.logTime-b.logTime))
 for(const msg of queue)await w.addMessage(msg)
 await w.end()
 return dest.get()
}
export async function exportLog(button,channels,meta){
 const title=button.textContent;button.disabled=true
 try{
 const data=await archive(channels,meta)
 const a=document.createElement('a')
 a.download='micromotion-'+channels[0].topic+'.mcap';a.href=URL.createObjectURL(new Blob([data],{type:'application/octet-stream'}))
 a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000)
 }catch{button.textContent='Export failed · retry';return}
 finally{button.disabled=false}
 button.textContent=title
}
