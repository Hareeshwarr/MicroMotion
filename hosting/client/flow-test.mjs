import assert from 'node:assert/strict'
import {createClient} from '@supabase/supabase-js'
import {JSDOM} from '../../qa/optics/node_modules/jsdom/lib/api.js'
import {designItem,projectDesigns} from '../../src/design-project.js'
import {stock,snapshot,change} from '../../src/designs.js'
import {robots,initialValues} from '../../src/library.js'
import {newProject,projectStore} from '../../src/projects.js'
import {syncStore,connection} from './sync.js'
import fs from 'node:fs'
const host='https://abcdefghijklmnopqrst.supabase.co'
const key='sb_publishable_'+('q'.repeat(30))
assert.throws(()=>connection('http://localhost',key))
assert.throws(()=>connection(host,'sb_secret_'+'x'.repeat(30)))
assert.equal(connection(host+'/',key).url,host)
const device=()=>new JSDOM('',{url:'https://test.invalid'}).window.localStorage
const a=device(),b=device(),db=new Map(),owner=crypto.randomUUID()
const reply=(body,status=200)=>Response.json(body,{status})
const service=createClient(host,key,{auth:{persistSession:false,autoRefreshToken:false},global:{fetch:async(input,init)=>{
 const u=new URL(input),args=init.body?JSON.parse(init.body):{}
 const id=args.p_id||u.searchParams.get('id')?.slice(3),r=db.get(id)
 if(u.pathname==='/rest/v1/mm_projects'){
  assert.equal(u.searchParams.get('owner_id'),'eq.'+owner)
  if(id)return reply(r)
  assert(u.searchParams.get('select').includes('name:bundle->project->>name'))
  return reply(Array.from(db.values()).map(x=>({...x,name:x.bundle.project.name})))
 }
 if(id&&r?.revision!==args.p_revision)return reply({code:'PT409',message:'Revision conflict'},409)
 if(u.pathname.endsWith('/mm_remove_project'))return reply(db.delete(id))
 assert.equal(u.pathname,'/rest/v1/rpc/mm_save_project')
 const record={id:id||crypto.randomUUID(),revision:args.p_revision+1,owner_id:owner,bundle:args.p_bundle,modified:new Date().toISOString()}
 db.set(record.id,record)
 return reply(record)
}}})
const one=syncStore(service,a,host,owner),two=syncStore(service,b,host,owner)
const doc={...newProject('Capsule',1),id:crypto.randomUUID()}
doc.items[0].local='private-trial'
const cap=robots.find(r=>r.id==='capsule'),inputs=initialValues(cap),slots=stock(cap.id)
const baseline=snapshot(cap,inputs,slots)
change(cap,inputs,slots,2,'material','Brass')
const variant=snapshot(cap,inputs,slots)
doc.items.push({...designItem('Brass',variant,baseline),annotation:'Check clearance'})
const p=projectStore(a).write(doc)
const first=async s=>(await s.list())[0]
await one.upload(await first(one),true)
assert.equal((await first(one)).state,'current')
assert(!JSON.stringify([...db.values()]).includes('private-trial'))
assert.equal((await first(two)).state,'remote')
const localB=await two.download(await first(two))
assert.equal(projectStore(b).read(localB).name,p.name)
const [reopened]=projectDesigns(projectStore(b).read(localB))
assert.deepEqual(reopened.data,variant)
assert.deepEqual(reopened.baseline,baseline)
assert.equal(reopened.annotation,'Check clearance')
const edit=(storage,id,notes)=>projectStore(storage).write({...projectStore(storage).read(id),notes})
edit(a,p.id,'A edit')
await one.upload(await first(one))
assert.equal((await first(two)).state,'download')
await two.download(await first(two))
assert.equal(projectStore(b).read(localB).notes,'A edit')
edit(b,localB,'B edit')
const stale=await first(two)
edit(a,p.id,'new A')
await one.upload(await first(one))
await assert.rejects(two.upload(stale),/another device/)
assert.equal((await first(two)).state,'conflict')
await assert.rejects(two.download(await first(two)),/Local changes/)
await two.download(await first(two),true)
assert.deepEqual(projectStore(b).list().map(p=>p.notes).sort(),['B edit','new A'])
await one.remove(await first(one))
assert.equal((await first(one)).state,'removed')
assert.equal(projectStore(a).read(p.id).notes,'new A')
const html=fs.readFileSync('dist/preview/web/pages/sync.html','utf8')
const {window:w}=new JSDOM(html,{url:'https://test.invalid/sync',runScripts:'outside-only'})
for(const [k,v] of Object.entries({TextEncoder,TextDecoder,URL,Request,Response,Headers,fetch,structuredClone,Blob}))w[k]=v
projectStore(w.localStorage).write(doc)
w.eval(fs.readFileSync('dist/preview/web/sync.js','utf8'))
await new Promise(r=>setTimeout(r,30))
const d=w.document
assert.equal(d.querySelector('#sc-rows a').textContent,'Capsule')
const configured=Boolean(process.env.MM_SUPABASE_URL)
assert.equal(d.querySelector('#sc-off').hidden,configured)
assert.equal(d.querySelector('#sc-auth').hidden,!configured)
assert.equal(d.querySelector('#sc-reset').hidden,true)
if(configured){
 assert.equal(d.querySelector('#sc-server').textContent,new URL(process.env.MM_SUPABASE_URL).hostname)
 assert.equal(d.querySelector('#sc-domain').textContent,'MicroMotion research account')
 if(process.env.MM_SUPABASE_URL==='https://anxboofoxnvgcwohugod.supabase.co'){
  d.querySelector('#sc-mode').click()
  assert.match(d.querySelector('#sc-msg').textContent,/team members/)
  d.querySelector('#sc-mode').click()
  assert.equal(d.querySelector('#sc-msg').textContent,'')
 }
}
assert.equal(d.querySelector('#sc-rows button').textContent,'Export JSON')
w.close()
console.log('Supabase SDK with simulated HTTP and two browser stores passed upload, download, conflict resolution, local link exclusion, cloud deletion and guest rendering.')
