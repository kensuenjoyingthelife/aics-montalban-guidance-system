-- 2026-12-02: a student can send a photo in the chat of their OWN report (only while Guidance keeps the chat Open).
-- Saved as one chat message: "[PHOTO]: data:image/jpeg;base64,...". Images only, about 450 KB max,
-- 10 photos per chat per day. Rollback: drop function public.portal_chat_send_photo(uuid, bigint, text);
create or replace function public.portal_chat_send_photo(p_token uuid, p_concern bigint, p_image text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare m concern_messages;
begin
  if not portal_owns_concern(p_token, p_concern) then return jsonb_build_object('ok', false, 'error', 'session'); end if;
  if (select chat_status from student_concerns where id = p_concern) is distinct from 'Open' then
    return jsonb_build_object('ok', false, 'error', 'closed');
  end if;
  if coalesce(p_image, '') !~ '^data:image/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$' then
    return jsonb_build_object('ok', false, 'error', 'not_image');
  end if;
  if length(p_image) > 600000 then return jsonb_build_object('ok', false, 'error', 'too_big'); end if;
  if (select count(*) from concern_messages where concern_id = p_concern and sender = 'student'
        and body like '[PHOTO]: %' and created_at > now() - interval '1 day') >= 10 then
    return jsonb_build_object('ok', false, 'error', 'too_many');
  end if;
  insert into concern_messages (concern_id, sender, body) values (p_concern, 'student', '[PHOTO]: ' || p_image) returning * into m;
  return jsonb_build_object('ok', true, 'row', to_jsonb(m));
end $$;
revoke all on function public.portal_chat_send_photo(uuid, bigint, text) from public;
grant execute on function public.portal_chat_send_photo(uuid, bigint, text) to anon, authenticated;
notify pgrst, 'reload schema';
