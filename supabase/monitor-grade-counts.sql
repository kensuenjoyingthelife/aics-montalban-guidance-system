-- Monitor: how many students made a portal account, per grade (Grade 11 / Grade 12).
-- Counts only; no names. The monitor password is checked like monitor_accounts.
create or replace function public.monitor_grade_counts(p_pass text)
returns table(grade text, accounts bigint, enrolled bigint, today bigint)
language plpgsql stable security definer
set search_path to 'public', 'extensions'
as $$
begin
  if not exists (select 1 from public.monitor_secret s where s.pass_hash = crypt(coalesce(p_pass, ''), s.pass_hash)) then
    perform pg_sleep(1);
    raise exception 'wrong monitor password' using errcode = '28P01';
  end if;
  return query
  select split_part(st.grade_section, ' ·', 1)::text,
         count(a.student_number),
         count(*),
         count(a.student_number) filter (where (a.created_at at time zone 'Asia/Manila')::date = (now() at time zone 'Asia/Manila')::date)
  from public.students st
  left join public.portal_accounts a
    on portal_norm(a.student_number) = portal_norm(st.student_number) and not coalesce(a.is_practice, false)
  where st.enrolled
  group by 1
  order by 1;
end $$;
revoke all on function public.monitor_grade_counts(text) from public;
grant execute on function public.monitor_grade_counts(text) to anon, authenticated;
