-- Run the whole file in SQL Editor. No changes to tasks or pace_apply.
begin;
create table if not exists public.calendar_sources (
  id uuid primary key, user_id uuid not null references auth.users on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  color text not null check (color ~ '^#[0-9a-fA-F]{6}$'),
  masked_host text not null, enabled boolean not null default true,
  last_synced_at timestamptz, last_error text,
  updated_at timestamptz not null default now(), deleted_at timestamptz,
  unique (user_id, id)
);
create table if not exists public.calendar_source_secrets (
  source_id uuid primary key, user_id uuid not null, url_encrypted text not null,
  updated_at timestamptz not null default now(),
  foreign key (user_id,source_id) references public.calendar_sources(user_id,id) on delete cascade
);
create table if not exists public.calendar_events (
  id uuid primary key default gen_random_uuid(), user_id uuid not null, source_id uuid not null,
  uid text not null, occurrence_key text not null, title text not null,
  start_at timestamptz not null, end_at timestamptz not null check(end_at >= start_at),
  all_day boolean not null, location text, notes_snippet text check (char_length(notes_snippet) <= 300),
  status text not null, updated_at timestamptz not null default now(),
  foreign key (user_id,source_id) references public.calendar_sources(user_id,id) on delete cascade,
  unique (source_id,uid,occurrence_key)
);
create index if not exists calendar_events_agenda on public.calendar_events(user_id,start_at,id);
create index if not exists calendar_sources_sync on public.calendar_sources(user_id,updated_at);
create table if not exists public.integration_rate_limits (
  user_id uuid not null references auth.users on delete cascade, operation text not null,
  bucket timestamptz not null, hits int not null, updated_at timestamptz not null default now(),
  primary key(user_id,operation)
);
create or replace function public.pace_calendar_touch() returns trigger language plpgsql
set search_path = '' as $$
begin new.updated_at := clock_timestamp(); return new; end $$;
revoke all on function public.pace_calendar_touch() from public, anon, authenticated;
do $$
declare t text;
begin
  foreach t in array array['calendar_sources','calendar_events','calendar_source_secrets','integration_rate_limits'] loop
    execute format('alter table public.%I enable row level security',t);
    execute format('revoke all on public.%I from public,anon,authenticated',t);
    execute format('grant select,insert,update,delete on public.%I to service_role',t);
    execute format('drop trigger if exists calendar_touch on public.%I',t);
    execute format('create trigger calendar_touch before update on public.%I for each row execute function public.pace_calendar_touch()',t);
    if t in ('calendar_sources','calendar_events') then
      execute format('grant select on public.%I to authenticated',t);
      execute format('drop policy if exists owner_read on public.%I',t);
      execute format('create policy owner_read on public.%I for select to authenticated using (user_id = (select auth.uid()))',t);
      if not exists (select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename=t) then
        execute format('alter publication supabase_realtime add table public.%I',t);
      end if;
    end if;
  end loop;
end $$;

create or replace function public.pace_calendar_limit(p_owner uuid,p_op text)
returns boolean language sql set search_path = '' as $$
  insert into public.integration_rate_limits as r(user_id,operation,bucket,hits)
  values (p_owner,p_op,date_trunc('minute',now()),1)
  on conflict(user_id,operation) do update set bucket=excluded.bucket,
    hits=case when r.bucket=excluded.bucket then r.hits+1 else 1 end
  returning hits <= case when p_op='calendar-add' then 6 else 30 end;
$$;

-- One transaction per feed. A late fetch cannot restore a removed source,
-- overwrite a newer revision or delete events on parse/transport failure.
create or replace function public.pace_calendar_commit(
  p_owner uuid,p_source uuid,p_events jsonb,p_revision timestamptz,
  p_new jsonb default null
) returns boolean language plpgsql set search_path = '' as $$
begin
  if jsonb_typeof(p_events) is distinct from 'array' or jsonb_array_length(p_events)>2000 then
    raise exception 'invalid event batch';
  end if;
  if p_new is not null then
    insert into public.calendar_sources(id,user_id,name,color,masked_host)
    values(p_source,p_owner,p_new->>'name',p_new->>'color',p_new->>'masked_host');
    insert into public.calendar_source_secrets(source_id,user_id,url_encrypted)
    values(p_source,p_owner,p_new->>'url_encrypted');
  else
    perform 1 from public.calendar_sources where user_id=p_owner and id=p_source and enabled
      and deleted_at is null and updated_at=p_revision for update;
    if not found then return false; end if;
  end if;
  delete from public.calendar_events e where e.source_id=p_source and e.user_id=p_owner
    and (e.uid,e.occurrence_key) not in
      (select uid,occurrence_key from jsonb_to_recordset(p_events) as incoming(uid text,occurrence_key text));
  insert into public.calendar_events as e
    (user_id,source_id,uid,occurrence_key,title,start_at,end_at,all_day,location,notes_snippet,status)
  select p_owner,p_source,x.* from jsonb_to_recordset(p_events) as x(
    uid text,occurrence_key text,title text,start_at timestamptz,end_at timestamptz,
    all_day boolean,location text,notes_snippet text,status text)
  on conflict(source_id,uid,occurrence_key) do update set
    (title,start_at,end_at,all_day,location,notes_snippet,status)=
    (excluded.title,excluded.start_at,excluded.end_at,excluded.all_day,excluded.location,excluded.notes_snippet,excluded.status)
  where (e.title,e.start_at,e.end_at,e.all_day,e.location,e.notes_snippet,e.status) is distinct from
    (excluded.title,excluded.start_at,excluded.end_at,excluded.all_day,excluded.location,excluded.notes_snippet,excluded.status);
  update public.calendar_sources set last_synced_at=clock_timestamp(),last_error=null
    where id=p_source and user_id=p_owner;
  return true;
end $$;
revoke all on function public.pace_calendar_limit(uuid,text), public.pace_calendar_commit(uuid,uuid,jsonb,timestamptz,jsonb) from public, anon, authenticated;
grant execute on function public.pace_calendar_limit(uuid,text), public.pace_calendar_commit(uuid,uuid,jsonb,timestamptz,jsonb) to service_role;
commit;
