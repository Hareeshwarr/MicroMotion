// Exercise the built form and SDK without sending email or using any credentials.
import {JSDOM} from '../../qa/optics/node_modules/jsdom/lib/api.js'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const {window:w}=new JSDOM(readFileSync('dist/preview/web/pages/sync.html','utf8'),{url:'https://lab.invalid/sync',runScripts:'outside-only'})
const url='https://abcdefghijklmnopqrst.supabase.co'
const fake={id:crypto.randomUUID(),email:'user@example.invalid',aud:'authenticated',role:'authenticated'}
const calls=[]
const respond=(body,code=200)=>Response.json(body,{status:code})
const mock=async(input,options={})=>{
 const endpoint=new URL(input)
 assert.equal(endpoint.origin,url)
 const path=endpoint.pathname
 calls.push(path)
 if(path==='/auth/v1/signup'){
  assert.equal(endpoint.searchParams.get('redirect_to'),'https://lab.invalid/sync')
  return respond({user:fake,session:null})
 }
 if(path==='/auth/v1/token'){
  if(JSON.parse(options.body).password!=='only-a-fixture')return respond({message:'Sign-in failed',code:'invalid_credentials'},400)
  return respond({access_token:'synthetic-token',token_type:'bearer',refresh_token:'synthetic-refresh',expires_in:3600,user:fake})
 }
 if(path==='/auth/v1/logout')return new Response(null,{status:204})
 if(path==='/auth/v1/user')return respond(fake)
 if(path==='/rest/v1/mm_projects')return respond([])
 throw Error('Unexpected request '+path)
}
Object.assign(w,{TextEncoder,TextDecoder,URL,Request,Response,Headers,structuredClone,fetch:mock,Blob})
w.localStorage.setItem('mm68.connection',JSON.stringify({url,key:'sb_publishable_'+'q'.repeat(32)}))
const $=id=>w.document.getElementById('sc-'+id)
const wait=async()=>{for(let i=0;i<100;i++){await new Promise(r=>setTimeout(r,20));if(!$('auth-submit').disabled)return}throw Error('Form stalled')}
w.location.hash='access_token=synthetic-token&type=signup'
w.eval(readFileSync('dist/preview/web/sync.js','utf8'))
await wait()
assert.equal(w.location.hash,'')
assert.match($('msg').textContent,/Sign in to continue/)
assert.equal($('reset').hidden,false)
assert.equal($('domain').textContent,'Sign in to '+new URL(url).hostname)
assert.equal($('auth').hidden,false,$('status').textContent)
$('email').value=fake.email
const submit=async pw=>{$('password').value=pw;$('auth-submit').click();await wait();assert.equal($('password').value,'')}
$('mode').click()
await submit('only-a-fixture')
assert.match($('msg').textContent,/confirmation/)
$('mode').click()
await submit('not-an-account')
assert.equal($('session').hidden,true)
await submit('only-a-fixture')
assert.equal($('session').hidden,false,$('msg').textContent)
assert.equal($('user').textContent,fake.email)
assert.equal(calls.at(-1),'/rest/v1/mm_projects')
assert(!JSON.stringify(w.localStorage).includes('synthetic-token'))
$('out').click();await wait()
assert.equal($('session').hidden,true,$('msg').textContent)
assert(!JSON.stringify(w.sessionStorage).includes('synthetic-token'))
w.close()
console.log('Sign-up confirmation, failed login, successful login, project request, session isolation and logout passed using mocked Supabase endpoints.')
