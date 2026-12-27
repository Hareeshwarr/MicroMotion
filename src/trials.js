import {openVault,CONFIG_SCHEMA,encodeShareLink,decodeShareLink} from '../public/vault.js'
let connection
const get=()=>connection??=openVault()
const idPattern=/^[0-9A-HJKMNP-TV-Z]{26}$/
// Only public controls go into URL fragments. Files, labels, free text and captured values stay private.
const names=new Set(('guard risk fallback trial kp ki kd D stroke gait rounds locks restarts group baseline target band spread output required planned budget tol0 tol1 tol2 tol3 tol4 n demo demoX measured fitLag repeatBatch lab goal walls trainingSeed controller cohesion noise diffusion cursor factor runs track steps window stage robot particle input0 input1 input2 input3 input4 base0 base1 base2 base3 base4 component axis rig hz family seed blocks drive wall measure off frequency amplitude pressure phase viscosity stiffness friction wave damping duty field flow mode gain size rate duration speed noise radius temp density mass length pitch turns step frames fps scale zoom resolution trials count repeats interval threshold decay freq cap volume lag torque kPa driveHz minHz maxHz stepHz view tab model channel coupling tol axis power').split(' '))
const selection=values=>Object.fromEntries(Object.entries(values||{}).filter(([k,v])=>(names.has(k)||/^(opt|v[A-Z]|map|rev|rl|event)[a-zA-Z0-9]*$/.test(k)||/^(sl-(f|muf|mub|f0|gain|delay|noise)|ac-(n|peak|cap|speed|lag|lag-on|duty|period)|tg-(friction|noise|ood)|l3-(time|cut|cut-on)|fs-(track|axis)|cb-align|cmap|fault|punit|source)$/.test(k))&&(typeof v==='boolean'||typeof v==='number'&&Number.isFinite(v)&&Math.abs(v)<=1e10||typeof v==='string'&&/^[A-Za-z0-9 .,µ°_+/-]{1,64}$/.test(v))))
export function config(p){
 const settings=p.state.settings||{}
 return {schema:CONFIG_SCHEMA,module:p.module,parameters:selection(settings.params||settings)}
}
export const share=p=>encodeShareLink(config(p))
export async function readShare(fragment){
 const result=await decodeShareLink(fragment)
 if(!result.verified)throw Error('Share checksum mismatch.')
 const {module,parameters}=result.config
 return {module,settings:selection(parameters)}
}
export async function vaultRecords(path,data,method){
 const id=path.split('/')[1]
 if(id&&!idPattern.test(id))return
 const vault=await get()
 if(!id&&!data){
  const items=await vault.listTrials({limit:1e6})
  return items.map(r=>({id:r.trialId,kind:'snapshot',bench:r.bench,title:r.title,notes:r.notes||'',created:r.createdAt}))
 }
 if(method==='DELETE'){await vault.deleteTrial(id);return {ok:true}}
 if(!id){
  const p=data.payload
  const r=await vault.saveTrial({config:config(p),state:p.state,title:data.title,notes:data.notes,build:{appVersion:'5'},provenance:{dataKind:'instrument',source:p.state.source||p.module}})
  return {id:r.trialId}
 }
 const r=await vault.getTrial(id)
 if(!r)throw Error('Trial unavailable.')
 if(method==='PATCH'){
  await vault.saveTrial({...r,title:data.title,notes:data.notes})
  return {ok:true}
 }
 return {id,kind:'snapshot',title:r.title,created:r.createdAt,notes:r.notes,payload:{module:r.module,state:r.state}}
}
