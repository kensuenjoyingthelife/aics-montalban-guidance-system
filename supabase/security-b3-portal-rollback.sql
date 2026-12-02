-- Undo security-b3-portal.sql: reopens the tables to the anon key exactly as they were on 2026-12-02
-- (use only if the portal breaks; the new portal_* functions and portal_sessions are left in place, unused).
create policy anon_read_student_lookup on public.students for select to anon, authenticated using (enrolled = true);
grant select (student_number, full_name, grade_section, section_code, enrolled) on public.students to anon;

alter table public.portal_accounts disable row level security;
grant insert on public.portal_accounts to anon;
grant select (contact_number, created_at, deactivated_at, deactivated_reason, email, full_name, id, is_practice,
  national_id_image, status, student_id_image, student_number) on public.portal_accounts to anon;

create policy concerns_read on public.student_concerns for select to anon, authenticated using (true);
create policy concerns_add on public.student_concerns for insert to anon, authenticated with check (true);
create policy concerns_change on public.student_concerns for update to anon, authenticated using (true) with check (true);
grant select, insert, update on public.student_concerns to anon;

alter table public.concern_messages disable row level security;
grant select, insert on public.concern_messages to anon;
grant all on public.chat_typing to anon;
grant select on public.concern_last_messages to anon;

grant execute on function public.chat_mark_seen(bigint, text), public.chat_set_typing(bigint, text), public.chat_state(bigint),
  public.portal_check_pin(text, text) to anon;
notify pgrst, 'reload schema';
