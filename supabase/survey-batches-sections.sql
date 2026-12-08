alter table public.survey_batches add column if not exists label text not null default '';

drop function if exists public.monitor_batch_start(text,int,text,int);
create or replace function public.monitor_batch_start(p_pass text, p_label text, p_grade text, p_quota int)
returns jsonb language plpgsql security definer set search_path to 'public','extensions' as $$
declare v_id bigint; v_no int;
begin
  if not public._monitor_ok(p_pass) then perform pg_sleep(1); raise exception 'wrong monitor password' using errcode='28P01'; end if;
  if exists (select 1 from public.survey_batches where status='active') then return jsonb_build_object('ok', false, 'error', 'active_exists'); end if;
  if coalesce(nullif(trim(p_label),''),'') = '' then return jsonb_build_object('ok', false, 'error', 'no_label'); end if;
  select coalesce(max(batch_no),0)+1 into v_no from public.survey_batches;
  insert into public.survey_batches(batch_no, label, grade_level, quota)
  values (v_no, upper(trim(p_label)), coalesce(nullif(trim(p_grade),''),'Mixed'), greatest(0, coalesce(p_quota,0)))
  returning id into v_id;
  return jsonb_build_object('ok', true, 'id', v_id);
end $$;

drop function if exists public.monitor_batches(text);
create or replace function public.monitor_batches(p_pass text)
returns table(id bigint, batch_no int, label text, grade_level text, quota int, started_at timestamptz, ended_at timestamptz, status text, submitted bigint, accounts bigint)
language plpgsql stable security definer set search_path to 'public','extensions' as $$
begin
  if not public._monitor_ok(p_pass) then perform pg_sleep(1); raise exception 'wrong monitor password' using errcode='28P01'; end if;
  return query
  select b.id, b.batch_no, b.label, b.grade_level, b.quota, b.started_at, b.ended_at, b.status,
    (select count(*) from public.survey_responses r where r.created_at >= b.started_at and r.created_at < coalesce(b.ended_at, now())),
    (select count(*) from public.portal_accounts a where not coalesce(a.is_practice,false) and a.created_at >= b.started_at and a.created_at < coalesce(b.ended_at, now()))
  from public.survey_batches b order by b.batch_no, b.id;
end $$;

grant execute on function public.monitor_batch_start(text,text,text,int), public.monitor_batches(text) to anon, authenticated;
