begin;
-- The stamp trigger runs with the writer's rights and only needs nextval.
revoke all on sequence public.pace_change_seq from public, anon, authenticated;
grant usage on sequence public.pace_change_seq to authenticated;

-- Only the installed triggers call this function.
revoke execute on function public.pace_stamp() from public, anon, authenticated;
commit;
