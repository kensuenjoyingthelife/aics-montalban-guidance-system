/** Student visits — staff side (desktop). Database: supabase/student-visits.sql */
import { SUPABASE_URL, SUPABASE_ANON_KEY } from './supabaseClient';
import type { ParentAppointmentItem } from '../data/dashboardMockData';
import { suggestSlots, freeSlotsOn, slotLabel } from './scheduling';
import { toVisit, type VisitItem, type VisitLang, type VisitReason } from './visitText';
import { getAppConfig } from './appConfig';
import { dayKey } from './scheduling';

/** Visits are handled by the Guidance Associate (Sir Maurice) on every office day from Settings. */
const counselorIn = (_date: string) => true;
/** true on every open office day (Guidance Associate handles visits) */
export const isCounselorDay = counselorIn;

const toMin = (hhmm: string, fallback: number) => {
  const m = /^(\d{1,2}):(\d{2})$/.exec((hhmm || '').trim());
  return m ? Number(m[1]) * 60 + Number(m[2]) : fallback;
};

const fmtHour = (mins: number) => {
  const h24 = Math.floor(mins / 60);
  const m = mins % 60;
  const ampm = h24 < 12 ? 'AM' : 'PM';
  const h12 = ((h24 + 11) % 12) + 1;
  return `${h12}:${String(m).padStart(2, '0')} ${ampm}`;
};

/** Build every 1-hour time slot across the configured office hours in Settings (e.g. 9:00 AM, 10:00 AM ... 4:00 PM). */
export function buildHourlyOfficeTimes(): string[] {
  const oh = getAppConfig().officeHours;
  const start = toMin(oh?.start || '08:00', 480);
  const end = toMin(oh?.end || '16:00', 960);
  const out: string[] = [];
  for (let t = start; t <= end && out.length < 24; t += 60) {
    out.push(fmtHour(t));
  }
  return out;
}

const headers = (): HeadersInit => ({ apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${SUPABASE_ANON_KEY}`, 'Content-Type': 'application/json' });
async function rpc<T>(name: string, args: Record<string, unknown>): Promise<T | null> {
  try {
    const r = await fetch(`${SUPABASE_URL}/rest/v1/rpc/${name}`, { method: 'POST', headers: headers(), body: JSON.stringify(args) });
    return r.ok ? ((await r.json()) as T) : null;
  } catch {
    return null;
  }
}

export interface VisitRow extends VisitItem {
  studentName: string;
  gradeSection: string;
  reportCode: string;
}

/** Every visit (newest first, max 2000) with the student name from the report. */
export async function fetchVisits(): Promise<VisitRow[] | null> {
  try {
    const r = await fetch(
      `${SUPABASE_URL}/rest/v1/student_visits?select=*,student_concerns(student_name,grade_section,referral_code)&order=visit_date.desc,id.desc&limit=2000`,
      { headers: headers() }
    );
    if (!r.ok) return null;
    return ((await r.json()) as Record<string, unknown>[]).map((x) => {
      const c = (x.student_concerns || {}) as Record<string, unknown>;
      return { ...toVisit(x), studentName: String(c.student_name ?? ''), gradeSection: String(c.grade_section ?? ''), reportCode: String(c.referral_code ?? '') };
    });
  } catch {
    return null;
  }
}

export async function createVisit(o: { concernId: number; reasonKey: VisitReason; reasonText: string; lang: VisitLang; date: string; timeSlot: string }) {
  const r = await rpc<{ ok: boolean; error?: string; visit?: Record<string, unknown>; visit_date?: string; time_slot?: string; status?: string }>('visit_create', {
    p_concern: o.concernId, p_reason_key: o.reasonKey, p_reason_text: o.reasonText, p_lang: o.lang, p_date: o.date, p_slot: o.timeSlot,
  });
  if (!r) return { ok: false, error: 'offline' } as const;
  // already_active: the request that is still open (date / time / status) so the screen can say which one
  const active = r.error === 'already_active' && r.visit_date ? { date: String(r.visit_date), timeSlot: String(r.time_slot || ''), status: String(r.status || 'waiting') } : undefined;
  return { ok: r.ok, error: r.error, visit: r.visit ? toVisit(r.visit) : undefined, active };
}

/** attended | missed | cancelled | closed */
export async function setVisitStatus(id: number, status: 'attended' | 'missed' | 'cancelled' | 'closed') {
  const r = await rpc<{ ok: boolean; error?: string }>('visit_set_status', { p_id: id, p_status: status });
  return r ?? { ok: false, error: 'offline' };
}

// ---------------- free times (same rules as parent conferences) ----------------
export type TakenSlot = { date: string; timeSlot: string };
/** taken slots, for staff (no token) or a signed-in student (token) */
export async function fetchTakenSlots(token?: string): Promise<TakenSlot[] | null> {
  const r = await rpc<{ visit_date: string; time_slot: string }[]>('visit_taken_slots', { p_token: token ?? null });
  return r ? r.map((x) => ({ date: String(x.visit_date).slice(0, 10), timeSlot: x.time_slot })) : null;
}
const asAppointments = (taken: TakenSlot[]) =>
  taken.map((t, i) => ({ id: `taken-${i}`, date: t.date, timeSlot: t.timeSlot, status: 'Scheduled' }) as unknown as ParentAppointmentItem);

/** The next free times (office days, office hours, not closed, not taken) */
export function nextFreeTimes(taken: TakenSlot[], limit = 3, skip?: TakenSlot): TakenSlot[] {
  return suggestSlots(asAppointments(taken), { days: 30, limit: 200 })
    .filter((s) => counselorIn(s.date))
    .map((s) => ({ date: s.date, timeSlot: s.label }))
    .filter((s) => !(skip && s.date === skip.date && s.timeSlot === skip.timeSlot))
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(0, limit);
}
/** Free 1-hour times on one day (all office hours from Settings, minus taken slots) */
export function freeTimesOn(taken: TakenSlot[], date: string): string[] {
  const takenSet = new Set(taken.filter((t) => t.date === date).map((t) => t.timeSlot.trim().toLowerCase()));
  return buildHourlyOfficeTimes().filter((label) => !takenSet.has(label.toLowerCase()));
}
