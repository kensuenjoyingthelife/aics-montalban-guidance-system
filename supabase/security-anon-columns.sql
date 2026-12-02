-- 2026-12-02: shrink what the anon (portal, not signed in) key can see/do. Rollback: security-anon-columns-rollback.sql
-- 1) students: the portal only needs these 5 columns (student picker + concern autocomplete).
--    Parent phone/email, offense counts and extra fields are no longer readable without a staff login.
revoke select on public.students from anon;
grant select (student_number, full_name, grade_section, section_code, enrolled) on public.students to anon;
-- 2) portal_accounts: the portal never PATCHes this table with the anon key (password/PIN changes go through
--    portal_* RPCs). Removing anon UPDATE closes "change anyone's email or status".
revoke update on public.portal_accounts from anon;
notify pgrst, 'reload schema';
