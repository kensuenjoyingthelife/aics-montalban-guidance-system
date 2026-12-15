/**
 * Student visits ("Ask to visit the office"): every word in ONE place, Taglish + English,
 * so the desktop window, the chat card and the portal always say the same thing.
 */
export type VisitLang = 'tl' | 'en';
export type VisitReason = 'talk' | 'questions' | 'update' | 'other';
export type VisitStatus = 'waiting' | 'confirmed' | 'cant_come' | 'attended' | 'missed' | 'cancelled';

export interface VisitItem {
  id: number;
  concernId: number;
  studentNumber: string;
  reasonKey: VisitReason;
  reasonText: string;
  lang: VisitLang;
  date: string; // YYYY-MM-DD
  timeSlot: string; // "09:00 AM – 09:45 AM"
  status: VisitStatus;
  cantReason: string;
  movedCount: number;
  history: { at: string; what: string; from?: string; to?: string; reason?: string }[];
}

export const toVisit = (r: Record<string, unknown>): VisitItem => ({
  id: Number(r.id),
  concernId: Number(r.concern_id ?? 0),
  studentNumber: String(r.student_number ?? ''),
  reasonKey: (String(r.reason_key || 'talk') as VisitReason),
  reasonText: String(r.reason_text ?? ''),
  lang: r.lang === 'en' ? 'en' : 'tl',
  date: String(r.visit_date ?? '').slice(0, 10),
  timeSlot: String(r.time_slot ?? ''),
  status: (String(r.status || 'waiting') as VisitStatus),
  cantReason: String(r.cant_reason ?? ''),
  movedCount: Number(r.moved_count ?? 0),
  history: Array.isArray(r.history) ? (r.history as VisitItem['history']) : [],
});

/** "[VISIT]: 12" chat message → 12 */
export const visitIdFromBody = (body: string): number | null => {
  const m = /^\[VISIT\]: (\d+)$/.exec(body || '');
  return m ? Number(m[1]) : null;
};

export const REASONS: Record<VisitReason, { tl: string; en: string }> = {
  talk: { tl: 'Para pag-usapan ang concern mo', en: 'To talk about your concern' },
  questions: { tl: 'May ilang tanong pa kami', en: 'We have a few more questions' },
  update: { tl: 'May update kami para sa iyo', en: 'We have an update for you' },
  other: { tl: 'Iba pa', en: 'Other' },
};
export const reasonText = (v: { reasonKey: VisitReason; reasonText: string }, lang: VisitLang) =>
  v.reasonKey === 'other' && v.reasonText.trim() ? v.reasonText.trim() : REASONS[v.reasonKey][lang];

/** One word per status, the same everywhere (staff screens). */
export const STATUS: Record<VisitStatus, { tl: string; en: string; tone: string }> = {
  waiting: { tl: 'Naghihintay ng sagot', en: 'Waiting for answer', tone: 'bg-amber-100 text-amber-900 dark:bg-amber-900/40 dark:text-amber-200' },
  confirmed: { tl: 'Kumpirmado', en: 'Confirmed', tone: 'bg-sky-100 text-sky-900 dark:bg-sky-900/40 dark:text-sky-200' },
  cant_come: { tl: 'Hindi makakapunta', en: 'Cannot come', tone: 'bg-rose-100 text-rose-900 dark:bg-rose-900/40 dark:text-rose-200' },
  attended: { tl: 'Attended', en: 'Attended', tone: 'bg-emerald-100 text-emerald-900 dark:bg-emerald-900/40 dark:text-emerald-200' },
  missed: { tl: 'Did not attend', en: 'Did not attend', tone: 'bg-slate-200 text-slate-800 dark:bg-slate-700 dark:text-slate-100' },
  cancelled: { tl: 'Kinansela', en: 'Cancelled', tone: 'bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-200' },
};

/** What the student may pick as the reason they cannot come. */
export const CANT_REASONS: { tl: string; en: string }[] = [
  { tl: 'May sakit', en: 'I am sick' },
  { tl: 'Wala sa school', en: 'Not in school' },
  { tl: 'May klase o exam', en: 'I have a class or exam' },
  { tl: 'Iba pa', en: 'Other' },
];

