-- =====================================================================================================
-- Security B3 (portal) — 2026-12-02
-- The student portal (web + Android) no longer touches tables with the public (anon) key.
-- Sign in / PIN / Create Account give a SESSION TOKEN (30 days). Every portal action is a database
-- function that checks that token, so a student only ever sees and changes their OWN data.
-- Then the anon key is closed on students, portal_accounts, student_concerns, concern_messages,
-- chat_typing and the old chat functions.  Rollback: security-b3-portal-rollback.sql
-- =====================================================================================================

-- ---------- sessions + PIN lockout (only reachable through the functions below) ----------
create table if not exists public.portal_sessions (
  token uuid primary key default gen_random_uuid(),
  student_number text not null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '30 days'
);
create index if not exists portal_sessions_student_idx on public.portal_sessions (student_number);
alter table public.portal_sessions enable row level security;
revoke all on public.portal_sessions from anon, authenticated;

create table if not exists public.portal_pin_fails (
  student_number text primary key,
  fails int not null default 0,
  locked_until timestamptz
);
alter table public.portal_pin_fails enable row level security;
revoke all on public.portal_pin_fails from anon, authenticated;

-- "25-0001" and "250001" are the same student
create or replace function public.portal_norm(p text) returns text
language sql immutable as $$ select replace(replace(trim(coalesce(p, '')), '-', ''), ' ', '') $$;

-- account as the portal may see it (no hashes, no OTP) + grade from the masterlist
create or replace function public.portal_account_json(a public.portal_accounts) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'id', a.id, 'student_number', a.student_number, 'full_name', a.full_name, 'email', a.email,
    'contact_number', a.contact_number, 'status', a.status,
    'student_id_image', a.student_id_image, 'national_id_image', a.national_id_image,
    'grade_section', (select s.grade_section from students s where portal_norm(s.student_number) = portal_norm(a.student_number) limit 1)
  )
$$;

create or replace function public.portal_new_session(p_number text) returns uuid
language plpgsql security definer set search_path = public as $$
declare t uuid;
begin
  delete from portal_sessions where expires_at < now();
  insert into portal_sessions (student_number) values (p_number) returning token into t;
  return t;
end $$;

-- token -> student number (null when expired, unknown or the account was turned off)
create or replace function public.portal_session_student(p_token uuid) returns text
language sql stable security definer set search_path = public as $$
  select s.student_number from portal_sessions s
  join portal_accounts a on portal_norm(a.student_number) = portal_norm(s.student_number)
  where s.token = p_token and s.expires_at > now() and a.status is distinct from 'Deactivated'
  limit 1
$$;

