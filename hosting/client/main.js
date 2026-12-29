import {createClient} from '@supabase/supabase-js'
import {connection,syncStore} from './sync.js'
import {projectBundle,readProject,projectStore} from '../../src/projects.js'
const $=id=>document.getElementById('sc-'+id)
const element=(tag,t)=>{const el=document.createElement(tag);el.textContent=t;return el}
const key='mm68.connection', local=projectStore(localStorage)
const defaults=__MM_CLOUD_DEFAULTS__
let config,client,user,store,busy=false,signup=false,confirming
const say=t=>$('status').textContent=t
const message=t=>$('msg').textContent=t
const stamp=t=>new Date(t).toLocaleString()
const explain={
 offline:'Local copy',local:'Only on this device',remote:'Only in the cloud',upload:'Local edits',download:'Cloud edits',
 conflict:'Both copies changed',removed:'Cloud copy removed',current:'Up to date'
}
function action(container,label,fn,primary=false){
 const b=element('button',label)
 if(primary)b.className='outline'
 b.onclick=()=>run(fn)
 container.append(b)
 return b
}
function draw({p,r,state}){
 const row={p,r,state},card=element('article','')
 const name=element(p?'a':'strong',p?.name||r.name)
 if(p)name.href='/projects?project='+encodeURIComponent(p.id)
 card.append(name)
 if(state==='conflict'){
  card.append(element('small',explain[state]+'. Keep both to compare your edits.'),
   element('small','Device · '+stamp(p.modified)),
   element('small','Cloud · Version '+r.revision+' · '+stamp(r.modified)))
 }else card.append(element('small',explain[state]+(r?' · Version '+r.revision:'')+' · '+stamp(p?.modified||r.modified)))
 const bar=element('div','')
 card.append(bar)
 const send=separate=>async()=>{
  await store.upload(row,separate)
  say('Cloud copy saved.')
  await refresh()
 }
 const receive=separate=>async()=>{
  const id=await store.download(row,separate)
  await refresh()
  say('Project saved on this device.')
  document.querySelector('#sc-rows a[href="/projects?project='+id+'"]')?.focus()
 }
 if(store){
  if(['local','removed'].includes(state))action(bar,'Upload',send(true),true)
  if(state==='remote')action(bar,'Download',receive(false),true)
  if(state==='upload')action(bar,'Sync to cloud',send(false),true)
  if(state==='download')action(bar,'Update this device',receive(false),true)
  if(state==='conflict'){
   action(bar,'Keep both locally',receive(true),true)
   action(bar,'Upload as new project',send(true))
  }
 }
 if(p)action(bar,'Export JSON',()=>{
  const a=document.createElement('a')
  a.download='micromotion-project.json'
  a.href=URL.createObjectURL(new Blob([projectBundle(local.read(p.id))],{type:'application/json'}))
  a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),2000)
 })
 if(r)action(bar,'Remove from cloud',()=>{
  confirming?.remove()
  const panel=element('div','')
  panel.append(element('p','Delete the cloud copy? Local files stay on their devices.'))
  action(panel,'Delete cloud copy',async()=>{await store.remove(row);await refresh();say('Cloud copy removed.')},true)
  action(panel,'Cancel',()=>panel.remove())
  card.append(panel);confirming=panel
 })
 return card
}
async function run(fn,show=say){
 if(busy)return
 busy=true
 const buttons=Array.from(document.querySelectorAll('#syncLab button'))
 buttons.forEach(b=>b.disabled=true)
 try{show('');await fn()}catch(e){show(e.message||'Unable to complete request.')}
 finally{busy=false;buttons.forEach(b=>b.disabled=false)}
}
async function refresh(){
 const active=store
 let rows
 if(active){
  try{rows=await active.list()}
  catch(e){say(e.message+' Showing local projects.')}
  if(active!==store)return
 }
 $('title').textContent=rows?'Research projects':'Projects on this device'
 rows??=local.list().map(p=>({p,state:'offline'}))
 $('rows').replaceChildren(...(rows.length?rows.map(draw):[element('p','Create a project or import a project bundle to get started.')]))
}
function setUser(next){
 user=next
 store=user?syncStore(client,localStorage,config.url,user.id):null
 $('rows').replaceChildren();confirming=null
 $('session').hidden=!user
 $('guest').hidden=!!user
 $('guest').removeAttribute('aria-busy')
 $('auth').hidden=!config
 $('off').hidden=!!config
 $('user').textContent=user?.email||''
 $('server').textContent=config?new URL(config.url).hostname:''
 const custom=!!localStorage.getItem(key)
 $('domain').textContent=custom?'Sign in to '+$('server').textContent:'MicroMotion research account'
 $('reset').hidden=!custom
 if(defaults){
  $('reset').textContent='Use MicroMotion workspace'
  $('config').querySelector('summary').textContent=custom?'Connection settings':'Use a different workspace'
 }
}
async function init(){
 // Confirmation links can carry bearer credentials. Require explicit sign-in in this tab.
 const fragment=new URLSearchParams(location.hash.slice(1))
 if(fragment.has('access_token')||fragment.has('refresh_token')||fragment.has('error')){
  history.replaceState(null,'',location.pathname+location.search)
  message(fragment.has('error')?'Confirmation link unavailable. Check your email for a newer link.':'Email link opened. Sign in to continue.')
 }
 await refresh()
 const raw=localStorage.getItem(key)
 if(raw||defaults){
  try{
   const saved=raw?JSON.parse(raw):defaults
   config=connection(saved.url,saved.key)
  }catch{
   message('Saved workspace settings could not be read. Choose a different workspace or reset the connection.')
   setUser(null)
   return
  }
  client=createClient(config.url,config.key,{auth:{detectSessionInUrl:false,storage:sessionStorage,storageKey:'mm68-'+new URL(config.url).hostname,autoRefreshToken:true,persistSession:true}})
  const {data}=await client.auth.getSession()
  if(data.session){
   const checked=await client.auth.getUser()
   if(checked.error)message('Could not verify this session. Sign in again when online.')
   else user=checked.data.user
  }
  client.auth.onAuthStateChange(event=>{
   if(event==='SIGNED_OUT'&&user){setUser(null);void refresh().catch(e=>say(e.message))}
  })
 }
 setUser(user)
 await refresh()
}
$('connect').onsubmit=e=>{
 e.preventDefault()
 run(async()=>{
  const next=connection($('url').value.trim(),$('key').value.trim())
  const res=await fetch(next.url+'/auth/v1/settings',{headers:{apikey:next.key},signal:AbortSignal.timeout(8000)})
  if(!res.ok)throw Error('Could not verify the workspace. Check the project URL and publishable key.')
  localStorage.setItem(key,JSON.stringify(next));location.reload()
 },message)
}
$('reset').onclick=()=>{localStorage.removeItem(key);if(config)sessionStorage.removeItem('mm68-'+new URL(config.url).hostname);location.reload()}
$('mode').onclick=()=>{
 signup=!signup
 $('auth-submit').textContent=signup?'Create account':'Sign in'
 $('mode').textContent=signup?'Use existing account':'Create account'
 $('password').autocomplete=signup?'new-password':'current-password'
 const pilot=config?.url==='https://anxboofoxnvgcwohugod.supabase.co'
 message(signup&&pilot?'Only Supabase team members can receive confirmation emails during this pilot. You can transfer projects with Export JSON and Import JSON without an account.':'')
}
$('auth').onsubmit=e=>{
 e.preventDefault()
 run(async()=>{
  const input={email:$('email').value.trim(),password:$('password').value}
  $('password').value=''
  const {data,error}=await (signup?client.auth.signUp({...input,options:{emailRedirectTo:location.origin+'/sync'}}):client.auth.signInWithPassword(input))
  if(error)throw Error(error.message)
  if(!data.session){message('Check your email for a confirmation link, then sign in here.');return}
  setUser(data.user)
  $('email').value=''
  await refresh()
 },message)
}
$('out').onclick=()=>run(async()=>{
 const {error}=await client.auth.signOut({scope:'local'})
 if(error)throw Error('Sign-out failed. Check the connection and retry.')
 setUser(null);say('');await refresh()
},message)
$('import').onclick=()=>$('file').click()
$('file').onchange=e=>{
 const file=e.target.files[0]
 e.target.value=''
 if(!file)return
 run(async()=>{
  if(file.size>1500000)throw Error('Choose a file up to 1.5 MB.')
  const p=readProject(await file.text())
  local.write({...p,id:crypto.randomUUID()})
  say('Imported a new local copy.');await refresh()
 })
}
$('refresh').onclick=()=>run(refresh)
window.addEventListener('focus',()=>{if(!confirming?.isConnected&&!busy&&store)void run(refresh)})
window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()})
run(init)
