import {PGlite} from '@electric-sql/pglite'
import {readFileSync} from 'node:fs'

export async function testDatabase(){
 const db=new PGlite()
 await db.exec(`create role anon;create role authenticated;create schema auth;create table auth.users(id uuid primary key);
 create function auth.uid() returns uuid language sql stable as $$select current_setting('app.uid',true)::uuid$$;
 grant usage on schema auth to authenticated;
 insert into auth.users values ('00000000-0000-0000-0000-000000000001'),('00000000-0000-0000-0000-000000000002');`)
 await db.exec(readFileSync('public/micromotion-sync.sql','utf8'))
 return db
}