const DAY = { tl: ['Linggo', 'Lunes', 'Martes', 'Miyerkules', 'Huwebes', 'Biyernes', 'Sabado'], en: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'] };
const MON_FULL = {
  tl: ['Enero', 'Pebrero', 'Marso', 'Abril', 'Mayo', 'Hunyo', 'Hulyo', 'Agosto', 'Setyembre', 'Oktubre', 'Nobyembre', 'Disyembre'],
  en: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
};
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
/** "Huwebes, Disyembre 4, 2026, 9:00 AM": full words in messages, never cut (user 2026-12-16) */
export function whenText(date: string, timeSlot: string, lang: VisitLang): string {
  const d = new Date(date + 'T00:00:00');
  if (isNaN(d.getTime())) return `${date} ${timeSlot}`;
  const start = (timeSlot.split('–')[0] || timeSlot).trim().replace(/^0/, '');
  return `${DAY[lang][d.getDay()]}, ${MON_FULL[lang][d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}, ${start}`;
}
/** Short form for buttons: "Thu, Dec 4 · 9:00 AM" */
export function shortWhen(date: string, timeSlot: string, lang: VisitLang): string {
  const d = new Date(date + 'T00:00:00');
  const start = (timeSlot.split('–')[0] || timeSlot).trim().replace(/^0/, '');
  if (isNaN(d.getTime())) return start;
  return `${DAY[lang][d.getDay()].slice(0, 3)}, ${MON[d.getMonth()]} ${d.getDate()} · ${start}`;
}

const firstName = (fullName: string) => {
  // "Mae S. Umali" → "Mae"; "UMALI, MAE S." → "Mae"
  const n = fullName.includes(',') ? fullName.split(',')[1].trim() : fullName.trim();
  const w = (n.split(/\s+/)[0] || '').toLowerCase();
  return w ? w[0].toUpperCase() + w.slice(1) : '';
};

/** The message the student reads on the card (no offense details, ever). */
export function requestMessage(o: { studentName: string; date: string; timeSlot: string; reasonKey: VisitReason; reasonText: string; lang: VisitLang }): string {
  const name = firstName(o.studentName);
  const when = whenText(o.date, o.timeSlot, o.lang);
  const why = reasonText(o, o.lang);
  return o.lang === 'tl'
    ? `Hi ${name}, pinapapunta ka po ng Guidance Office sa ${when}. Dahilan: ${why}. Kung hindi ka puwede sa oras na ito, pindutin ang "Hindi ako puwede" para pumili ng ibang oras.`
    : `Hi ${name}, the Guidance Office would like to see you on ${when}. Reason: ${why}. If you cannot come at this time, press "I can't come" to pick another time.`;
}

/** Line on the card that says what happened last (student + staff both see it). */
export function statusLine(v: VisitItem, lang: VisitLang): string {
  const when = whenText(v.date, v.timeSlot, lang);
  const tl = lang === 'tl';
  switch (v.status) {
    case 'waiting': return tl ? 'Naghihintay ng sagot mo.' : 'Waiting for your answer.';
    case 'confirmed':
      return v.movedCount > 0
        ? tl ? `Inilipat sa ${when}. Kumpirmado ✓` : `Moved to ${when}. Confirmed ✓`
        : tl ? `Kumpirmado: pupunta sa ${when} ✓` : `Confirmed: coming on ${when} ✓`;
    case 'cant_come': return tl ? `Hindi makakapunta${v.cantReason ? ` (${v.cantReason})` : ''}. Magpapadala ang Guidance ng bagong oras kung kailangan.` : `Cannot come${v.cantReason ? ` (${v.cantReason})` : ''}. The Guidance Office will send a new time if needed.`;
    case 'attended': return tl ? 'Salamat sa pagpunta. ✓' : 'Thank you for coming. ✓';
    case 'missed': return tl ? `Hindi nakarating sa ${when}. Magpapadala ang Guidance ng bagong oras kung kailangan.` : `Did not come on ${when}. The Guidance Office will send a new time if needed.`;
    case 'cancelled': return tl ? 'Kinansela ang pagbisitang ito. Wala ka nang kailangang gawin.' : 'This visit was cancelled. You do not need to do anything.';
  }
}
