-- 2026-12-15
-- 1) Photos: the 2000-letter check blocked every chat photo (a photo is ~100-500k letters).
--    Text stays max 2000; a "[PHOTO]: data:image..." message may be up to 600 KB (+ prefix).
alter table concern_messages drop constraint if exists concern_messages_body_check;
alter table concern_messages add constraint concern_messages_body_check check (
  length(body) >= 1 and (
    length(body) <= 2000
    or (body like '[PHOTO]: data:image/%' and length(body) <= 600020)
  )
);

-- 2) Student's answer to "Asked to visit the office" now also lands in the chat as a new
--    student message, so the chat moves to the top and shows as unread for the office.
CREATE OR REPLACE FUNCTION public.portal_visit_answer(p_token uuid, p_visit bigint, p_action text, p_date date DEFAULT NULL::date, p_slot text DEFAULT NULL::text, p_reason text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare v student_visits; when_txt text; msg text; tl boolean;
begin
  select * into v from student_visits where id = p_visit;
  if not found or not portal_owns_concern(p_token, v.concern_id) then return jsonb_build_object('ok', false, 'error', 'session'); end if;
  if v.status not in ('waiting', 'confirmed') then return jsonb_build_object('ok', false, 'error', 'not_open'); end if;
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

  tl := v.lang = 'tl';
  when_txt := case when tl then (array['Linggo','Lunes','Martes','Miyerkules','Huwebes','Biyernes','Sabado'])[extract(dow from v.visit_date)::int + 1] || ', ' || (array['Enero','Pebrero','Marso','Abril','Mayo','Hunyo','Hulyo','Agosto','Setyembre','Oktubre','Nobyembre','Disyembre'])[extract(month from v.visit_date)::int] else to_char(v.visit_date, 'FMDay, FMMonth') end || ' ' || extract(day from v.visit_date)::int || ', ' || extract(year from v.visit_date)::int || ', ' || v.time_slot;
  msg := case p_action
    when 'confirm' then case when tl then 'Pupunta po ako sa office: ' else 'I will come to the office: ' end || when_txt
    when 'move' then case when tl then 'Inilipat ko po ang pagpunta sa office: ' else 'I moved my visit to the office to: ' end || when_txt
    else case when tl then 'Hindi po ako makakapunta sa office' else 'I cannot come to the office' end
         || coalesce(nullif(' (' || nullif(trim(left(coalesce(p_reason, ''), 80)), '') || ')', ' ()'), '') || '.'
  end;
  insert into concern_messages (concern_id, sender, body) values (v.concern_id, 'student', left(msg, 2000));

  return jsonb_build_object('ok', true, 'visit', jsonb_build_object('id', v.id, 'status', v.status, 'visit_date', v.visit_date, 'time_slot', v.time_slot));
exception when unique_violation then
  return jsonb_build_object('ok', false, 'error', 'taken');
end $function$;

notify pgrst, 'reload schema';
