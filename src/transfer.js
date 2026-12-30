// The handoff includes only the Tracker audit columns, never the video, filename or trial name.
const heading='source,second,position_mm,offset_mm,area_px,status'
export function auditFile(state){
 const {settings,samples}=state||{}
 if(!settings||!Array.isArray(samples)||samples.length<3||samples.length>20000)throw Error('No tracking data')
 const tag=settings.virtual?'Lab3D':settings.synthetic?'SyntheticVideo':'LocalVideo'
 const lines=samples.map(([t,pos,off,area,status])=>{
  if(!Number.isFinite(t)||![pos,off,area].every(n=>n==null||Number.isFinite(n))||
   (status!=null&&(typeof status!=='string'||!/^[a-z ]{0,40}$/i.test(status))))throw Error('Unexpected measurement')
  return [tag,t,pos,off,area,status||'Accepted'].join(',')
 })
 return [heading,...lines].join('\n')
}
