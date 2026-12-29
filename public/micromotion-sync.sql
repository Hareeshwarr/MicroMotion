-- MicroMotion v68. Run once in a dedicated Supabase project's SQL editor.
-- Clients may read only their own rows. The two functions are the only write path.
begin;
create table public.mm_projects (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  revision integer not null default 1 check(revision>0),
  modified timestamptz not null default now(),
  bundle jsonb not null check (
    (bundle->>'schema'='micromotion.project/1'
     and jsonb_typeof(bundle->'project')='object'
     and jsonb_typeof(bundle->'project'->'name')='string'
     and length(trim(bundle->'project'->>'name')) between 1 and 100
     and jsonb_typeof(bundle->'project'->'items')='array'
     and jsonb_array_length(bundle->'project'->'items')<=120
     and octet_length(bundle::text)<=1500000) is true
  )
);
create index mm_projects_owner_time on public.mm_projects(owner_id,modified desc);
alter table public.mm_projects enable row level security;
revoke all on public.mm_projects from public,anon,authenticated;
grant select on public.mm_projects to authenticated;
create policy own_projects on public.mm_projects for select to authenticated
 using (owner_id=(select auth.uid()));

create function public.mm_save_project(p_id uuid,p_revision integer,p_bundle jsonb)
returns public.mm_projects language plpgsql security definer set search_path='' as $$
declare who uuid:=auth.uid(); saved public.mm_projects;
begin
 if who is null then raise exception 'Sign in required'; end if;
 if p_id is null and p_revision=0 then
  perform pg_advisory_xact_lock(hashtextextended(who::text,68));
  if (select count(*) from public.mm_projects where owner_id=who)>=50 then
   raise exception 'Project limit reached';
  end if;
  insert into public.mm_projects(owner_id,bundle) values(who,p_bundle) returning * into saved;
 else
  update public.mm_projects set bundle=p_bundle,modified=clock_timestamp(),revision=revision+1
    where id=p_id and owner_id=who and revision=p_revision returning * into saved;
  if not found then raise exception 'Revision conflict' using errcode='PT409'; end if;
 end if;
 return saved;
end; $$;

create function public.mm_remove_project(p_id uuid,p_revision integer)
returns boolean language plpgsql security definer set search_path='' as $$
begin
 delete from public.mm_projects where id=p_id and owner_id=auth.uid() and revision=p_revision;
 if not found then raise exception 'Revision conflict' using errcode='PT409'; end if;
 return true;
end; $$;
revoke all on function public.mm_save_project(uuid,integer,jsonb),public.mm_remove_project(uuid,integer) from public,anon,authenticated;
grant execute on function public.mm_save_project(uuid,integer,jsonb),public.mm_remove_project(uuid,integer) to authenticated;

-- Only invoker functions are exposed through the Data API.
create schema mm_private;
revoke all on schema mm_private from public, anon, authenticated;
grant usage on schema mm_private to authenticated;
alter function public.mm_save_project(uuid,integer,jsonb) set schema mm_private;
alter function public.mm_remove_project(uuid,integer) set schema mm_private;

create function public.mm_save_project(p_id uuid,p_revision integer,p_bundle jsonb)
returns public.mm_projects language sql security invoker set search_path='' as $$
 select * from mm_private.mm_save_project(p_id,p_revision,p_bundle);
$$;
create function public.mm_remove_project(p_id uuid,p_revision integer)
returns boolean language sql security invoker set search_path='' as $$
 select mm_private.mm_remove_project(p_id,p_revision);
$$;
revoke all on function public.mm_save_project(uuid,integer,jsonb),public.mm_remove_project(uuid,integer) from public,anon,authenticated;
grant execute on function public.mm_save_project(uuid,integer,jsonb),public.mm_remove_project(uuid,integer) to authenticated;
commit;