-- ---------- sign in (called only by the aics-mailer Edge Function after the Cloudflare check) ----------
create or replace function public.portal_login(p_number text, p_hash text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare a portal_accounts;
begin
  select * into a from portal_accounts where portal_norm(student_number) = portal_norm(p_number) limit 1;
  if not found then return jsonb_build_object('ok', false, 'error', 'no_account'); end if;
  if a.password_hash is not null and a.password_hash <> p_hash then
    return jsonb_build_object('ok', false, 'error', 'wrong_password');
  end if;
  if a.status = 'Deactivated' then
    return jsonb_build_object('ok', false, 'error', 'deactivated', 'reason', a.deactivated_reason);
  end if;
  return jsonb_build_object('ok', true, 'account', portal_account_json(a),
    'has_pin', a.quick_pin_hash is not null, 'token', portal_new_session(a.student_number));
end $$;

-- ---------- quick PIN unlock (Android). 5 wrong tries = locked 15 minutes ----------
create or replace function public.portal_pin_login(p_number text, p_pin_hash text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare a portal_accounts; f portal_pin_fails; n text := portal_norm(p_number);
begin
  select * into f from portal_pin_fails where student_number = n;
  if found and f.locked_until is not null and f.locked_until > now() then
    return jsonb_build_object('ok', false, 'error', 'locked', 'minutes', ceil(extract(epoch from f.locked_until - now()) / 60));
  end if;
  select * into a from portal_accounts where portal_norm(student_number) = n limit 1;
  if not found then return jsonb_build_object('ok', false, 'error', 'no_account'); end if;
  if a.status = 'Deactivated' then return jsonb_build_object('ok', false, 'error', 'deactivated'); end if;
  if a.quick_pin_hash is null or a.quick_pin_hash <> p_pin_hash then
    insert into portal_pin_fails (student_number, fails) values (n, 1)
      on conflict (student_number) do update set fails = portal_pin_fails.fails + 1,
        locked_until = case when portal_pin_fails.fails + 1 >= 5 then now() + interval '15 minutes' else null end;
    return jsonb_build_object('ok', false, 'error', 'wrong_pin');
  end if;
  delete from portal_pin_fails where student_number = n;
  return jsonb_build_object('ok', true, 'account', portal_account_json(a), 'token', portal_new_session(a.student_number));
end $$;

-- ---------- Create Account: must be in the masterlist + enrolled, one account per student ----------
create or replace function public.portal_register(p jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare st students; a portal_accounts; email text := lower(trim(coalesce(p->>'email', '')));
  phone text := regexp_replace(coalesce(p->>'contact_number', ''), '\D', '', 'g');
begin
  select * into st from students where portal_norm(student_number) = portal_norm(p->>'student_number') and enrolled limit 1;
  if not found then return jsonb_build_object('ok', false, 'error', 'not_in_masterlist'); end if;
  if exists (select 1 from portal_accounts where portal_norm(student_number) = portal_norm(st.student_number)) then
    return jsonb_build_object('ok', false, 'error', 'exists');
  end if;
  if email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then return jsonb_build_object('ok', false, 'error', 'bad_email'); end if;
  if phone !~ '^09\d{9}$' then return jsonb_build_object('ok', false, 'error', 'bad_phone'); end if;
  if coalesce(p->>'password_hash', '') !~ '^[0-9a-f]{64}$' then return jsonb_build_object('ok', false, 'error', 'bad_password'); end if;
  insert into portal_accounts (student_number, full_name, email, contact_number, password_hash, quick_pin_hash,
                               student_id_image, national_id_image, status, is_practice)
  values (st.student_number, left(coalesce(nullif(trim(p->>'full_name'), ''), st.full_name), 120), email, phone,
          p->>'password_hash',
          case when coalesce(p->>'pin_hash', '') ~ '^[0-9a-f]{64}$' then p->>'pin_hash' end,
          left(coalesce(nullif(p->>'student_id_image', ''), 'UPLOADED_STUDENT_ID'), 1000),
          left(nullif(p->>'national_id_image', ''), 1000), 'Active', false)
  returning * into a;
  return jsonb_build_object('ok', true, 'account', portal_account_json(a), 'token', portal_new_session(a.student_number));
end $$;

-- ---------- Create Account student picker: max 20, only students without an account ----------
create or replace function public.portal_pick_students(p_grade text, p_query text)
returns table (student_number text, full_name text, grade_section text)
language sql stable security definer set search_path = public as $$
  with q as (
    select regexp_replace(lower(trim(coalesce(p_query, ''))), '[^a-z0-9ñ\s-]', ' ', 'g') as t
  )
  select s.student_number, s.full_name, s.grade_section
  from students s, q
  where s.enrolled
    and (p_grade not in ('11', '12') or s.student_number like (case p_grade when '11' then '25-' else '26-' end) || '%'
         or s.grade_section ilike '%Grade ' || p_grade || '%')
    and not exists (select 1 from portal_accounts a where portal_norm(a.student_number) = portal_norm(s.student_number))
    and (
      q.t = ''
      or (q.t ~ '^[\d\s-]+$' and portal_norm(s.student_number) like '%' || portal_norm(q.t) || '%')
      or (select bool_and(lower(s.full_name) like '%' || w || '%') from unnest(regexp_split_to_array(trim(q.t), '\s+')) w where w <> '')
    )
  order by s.student_number
  limit 20
$$;

-- ---------- signed-in student: find classmates for "who was involved" (max 8) ----------
create or replace function public.portal_find_students(p_token uuid, p_query text)
returns table (student_number text, full_name text, grade_section text)
language plpgsql stable security definer set search_path = public as $$
declare t text := regexp_replace(lower(trim(coalesce(p_query, ''))), '[^a-z0-9ñ\s.·-]', ' ', 'g');
begin
  if portal_session_student(p_token) is null or length(trim(t)) < 2 then return; end if;
  return query
    select s.student_number, s.full_name, s.grade_section from students s
    where s.enrolled and (
      (select bool_and(lower(s.full_name) like '%' || w || '%') from unnest(regexp_split_to_array(trim(t), '\s+')) w where w <> '')
      or lower(s.grade_section) like '%' || trim(t) || '%')
    order by s.full_name limit 8;
end $$;

-- ---------- signed-in student: own reports ----------
create or replace function public.portal_my_concerns(p_token uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare n text := portal_session_student(p_token);
begin
  if n is null then return jsonb_build_object('ok', false, 'error', 'session'); end if;
  return jsonb_build_object('ok', true, 'rows', coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', c.id, 'referral_code', c.referral_code, 'category', c.category, 'concern_type', c.concern_type,
      'what_happened', c.what_happened, 'summary_en', c.summary_en, 'status', c.status, 'urgency', c.urgency,
      'chat_status', c.chat_status, 'chat_closed_at', c.chat_closed_at, 'created_at', c.created_at,
      'reviewed_at', c.reviewed_at) order by c.id desc)
    from student_concerns c where portal_norm(c.student_number) = portal_norm(n)), '[]'::jsonb));
