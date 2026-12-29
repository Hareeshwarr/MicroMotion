import {applyMotion} from './optical-motion.js'
import {checkClip,calibrate,propagate,scaled} from './optical-core.js'
import {align,validateModel} from './sync-core.js'
export function snapshot(input){
 const {clip,calibration:k,errors,config}=input
 const {w,h,rows,synthetic,id,schema}=checkClip(clip)
 if(!/^[a-f0-9-]{36}$/.test(id))throw Error('Invalid recording identifier.')
 const data={clip:{id,schema,synthetic,w,h,rows}}
 if(clip.motion)data.clip=applyMotion(data.clip,clip.motion).clip
 if(input.rules){
  const {radius,dwell,gap}=input.rules
  if(![radius,dwell,gap].every(Number.isFinite)||radius<.01||radius>500||dwell<.01||dwell>600||gap<1.25||gap>100)throw Error('Invalid screening rules.')
  data.rules={radius,dwell,gap}
 }
 if(k){
  const {xs,pitch}=calibrate(k.xs,k.pitch)
  if(xs.some(x=>x>=w))throw Error('Reference outside the image.')
  data.calibration={xs,pitch}
  if(errors){
   const {marker,reference,pitchSD,seed}=errors
   if(![marker,reference,pitchSD,seed].every(Number.isFinite))throw Error('Invalid uncertainty values.')
   data.errors={marker,reference,pitchSD,seed}
  }
  if(config){
   const {speed,amp,hz,lag,model}=config
   if(!Number.isFinite(lag)||lag<0||lag>10)throw Error('Invalid lag.')
   if(model){validateModel(model);data.config={model,lag}}
   else{
    if(![speed,amp,hz].every(Number.isFinite))throw Error('Invalid model.')
    data.config={speed,amp,hz,lag}
   }
  }
 }
 return data
}
export function replay(s){
 const {clip,calibration,errors,config}=snapshot(s)
 const k=calibration&&calibrate(calibration.xs,calibration.pitch)
 const path=scaled(clip,k||{scale:1})
 return {path,units:k?'mm':'px',estimate:errors&&propagate(clip,k,errors),comparison:config&&align(path,config)}
}
export function annotation(x,s){
 if(!Number.isInteger(x.frame)||x.frame<0||x.frame>=s.clip.rows.length||typeof x.text!=='string'||!x.text.trim()||x.text.length>800)throw Error('Select a frame and enter a note of up to 800 characters.')
 return {frame:x.frame,text:x.text.trim()}
}
