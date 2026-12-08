-- Batch Quota Tracker for the lab day (monitor-only, password-gated). One active batch at a time;
-- a student "counts" when they submit the survey within the batch's time window.
create table if not exists public.survey_batches (
  id bigserial primary key,
  batch_no int not null,
  grade_level text not null default '',
  quota int not null default 0,
  started_at timestamptz not null default now(),
  ended_at timestamptz,
  status text not null default 'active',
  created_at timestamptz not null default now()
);
alter table public.survey_batches enable row level security; -- no public read/write; only the functions below

create or replace function public._monitor_ok(p_pass text) returns boolean
language sql stable security definer set search_path to 'public','extensions' as $$
  select exists (select 1 from public.monitor_secret s where s.pass_hash = crypt(coalesce(p_pass,''), s.pass_hash));
$$;

create or replace function public.monitor_batches(p_pass text)
returns table(id bigint, batch_no int, grade_level text, quota int, started_at timestamptz, ended_at timestamptz, status text, submitted bigint, accounts bigint)
language plpgsql stable security definer set search_path to 'public','extensions' as $$
begin
  if not public._monitor_ok(p_pass) then perform pg_sleep(1); raise exception 'wrong monitor password' using errcode='28P01'; end if;
  return query
  select b.id, b.batch_no, b.grade_level, b.quota, b.started_at, b.ended_at, b.status,
    (select count(*) from public.survey_responses r where r.created_at >= b.started_at and r.created_at < coalesce(b.ended_at, now())),
    (select count(*) from public.portal_accounts a where not coalesce(a.is_practice,false) and a.created_at >= b.started_at and a.created_at < coalesce(b.ended_at, now()))
  from public.survey_batches b order by b.batch_no, b.id;
end $$;

create or replace function public.monitor_batch_start(p_pass text, p_batch_no int, p_grade text, p_quota int)
returns jsonb language plpgsql security definer set search_path to 'public','extensions' as $$
declare v_id bigint;
begin
  if not public._monitor_ok(p_pass) then perform pg_sleep(1); raise exception 'wrong monitor password' using errcode='28P01'; end if;
  if exists (select 1 from public.survey_batches where status='active') then return jsonb_build_object('ok', false, 'error', 'active_exists'); end if;
  insert into public.survey_batches(batch_no, grade_level, quota)
  values (coalesce(p_batch_no,0), coalesce(nullif(trim(p_grade),''),'Halo'), greatest(0, coalesce(p_quota,0))) returning id into v_id;
  return jsonb_build_object('ok', true, 'id', v_id);
end $$;

create or replace function public.monitor_batch_done(p_pass text, p_id bigint)
returns jsonb language plpgsql security definer set search_path to 'public','extensions' as $$
begin
  if not public._monitor_ok(p_pass) then perform pg_sleep(1); raise exception 'wrong monitor password' using errcode='28P01'; end if;
  update public.survey_batches set status='done', ended_at=now() where id=p_id and status='active';
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.monitor_batch_reopen(p_pass text, p_id bigint)
returns jsonb language plpgsql security definer set search_path to 'public','extensions' as $$
begin
  if not public._monitor_ok(p_pass) then perform pg_sleep(1); raise exception 'wrong monitor password' using errcode='28P01'; end if;
  if exists (select 1 from public.survey_batches where status='active' and id<>p_id) then return jsonb_build_object('ok', false, 'error', 'active_exists'); end if;
  update public.survey_batches set status='active', ended_at=null where id=p_id;
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.monitor_batch_delete(p_pass text, p_id bigint)
returns jsonb language plpgsql security definer set search_path to 'public','extensions' as $$
begin
  if not public._monitor_ok(p_pass) then perform pg_sleep(1); raise exception 'wrong monitor password' using errcode='28P01'; end if;
  delete from public.survey_batches where id=p_id;
  return jsonb_build_object('ok', true);
end $$;

revoke all on function public._monitor_ok(text), public.monitor_batches(text), public.monitor_batch_start(text,int,text,int), public.monitor_batch_done(text,bigint), public.monitor_batch_reopen(text,bigint), public.monitor_batch_delete(text,bigint) from public;
grant execute on function public.monitor_batches(text), public.monitor_batch_start(text,int,text,int), public.monitor_batch_done(text,bigint), public.monitor_batch_reopen(text,bigint), public.monitor_batch_delete(text,bigint) to anon, authenticated;
