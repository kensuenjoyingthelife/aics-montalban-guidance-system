/**
 * Student portal (web + Android) → database, ONLY through functions that check the student's session token
 * (supabase/security-b3-portal.sql). The public key cannot read or change any table directly.
 */
import { SUPABASE_URL, SUPABASE_ANON_KEY } from './supabaseClient';
import type { ConcernMessage, ChatState } from './concernsDb';

/** Raised when the token is missing/expired/turned off: the portal signs the student out. */
export const PORTAL_SESSION_EVENT = 'aics-portal-session-expired';

export async function portalRpc<T>(name: string, args: Record<string, unknown>): Promise<T | null> {
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/${name}`, {
      method: 'POST',
      headers: { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${SUPABASE_ANON_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(args),
    });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

type Ok<T> = { ok: boolean; error?: string } & T;
const sessionGone = (r: { ok?: boolean; error?: string } | null) => {
  if (r && !r.ok && r.error === 'session') window.dispatchEvent(new Event(PORTAL_SESSION_EVENT));
};

export type PortalStudent = { student_number: string; full_name: string; grade_section: string; student_phone?: string };

/** Create Account picker: max 20 students of that grade who have no account yet. */
export const pickStudents = (grade: string, query: string) =>
  portalRpc<PortalStudent[]>('portal_pick_students', { p_grade: grade, p_query: query });

/** Signed-in: classmates for "who was involved" (max 8). */
export const findStudents = (token: string, query: string) =>
  portalRpc<PortalStudent[]>('portal_find_students', { p_token: token, p_query: query });

export async function fetchMyConcerns(token: string): Promise<Record<string, unknown>[] | null> {
  const r = await portalRpc<Ok<{ rows?: Record<string, unknown>[] }>>('portal_my_concerns', { p_token: token });
  sessionGone(r);
  return r?.ok ? r.rows ?? [] : null;
}

export async function addConcern(token: string, payload: Record<string, unknown>): Promise<{ ok: boolean; error?: string; referralCode?: string }> {
  const r = await portalRpc<Ok<{ referral_code?: string }>>('portal_add_concern', { p_token: token, p: payload });
  sessionGone(r);
  if (!r) return { ok: false, error: 'offline' };
  return { ok: r.ok, error: r.error, referralCode: r.referral_code };
}

// same mapping as concernsDb (desktop)
const toMsg = (r: Record<string, unknown>): ConcernMessage => ({
  id: Number(r.id),
  concernId: Number(r.concern_id),
  sender: String(r.sender) === 'student' ? 'student' : 'office',
  body: String(r.body ?? ''),
  createdAt: String(r.created_at ?? ''),
});

export async function fetchMessages(token: string, concernId: number, afterId = 0): Promise<ConcernMessage[] | null> {
  const r = await portalRpc<Ok<{ rows?: Record<string, unknown>[] }>>('portal_chat_messages', { p_token: token, p_concern: concernId, p_after: afterId });
  sessionGone(r);
  return r?.ok ? (r.rows ?? []).map(toMsg) : null;
}

export async function sendMessage(token: string, concernId: number, body: string): Promise<ConcernMessage | null> {
  const r = await portalRpc<Ok<{ row?: Record<string, unknown> }>>('portal_chat_send', { p_token: token, p_concern: concernId, p_body: body });
  sessionGone(r);
  return r?.ok && r.row ? toMsg(r.row) : null;
}

export async function fetchChatState(token: string, concernId: number): Promise<ChatState | null> {
  const j = await portalRpc<Record<string, unknown> | null>('portal_chat_state', { p_token: token, p_concern: concernId });
  if (!j) return null;
  return {
    officeTyping: !!j.office_typing,
    studentTyping: !!j.student_typing,
    officeSeenUpTo: Number(j.office_seen_upto) || 0,
    studentSeenUpTo: Number(j.student_seen_upto) || 0,
  };
}

export const markChatSeen = (token: string, concernId: number) =>
  portalRpc('portal_chat_seen', { p_token: token, p_concern: concernId }).then(() => undefined);
export const setChatTyping = (token: string, concernId: number) =>
  portalRpc('portal_chat_typing', { p_token: token, p_concern: concernId }).then(() => undefined);

/** Chat photo (own report, chat Open). Errors: closed | not_image | too_big | too_many | session | offline */
export async function sendPhoto(token: string, concernId: number, dataUrl: string): Promise<{ msg: ConcernMessage | null; error?: string }> {
  const r = await portalRpc<Ok<{ row?: Record<string, unknown> }>>('portal_chat_send_photo', { p_token: token, p_concern: concernId, p_image: dataUrl });
  sessionGone(r);
  if (r?.ok && r.row) return { msg: toMsg(r.row) };
  // Resilient fallback: if dedicated photo RPC is unavailable, send via standard chat message with [PHOTO]: prefix
  if (!r || !['closed', 'too_many', 'too_big', 'not_image', 'session'].includes(r.error || '')) {
    const fallback = await sendMessage(token, concernId, `[PHOTO]: ${dataUrl}`);
    if (fallback) return { msg: fallback };
  }
  if (!r) return { msg: null, error: 'offline' };
  return { msg: null, error: r.error };
}

// ---------------- Student visits (answer only; the Guidance Office starts them) ----------------
export async function fetchVisits(token: string, concernId: number): Promise<Record<string, unknown>[] | null> {
  const r = await portalRpc<Ok<{ rows?: Record<string, unknown>[] }>>('portal_visits', { p_token: token, p_concern: concernId });
  sessionGone(r);
  return r?.ok ? r.rows ?? [] : null;
}
/** confirm | move (date + slot) | cant (reason). Errors: taken | too_late | not_open | session | offline */
export async function answerVisit(
  token: string,
  visitId: number,
  action: 'confirm' | 'move' | 'cant',
  extra: { date?: string; timeSlot?: string; reason?: string } = {}
): Promise<{ ok: boolean; error?: string }> {
  const r = await portalRpc<Ok<Record<string, unknown>>>('portal_visit_answer', {
    p_token: token, p_visit: visitId, p_action: action, p_date: extra.date ?? null, p_slot: extra.timeSlot ?? null, p_reason: extra.reason ?? null,
  });
  sessionGone(r);
  return r ? { ok: r.ok, error: r.error } : { ok: false, error: 'offline' };
}

// ---------------- "Your report is finished and was removed from your app" (shown once) ----------------
export type RemovedNotice = { id: number; code: string; outcome: 'finished' | 'not_accepted' };
export async function fetchRemovedNotices(token: string): Promise<RemovedNotice[]> {
  const r = await portalRpc<Ok<{ rows?: { id: number; referral_code: string; outcome: string }[] }>>('portal_removed_notices', { p_token: token });
  return r?.ok ? (r.rows ?? []).map((x) => ({ id: Number(x.id), code: String(x.referral_code), outcome: x.outcome === 'not_accepted' ? 'not_accepted' : 'finished' })) : [];
}
export const ackRemovedNotice = (token: string, concernId: number) =>
  portalRpc('portal_ack_removed', { p_token: token, p_concern: concernId }).then(() => undefined);
