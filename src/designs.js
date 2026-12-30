import {robots} from './library.js'

// Slot order follows the mesh groups in assembly.js. Each option has a geometric
// difference. Only the listed input presets change response-model parameters.
const slot=(name,standard,swap,materials,axis,values)=>({name,options:[standard,swap],materials:materials.split(' '),axis,values})
export const parts={
 capsule:[
  slot('Sectioned shell','Inspection window','Wide window','Titanium PEEK'),
  slot('Return spring','7 active coils','5 active coils','Steel Bronze',1,[46,64]),
  slot('Impact shuttle','Ø 6 mm','Ø 7.2 mm','Tungsten Brass Steel',0,[2,2.9]),
  slot('End stop','Flush bumper','Extended bumper','PEEK Silicone'),
  slot('Nose cap','Smooth dome','Twin seal rings','Titanium PEEK')],
 helix:[
  slot('Helical propeller','13 µm pitch','18 µm pitch','Titanium Nickel',3,[13,18]),
  slot('Coupler','Single collar','Twin collar','Steel Titanium'),
  slot('Magnetic rotor','Fine ribbing','Smooth sleeve','Nickel Ferrite')],
 gripper:[
  slot('Mount','5 contacts','3 contacts','Aluminium Silicon'),
  slot('Flexure beams','6 µm beams','9 µm beams','Aluminium Titanium Silicon',2,[6,9]),
  slot('Gripper jaws','Serrated tips','Flat pads','Silicon Silicone')],
 catheter:[
  slot('Backbone','12 mm shaft','18 mm shaft','Nitinol PEEK',3,[12,18]),
  slot('Steering tendon','0.5 mm offset','0.7 mm offset','Steel Nitinol',1,[.5,.7]),
  slot('Segmented sleeve','Fine segments','Long segments','PEEK Silicone')],
 janus:[
  slot('Particle core','150 nm radius','250 nm radius','Silica Polymer',3,[150,250]),
  slot('Catalytic cap','Ribbed cap','Smooth cap','Platinum Gold')],
 tracer:[
  slot('Nanosphere','10 nm radius','25 nm radius','Silica Gold',0,[10,25]),
  slot('Surface markers','96 markers','32 markers','Polymer Gold'),
  slot('Hydrodynamic layer','2 nm coating','8 nm coating','Polymer Hydrogel',1,[2,8])],
 roller:[
  slot('Rolling surface','9 ridges','5 ridges','Polymer Silica'),
  slot('Magnetic hub','Round faces','Stepped faces','Nickel Ferrite')],
 acoustic:[
  slot('Resonator','4 µm radius','6 µm radius','Silica Polymer',1,[4,6]),
  slot('Cavity rim','Wide rim','Thin rim','Silicon PEEK'),
  slot('Membrane','Ringed face','Plain face','Silicon Polymer')],
 light:[
  slot('Particle core','2 µm radius','4 µm radius','Silica Polymer',2,[2,4]),
  slot('Absorbing cap','Plain absorber','Annular ridges','Carbon Gold')],
 chain:[
  slot('Magnetic cores','7 beads','12 beads','Ferrite Nickel',2,[7,12]),
  slot('Bead array','40 nm radius','60 nm radius','Polymer Silica',3,[40,60])],
 biohybrid:[
  slot('Flagellar drive','Three waves','Five waves','Protein Polymer'),
  slot('Connector','4 rings','2 rings','Polymer Silica'),
  slot('Payload body','Round capsule','Short capsule','Polymer Hydrogel')],
 electric:[
  slot('Dielectric shell','3 µm radius','5 µm radius','Silica Polymer',2,[3,5]),
  slot('Surface electrodes','5 electrodes','3 electrodes','Gold Platinum')]
}
export const finishes={
 Titanium:0xb4b9bd,PEEK:0xceba96,Steel:0xc3c8cc,Bronze:0xb67649,Tungsten:0x898e95,
 Brass:0xcfa25b,Silicone:0xf4f4f0,Aluminium:0xd6dadc,Silicon:0x606872,Nickel:0xcac9c0,
 Ferrite:0x424249,Nitinol:0x979daa,Silica:0xd9e1e5,Polymer:0xbababa,Platinum:0xd8d6d1,
 Gold:0xe7b35b,Hydrogel:0xb2c7ce,Carbon:0x35393e,Protein:0xe3dbd0
}
const modulus={Aluminium:70,Titanium:110,Silicon:160}
export const stock=id=>parts[id].map(s=>({variant:0,material:s.materials[0]}))
export const snapshot=(robot,v,slots)=>({schema:'micromotion.design/1',robot:robot.id,inputs:[...v],slots:slots.map(({variant,material})=>({variant,material}))})
export function normalise(robot,v,slots){
 parts[robot.id].forEach((s,i)=>{
  if(s.values&&robot.id!=='capsule')slots[i].variant=s.values.indexOf(v[s.axis])
 })
 if(robot.id==='gripper')slots[1].material=Object.keys(modulus).find(k=>modulus[k]===v[3])||'Custom'
 return slots
}
export function change(robot,v,slots,i,key,val){
 const spec=parts[robot.id][i]
 if(key==='variant'&&[0,1].includes(val)){
  slots[i].variant=val
  if(spec.values)v[spec.axis]=spec.values[val]
 }else if(key==='material'&&spec.materials.includes(val)){
  slots[i].material=val
  if(robot.id==='gripper'&&i===1)v[3]=modulus[val]
 }else throw Error('Unsupported module')
 normalise(robot,v,slots)
}
export function parseDesign(d){
 const r=robots.find(x=>x.id===d?.robot)
 if(!r||d.schema!=='micromotion.design/1'||!Array.isArray(d.inputs)||d.inputs.length!==r.inputs.length||
  !d.inputs.every((x,i)=>Number.isFinite(x)&&x>=r.inputs[i][2]&&x<=r.inputs[i][3]&&(r.id!=='chain'||i!==2||Number.isInteger(x)))||
  !Array.isArray(d.slots)||d.slots.length!==parts[r.id].length)throw Error('Invalid design or model inputs.')
 const data=snapshot(r,d.inputs,d.slots)
 for(const [i,s] of parts[r.id].entries()){
  const {variant,material}=data.slots[i]
  if(![0,1,...(s.values&&r.id!=='capsule'?[-1]:[])].includes(variant)||!(s.materials.includes(material)||r.id==='gripper'&&i===1&&material==='Custom'))throw Error('Unsupported component or material.')
 }
 return snapshot(r,data.inputs,normalise(r,data.inputs,data.slots))
}
export function labelFor(r,i,s,v){
 const spec=parts[r.id][i]
 return spec.options[s.variant]||('Custom · '+v[spec.axis]+' '+r.inputs[spec.axis][1])
}
export function encodeSlots(id,slots){
 return slots.map(({variant,material},i)=>Math.max(0,variant)*4+Math.max(0,parts[id][i].materials.indexOf(material))).join('')
}
export function decodeSlots(id,key){
 const list=stock(id)
 if(typeof key!=='string'||key.length!==list.length||!/^[0-6]+$/.test(key))return list
 return list.map((s,i)=>({variant:+(key[i]>=4),material:parts[id][i].materials[key[i]%4]||s.material}))
}
export function designLink(data,against){
 const d=parseDesign(data)
 const query=new URLSearchParams({robot:d.robot,kit:encodeSlots(d.robot,d.slots)})
 d.inputs.forEach((n,i)=>query.set('input'+i,n))
 if(against&&against.robot===d.robot){
  const b=parseDesign(against)
  query.set('against',[encodeSlots(b.robot,b.slots),...b.inputs].join(','))
 }
 return '/robots/explorer?'+query
}
export function baselineFrom(r,raw){
 if(!raw)return null
 const [kit,...v]=raw.split(',')
 try{
  if(kit.length!==parts[r.id].length||!/^[0-6]+$/.test(kit)||v.includes(''))return null
  return parseDesign(snapshot(r,v.map(Number),decodeSlots(r.id,kit)))
 }catch{return null}
}

