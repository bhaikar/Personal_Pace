begin;
create table public.goals (
  id uuid primary key, user_id uuid not null references auth.users on delete cascade,
  title text not null check(length(trim(title)) between 1 and 300), description text,
  color text not null check(color ~ '^#[a-fA-F0-9]{6}$'), unit text,
  target_value numeric not null check(target_value>0), start_date date not null, target_date date,
  status text not null default 'active' check(status in ('active','completed','archived')),
  completed_at timestamptz, created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(), deleted_at timestamptz, unique(user_id,id)
);
alter table public.tasks add column goal_id uuid,
  add foreign key(user_id,goal_id) references public.goals(user_id,id) deferrable initially deferred;
create table public.goal_checkins (
  id uuid primary key, user_id uuid not null references auth.users on delete cascade,
  goal_id uuid not null, task_id uuid, value numeric not null check(value>0), note text,
  checked_at timestamptz not null, updated_at timestamptz not null default now(), deleted_at timestamptz,
  foreign key(user_id,goal_id) references public.goals(user_id,id) deferrable initially deferred,
  foreign key(user_id,task_id) references public.tasks(user_id,id) deferrable initially deferred
);
create table public.milestones (
  id uuid primary key, user_id uuid not null references auth.users on delete cascade,
  goal_id uuid not null, title text not null check(length(trim(title)) between 1 and 300),
  target_value numeric not null check(target_value>0), reached_at timestamptz,
  updated_at timestamptz not null default now(), deleted_at timestamptz,
  foreign key(user_id,goal_id) references public.goals(user_id,id) deferrable initially deferred
);
create function public.pace_goal_stamp() returns trigger language plpgsql set search_path='' as $$
begin
  if new.updated_at = old.updated_at then
    new.updated_at := greatest(clock_timestamp(),old.updated_at+interval '1 millisecond');
  end if;
  return new;
end $$;
revoke all on function public.pace_goal_stamp() from public,anon,authenticated;
do $$ declare t text;
begin
  foreach t in array array['goals','goal_checkins','milestones'] loop
    execute format('alter table public.%I enable row level security',t);
    execute format('revoke all on public.%I from public,anon,authenticated',t);
    execute format('grant select,insert,update on public.%I to authenticated',t);
    execute format('create policy owner_access on public.%I for all to authenticated using (user_id=(select auth.uid())) with check (user_id=(select auth.uid()))',t);
    execute format('create trigger stamp before update on public.%I for each row execute function public.pace_goal_stamp()',t);
    execute format('alter publication supabase_realtime add table public.%I',t);
  end loop;
end $$;
create index on public.goal_checkins(user_id,goal_id);
create index on public.milestones(user_id,goal_id);
create index on public.tasks(user_id,goal_id) where goal_id is not null;
commit;
