import assert from 'node:assert/strict'
import {database} from './dev.mjs'
import {reviews} from './src/optical-api.js'
const db=database(':memory:')
async function call(user,d,code=200){
 const r=await reviews(new Request('https://local/api/optical-projects',d?{method:'POST',headers:{'X-Motion':'1','content-type':'application/json'},body:JSON.stringify(d)}:{}),db,user)
 assert.equal(r.status,code)
 return r.json()
}
await call(null,null,401)
const clip={schema:'mm.optics.1',id:crypto.randomUUID(),w:100,h:80,synthetic:true,rows:[[0,1,2],[1,2,2],[2,3,2]],image:'omit'}
const a=await call('a',{action:'create',title:'Test',snapshot:{clip}})
assert(!a.snapshot.clip.image)
assert.equal((await call('b')).list.length,0)
const id=a.id
await call('b',{action:'open',id},404)
const {invite}=await call('a',{id,action:'enable',revision:1})
const b=await call('b',{id,invite,action:'comment',revision:2,frame:1,text:'Repeat?'})
assert.equal(b.notes[0].role,'Reviewer')
await call('b',{id,invite,action:'delete',revision:3},403)
await call('a',{id,action:'resolve',revision:2,note:b.notes[0].id},409)
assert((await call('a',{id,action:'resolve',revision:3,note:b.notes[0].id})).notes[0].closed)
await call('a',{id,action:'revoke',revision:4})
await call('b',{id,invite,action:'open'},404)
await call('a',{id,action:'delete',revision:5})
assert.equal((await call('a')).list.length,0)
db.close()
console.log('Private projects, image omission, invite access, concurrent edits, roles, revocation and deletion passed')
