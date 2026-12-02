-- =====================================================================================================
-- Student visits — 2026-12-02. The Guidance Office asks a student (from the chat of their report) to visit
-- the office at a chosen free time. The student can only answer: confirm, move to another free time, or say
-- they cannot come. One student per time slot (also never on a parent conference slot). One active request
-- per report. The chat shows ONE card per request ("[VISIT]: <id>") that updates itself.
-- Rollback: drop the functions below and `drop table public.student_visits;`
-- =====================================================================================================
create table if not exists public.student_visits (
  id bigserial primary key,
  concern_id bigint not null references public.student_concerns(id),
  student_number text not null,
  reason_key text not null check (reason_key in ('talk', 'questions', 'update', 'other')),
  reason_text text not null default '',
  lang text not null default 'tl' check (lang in ('tl', 'en')),
  visit_date date not null,
  time_slot text not null,                 -- same format as parent conferences: "09:00 AM – 09:45 AM"
  status text not null default 'waiting'
    check (status in ('waiting', 'confirmed', 'cant_come', 'attended', 'missed', 'cancelled')),
  cant_reason text not null default '',
  moved_count int not null default 0,
  history jsonb not null default '[]'::jsonb, -- [{at, what, from, to}] shown on the card
  message_id bigint,
  created_by text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
-- one student per time slot (waiting + confirmed hold the slot)
create unique index if not exists student_visits_one_per_slot on public.student_visits (visit_date, time_slot)
  where status in ('waiting', 'confirmed');
-- one active request per report
create unique index if not exists student_visits_one_active on public.student_visits (concern_id)
  where status in ('waiting', 'confirmed', 'cant_come');
create index if not exists student_visits_date_idx on public.student_visits (visit_date);

alter table public.student_visits enable row level security;
revoke all on public.student_visits from anon;
drop policy if exists staff_all on public.student_visits;
create policy staff_all on public.student_visits for all to authenticated using (is_staff()) with check (is_staff());
grant select, insert, update on public.student_visits to authenticated;
grant usage, select on sequence public.student_visits_id_seq to authenticated;

-- audit trail like every other table
do $$ begin
  if exists (select 1 from pg_proc where proname = 'audit_row_change' and pronamespace = 'public'::regnamespace) then
    drop trigger if exists audit_student_visits on public.student_visits;
    create trigger audit_student_visits after insert or update or delete on public.student_visits
      for each row execute function public.audit_row_change();
  end if;
end $$;

-- is this date + time free? (no other active visit, no parent conference that holds the slot)
create or replace function public.visit_slot_free(p_date date, p_slot text, p_ignore bigint default null) returns boolean
language sql stable security definer set search_path = public as $$
  select not exists (select 1 from student_visits v where v.visit_date = p_date and v.time_slot = p_slot
                       and v.status in ('waiting', 'confirmed') and v.id is distinct from p_ignore)
     and not exists (select 1 from parent_appointments a where a.appointment_date = p_date and a.time_slot = p_slot
                       and a.status in ('Scheduled', 'Attended'))
$$;

-- taken slots from today on (dates + times only, never names). Staff, or a signed-in student (token).
create or replace function public.visit_taken_slots(p_token uuid default null)
returns table (visit_date date, time_slot text)
language plpgsql stable security definer set search_path = public as $$
begin
  if not is_staff() and (p_token is null or portal_session_student(p_token) is null) then return; end if;
  return query
    select v.visit_date, v.time_slot from student_visits v where v.visit_date >= (now() at time zone 'Asia/Manila')::date and v.status in ('waiting', 'confirmed')
    union
    select a.appointment_date, a.time_slot from parent_appointments a where a.appointment_date >= (now() at time zone 'Asia/Manila')::date and a.status in ('Scheduled', 'Attended');
end $$;

-- ---------------- staff ----------------
create or replace function public.visit_create(p_concern bigint, p_reason_key text, p_reason_text text, p_lang text,
                                               p_date date, p_slot text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare c student_concerns; v student_visits; m concern_messages; who text := coalesce(auth.jwt() ->> 'email', '');
begin
  if not is_staff() then raise exception 'staff only' using errcode = '42501'; end if;
  select * into c from student_concerns where id = p_concern;
  if not found then return jsonb_build_object('ok', false, 'error', 'no_report'); end if;
  if c.status <> 'Approved' then return jsonb_build_object('ok', false, 'error', 'not_approved'); end if;
  if p_date < (now() at time zone 'Asia/Manila')::date then return jsonb_build_object('ok', false, 'error', 'past'); end if;
  if exists (select 1 from student_visits where concern_id = p_concern and status in ('waiting', 'confirmed', 'cant_come')) then
    return jsonb_build_object('ok', false, 'error', 'already_active');
  end if;
  if not visit_slot_free(p_date, p_slot) then return jsonb_build_object('ok', false, 'error', 'taken'); end if;
  insert into student_visits (concern_id, student_number, reason_key, reason_text, lang, visit_date, time_slot, created_by, history)
  values (p_concern, c.student_number, p_reason_key, left(coalesce(p_reason_text, ''), 120), case when p_lang = 'en' then 'en' else 'tl' end,
          p_date, p_slot, who, jsonb_build_array(jsonb_build_object('at', now(), 'what', 'asked', 'to', p_date::text || ' ' || p_slot)))
  returning * into v;
  -- the chat opens (if it was closed) and gets ONE card for this request
  update student_concerns set chat_status = 'Open' where id = p_concern and chat_status is distinct from 'Open';
  insert into concern_messages (concern_id, sender, body) values (p_concern, 'office', '[VISIT]: ' || v.id) returning * into m;
  update student_visits set message_id = m.id where id = v.id returning * into v;
  return jsonb_build_object('ok', true, 'visit', to_jsonb(v));
exception when unique_violation then
  return jsonb_build_object('ok', false, 'error', 'taken');
end $$;

-- attended | missed | cancelled | closed (closed = after "cannot come", no visit needed)
create or replace function public.visit_set_status(p_id bigint, p_status text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v student_visits; target text;
begin
  if not is_staff() then raise exception 'staff only' using errcode = '42501'; end if;
  select * into v from student_visits where id = p_id;
  if not found then return jsonb_build_object('ok', false, 'error', 'not_found'); end if;
  target := case p_status when 'attended' then 'attended' when 'missed' then 'missed' when 'cancelled' then 'cancelled'
                          when 'closed' then 'cancelled' else null end;
  if target is null then return jsonb_build_object('ok', false, 'error', 'bad_status'); end if;
  if v.status in ('attended', 'missed', 'cancelled') then return jsonb_build_object('ok', false, 'error', 'already_done'); end if;
  update student_visits set status = target, updated_at = now(),
         history = history || jsonb_build_array(jsonb_build_object('at', now(), 'what', p_status))
   where id = p_id returning * into v;
  return jsonb_build_object('ok', true, 'visit', to_jsonb(v));
end $$;

-- ---------------- student (session token) ----------------
-- the visits of the student's OWN report
create or replace function public.portal_visits(p_token uuid, p_concern bigint) returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not portal_owns_concern(p_token, p_concern) then return jsonb_build_object('ok', false, 'error', 'session'); end if;
  return jsonb_build_object('ok', true, 'rows', coalesce((
    select jsonb_agg(jsonb_build_object('id', v.id, 'reason_key', v.reason_key, 'reason_text', v.reason_text, 'lang', v.lang,
             'visit_date', v.visit_date, 'time_slot', v.time_slot, 'status', v.status, 'cant_reason', v.cant_reason,
             'moved_count', v.moved_count, 'history', v.history) order by v.id)
    from student_visits v where v.concern_id = p_concern), '[]'::jsonb));
end $$;

-- confirm | move (to p_date + p_slot) | cant (with p_reason). Only before the visit starts.
create or replace function public.portal_visit_answer(p_token uuid, p_visit bigint, p_action text,
                                                      p_date date default null, p_slot text default null, p_reason text default null)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare v student_visits;
begin
  select * into v from student_visits where id = p_visit;
  if not found or not portal_owns_concern(p_token, v.concern_id) then return jsonb_build_object('ok', false, 'error', 'session'); end if;
  if v.status not in ('waiting', 'confirmed') then return jsonb_build_object('ok', false, 'error', 'not_open'); end if;
  -- only before the visit STARTS (Philippine time), not until midnight of that day
  if ((v.visit_date::text || ' ' || split_part(v.time_slot, ' – ', 1))::timestamp at time zone 'Asia/Manila') <= now() then
    return jsonb_build_object('ok', false, 'error', 'too_late');
  end if;
  if p_action = 'confirm' then
    update student_visits set status = 'confirmed', updated_at = now(),
           history = history || jsonb_build_array(jsonb_build_object('at', now(), 'what', 'confirmed'))
     where id = p_visit returning * into v;
  elsif p_action = 'move' then
    if p_date is null or p_slot is null
       or ((p_date::text || ' ' || split_part(p_slot, ' – ', 1))::timestamp at time zone 'Asia/Manila') <= now() then
      return jsonb_build_object('ok', false, 'error', 'bad_time');
    end if;
    if not visit_slot_free(p_date, p_slot, p_visit) then return jsonb_build_object('ok', false, 'error', 'taken'); end if;
    update student_visits set visit_date = p_date, time_slot = p_slot, status = 'confirmed', moved_count = moved_count + 1, updated_at = now(),
           history = history || jsonb_build_array(jsonb_build_object('at', now(), 'what', 'moved',
                       'from', v.visit_date::text || ' ' || v.time_slot, 'to', p_date::text || ' ' || p_slot))
     where id = p_visit returning * into v;
  elsif p_action = 'cant' then
    update student_visits set status = 'cant_come', cant_reason = left(coalesce(p_reason, ''), 80), updated_at = now(),
           history = history || jsonb_build_array(jsonb_build_object('at', now(), 'what', 'cant', 'reason', left(coalesce(p_reason, ''), 80)))
     where id = p_visit returning * into v;
  else
    return jsonb_build_object('ok', false, 'error', 'bad_action');
  end if;
  return jsonb_build_object('ok', true, 'visit', jsonb_build_object('id', v.id, 'status', v.status, 'visit_date', v.visit_date, 'time_slot', v.time_slot));
exception when unique_violation then
  return jsonb_build_object('ok', false, 'error', 'taken');
end $$;

revoke all on function public.visit_slot_free(date, text, bigint) from public, anon;
revoke all on function public.visit_create(bigint, text, text, text, date, text), public.visit_set_status(bigint, text) from public, anon;
grant execute on function public.visit_create(bigint, text, text, text, date, text), public.visit_set_status(bigint, text) to authenticated;
revoke all on function public.visit_taken_slots(uuid), public.portal_visits(uuid, bigint),
  public.portal_visit_answer(uuid, bigint, text, date, text, text) from public;
grant execute on function public.visit_taken_slots(uuid), public.portal_visits(uuid, bigint),
  public.portal_visit_answer(uuid, bigint, text, date, text, text) to anon, authenticated;
notify pgrst, 'reload schema';
