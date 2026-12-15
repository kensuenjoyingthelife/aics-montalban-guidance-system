-- 2026-12-16: a "Cannot come" answer no longer blocks a new "Ask to visit" request.
-- The old cant_come request is closed automatically (with history), then the new one is made.
-- Only a request still waiting for an answer or confirmed blocks a new one (and its date/time is returned).
CREATE OR REPLACE FUNCTION public.visit_create(p_concern bigint, p_reason_key text, p_reason_text text, p_lang text, p_date date, p_slot text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare c student_concerns; v student_visits; act student_visits; m concern_messages; who text := coalesce(auth.jwt() ->> 'email', '');
begin
  if not is_staff() then raise exception 'staff only' using errcode = '42501'; end if;
  select * into c from student_concerns where id = p_concern;
  if not found then return jsonb_build_object('ok', false, 'error', 'no_report'); end if;
  if c.status <> 'Approved' then return jsonb_build_object('ok', false, 'error', 'not_approved'); end if;
  if p_date < (now() at time zone 'Asia/Manila')::date then return jsonb_build_object('ok', false, 'error', 'past'); end if;
  select * into act from student_visits where concern_id = p_concern and status in ('waiting', 'confirmed') order by id desc limit 1;
  if found then
    return jsonb_build_object('ok', false, 'error', 'already_active', 'visit_id', act.id, 'visit_date', act.visit_date, 'time_slot', act.time_slot, 'status', act.status);
  end if;
  if not visit_slot_free(p_date, p_slot) then return jsonb_build_object('ok', false, 'error', 'taken'); end if;
  -- the student said "Cannot come": close that request, the new time replaces it
  update student_visits set status = 'cancelled', updated_at = now(),
         history = history || jsonb_build_array(jsonb_build_object('at', now(), 'what', 'closed', 'by', 'new request'))
   where concern_id = p_concern and status = 'cant_come';
  insert into student_visits (concern_id, student_number, reason_key, reason_text, lang, visit_date, time_slot, created_by, history)
  values (p_concern, c.student_number, p_reason_key, left(coalesce(p_reason_text, ''), 120), case when p_lang = 'en' then 'en' else 'tl' end,
          p_date, p_slot, who, jsonb_build_array(jsonb_build_object('at', now(), 'what', 'asked', 'to', p_date::text || ' ' || p_slot)))
  returning * into v;
  update student_concerns set chat_status = 'Open' where id = p_concern and chat_status is distinct from 'Open';
  insert into concern_messages (concern_id, sender, body) values (p_concern, 'office', '[VISIT]: ' || v.id) returning * into m;
  update student_visits set message_id = m.id where id = v.id returning * into v;
  return jsonb_build_object('ok', true, 'visit', to_jsonb(v));
exception when unique_violation then
  return jsonb_build_object('ok', false, 'error', 'taken');
end $function$;
notify pgrst, 'reload schema';
