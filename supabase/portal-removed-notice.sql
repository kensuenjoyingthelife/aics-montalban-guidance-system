-- 2026-12-02: in-app notice "Your report is finished and was removed from your app (for your safety)".
-- Shown once per finished report until the student taps "Okay, I understand". Only the reference code is sent.
-- Rollback: drop the two functions and `alter table student_concerns drop column student_removed_ack_at;`
alter table public.student_concerns add column if not exists student_removed_ack_at timestamptz;

-- finished reports of THIS student that left the app and were not acknowledged yet (last 60 days)
create or replace function public.portal_removed_notices(p_token uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare n text := portal_session_student(p_token);
begin
  if n is null then return jsonb_build_object('ok', false, 'error', 'session'); end if;
  return jsonb_build_object('ok', true, 'rows', coalesce((
    select jsonb_agg(jsonb_build_object('id', c.id, 'referral_code', c.referral_code,
                                        'outcome', case when c.status = 'Rejected' then 'not_accepted' else 'finished' end) order by c.id)
    from student_concerns c
    where portal_norm(c.student_number) = portal_norm(n)
      and c.student_removed_ack_at is null
      and c.status in ('Approved', 'Rejected')
      and not portal_concern_visible(c.id)
      and coalesce(c.chat_closed_at, c.reviewed_at, c.created_at) > now() - interval '60 days'), '[]'::jsonb));
end $$;

create or replace function public.portal_ack_removed(p_token uuid, p_concern bigint) returns jsonb
language plpgsql security definer set search_path = public as $$
declare n text := portal_session_student(p_token);
begin
  if n is null then return jsonb_build_object('ok', false, 'error', 'session'); end if;
  update student_concerns set student_removed_ack_at = now()
   where id = p_concern and portal_norm(student_number) = portal_norm(n) and not portal_concern_visible(id);
  return jsonb_build_object('ok', true);
end $$;

revoke all on function public.portal_removed_notices(uuid), public.portal_ack_removed(uuid, bigint) from public;
grant execute on function public.portal_removed_notices(uuid), public.portal_ack_removed(uuid, bigint) to anon, authenticated;
notify pgrst, 'reload schema';