// SI input rate in N/m is converted to N/mm. Density in g/cm³ is
// converted to g/mm³. The moving cylinder excludes decorative guide rings.
export function capsuleDimensions(v,s){
 const density={Tungsten:19.3,Brass:8.5,Steel:7.85}[s[2].material]
 const diameter=s[2].variant===1?7.2:6
 const length=v[0]*1000/(Math.PI*(diameter/2)**2*density)
 const coils=s[1].variant===1?5:7,G=s[1].material==='Bronze'?44:79
 const wire=(v[1]/1000*8*6.6**3*coils/(G*1000))**.25
 const stop=s[3].variant===1?5.25:6.06
 const gap=stop-.115-(1+length/2)
 const space=8.5-length/2-.155-coils*wire
 return {diameter,density,length,coils,G,wire,stop,gap,space}
}
export function reviewDesign(robot,v,s){
 const results=robot.solve(v),alerts=[],metrics=[]
 const add=(label,n,unit)=>metrics.push({label,n,unit})
 let note='Component shapes and finishes are illustrative. Response uses the numerical model inputs only.'
 if(robot.id==='capsule'){
  const x=capsuleDimensions(v,s)
  add('Shuttle length',x.length,'mm');add('Wire diameter',x.wire,'mm');add('Stop clearance',x.gap,'mm');add('Spring reserve',x.space,'mm')
  if(x.gap<=0)alerts.push('Shuttle overlaps the stop at rest.')
  else if(results[0]>=x.gap)alerts.push('Predicted free stroke reaches the stop. Impact dynamics are outside this model.')
  if(x.space<=0)alerts.push('The spring cannot fit at rest.')
  else if(results[0]>=x.space)alerts.push('Free stroke may compress the spring to solid height.')
  note='Ø '+x.diameter+' mm solid shuttle at '+x.density+' g/cm³. Wire sized for '+x.coils+' coils at '+x.G+' GPa shear modulus. The spring reserve subtracts the estimated solid height and guide. Guide mass and end turns are omitted.'
 }else if(robot.id==='gripper'){
  add('Beam slenderness',v[1]/v[2],'L/t');add('Relative travel',100*v[0]/v[1],'%')
  if(v[0]/v[1]>.1)alerts.push('Travel exceeds 10% of beam length. Check the small-deflection assumption.')
  if(v[1]/v[2]<15)alerts.push('Short beam. Check shear deformation.')
  note='The flexure material sets Young’s modulus. The estimate is for a single beam. Jaw and mount finishes are illustrative.'
 }else if(robot.id==='helix'){
  add('Axial span',4*v[3],'µm');add('Step-out margin',results[1]-v[0],'Hz')
  if(v[0]>results[1])alerts.push('Drive exceeds the estimated step-out frequency.')
 }else if(robot.id==='catheter'){
  add('Bend angle',v[0]*v[1]*v[3]/v[2],'rad')
  if(v[0]*v[1]*v[3]/v[2]>Math.PI/2)alerts.push('Bend exceeds 90°. Inspect the constant-curvature assumption.')
 }else if(robot.id==='tracer')add('Hydrodynamic diameter',2*(v[0]+v[1]),'nm')
 else if(robot.id==='chain')add('End-to-end span',2*v[2]*v[3],'nm')
 else if(robot.id==='roller'){
  add('Step-out margin',results[1]-v[0],'Hz')
  if(v[0]>results[1])alerts.push('Drive exceeds the estimated step-out frequency.')
 }
 return {metrics,alerts,note,results}
}
export const savedPrefix='micromotion.design.v1:'
export function designs(storage){
 const rows=[]
 for(let i=0;i<storage.length;i++){
  const key=storage.key(i)
  if(!key?.startsWith(savedPrefix))continue
  try{
   const d=JSON.parse(storage.getItem(key))
   if(typeof d.name==='string'&&Number.isFinite(d.time))rows.push({key,name:d.name.slice(0,80),time:d.time,...readRevision(d.data,d.baseline)})
  }catch{}
 }
 return rows.sort((a,b)=>b.time-a.time)
}

// Only accept URLs the design serializer can reproduce byte for byte. This
// excludes unknown keys, duplicate controls, unsupported kits and partial builds.
export function readDesignLink(url){
 const path='/robots/explorer?'
 if(typeof url!=='string'||!url.startsWith(path)||url.length>4096)return null
 try{
  const query=new URLSearchParams(url.slice(path.length))
  const r=robots.find(item=>item.id===query.get('robot'))
  if(!r)return null
  const inputs=r.inputs.map((_,i)=>Number(query.get('input'+i)))
  const data=parseDesign(snapshot(r,inputs,decodeSlots(r.id,query.get('kit'))))
  const baseline=baselineFrom(r,query.get('against'))
  return designLink(data,baseline)===url?{data,baseline}:null
 }catch{return null}
}

export function readRevision(data,baseline){
 const copy=parseDesign(data)
 const ref=baseline==null?null:parseDesign(baseline)
 if(ref&&ref.robot!==copy.robot)throw Error('Choose a baseline for the same robot.')
 return {data:copy,baseline:ref}
}