end $$;

-- ---------- signed-in student: send a report (status always starts as Pending) ----------
create or replace function public.portal_add_concern(p_token uuid, p jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare n text := portal_session_student(p_token); acc portal_accounts; ref text; urg text;
begin
  if n is null then return jsonb_build_object('ok', false, 'error', 'session'); end if;
  if length(coalesce(p->>'what_happened', '')) < 10 then return jsonb_build_object('ok', false, 'error', 'too_short'); end if;
  if (select count(*) from student_concerns where portal_norm(student_number) = portal_norm(n) and created_at > now() - interval '1 hour') >= 10 then
    return jsonb_build_object('ok', false, 'error', 'too_many');
  end if;
  select * into acc from portal_accounts where portal_norm(student_number) = portal_norm(n) limit 1;
  ref := case when coalesce(p->>'referral_code', '') ~ '^CON-[A-Z0-9]{4,20}$' then p->>'referral_code'
              else 'CON-' || upper(to_hex((extract(epoch from clock_timestamp()) * 1000)::bigint)) end;
  urg := case when p->>'urgency' = 'Urgent' then 'Urgent' else 'Normal' end;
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
end $$;

-- ---------- signed-in student: chat on own report (only after Guidance opens it) ----------
create or replace function public.portal_owns_concern(p_token uuid, p_concern bigint) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from student_concerns c
                 where c.id = p_concern and portal_norm(c.student_number) = portal_norm(portal_session_student(p_token)))
$$;

create or replace function public.portal_chat_messages(p_token uuid, p_concern bigint, p_after bigint default 0) returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not portal_owns_concern(p_token, p_concern) then return jsonb_build_object('ok', false, 'error', 'session'); end if;
  return jsonb_build_object('ok', true, 'rows', coalesce((
    select jsonb_agg(to_jsonb(m) order by m.id) from (
      select * from concern_messages where concern_id = p_concern and id > coalesce(p_after, 0)
      order by case when coalesce(p_after, 0) = 0 then -id else id end limit (case when coalesce(p_after, 0) = 0 then 1000 else 200 end)
    ) m), '[]'::jsonb));
end $$;

