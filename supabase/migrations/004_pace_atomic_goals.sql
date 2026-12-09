begin;
-- Requires the existing goal schema; never changes table definitions.
select goal_id from public.tasks limit 0;
select id from public.goals limit 0;
select id from public.goal_checkins limit 0;
select id from public.milestones limit 0;
create or replace function public.pace_apply(changes jsonb) returns void
language plpgsql security invoker set search_path = '' as $$
declare
  item jsonb; t text; cols text; assignments text;
  owner_id uuid := auth.uid();
  full_before uuid[];
  task_before public.tasks%rowtype;
  task_after public.tasks%rowtype;
  changed integer;
begin
  if auth.uid() is null then raise exception 'Sign in required'; end if;
  perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text, 0));
  select array_agg(g.id) into full_before from public.goals g
    where g.user_id = owner_id and g.target_value <=
      (select coalesce(sum(c.value),0) from public.goal_checkins c
       where c.goal_id=g.id and c.user_id=owner_id and c.deleted_at is null);
  for item in select value from jsonb_array_elements(changes) loop
    t := item->>'table';
    cols := case t
      when 'goals' then 'title,description,color,unit,target_value,start_date,target_date,status,completed_at,created_at'
      when 'goal_checkins' then 'goal_id,task_id,value,note,checked_at'
      when 'milestones' then 'goal_id,title,target_value,reached_at'
      when 'tasks' then 'title,notes,due_at,priority,category_id,status,snoozed_until,repeat_rule,parent_id,top_priority_date,planned_start,planned_end,completed_at,created_at'
      when 'categories' then 'name,color'
      when 'focus_sessions' then 'task_id,started_at,duration_seconds' end;
    if cols is null or (item->'row'->>'user_id')::uuid is distinct from auth.uid() then
      raise exception 'Invalid change';
    end if;
    if t = 'tasks' then
      select * into task_before from public.tasks where user_id=owner_id and id=(item->'row'->>'id')::uuid;
      if item->'row' ? 'goal_id' then cols := cols || ',goal_id'; end if;
    end if;
    if t in ('tasks','goal_checkins','milestones') and item->'row'->>'goal_id' is not null
      and not exists(select from public.goals where user_id=owner_id and id=(item->'row'->>'goal_id')::uuid)
      then raise exception 'Unknown goal'; end if;
    if t='goal_checkins' and item->'row'->>'task_id' is not null
      and not exists(select from public.tasks where user_id=owner_id and id=(item->'row'->>'task_id')::uuid)
      then raise exception 'Unknown linked task'; end if;
    cols := cols || ',updated_at,deleted_at';
    select string_agg(format('%I = excluded.%I', c,c), ',') into assignments
      from unnest(string_to_array(cols,',')) as c;
    execute format('insert into public.%1$I as dest (id,user_id,%2$s)
      select id,user_id,%2$s from jsonb_populate_record(null::public.%1$I, $1)
      on conflict (id) do update set %3$s where not $2 and dest.updated_at < excluded.updated_at',
      t,cols,assignments) using item->'row', coalesce((item->>'if_absent')::boolean,false);
    get diagnostics changed = row_count;
    if t='tasks' and changed>0 then
      select * into strict task_after from public.tasks where id=(item->'row'->>'id')::uuid and user_id=owner_id;
      -- The task UUID is also its automatic check-in UUID, in a separate table.
      if task_after.status='done' and task_after.goal_id is not null and task_after.deleted_at is null then
        if task_before.status is distinct from 'done' or task_before.goal_id is distinct from task_after.goal_id or task_before.deleted_at is not null then
          insert into public.goal_checkins(id,user_id,goal_id,task_id,value,note,checked_at,updated_at,deleted_at)
          values(task_after.id,owner_id,task_after.goal_id,task_after.id,1,null,coalesce(task_after.completed_at,task_after.updated_at),task_after.updated_at,null)
          on conflict(id) do update set goal_id=excluded.goal_id,checked_at=excluded.checked_at,
            updated_at=excluded.updated_at,deleted_at=null where goal_checkins.task_id=excluded.task_id;
        end if;
      else
        update public.goal_checkins set deleted_at=task_after.updated_at,updated_at=task_after.updated_at
        where id=task_after.id and task_id=task_after.id and user_id=owner_id and deleted_at is null;
      end if;
    end if;
  end loop;
  -- Reconcile only changed threshold states, after every write in the batch is visible.
  with totals as (select goal_id,sum(value) as amount from public.goal_checkins
    where user_id=owner_id and deleted_at is null group by goal_id),
  desired as (select m.id, coalesce(t.amount,0)>=m.target_value as reached from public.milestones m
    left join totals t on t.goal_id=m.goal_id where m.user_id=owner_id and m.deleted_at is null)
  update public.milestones m set reached_at=case when d.reached then now() else null end
    from desired d where m.id=d.id and (m.reached_at is not null)<>d.reached;
  with totals as (select goal_id,sum(value) as amount from public.goal_checkins
    where user_id=owner_id and deleted_at is null group by goal_id),
  desired as (select g.id,coalesce(t.amount,0)>=g.target_value as full from public.goals g
    left join totals t on t.goal_id=g.id where g.user_id=owner_id and g.deleted_at is null)
  update public.goals g set status=(jsonb_populate_record(null::public.goals,jsonb_build_object('status', case when d.full then 'completed' else 'active' end))).status,
    completed_at=case when d.full then now() else null end from desired d where g.id=d.id and
    ((d.full and g.status='active' and not(g.id=any(coalesce(full_before,'{}'::uuid[]))))
     or (not d.full and g.status='completed'));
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
