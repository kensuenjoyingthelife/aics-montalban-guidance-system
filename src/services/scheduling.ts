// Smart Scheduling for parent conferences (flowchart page 5).
// Office days Mon–Fri, 45-minute slots from 8:00 AM to 4:00 PM, no lunch slot,
// never two conferences at the same time, parent's preferred days/time first.
import type { ParentAppointmentItem } from '../data/dashboardMockData';
import { localISODate } from '../data/dashboardMockData';

// These follow Settings › Office days & hours (configureSchedule). Defaults = the old fixed values.
export let SLOT_MINUTES = 45;
/** start times in minutes after midnight */
export let SLOT_STARTS: number[] = [6 * 60, 6 * 60 + 45, 7 * 60 + 30, 8 * 60 + 15, 9 * 60, 9 * 60 + 45, 10 * 60 + 30, 13 * 60, 13 * 60 + 45, 14 * 60 + 30, 15 * 60 + 15];
export const DAY_KEYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;
export let OFFICE_DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'];
let CLOSED_DAYS = new Set<string>();

const toMin = (hhmm: string, fallback: number) => {
  const m = /^(\d{1,2}):(\d{2})$/.exec((hhmm || '').trim());
  return m ? Number(m[1]) * 60 + Number(m[2]) : fallback;
};
/** Build the conference time slots from the office hours (no slot overlaps lunch, last slot ends by closing). */
export function buildSlots(o: { start: string; end: string; lunchStart: string; lunchEnd: string; slotMinutes: number }): number[] {
  const len = Math.max(15, Math.min(180, Number(o.slotMinutes) || 45));
  const start = toMin(o.start, 480);
  const end = toMin(o.end, 960);
  const ls = toMin(o.lunchStart, -1);
  const le = toMin(o.lunchEnd, -1);
  const out: number[] = [];
  for (let t = start; t + len <= end && out.length < 48; ) {
    if (ls >= 0 && le > ls && t < le && t + len > ls) {
      t = le; // jump over lunch
      continue;
    }
    out.push(t);
    t += len;
  }
  return out;
}
export function configureSchedule(
  o: { days: string[]; start: string; end: string; lunchStart: string; lunchEnd: string; slotMinutes: number },
  closedDays: string[]
) {
  const slots = buildSlots(o);
  if (slots.length) {
    SLOT_STARTS = slots;
    SLOT_MINUTES = Math.max(15, Math.min(180, Number(o.slotMinutes) || 45));
  }
  if (Array.isArray(o.days) && o.days.length) OFFICE_DAYS = o.days.slice();
  CLOSED_DAYS = new Set(closedDays);
}

const pad = (n: number) => String(n).padStart(2, '0');
export const fmtClock = (min: number): string => {
  const h = Math.floor(min / 60), m = min % 60;
  const h12 = ((h + 11) % 12) + 1;
  return `${pad(h12)}:${pad(m)} ${h < 12 ? 'AM' : 'PM'}`;
};
/** "09:30 AM – 10:15 AM" (same format the app already stores) */
export const slotLabel = (start: number): string => `${fmtClock(start)} – ${fmtClock(start + SLOT_MINUTES)}`;

/** Start minute of a stored time slot ("09:30 AM – 10:15 AM"); walk-ins and unknown text sort last */
export function slotStart(timeSlot: string): number {
  const m = /^(\d{1,2}):(\d{2})\s*(AM|PM)/i.exec(timeSlot.trim());
  if (!m) return 24 * 60;
  let h = Number(m[1]) % 12;
  if (m[3].toUpperCase() === 'PM') h += 12;
  return h * 60 + Number(m[2]);
}

export const parseISO = (iso: string): Date => new Date(iso + 'T00:00:00');
export const addDays = (iso: string, n: number): string => {
  const d = parseISO(iso);
  d.setDate(d.getDate() + n);
  return localISODate(d);
};
export const dayKey = (iso: string): string => DAY_KEYS[parseISO(iso).getDay()];
export const isOfficeDay = (iso: string): boolean => OFFICE_DAYS.includes(dayKey(iso)) && !CLOSED_DAYS.has(iso);
/** a school-closed day from Settings (holiday / no classes) */
export const isClosedDay = (iso: string): boolean => CLOSED_DAYS.has(iso);
export const todayISO = (): string => localISODate();

/** Conferences that still hold a time slot (cancelled/rescheduled ones free it) */
const holdsSlot = (a: ParentAppointmentItem) => a.status === 'Scheduled' || a.status === 'Attended';

export function isTaken(appointments: ParentAppointmentItem[], date: string, start: number, ignoreId?: string): boolean {
  return appointments.some((a) => a.id !== ignoreId && a.date === date && holdsSlot(a) && slotStart(a.timeSlot) === start);
}

