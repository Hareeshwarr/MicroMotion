import {PGlite} from '@electric-sql/pglite'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const db=new PGlite()
await db.exec(`create role anon;create role authenticated;create schema auth;create table auth.users(id uuid primary key);
create function auth.uid() returns uuid language sql stable as $$select current_setting('app.uid',true)::uuid$$;
grant usage on schema auth to authenticated;
insert into auth.users values ('00000000-0000-0000-0000-000000000001'),('00000000-0000-0000-0000-000000000002');`)
await db.exec(readFileSync('public/micromotion-sync.sql','utf8'))
const who=async n=>db.exec("reset role; set role authenticated;set app.uid='00000000-0000-0000-0000-00000000000"+n+"'")
const save=async(id,rev,obj)=> (await db.query('select * from public.mm_save_project($1,$2,$3)',[id,rev,JSON.stringify(obj)])).rows[0]
const del=(id,rev)=>db.query('select public.mm_remove_project($1,$2)',[id,rev])
const bundle={schema:'micromotion.project/1',project:{name:'Capsule',items:[]}}
await db.exec('set role anon')
await assert.rejects(save(null,0,bundle),/permission denied/)
await assert.rejects(db.query('select * from public.mm_projects'),/permission denied/)
await who(1)
await assert.rejects(save(null,0,{}),/check constraint/)
const r=await save(null,0,bundle)
assert.equal(r.revision,1)
await assert.rejects(db.exec('delete from public.mm_projects'),/permission denied/)
await who(2)
assert.equal((await db.query('select * from public.mm_projects')).rows.length,0)
await assert.rejects(save(r.id,1,bundle),/Revision conflict/)
await assert.rejects(del(r.id,1),/Revision conflict/)
await who(1)
assert.equal((await save(r.id,1,bundle)).revision,2)
await assert.rejects(save(r.id,1,bundle),/Revision conflict/)
await assert.rejects(del(r.id,1),/Revision conflict/)
await del(r.id,2)
assert.equal((await db.query('select * from public.mm_projects')).rows.length,0)
await db.close()
console.log('PostgreSQL checks passed for anonymous denial, owner isolation, stale writes, stale deletes, version changes and deletion.')
