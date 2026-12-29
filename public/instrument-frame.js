// Share the same isolation boundary between the studio and browser diagnostics.
export function createInstrumentFrame(name,title,devices=false){
 if(!/^[A-Za-z][A-Za-z0-9]+$/.test(name))throw Error('Unknown instrument')
 const frame=document.createElement('iframe')
 frame.title=title
 if(!['Lab3D','Logger','Workbench'].includes(name)){
  frame.setAttribute('sandbox','allow-scripts allow-popups allow-popups-to-escape-sandbox allow-downloads allow-modals')
 }
 const allow=['fullscreen']
 if(devices){
  if(name==='Logger')allow.push('camera')
  if(['Logger','Workbench'].includes(name)&&navigator.serial)allow.push('serial')
  if(name==='Logger'&&navigator.bluetooth)allow.push('bluetooth')
 }else allow.push("camera 'none'","microphone 'none'")
 frame.allow=allow.join('; ')
 frame.referrerPolicy='no-referrer'
 frame.src='/instruments/'+name+'.html'
 return frame
}
