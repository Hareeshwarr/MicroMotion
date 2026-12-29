-- Optional integration test for a dedicated MicroMotion Supabase workspace.
-- Run in its SQL editor after both migrations. Do not run with external
-- signup hooks that send messages or trigger other nontransactional effects.
-- The nested exception rolls back the fixtures on success. Errors abort the block.
do $check$
declare a uuid:=gen_random_uuid(); b uuid:=gen_random_uuid();
 rec public.mm_projects;
 sample jsonb:='{"schema":"micromotion.project/1","project":{"name":"Test","items":[]}}';
begin
 begin
  insert into auth.users(id) values(a),(b);
  set local role authenticated;
  perform set_config('request.jwt.claim.sub',a::text,true);
  select * into strict rec from public.mm_save_project(null,0,sample);
  if rec.revision<>1 or rec.owner_id<>a or not exists(select 1 from public.mm_projects where id=rec.id) then raise exception 'save failed'; end if;
  perform set_config('request.jwt.claim.sub',b::text,true);
  if exists(select 1 from public.mm_projects where id=rec.id) then raise exception 'read isolation'; end if;
  begin
   perform public.mm_save_project(rec.id,1,sample);
   raise exception 'write isolation';
  exception when sqlstate 'PT409' then null; end;
  begin
   perform public.mm_remove_project(rec.id,1);
   raise exception 'delete isolation';
  exception when sqlstate 'PT409' then null; end;
  perform set_config('request.jwt.claim.sub',a::text,true);
  select * into strict rec from public.mm_save_project(rec.id,1,sample);
  if rec.revision<>2 then raise exception 'revision failed'; end if;
  begin
   perform public.mm_save_project(rec.id,1,sample);
   raise exception 'stale write';
  exception when sqlstate 'PT409' then null; end;
  begin
   perform public.mm_remove_project(rec.id,1);
   raise exception 'stale delete';
  exception when sqlstate 'PT409' then null; end;
  perform public.mm_remove_project(rec.id,2);
  if exists(select 1 from public.mm_projects where id=rec.id) then raise exception 'remove failed'; end if;
  raise sqlstate 'ZZ001';
 exception when sqlstate 'ZZ001' then null; end;
 if exists(select 1 from auth.users where id in (a,b)) then raise exception 'fixtures retained'; end if;
end $check$;
select 'owner, isolation, conflict, deletion and rollback passed' as checks,
has_table_privilege('anon','public.mm_projects','SELECT') as anonymous_read,
has_function_privilege('anon','public.mm_save_project(uuid,integer,jsonb)','EXECUTE') as anonymous_save,
has_function_privilege('anon','public.mm_remove_project(uuid,integer)','EXECUTE') as anonymous_delete,
has_table_privilege('authenticated','public.mm_projects','INSERT,UPDATE,DELETE') as direct_writes;
