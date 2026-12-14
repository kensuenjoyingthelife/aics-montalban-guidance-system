-- 2026-12-02 (TESTING PHASE ONLY): Create Account picker also returns the student's mobile no. so the locked
-- Contact Number field is filled. Remove together with the picker before real data (see memory portal-picker-removal).
drop function if exists public.portal_pick_students(text, text);
create function public.portal_pick_students(p_grade text, p_query text)
returns table (student_number text, full_name text, grade_section text, student_phone text)
language sql stable security definer set search_path = public as $$
  with q as (
    select regexp_replace(lower(trim(coalesce(p_query, ''))), '[^a-z0-9ñ\s-]', ' ', 'g') as t
  )
  select s.student_number, s.full_name, s.grade_section, s.extra->>'student_phone'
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
revoke all on function public.portal_pick_students(text, text) from public;
grant execute on function public.portal_pick_students(text, text) to anon, authenticated;
notify pgrst, 'reload schema';