export interface SlotSuggestion {
  date: string;
  start: number;
  label: string;
  preferred: boolean;
}

/**
 * Free slots from `fromISO` for `days` office days. Preferred days/time come first,
 * then the earliest. Past times today are skipped.
 */
export function suggestSlots(
  appointments: ParentAppointmentItem[],
  opts: { fromISO?: string; days?: number; prefDays?: string; prefTime?: string; ignoreId?: string; limit?: number } = {}
): SlotSuggestion[] {
  const from = opts.fromISO ?? todayISO();
  const pref = (opts.prefDays || '').split(',').map((s) => s.trim()).filter(Boolean);
  const prefTime = (opts.prefTime || '').toUpperCase();
  const now = new Date();
  const nowMin = now.getHours() * 60 + now.getMinutes();
  const out: SlotSuggestion[] = [];
  let date = from, officeDaysSeen = 0, guard = 0;
  while (officeDaysSeen < (opts.days ?? 10) && guard++ < 40) {
    if (isOfficeDay(date)) {
      officeDaysSeen++;
      for (const start of SLOT_STARTS) {
        if (date === todayISO() && start <= nowMin + 30) continue; // at least 30 min from now
        if (isTaken(appointments, date, start, opts.ignoreId)) continue;
        const dayOk = pref.length === 0 || pref.includes(dayKey(date));
        const timeOk = !prefTime || (prefTime === 'AM' ? start < 12 * 60 : start >= 12 * 60);
        out.push({ date, start, label: slotLabel(start), preferred: pref.length > 0 || !!prefTime ? dayOk && timeOk : false });
      }
    }
    date = addDays(date, 1);
  }
  const sorted = out.sort((a, b) => Number(b.preferred) - Number(a.preferred) || a.date.localeCompare(b.date) || a.start - b.start);
  return sorted.slice(0, opts.limit ?? 6);
}

/** Free slots on one day (for the manual time picker) */
export function freeSlotsOn(appointments: ParentAppointmentItem[], date: string, ignoreId?: string): number[] {
  const now = new Date();
  const nowMin = now.getHours() * 60 + now.getMinutes();
  return SLOT_STARTS.filter(
    (s) => !(date === todayISO() && s <= nowMin + 30) && !isTaken(appointments, date, s, ignoreId)
  );
}

/** Sort conferences by day then time */
export const byDateTime = (a: ParentAppointmentItem, b: ParentAppointmentItem) =>
  a.date.localeCompare(b.date) || slotStart(a.timeSlot) - slotStart(b.timeSlot);

const DAY_TL: Record<string, string> = { Sun: 'Linggo', Mon: 'Lunes', Tue: 'Martes', Wed: 'Miyerkules', Thu: 'Huwebes', Fri: 'Biyernes', Sat: 'Sabado' };
/** "Mon – Fri · 6:00 AM – 4:00 PM" / "Lunes – Biyernes · 6:00 AM – 4:00 PM" from the office hours in Settings */
export function officeHoursText(tl: boolean): string {
  const first = OFFICE_DAYS[0] ?? 'Mon';
  const last = OFFICE_DAYS[OFFICE_DAYS.length - 1] ?? 'Fri';
  const d = (k: string) => (tl ? DAY_TL[k] ?? k : k);
  const h = (min: number) => {
    const hr = Math.floor(min / 60);
    const m = min % 60;
    const h12 = ((hr + 11) % 12) + 1;
    return `${h12}:${String(m).padStart(2, '0')} ${hr < 12 ? 'AM' : 'PM'}`;
  };
  const start = SLOT_STARTS[0] ?? 480;
  const end = (SLOT_STARTS[SLOT_STARTS.length - 1] ?? 960) + SLOT_MINUTES;
  const daysFormatted = first === last ? d(first) : `${d(first)} – ${d(last)}`;
  return `${daysFormatted} · ${h(start)} – ${h(end)}`;
}

/** Every slot of one day with why it can't be picked (for the time picker: taken slots stay visible, greyed) */
export function daySlots(
  appointments: ParentAppointmentItem[],
  date: string,
  ignoreId?: string
): { start: number; state: 'free' | 'taken' | 'past'; who?: string }[] {
  const now = new Date();
  const nowMin = now.getHours() * 60 + now.getMinutes();
  return SLOT_STARTS.map((start) => {
    if (date === todayISO() && start <= nowMin + 30) return { start, state: 'past' as const };
    const a = appointments.find((x) => x.id !== ignoreId && x.date === date && holdsSlot(x) && slotStart(x.timeSlot) === start);
    return a ? { start, state: 'taken' as const, who: a.studentName } : { start, state: 'free' as const };
  });
}

