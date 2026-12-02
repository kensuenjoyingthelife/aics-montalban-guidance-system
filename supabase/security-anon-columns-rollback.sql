-- Undo security-anon-columns.sql (restores the grants as they were on 2026-12-02)
grant select (clearance_status, created_at, enrolled, extra, full_name, grade_section, id, initials, left_at, left_reason,
  major_offense_count, minor_offense_count, parent_email, parent_name, parent_phone, parent_pref_days, parent_pref_time,
  parent_relationship, prior_offenses_en, prior_offenses_tl, section_code, student_number) on public.students to anon;
grant update (contact_number, deactivated_at, deactivated_reason, email, full_name, national_id_image, status, student_id_image)
  on public.portal_accounts to anon;
notify pgrst, 'reload schema';
