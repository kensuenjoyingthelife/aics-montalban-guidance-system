-- 2026-12-16 (user asked): TEST DATA ONLY. Make the dummy masterlist names match the test portal accounts,
-- so "Name does not match masterlist" stops showing for the lab-day test accounts.
-- Account "Last, First M." -> masterlist "First M. Last"; initials = first letter + middle initial.
-- Backup first; restore with the block at the bottom. Replace the whole masterlist with the real one before handover.

create table if not exists backup_names_20261216 as
select 'students'::text src, s.id::text row_id, s.student_number, s.full_name old_name, s.initials old_initials
from students s join portal_accounts a on a.student_number = s.student_number
union all
select 'discipline_cases', d.id::text, d.student_number, d.student_name, null
from discipline_cases d join portal_accounts a on a.student_number = d.student_number
union all
select 'parent_appointments', p.id::text, p.student_number, p.student_name, null
from parent_appointments p join portal_accounts a on a.student_number = p.student_number;

with n as (
  select student_number,
         trim(split_part(full_name, ',', 2)) || ' ' || trim(split_part(full_name, ',', 1)) as new_name,
         upper(left(trim(split_part(full_name, ',', 2)), 1)) ||
         upper(coalesce(substring(trim(split_part(full_name, ',', 2)) from '([A-Za-z])\.$'), left(trim(split_part(full_name, ',', 1)), 1))) as new_initials
  from portal_accounts
  where full_name ~ '^[^,]+, .+$'
)
update students s set full_name = n.new_name, initials = n.new_initials
from n where n.student_number = s.student_number;

update discipline_cases d set student_name = s.full_name
from students s, portal_accounts a
where d.student_number = s.student_number and a.student_number = s.student_number;

update parent_appointments p set student_name = s.full_name
from students s, portal_accounts a
where p.student_number = s.student_number and a.student_number = s.student_number;

-- RESTORE (only if needed):
-- update students s set full_name = b.old_name, initials = b.old_initials from backup_names_20261216 b where b.src='students' and b.row_id = s.id::text;
-- update discipline_cases d set student_name = b.old_name from backup_names_20261216 b where b.src='discipline_cases' and b.row_id = d.id::text;
-- update parent_appointments p set student_name = b.old_name from backup_names_20261216 b where b.src='parent_appointments' and b.row_id = p.id::text;

-- lock the backup (not readable by the app/public)
alter table backup_names_20261216 enable row level security;
revoke all on backup_names_20261216 from anon, authenticated;
