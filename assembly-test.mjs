import assert from 'node:assert/strict'
import {Box3,Vector3} from 'three'
import {robots,initialValues} from './src/library.js'
import {buildAssembly,exportGeometry,assemblyNote} from './src/assembly.js'
globalThis.FileReader=class {
 async readAsArrayBuffer(blob){this.result=await blob.arrayBuffer();this.onloadend()}
}
for(const robot of robots){
 assert.ok(assemblyNote(robot))
 for(const values of [initialValues(robot),robot.inputs.map(x=>x[2]),robot.inputs.map(x=>x[3])]){
  const g=buildAssembly(robot,values)
  const s=new Box3().setFromObject(g,true).getSize(new Vector3())
  assert.ok(s.toArray().every(x=>x>0&&Number.isFinite(x)))
  assert.ok(g.children.length>=2)
  const geometry=await exportGeometry(g,'stl')
  const stl=new DataView(geometry)
  const n=stl.getUint32(80,true)
  assert.ok(n>100)
  assert.equal(stl.byteLength,84+n*50)
  for(let i=0;i<n;i++)for(let j=0;j<12;j++)assert.ok(Number.isFinite(stl.getFloat32(84+i*50+j*4,true)))
  const first=await exportGeometry(g,'stl',0)
  assert.ok(first.byteLength<geometry.byteLength)
  g.children[0].position.set(200,10,400)
  assert.deepEqual(await exportGeometry(g,'stl',0),first)
  const glb=new DataView(await exportGeometry(g,'glb'))
  assert.equal(glb.getUint32(0,true),0x46546c67)
  const meta=JSON.parse(new TextDecoder().decode(new Uint8Array(glb.buffer,20,glb.getUint32(12,true))))
  const scale=meta.nodes.find(x=>x.name===robot.name).matrix[0]
  assert.equal(scale,({Milli:.001,Micro:1e-6,Nano:1e-9})[robot.scale])
 }
 console.log(robot.name,'passed')
}
