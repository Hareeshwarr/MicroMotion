import assert from 'node:assert/strict'
import {robots,initialValues} from './src/library.js'
import {designLink,readDesignLink,normalise,snapshot,change,stock,readRevision} from './src/designs.js'
import {attachDesign,projectDesigns} from './src/design-project.js'
import {projectURL,projectStore,projectBundle,readProject} from './src/projects.js'
const db=new Map(),storage={getItem:k=>db.get(k)||null,setItem:(k,v)=>db.set(k,v)}
let id
for(const r of robots){
 const v=initialValues(r),kit=normalise(r,v,stock(r.id))
 const base=snapshot(r,v,kit)
 change(r,v,kit,0,'variant',1)
 const row=snapshot(r,v,kit),link=designLink(row,base)
 assert.deepEqual(readDesignLink(link),{data:row,baseline:base})
 assert.equal(projectURL(link),link)
 for(const bad of [link+'&extra=true',link+'&kit=0',link+'#project=x',link.replace('kit=','kit=8'),link.replace('input0=','input0=NaN'),link.replace('against=','against=1%2C'),link.replace('/robots/','//robots/')]){
  assert.equal(projectURL(bad),null,bad)
 }
 const {project}=attachDesign(storage,id,'Rig A',r.name,row,base)
 id=project.id
 const copy=attachDesign(storage,id,'','duplicate',row,base)
 assert(copy.duplicate)
 assert.equal(copy.project.version,project.version)
 const reopened=projectDesigns(readProject(projectBundle(project))).at(-1)
 assert.deepEqual(reopened.data,row)
 assert.deepEqual(reopened.baseline,base)
 assert(!projectBundle(project).includes(id))
}
const records=projectDesigns(projectStore(storage).read(id))
assert.equal(records.length,12)
assert.throws(()=>readRevision(records[0].data,records[1].data))
assert.throws(()=>attachDesign(storage,'missing','','invalid',records[0].data))
console.log('Twelve families passed design bundle, baseline, duplicate and input validation checks.')
