-- Portal ready for 200 students at the same time (lab test, 2026-12-06).
-- 1) Indexes for the lookups every sign-in / dashboard / report makes (they used full-table scans).
-- 2) Submit report is safe when many students send at the same moment and when the same report is
--    sent twice (double tap, or retry after a lost answer): ONE report, never an error.
-- Rollback: drop the 4 indexes below; re-run the old portal_add_concern from security-b3-portal.sql.

create index if not exists students_norm_number_idx on public.students (portal_norm(student_number));
create index if not exists student_concerns_norm_number_idx on public.student_concerns (portal_norm(student_number), created_at);
create index if not exists portal_sessions_expires_idx on public.portal_sessions (expires_at);
create index if not exists usage_events_student_idx on public.usage_events (student_number) where student_number is not null;

create or replace function public.portal_add_concern(p_token uuid, p jsonb)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $function$
declare n text := portal_session_student(p_token); acc portal_accounts; ref text; urg text; mine text; tries int := 0;
begin
  if n is null then return jsonb_build_object('ok', false, 'error', 'session'); end if;
  if length(coalesce(p->>'what_happened', '')) < 10 then return jsonb_build_object('ok', false, 'error', 'too_short'); end if;
  ref := case when coalesce(p->>'referral_code', '') ~ '^CON-[A-Z0-9]{4,20}$' then p->>'referral_code' end;
  -- same report sent again (double tap / retry after the answer was lost): answer "ok" with the same code
  if ref is not null then
    select c.student_number into mine from student_concerns c where c.referral_code = ref;
    if found then
      if portal_norm(mine) = portal_norm(n) then return jsonb_build_object('ok', true, 'referral_code', ref, 'again', true); end if;
      ref := null; -- the code belongs to another student's report: make a new one below
    end if;
  end if;
  if (select count(*) from student_concerns where portal_norm(student_number) = portal_norm(n) and created_at > now() - interval '1 hour') >= 10 then
    return jsonb_build_object('ok', false, 'error', 'too_many');
  end if;
  select * into acc from portal_accounts where portal_norm(student_number) = portal_norm(n) limit 1;
  urg := case when p->>'urgency' = 'Urgent' then 'Urgent' else 'Normal' end;
  loop
    if ref is null then ref := 'CON-' || upper(substr(md5(random()::text || clock_timestamp()::text), 1, 10)); end if;
    begin
      insert into student_concerns (referral_code, student_name, grade_section, student_number, account_id, submitted_by,
        category, concern_type, urgency, who_involved, summary_en, summary_tl, what_happened, happened_when, happened_where,
        witnesses, is_confidential, is_urgent, truthful, status, chat_status, is_practice)
      values (ref, left(coalesce(nullif(p->>'student_name', ''), acc.full_name), 120), left(coalesce(p->>'grade_section', ''), 80),
        acc.student_number, acc.id, left(coalesce(p->>'submitted_by', ''), 200),
        left(coalesce(p->>'category', 'General Concern'), 80), left(coalesce(p->>'category', 'General Concern'), 80), urg,
        left(coalesce(p->>'who_involved', ''), 2000), left(coalesce(p->>'summary_en', ''), 160), left(coalesce(p->>'summary_tl', ''), 160),
        left(p->>'what_happened', 20000), left(coalesce(p->>'happened_when', ''), 200), left(coalesce(p->>'happened_where', ''), 200),
        left(coalesce(p->>'witnesses', ''), 1000), true, urg = 'Urgent', true, 'Pending', 'None', false);
      return jsonb_build_object('ok', true, 'referral_code', ref);
    exception when unique_violation then
      -- two reports got the same code at the same moment: if it is this student's own report (two taps), it is saved already
      select c.student_number into mine from student_concerns c where c.referral_code = ref;
      if found and portal_norm(mine) = portal_norm(n) then return jsonb_build_object('ok', true, 'referral_code', ref, 'again', true); end if;
      tries := tries + 1;
      if tries > 5 then return jsonb_build_object('ok', false, 'error', 'busy'); end if;
      ref := null;
    end;
  end loop;
end $function$;

notify pgrst, 'reload schema';

-- 3) "Find your name" search on Create account: same results, less work per call
--    (words become patterns ONCE, not per student row; plpgsql so the plan is reused).
create or replace function public.portal_pick_students(p_grade text, p_query text)
returns table(student_number text, full_name text, grade_section text, student_phone text)
language plpgsql
stable security definer
set search_path to 'public'
as $function$
begin
  return query
  with q as (
    select t,
           t ~ '^[\d\s-]+$' as is_num,
           portal_norm(t) as num,
           array(select '%' || w || '%' from unnest(regexp_split_to_array(trim(t), '\s+')) w where w <> '') as pats
    from (select regexp_replace(lower(trim(coalesce(p_query, ''))), '[^a-z0-9ñ\s-]', ' ', 'g') as t) x
  )
  select s.student_number, s.full_name, s.grade_section, s.extra->>'student_phone'
  from students s, q
  where s.enrolled
    and (p_grade not in ('11', '12') or s.student_number like (case p_grade when '11' then '25-' else '26-' end) || '%'
         or s.grade_section ilike '%Grade ' || p_grade || '%')
    and (
      q.t = ''
      or (q.is_num and portal_norm(s.student_number) like '%' || q.num || '%')
      or (not q.is_num and lower(s.full_name) like all (q.pats))
    )
    and not exists (select 1 from portal_accounts a where portal_norm(a.student_number) = portal_norm(s.student_number))
  order by s.student_number
  limit 20;
end
$function$;

notify pgrst, 'reload schema';
