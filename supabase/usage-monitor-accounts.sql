-- Usage monitor: list of created portal accounts (names). Research/demo only.
-- Names are personal data of minors, so the database itself checks the monitor password
-- (stored only as a bcrypt hash). Wrong password = nothing returned.
-- Rollback: drop function public.monitor_accounts(text); drop table public.monitor_secret;

create table if not exists public.monitor_secret (id int primary key default 1 check (id = 1), pass_hash text not null);
alter table public.monitor_secret enable row level security;
revoke all on public.monitor_secret from anon, authenticated;
-- Set or change the password (run once in the SQL editor; never commit the real password):
--   insert into public.monitor_secret (id, pass_hash) values (1, extensions.crypt('<PASSWORD>', extensions.gen_salt('bf')))
--   on conflict (id) do update set pass_hash = excluded.pass_hash;

create or replace function public.monitor_accounts(p_pass text)
returns table (full_name text, student_number text, created_at timestamptz, status text, practice boolean,
               last_active timestamptz, visits bigint, device text)
language plpgsql stable security definer set search_path = public, extensions as $$
begin
  if not exists (select 1 from public.monitor_secret s where s.pass_hash = crypt(coalesce(p_pass, ''), s.pass_hash)) then
    perform pg_sleep(1);
    raise exception 'wrong monitor password' using errcode = '28P01';
  end if;
  return query
  select a.full_name::text, a.student_number::text, a.created_at, coalesce(a.status, 'active')::text, coalesce(a.is_practice, false),
         u.last_active, coalesce(u.visits, 0), u.device
  from public.portal_accounts a
  left join lateral (
    select max(e.created_at) last_active, count(distinct e.session_id) visits, mode() within group (order by e.device) device
    from public.usage_events e where e.student_number = a.student_number
  ) u on true
  order by a.created_at desc
  limit 2000;
end $$;

revoke all on function public.monitor_accounts(text) from public;
grant execute on function public.monitor_accounts(text) to anon, authenticated;
notify pgrst, 'reload schema';
