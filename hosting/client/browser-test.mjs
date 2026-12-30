// Exercise the packaged UI with two independent browsers' storage. Network
// requests stay in Playwright. Only email auth and the HTTP adapter are fakes.
import assert from 'node:assert/strict'
import {existsSync,readFileSync,mkdirSync} from 'node:fs'
import {resolve,sep} from 'node:path'
import {chromium} from 'playwright-core'
import {testDatabase} from './fixture.mjs'
import {designItem} from '../../src/design-project.js'
import {robots,initialValues} from '../../src/library.js'
import {stock,snapshot,change} from '../../src/designs.js'
import {newProject,projectBundle} from '../../src/projects.js'
import {dispatch} from '../../dist/preview/api/[name].js'

const dist=resolve('dist/preview/web')
const config=JSON.parse(readFileSync('dist/preview/vercel.json'))
const headers=Object.fromEntries(config.headers[0].headers.map(({key,value})=>[key,value]))
const site='https://laboratory.invalid'
const cloud='https://abcdefghijklmnopqrst.supabase.co'
const key='sb_publishable_'+'q'.repeat(32)
const user={id:'00000000-0000-0000-0000-000000000001',email:'robot@example.invalid',role:'authenticated',aud:'authenticated'}
const db=await testDatabase()
await db.exec("set role authenticated;set app.uid='"+user.id+"'")
const issues=[]
async function serve(route){
 const request=route.request(),url=new URL(request.url()),path=url.pathname
 if(url.origin===site){
  if(path.startsWith('/api/')){
   const response=await dispatch(new Request(url))
   return route.fulfill({status:response.status,body:Buffer.from(await response.arrayBuffer()),headers:Object.fromEntries(response.headers)})
  }
  const name=config.rewrites.find(r=>r.source===path)?.destination||path
  const file=resolve(dist,'.'+name)
  assert(file.startsWith(dist+sep)&&existsSync(file),'Missing asset '+path)
  return route.fulfill({path:file,headers})
 }
 assert.equal(url.origin,cloud)
 const respond=json=>route.fulfill({json,headers:{'access-control-allow-origin':site}})
 assert.equal(request.headers().apikey,key)
 if(path==='/auth/v1/settings')return respond({external:{email:true}})
 if(path==='/auth/v1/token'){
  assert.equal(request.postDataJSON().email,user.email)
  return respond({access_token:'test-token',refresh_token:'test-refresh',token_type:'bearer',expires_in:3600,user})
 }
 assert.equal(request.headers().authorization,'Bearer test-token')
 if(path==='/auth/v1/user')return respond(user)
 if(path==='/auth/v1/logout')return respond({})
 if(path==='/rest/v1/mm_projects'){
  assert.equal(url.searchParams.get('owner_id'),'eq.'+user.id)
  const id=url.searchParams.get('id')
  if(id)return respond((await db.query('select * from public.mm_projects where id=$1',[id.slice(3)])).rows[0])
  return respond((await db.query("select id,owner_id,modified,revision,bundle->'project'->>'name' as name from public.mm_projects")).rows)
 }
 const {p_id,p_revision,p_bundle}=request.postDataJSON()
 if(path==='/rest/v1/rpc/mm_remove_project'){
  return respond((await db.query('select public.mm_remove_project($1,$2) as removed',[p_id,p_revision])).rows[0].removed)
 }
 assert.equal(path,'/rest/v1/rpc/mm_save_project')
 return respond((await db.query('select * from public.mm_save_project($1,$2,$3)',[p_id,p_revision,JSON.stringify(p_bundle)])).rows[0])
}
const executablePath=[process.env.CHROME_BIN,'/usr/bin/google-chrome','/usr/bin/chromium'].find(p=>p&&existsSync(p))
assert(executablePath,'Specify CHROME_BIN for the installed Chrome or Chromium executable')
const browser=await chromium.launch({executablePath})
const button=(p,name)=>p.getByRole('button',{name,exact:true})
async function profile(width,height){
 const context=await browser.newContext({viewport:{width,height},serviceWorkers:'block'})
 await context.route('**/*',route=>serve(route).catch(error=>{
  issues.push(error.message)
  console.error(error.message)
  return route.abort()
 }))
 const p=await context.newPage()
 p.on('pageerror',e=>issues.push(e.message))
 p.on('console',e=>{if(e.type()==='error')issues.push(e.text())})
 p.setDefaultTimeout(8000)
 await p.goto(site+'/sync')
 await p.locator('#sc-config summary').click()
 await p.fill('#sc-url',cloud)
 await p.fill('#sc-key',key)
 await Promise.all([p.waitForEvent('load'),button(p,'Connect workspace').click()])
 await p.locator('#sc-email').waitFor()
 await p.getByText('Sign in to '+new URL(cloud).hostname,{exact:true}).waitFor()
 await capture(p,'account')
 await p.fill('#sc-email',user.email)
 await p.fill('#sc-password','test-fixture')
 await button(p,'Sign in').click()
 await p.locator('#sc-user').waitFor()
 return p
}
async function capture(p,step){
 const width=p.viewportSize().width
 await p.evaluate(()=>document.fonts.ready)
 assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Overflow at '+width+' on '+step)
 await p.screenshot({path:'outputs/browser/'+width+'-'+step+'.png',fullPage:true})
}
async function edit(p,text){
 await p.locator('#sc-rows a').click()
 await p.fill('#pj-notes',text)
 await p.goto(site+'/sync')
 await button(p,'Sync to cloud').waitFor()
}
async function exported(p,index){
 const [file]=await Promise.all([p.waitForEvent('download'),button(p,'Export JSON').nth(index).click()])
 return JSON.parse(readFileSync(await file.path())).project.notes
}
try{
 mkdirSync('outputs/browser',{recursive:true})
 const a=await profile(1440,900)
 const b=await profile(390,844)
 const project=newProject('Exeter study',1)
 const r=robots.find(r=>r.id==='capsule'),v=initialValues(r),kit=stock(r.id)
 const base=snapshot(r,v,kit)
 change(r,v,kit,2,'material','Brass')
 project.items.push(designItem('Shuttle comparison',snapshot(r,v,kit),base))
 await a.setInputFiles('#sc-file',{name:'study.json',mimeType:'application/json',buffer:Buffer.from(projectBundle(project))})
 await button(a,'Upload').click()
 await a.getByText(/Up to date/).waitFor()
 await capture(a,'synced')
 await b.reload()
 await button(b,'Download').click()
 await b.getByText(/Up to date/).waitFor()
 await b.locator('#sc-rows a').click()
 await b.locator('#pj-pins a').filter({hasText:'Shuttle comparison'}).click()
 await b.waitForSelector('#rxCompare')
 assert.equal(await b.inputValue('#rxMaterial'),'Brass')
 await b.click('#rxRestore')
 assert.equal(await b.inputValue('#rxMaterial'),'Tungsten')
 await b.goto(site+'/sync')
 await b.getByText(/Up to date/).waitFor()
 await edit(b,'Phone notes')
 await edit(a,'Desktop notes')
 await button(a,'Sync to cloud').click()
 await a.getByText(/Up to date/).waitFor()
 await b.reload()
 await button(b,'Keep both locally').waitFor()
 await b.getByText('Cloud · Version 2',{exact:false}).waitFor()
 await capture(b,'conflict')
 await b.setViewportSize({width:320,height:710})
 await capture(b,'narrow-conflict')
 await button(b,'Keep both locally').click()
 await button(b,'Export JSON').nth(1).waitFor()
 assert.deepEqual([await exported(b,0),await exported(b,1)].sort(),['Desktop notes','Phone notes'])
 await button(b,'Remove from cloud').click()
 await capture(b,'confirm-delete')
 await button(b,'Delete cloud copy').click()
 await b.getByText('Cloud copy removed.').waitFor()
 await button(b,'Sign out').click()
 await b.locator('#sc-email').waitFor()
 assert.equal(await button(b,'Export JSON').count(),2)
 assert.deepEqual([await exported(b,0),await exported(b,1)].sort(),['Desktop notes','Phone notes'])
 assert.equal((await db.query('select * from public.mm_projects')).rows.length,0)
 assert.deepEqual(issues,[])
 console.log('Chromium passed desktop and phone sign-in, import, upload, download, conflicting edits, both exports, cloud deletion and sign-out.')
}finally{
 await browser.close()
 await db.close()
}
