begin;
create sequence public.pace_change_seq;
create table public.categories (
  id uuid primary key, user_id uuid not null references auth.users on delete cascade,
  name text not null check (length(trim(name)) between 1 and 80),
  color text not null check (color ~ '^#[0-9a-fA-F]{6}$'),
  updated_at timestamptz not null default now(), deleted_at timestamptz,
  change_seq bigint not null default 0, unique (user_id, id)
);
create table public.tasks (
  id uuid primary key, user_id uuid not null references auth.users on delete cascade,
  title text not null check (length(trim(title)) between 1 and 300),
  notes text not null default '', due_at timestamptz,
  priority text not null check (priority in ('low','med','high')),
  category_id uuid, status text not null check (status in ('todo','done','snoozed')),
  snoozed_until timestamptz, repeat_rule text not null default 'none',
  parent_id uuid check (parent_id <> id), top_priority_date date,
  planned_start timestamptz, planned_end timestamptz, completed_at timestamptz,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  deleted_at timestamptz, change_seq bigint not null default 0, unique (user_id,id),
  foreign key (user_id,category_id) references public.categories(user_id,id) deferrable initially deferred,
  foreign key (user_id,parent_id) references public.tasks(user_id,id) deferrable initially deferred,
  check ((planned_start is null and planned_end is null) or
    (planned_start is not null and planned_end is not null and planned_end > planned_start))
);
create table public.focus_sessions (
  id uuid primary key, user_id uuid not null references auth.users on delete cascade,
  task_id uuid not null, started_at timestamptz not null,
  duration_seconds integer not null check (duration_seconds > 0),
  updated_at timestamptz not null default now(), deleted_at timestamptz,
  change_seq bigint not null default 0,
  foreign key (user_id,task_id) references public.tasks(user_id,id) deferrable initially deferred
);

-- Serializing writes per owner makes the incremental cursor safe across commits.
create function public.pace_stamp() returns trigger language plpgsql set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(hashtextextended(new.user_id::text, 0));
  if tg_op = 'UPDATE' and new.updated_at = old.updated_at then
    new.updated_at := greatest(clock_timestamp(), old.updated_at + interval '1 millisecond');
  end if;
  new.change_seq := nextval('public.pace_change_seq');
  return new;
end $$;

do $$
declare t text;
begin
  foreach t in array array['categories','tasks','focus_sessions'] loop
    execute format('alter table public.%I enable row level security',t);
    execute format('revoke all on public.%I from public, anon, authenticated',t);
    execute format('grant select, insert, update on public.%I to authenticated',t);
    execute format('create policy owner_access on public.%I for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()))',t);
    execute format('create trigger stamp before insert or update on public.%I for each row execute function public.pace_stamp()',t);
    execute format('create index on public.%I(user_id,change_seq)',t);
    execute format('alter publication supabase_realtime add table public.%I',t);
  end loop;
end $$;
grant usage on sequence public.pace_change_seq to authenticated;

-- One queue entry is one transaction, including repeat completion and its successor.
-- The allowlist controls identifiers. Values stay parameterized and RLS remains active.
create or replace function public.pace_apply(changes jsonb) returns void
language plpgsql security invoker set search_path = '' as $$
declare
  item jsonb; t text; cols text; assignments text;
begin
  if auth.uid() is null then raise exception 'Sign in required'; end if;
  perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text, 0));
  for item in select value from jsonb_array_elements(changes) loop
    t := item->>'table';
    cols := case t
      when 'tasks' then 'title,notes,due_at,priority,category_id,status,snoozed_until,repeat_rule,parent_id,top_priority_date,planned_start,planned_end,completed_at,created_at'
      when 'categories' then 'name,color'
      when 'focus_sessions' then 'task_id,started_at,duration_seconds' end;
    if cols is null or (item->'row'->>'user_id')::uuid is distinct from auth.uid() then
      raise exception 'Invalid change';
    end if;
    cols := cols || ',updated_at,deleted_at';
    select string_agg(format('%I = excluded.%I', c,c), ',') into assignments
      from unnest(string_to_array(cols,',')) as c;
    execute format('insert into public.%1$I as dest (id,user_id,%2$s)
      select id,user_id,%2$s from jsonb_populate_record(null::public.%1$I, $1)
      on conflict (id) do update set %3$s where not $2 and dest.updated_at < excluded.updated_at',
      t,cols,assignments) using item->'row', coalesce((item->>'if_absent')::boolean,false);
  end loop;
  -- Resolve concurrent offline pins consistently, keeping the three most recent.
  with ranked as (
    select id,row_number() over(partition by top_priority_date order by updated_at desc,id) as n
    from public.tasks where user_id = auth.uid() and top_priority_date is not null
      and deleted_at is null and status <> 'done'
  )
  update public.tasks set top_priority_date = null
    where id in (select id from ranked where n > 3);
end $$;
revoke all on function public.pace_apply(jsonb) from public, anon;
grant execute on function public.pace_apply(jsonb) to authenticated;
commit;
