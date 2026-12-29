import {checkClip} from './optical-core.js'
import {$,el,link} from './world-ui.js'
export function writeClip(c){sessionStorage.setItem('mm.optics.1',JSON.stringify(checkClip(c)))}
export function readClip(){
 try{return checkClip(JSON.parse(sessionStorage.getItem('mm.optics.1')))}catch{return null}
}
export function banner(c){
 $('opOrigin').textContent=c.synthetic?'Synthetic bench':'Local video'
}
export function svgMarker(ctx,x,y){
 ctx.save();ctx.strokeStyle='#a3e1ff';ctx.lineWidth=1.6
 for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){
  ctx.beginPath();ctx.moveTo(x+dx*14,y+dy*14);ctx.lineTo(x+dx*24,y+dy*24);ctx.stroke()
 }
 ctx.beginPath();ctx.arc(x,y,16,0,2*Math.PI);ctx.stroke();ctx.restore()
}
export function pixel(e,canvas){
 const r=canvas.getBoundingClientRect()
 return [Math.min(canvas.width-1,Math.max(0,Math.floor((e.clientX-r.left)*canvas.width/r.width))),Math.min(canvas.height-1,Math.max(0,Math.floor((e.clientY-r.top)*canvas.height/r.height)))]
}
export function fail(e){$('opStatus').textContent=e.message||String(e)}
export function need(text,path,title){
 const slot=$('opBody')
 slot.replaceChildren(el('p',text),link(title+' →',path))
}
export function loadAnalysis(){
 try{
  const c=readClip(),v=JSON.parse(sessionStorage.getItem('mm.scale'))
  if(c&&v?.id===c.id)return {c,v}
 }catch{}
 return null
}