create or replace function public.portal_chat_send(p_token uuid, p_concern bigint, p_body text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare m concern_messages;
begin
  if not portal_owns_concern(p_token, p_concern) then return jsonb_build_object('ok', false, 'error', 'session'); end if;
  if (select chat_status from student_concerns where id = p_concern) is distinct from 'Open' then
    return jsonb_build_object('ok', false, 'error', 'closed');
  end if;
  if length(trim(coalesce(p_body, ''))) = 0 or length(p_body) > 2000 then return jsonb_build_object('ok', false, 'error', 'bad_body'); end if;
  insert into concern_messages (concern_id, sender, body) values (p_concern, 'student', trim(p_body)) returning * into m;
  return jsonb_build_object('ok', true, 'row', to_jsonb(m));
end $$;

create or replace function public.portal_chat_state(p_token uuid, p_concern bigint) returns json
language plpgsql stable security definer set search_path = public as $$
begin
  if not portal_owns_concern(p_token, p_concern) then return null; end if;
  return chat_state(p_concern);
end $$;

create or replace function public.portal_chat_seen(p_token uuid, p_concern bigint) returns void
language plpgsql security definer set search_path = public as $$
begin
  if portal_owns_concern(p_token, p_concern) then perform chat_mark_seen(p_concern, 'student'); end if;
end $$;

create or replace function public.portal_chat_typing(p_token uuid, p_concern bigint) returns void
language plpgsql security definer set search_path = public as $$
begin
  if portal_owns_concern(p_token, p_concern) then perform chat_set_typing(p_concern, 'student'); end if;
end $$;

-- ---------- who may run what ----------
revoke all on function public.portal_norm(text), public.portal_account_json(public.portal_accounts),
  public.portal_new_session(text), public.portal_session_student(uuid), public.portal_owns_concern(uuid, bigint) from public, anon, authenticated;
revoke all on function public.portal_login(text, text) from public, anon, authenticated; -- Edge Function (service role) only
grant execute on function public.portal_pin_login(text, text), public.portal_register(jsonb), public.portal_pick_students(text, text),
  public.portal_find_students(uuid, text), public.portal_my_concerns(uuid), public.portal_add_concern(uuid, jsonb),
  public.portal_chat_messages(uuid, bigint, bigint), public.portal_chat_send(uuid, bigint, text),
  public.portal_chat_state(uuid, bigint), public.portal_chat_seen(uuid, bigint), public.portal_chat_typing(uuid, bigint)
  to anon, authenticated;
-- old open chat helpers + PIN check: staff only now (the portal uses the token versions above)
revoke all on function public.chat_mark_seen(bigint, text), public.chat_set_typing(bigint, text), public.chat_state(bigint),
  public.portal_check_pin(text, text) from public, anon;
grant execute on function public.chat_mark_seen(bigint, text), public.chat_set_typing(bigint, text), public.chat_state(bigint) to authenticated;

-- ---------- close the tables to the public key ----------
drop policy if exists anon_read_student_lookup on public.students;
revoke all on public.students from anon;

revoke all on public.portal_accounts from anon;
alter table public.portal_accounts enable row level security;
drop policy if exists staff_all on public.portal_accounts;
create policy staff_all on public.portal_accounts for all to authenticated using (is_staff()) with check (is_staff());

drop policy if exists concerns_read on public.student_concerns;
drop policy if exists concerns_add on public.student_concerns;
drop policy if exists concerns_change on public.student_concerns;
revoke all on public.student_concerns from anon;

revoke all on public.concern_messages from anon;
alter table public.concern_messages enable row level security;
drop policy if exists staff_all on public.concern_messages;
create policy staff_all on public.concern_messages for all to authenticated using (is_staff()) with check (is_staff());

revoke all on public.chat_typing from anon;
drop policy if exists staff_all on public.chat_typing;
create policy staff_all on public.chat_typing for all to authenticated using (is_staff()) with check (is_staff());

revoke all on public.concern_last_messages from anon;

notify pgrst, 'reload schema';