/** The next office day after `fromISO` (Friday → Monday) */
export function nextOfficeDay(fromISO: string = todayISO()): string {
  let d = addDays(fromISO, 1);
  let guard = 0;
  while (!isOfficeDay(d) && guard++ < 30) d = addDays(d, 1);
  return d;
}

/** a sanction that ends by the next office day: remind the office (Friday already shows Monday's) */
export const sanctionEndingSoon = (c: { status: string; sanctionStatus?: string | null; sanctionEndDate?: string | null }): boolean =>
  c.status !== 'Resolved' && c.sanctionStatus === 'Active' && !!c.sanctionEndDate && c.sanctionEndDate <= nextOfficeDay();

/** Last day of a sanction that runs `days` school days, starting the next office day (weekends/closed days skipped) */
export function sanctionEndFrom(days: number, fromISO: string = todayISO()): string {
  let d = addDays(fromISO, 1);
  let guard = 0;
  while (!isOfficeDay(d) && guard++ < 30) d = addDays(d, 1);
  let left = Math.max(1, days) - 1;
  while (left > 0 && guard++ < 120) {
    d = addDays(d, 1);
    if (isOfficeDay(d)) left--;
  }
  return d;
}

export interface SanctionProgressInfo {
  totalSchoolDays: number;
  daysServed: number;
  daysRemaining: number;
  percent: number;
  isComplete: boolean;
  statusBadge: 'Complete' | 'Ending Soon' | 'Serving';
}

/** Calculate school days between two ISO dates (skipping closed office days/weekends) */
export function countSchoolDaysBetween(startISO: string, endISO: string): number {
  if (!startISO || !endISO) return 1;
  let cur = startISO <= endISO ? startISO : endISO;
  const target = startISO <= endISO ? endISO : startISO;
  let count = 0;
  let guard = 0;
  while (cur <= target && guard++ < 365) {
    if (isOfficeDay(cur)) count++;
    cur = addDays(cur, 1);
  }
  return Math.max(1, count);
}

/** Compute live daily progress and countdown for a student's sanction */
export function calculateSanctionCountdown(c: {
  incidentDate?: string;
  createdAt?: string;
  decidedAt?: string | null;
  parentNotifiedAt?: string | null;
  sanctionEndDate?: string | null;
  sanctionStatus?: string | null;
  status?: string;
}): SanctionProgressInfo | null {
  if (!c.sanctionEndDate) return null;
  const today = todayISO();
  const startISO = (c.parentNotifiedAt || c.decidedAt || c.createdAt || c.incidentDate || today).slice(0, 10);
  const endISO = c.sanctionEndDate.slice(0, 10);

  const totalSchoolDays = countSchoolDaysBetween(startISO, endISO);

  let daysRemaining = 0;
  if (today < endISO) {
    daysRemaining = countSchoolDaysBetween(today, endISO);
  } else {
    daysRemaining = 0;
  }

  const daysServed = Math.max(0, Math.min(totalSchoolDays, totalSchoolDays - daysRemaining));
  const isComplete = c.sanctionStatus === 'Done' || c.status === 'Resolved' || daysRemaining === 0;
  const percent = isComplete ? 100 : Math.min(100, Math.max(5, Math.round((daysServed / totalSchoolDays) * 100)));

  return {
    totalSchoolDays,
    daysServed,
    daysRemaining,
    percent,
    isComplete,
    statusBadge: isComplete ? 'Complete' : daysRemaining <= 1 ? 'Ending Soon' : 'Serving',
  };
}


/** "Did not attend" can be marked only 1 hour after the start time (the parent may still be on the way). */
export const NO_SHOW_GRACE_MINUTES = 60;
/** null = may be marked now; otherwise a plain message saying when it opens. Unknown times (walk-ins) are allowed. */
export function noShowTooEarly(date: string, timeSlot: string, tl: boolean): string | null {
  const start = slotStart(timeSlot);
  if (!date || start >= 24 * 60) return null;
  const opens = parseISO(date);
  opens.setMinutes(start + NO_SHOW_GRACE_MINUTES);
  if (Date.now() >= opens.getTime()) return null;
  const time = new Intl.DateTimeFormat(tl ? 'fil-PH' : 'en-US', { hour: 'numeric', minute: '2-digit' }).format(opens);
  const day = date === todayISO() ? (tl ? 'ngayong araw' : 'today') : new Intl.DateTimeFormat(tl ? 'fil-PH' : 'en-US', { weekday: 'long', month: 'long', day: 'numeric' }).format(opens);
  return tl
    ? `Hindi pa pwedeng markahan na "Hindi dumalo". Pwede na mula ${time} ${day} (1 oras pagkatapos ng oras ng conference).`
    : `Too early to mark "Did not attend". You can mark it from ${time} ${day} (1 hour after the conference time).`;
}
