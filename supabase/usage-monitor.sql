-- Usage monitor (research/demo only — NOT part of the manuscript).
-- Records what portal users do (open, login, page views, scroll depth, reports) so the
-- monitor page (?mode=monitor) can show respondents, busy/quiet days and actions.
-- Safe: separate table, no link to case records, anon can only insert through track_usage()
-- and only read totals through monitor_usage_summary(). Rollback: drop the 3 objects below.

create table if not exists public.usage_events (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  session_id text not null,
  device_id text not null,
  student_number text,
  event text not null,
  page text,
  value int,
  platform text,
  device text,
  browser text
);
create index if not exists usage_events_created_idx on public.usage_events (created_at);
alter table public.usage_events enable row level security;
revoke all on public.usage_events from anon, authenticated;

-- Insert a batch of events (max 50 per call). Bad rows are skipped, never an error.
create or replace function public.track_usage(p_events jsonb)
returns void language plpgsql security definer set search_path = public as $$
begin
  if jsonb_typeof(p_events) <> 'array' then return; end if;
  insert into public.usage_events (session_id, device_id, student_number, event, page, value, platform, device, browser)
  select left(e->>'s', 40), left(e->>'d', 40), nullif(left(e->>'u', 30), ''),
         e->>'e', nullif(left(e->>'p', 30), ''),
         least(greatest(coalesce((e->>'v')::int, 0), 0), 86400),
         left(e->>'pl', 12), left(e->>'dv', 12), left(e->>'b', 16)
  from (select value as e from jsonb_array_elements(p_events) limit 50) x
  where e->>'e' in ('open','login','logout','auto_logout','page_view','page_time','scroll','report_submit','chat_send')
    and coalesce(e->>'s','') <> '' and coalesce(e->>'d','') <> '';
exception when others then return;
end $$;

-- Totals only (no names). Dates use Philippine time.
create or replace function public.monitor_usage_summary(p_days int default 30)
returns jsonb language sql stable security definer set search_path = public as $$
with ev as (
  select e.*, (e.created_at at time zone 'Asia/Manila') as local_ts,
         coalesce(w.sn, e.device_id) as person
  from public.usage_events e
  left join (select device_id, max(student_number) sn from public.usage_events group by 1) w using (device_id)
  where e.created_at >= now() - make_interval(days => least(greatest(p_days, 1), 365))
),
sess as (
  select session_id,
         min(local_ts) as started,
         extract(epoch from max(local_ts) - min(local_ts))::int as secs,
         bool_or(event = 'report_submit') as reported,
         bool_or(event = 'chat_send') as chatted,
         bool_or(event = 'login') as logged_in,
         coalesce(max(value) filter (where event = 'scroll'), 0) as max_scroll,
         count(*) filter (where event = 'page_view') as views
  from ev group by session_id
)
select jsonb_build_object(
  'accounts', (select count(*) from public.portal_accounts),
  'concerns', (select count(*) from public.student_concerns),
  'categories', (select coalesce(jsonb_agg(jsonb_build_object('label', c, 'value', n) order by n desc), '[]')
                 from (select coalesce(nullif(category, ''), 'Other') c, count(*) n from public.student_concerns
                       group by 1 order by 2 desc limit 6) x),
  'totals', (select jsonb_build_object(
      'devices', count(distinct device_id),
      'students', count(distinct student_number),
      'sessions', count(distinct session_id),
      'events', count(*),
      'logins', count(*) filter (where event = 'login'),
      'reports', count(*) filter (where event = 'report_submit'),
      'returning', (select count(*) from (select person k from ev
                     group by 1 having count(distinct local_ts::date) >= 2) r)
    ) from ev),
  'avg_session_secs', (select coalesce(round(avg(least(secs, 3600))), 0) from sess),
  'daily', (select coalesce(jsonb_agg(jsonb_build_object('date', d, 'users', u, 'sessions', s, 'reports', r) order by d), '[]')
            from (select local_ts::date d, count(distinct person) u,
                         count(distinct session_id) s, count(*) filter (where event = 'report_submit') r
                  from ev group by 1) x),
  'weekday', (select coalesce(jsonb_agg(jsonb_build_object('dow', dow, 'sessions', s) order by dow), '[]')
              from (select extract(isodow from started)::int dow, count(*) s from sess group by 1) x),
  'hours', (select coalesce(jsonb_agg(jsonb_build_object('hour', h, 'sessions', s) order by h), '[]')
            from (select extract(hour from started)::int h, count(*) s from sess group by 1) x),
  'behavior', (select jsonb_build_object(
      'reported', count(*) filter (where reported),
      'chatted', count(*) filter (where chatted and not reported),
      'scrolled', count(*) filter (where not reported and not chatted and (max_scroll >= 50 or views >= 2)),
      'opened_only', count(*) filter (where not reported and not chatted and max_scroll < 50 and views < 2)
    ) from sess),
  'funnel', (select jsonb_build_object(
      'opened', count(*),
      'logged_in', count(*) filter (where logged_in or views > 0),
      'opened_report', (select count(distinct session_id) from ev where event = 'page_view' and page = 'submit'),
      'submitted', count(*) filter (where reported)
    ) from sess),
  'pages', (select coalesce(jsonb_agg(jsonb_build_object('page', page, 'views', v, 'avg_secs', t) order by v desc), '[]')
            from (select page, count(*) filter (where event = 'page_view') v,
                         coalesce(round(avg(value) filter (where event = 'page_time')), 0) t
                  from ev where page is not null and event in ('page_view','page_time') group by page) x),
  'platform', (select coalesce(jsonb_agg(jsonb_build_object('name', p, 'sessions', s) order by s desc), '[]')
               from (select p, count(*) s from (select session_id, coalesce(max(platform), 'unknown') p from ev group by 1) y group by 1) x),
  'device', (select coalesce(jsonb_agg(jsonb_build_object('name', p, 'sessions', s, 'users', u) order by s desc), '[]')
             from (select p, count(*) s, count(distinct person) u from
                     (select session_id, max(person) person, coalesce(max(device), 'unknown') p from ev group by 1) y group by 1) x),
  'frequency', (select coalesce(jsonb_agg(jsonb_build_object('bucket', b, 'users', n) order by b), '[]')
                from (select least(c, 5) b, count(*) n from
                        (select person k, count(distinct session_id) c from ev group by 1) y
                      group by 1) x)
);
$$;

revoke all on function public.track_usage(jsonb) from public;
revoke all on function public.monitor_usage_summary(int) from public;
grant execute on function public.track_usage(jsonb) to anon, authenticated;
grant execute on function public.monitor_usage_summary(int) to anon, authenticated;
notify pgrst, 'reload schema';
