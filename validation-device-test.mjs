import assert from 'node:assert/strict'
import {mountDevice} from './public/validation-device.js'
const mk=()=>{const els={};const requests=[];const el={querySelector:k=>els[k.slice(6,-1)]??={}}; const dispose=mountDevice(el,(csv,src)=>requests.push([csv,src]));return {els,requests,dispose}}
global.window=new EventTarget()
window.isSecureContext=true
const csv=n=>['time_s,position_mm',...Array.from({length:n},(_,i)=>[i/500,Math.sin(i/2)])].join('\r\n')
let {els,dispose,requests}=mk()
assert.equal(els.capture.disabled,true)
const upload=async text=>{els.file.files=[new File([text],'data.csv')];await els.file.onchange()}
await upload(csv(48))
assert.equal(els.use.disabled,false)
assert.equal(requests.length,0)
els.use.onclick()
assert.deepEqual(requests[0],[csv(48).replaceAll('\r',''),'file'])
els.use.onclick()
assert.equal(requests.length,1)
for(const bad of [csv(47),csv(48)+'\n0,1',csv(48)+'\n1,NaN',csv(48)+'\n1,2,3',csv(48).slice(1),'w'.repeat(2_000_001),csv(48)+'\n'+'1'.repeat(130)]){
 await upload(bad);assert.equal(els.use.disabled,true);els.use.onclick();assert.equal(requests.length,1)
}
dispose()
let controller
class Port extends EventTarget {
 async open({baudRate}){assert.equal(baudRate,115200);this.readable=new ReadableStream({start(c){controller=c}})}
 async close(){assert(!this.readable.locked);this.closed=true}
}
const pause=()=>new Promise(r=>setTimeout(r,1))
const enc=new TextEncoder()
for (const mode of ['stop','disconnect','end','pagehide','dispose','bad','idle']){
 const p=new Port()
 navigator.serial={requestPort:async()=>p}
 const {els,requests,dispose}=mk()
 const running=els.capture.onclick()
 await pause()
 assert.equal(els.stop.disabled,false)
 assert.equal(els.file.disabled,true)
 const body=csv(70)+'\r\n'
 for(let i=0;i<body.length;i+=19)controller.enqueue(enc.encode(body.slice(i,i+19)))
 await pause()
 if(mode==='stop')els.stop.onclick()
 if(mode==='disconnect')p.dispatchEvent(new Event('disconnect'))
 if(mode==='end')controller.close()
 if(mode==='bad')controller.enqueue(enc.encode('oops\n'))
 if(mode==='pagehide')window.dispatchEvent(new Event('pagehide'))
 if(mode==='dispose')dispose()
 await running
 assert.equal(requests.length,0)
 assert.equal(p.closed,true)
 assert.equal(els.stop.disabled,true)
 els.use.onclick()
 if(!['disconnect','dispose','bad'].includes(mode))assert.deepEqual(requests[0],[csv(70).replaceAll('\r',''),'serial'])
 else assert.equal(requests.length,0)
 dispose()
}
console.log('Passed valid and malformed/oversize CSV, explicit-use gate, fragmented serial stream, stop/disconnect/end/pagehide/dispose/error/idle and lock release.')
