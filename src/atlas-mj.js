import {mjxml} from './exeter-kit.js'
import {run} from './exeter-core.js'
export function dual(mj,p){
 const model=mj.MjModel.from_xml_string(mjxml(p)),data=new mj.MjData(model)
 try{
 const obs=[]
 for(let i=0;i<=20000;i++){
 if(i%20===0)obs.push([i/10000,data.qpos[0]*1000])
 if(i<20000){
 data.qfrc_applied[1]=p.drive/1000*Math.sin(2*Math.PI*p.f*data.time)
 mj.mj_step(model,data)
 }
 }
 if(obs.some(r=>!Number.isFinite(r[1])))throw Error('Solver returned non-finite positions.')
 return {version:mj.mj_versionString(),ref:run({...p,load:0}).rows.map(r=>r.slice(0,2)),obs}
 }finally{data.delete();model.delete()}
}
if(typeof self!=='undefined')self.onmessage=async({data})=>{
 try{
 const lib=await import('/mujoco.js')
 postMessage(dual(await lib.default(),data))
 }catch(e){postMessage({error:'MuJoCo unavailable. Try the local script. '+e.message})}
}
