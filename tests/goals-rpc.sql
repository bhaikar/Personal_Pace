-- Run with a confirmed owner in a SQL Editor session. Test rows roll back.
begin;
select set_config('request.jwt.claim.sub',(select id::text from auth.users limit 1),true);
set local role authenticated;
do $$
declare
  owner_id uuid := auth.uid(); gid uuid := gen_random_uuid(); mid uuid := gen_random_uuid();
  tid uuid := gen_random_uuid(); cid uuid := gen_random_uuid(); stamp timestamptz := clock_timestamp();
  g jsonb; m jsonb; t jsonb; c jsonb; reached timestamptz;
begin
  if owner_id is null then raise exception 'Test needs a confirmed account'; end if;
  g := jsonb_build_object('id',gid,'user_id',owner_id,'title','RPC verification','color','#336655','target_value',2,'start_date',current_date,'status','active','created_at',stamp,'updated_at',stamp);
  m := jsonb_build_object('id',mid,'user_id',owner_id,'goal_id',gid,'title','Finish','target_value',2,'updated_at',stamp);
  t := jsonb_build_object('id',tid,'user_id',owner_id,'goal_id',gid,'title','Linked','priority','med','notes','','status','done','repeat_rule','none','completed_at',stamp,'updated_at',stamp,'created_at',stamp);
  c := jsonb_build_object('id',cid,'user_id',owner_id,'goal_id',gid,'value',1,'checked_at',stamp,'updated_at',stamp);
  perform public.pace_apply(jsonb_build_array(jsonb_build_object('table','goals','row',g),jsonb_build_object('table','milestones','row',m),jsonb_build_object('table','tasks','row',t)));
  if (select count(*) from public.goal_checkins where task_id=tid and deleted_at is null)<>1 then raise exception 'Missing automatic check-in'; end if;
  perform public.pace_apply(jsonb_build_array(jsonb_build_object('table','goal_checkins','row',c)));
  select reached_at into reached from public.milestones where id=mid;
  if reached is null or (select status from public.goals where id=gid)<>'completed' then raise exception 'Threshold failure'; end if;
  perform public.pace_apply(jsonb_build_array(jsonb_build_object('table','tasks','row',t),jsonb_build_object('table','goal_checkins','row',c)));
  if (select reached_at from public.milestones where id=mid) is distinct from reached or (select count(*) from public.goal_checkins where goal_id=gid)<>2 then raise exception 'Replay duplicated transition'; end if;
  t := t || jsonb_build_object('status','todo','completed_at',null,'updated_at',stamp+interval '1 second');
  perform public.pace_apply(jsonb_build_array(jsonb_build_object('table','tasks','row',t)));
  if (select deleted_at from public.goal_checkins where id=tid) is null or (select reached_at from public.milestones where id=mid) is not null or (select status from public.goals where id=gid)<>'active' then raise exception 'Undo failed'; end if;
end $$;
rollback;
