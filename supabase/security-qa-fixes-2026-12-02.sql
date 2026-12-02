-- QA fixes 2026-12-02 (docs/QA-SECURITY-REVIEW-2026-12-02.md). Safe to run again.

-- #1 CRITICAL: Move up school year / Undo were runnable with the public key. Staff only now.
create or replace function public.move_up_school_year() returns jsonb
language plpgsql security definer set search_path = public as $$
declare grad text[]; prom text[]; move_id bigint;
begin
  if not is_staff() then raise exception 'staff only' using errcode = '42501'; end if;
  select coalesce(array_agg(student_number), '{}') into grad from students where enrolled and grade_section like 'Grade 12%';
  select coalesce(array_agg(student_number), '{}') into prom from students where enrolled and grade_section like 'Grade 11%';
  update students set enrolled = false, left_reason = 'Graduated', left_at = current_date where student_number = any(grad);
  update students set grade_section = regexp_replace(grade_section, '^Grade 11', 'Grade 12') where student_number = any(prom);
  insert into school_year_moves(promoted, graduated) values (prom, grad) returning id into move_id;
  return jsonb_build_object('id', move_id, 'promoted', coalesce(array_length(prom, 1), 0), 'graduated', coalesce(array_length(grad, 1), 0));
end $$;

create or replace function public.undo_school_year_move(p_id bigint) returns jsonb
language plpgsql security definer set search_path = public as $$
declare m record;
begin
  if not is_staff() then raise exception 'staff only' using errcode = '42501'; end if;
  select * into m from school_year_moves where id = p_id and undone_at is null;
  if not found then return jsonb_build_object('ok', false); end if;
  update students set grade_section = regexp_replace(grade_section, '^Grade 12', 'Grade 11') where student_number = any(m.promoted);
  update students set enrolled = true, left_reason = null, left_at = null where student_number = any(m.graduated) and left_reason = 'Graduated';
  update school_year_moves set undone_at = now() where id = p_id;
  return jsonb_build_object('ok', true);
end $$;
revoke all on function public.move_up_school_year(), public.undo_school_year_move(bigint) from public, anon;
grant execute on function public.move_up_school_year(), public.undo_school_year_move(bigint) to authenticated;
-- trigger-only helpers should not be callable either
revoke all on function public.audit_row_change(), public.ensure_student_section() from public, anon;

-- #4 + #16 + #13: Forgot password. Code is stored hashed (aics-mailer saves sha256), 5 wrong tries per code,
-- number with or without dash, and a successful reset signs the account out everywhere.
alter table public.portal_accounts add column if not exists otp_tries int not null default 0;
alter table public.portal_accounts add column if not exists otp_sent_at timestamptz;

create or replace function public.portal_reset_password(p_identifier text, p_code text, p_new_hash text) returns text
language plpgsql security definer set search_path = public as $$
declare a portal_accounts;
begin
  select * into a from portal_accounts
   where portal_norm(student_number) = portal_norm(p_identifier) or lower(email) = lower(trim(p_identifier)) limit 1;
  if not found then return 'no_account'; end if;
  if a.otp_code is null then return 'bad_code'; end if;
  if a.otp_expires_at is not null and a.otp_expires_at < now() then return 'expired'; end if;
  if a.otp_tries >= 5 then return 'too_many'; end if;
  -- new aics-mailer saves sha256(code); a code made by the old version (plain) still works until it expires
  if a.otp_code <> encode(extensions.digest(upper(trim(coalesce(p_code, ''))), 'sha256'), 'hex')
     and upper(a.otp_code) <> upper(trim(coalesce(p_code, ''))) then
    update portal_accounts set otp_tries = otp_tries + 1 where id = a.id;
    return 'bad_code';
  end if;
  if coalesce(p_new_hash, '') !~ '^[0-9a-f]{64}$' then return 'bad_new'; end if;
  update portal_accounts set password_hash = p_new_hash, otp_code = null, otp_expires_at = null, otp_tries = 0 where id = a.id;
  delete from portal_sessions where portal_norm(student_number) = portal_norm(a.student_number);
  return 'ok';
end $$;

create or replace function public.portal_change_password(p_number text, p_old_hash text, p_new_hash text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare a portal_accounts;
begin
  if coalesce(p_new_hash, '') !~ '^[0-9a-f]{64}$' then return jsonb_build_object('ok', false, 'error', 'bad_new'); end if;
  select * into a from portal_accounts where portal_norm(student_number) = portal_norm(p_number) limit 1;
  if not found then return jsonb_build_object('ok', false, 'error', 'no_account'); end if;
  if a.status = 'Deactivated' then return jsonb_build_object('ok', false, 'error', 'deactivated'); end if;
  if a.password_hash is null or a.password_hash <> p_old_hash then return jsonb_build_object('ok', false, 'error', 'wrong_password'); end if;
  update portal_accounts set password_hash = p_new_hash where id = a.id;
  -- sign out every OTHER device: keep only the newest session (the phone that just changed it)
  delete from portal_sessions s where portal_norm(s.student_number) = portal_norm(a.student_number)
    and s.token <> (select token from portal_sessions x where portal_norm(x.student_number) = portal_norm(a.student_number) order by created_at desc limit 1);
  return jsonb_build_object('ok', true);
end $$;

-- #10: one portal account per student, even if two requests arrive at the same moment
create unique index if not exists portal_accounts_one_per_student on public.portal_accounts (public.portal_norm(student_number));

-- #12: ID photo uploads: images only, 5 MB max
update storage.buckets set file_size_limit = 5242880, allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp']
 where id = 'student-ids';

notify pgrst, 'reload schema';

-- #11: staff emails (the staff sign-in id) are not public. Before sign-in the server checks the email
-- (aics-mailer staff-start answers "not_staff"); after sign-in staff read the list with their token.
drop policy if exists read_all on public.guidance_staff;
revoke all on public.guidance_staff from anon;
notify pgrst, 'reload schema';
