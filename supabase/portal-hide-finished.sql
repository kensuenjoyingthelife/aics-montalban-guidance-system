-- 2026-12-02: a finished report disappears from the STUDENT's app right away (privacy on a shared/borrowed phone).
-- Finished = the Guidance Office closed the chat (gone right away), or did not accept the report (gone after 1 day,
-- so the student can read the reason first). Kept visible only while a
-- visit request is still open, so the student can still answer it. NOTHING is deleted: the office keeps
-- the full record (report, chat, visits). Rollback: run portal_owns_concern / portal_my_concerns from
-- security-b3-portal.sql again and drop function public.portal_concern_visible(bigint).
create or replace function public.portal_concern_visible(p_concern bigint) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from student_concerns c where c.id = p_concern and (
      -- closed chat: gone right away; not accepted: 1 day so the student can read the reason, then gone
      not (c.chat_status = 'Closed' or (c.status = 'Rejected' and coalesce(c.reviewed_at, c.created_at) < now() - interval '1 day'))
      or exists (select 1 from student_visits v where v.concern_id = c.id and v.status in ('waiting', 'confirmed', 'cant_come'))
    )
  )
$$;
revoke all on function public.portal_concern_visible(bigint) from public, anon, authenticated;

-- chat, photos and visits of a finished report are no longer reachable from the portal
create or replace function public.portal_owns_concern(p_token uuid, p_concern bigint) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from student_concerns c
                 where c.id = p_concern and portal_norm(c.student_number) = portal_norm(portal_session_student(p_token)))
     and portal_concern_visible(p_concern)
$$;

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
      'reviewed_at', c.reviewed_at, 'reject_reason', case when c.status = 'Rejected' then c.reject_reason end) order by c.id desc)
    from student_concerns c
    where portal_norm(c.student_number) = portal_norm(n) and portal_concern_visible(c.id)), '[]'::jsonb));
end $$;
notify pgrst, 'reload schema';
