import { postMail, smsApiAvailable, postSms, getSmsStatus } from './mailApi';
// One honest way to message parents (flowchart pages 5–7).
// - SMS in Filipino or English (Settings › SMS templates), never the offense (manuscript).
// - Never says "sent" unless the SMS service / Gmail really accepted it.
// - Every attempt is written to the SMS log with its real status.
import { insertSmsGmailLogInDb } from './supabaseClient';
import { parseISO } from './scheduling';
import { toSmsSafe } from './smsText';
import { getAppConfig, fillTemplate } from './appConfig';

export type Channel = 'sms' | 'gmail' | 'both';
export type MessageKind = 'notice' | 'reminder' | 'reschedule';

const MONTHS_TL = ['Enero', 'Pebrero', 'Marso', 'Abril', 'Mayo', 'Hunyo', 'Hulyo', 'Agosto', 'Setyembre', 'Oktubre', 'Nobyembre', 'Disyembre'];
const DAYS_TL = ['Linggo', 'Lunes', 'Martes', 'Miyerkules', 'Huwebes', 'Biyernes', 'Sabado'];

/** "Biyernes, Nobyembre 14" */
export function dateTl(iso: string): string {
  const d = parseISO(iso);
  return `${DAYS_TL[d.getDay()]}, ${MONTHS_TL[d.getMonth()]} ${d.getDate()}`;
}
/** first part of "09:30 AM – 10:15 AM" */
export const startTime = (timeSlot: string) => timeSlot.split('–')[0].trim();

const DAYS_EN = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS_EN = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
/** Full date for parent SMS/email, never shortened (user, 2026-12-16):
 *  "Monday, December 21, 2026" / "Lunes, Disyembre 21, 2026". Accepts "YYYY-MM-DD". */
export function smsDate(iso: string, lang: 'tl' | 'en' = 'tl'): string {
  const d = parseISO(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return lang === 'en'
    ? `${DAYS_EN[d.getDay()]}, ${MONTHS_EN[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}`
    : `${DAYS_TL[d.getDay()]}, ${MONTHS_TL[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}`;
}
/** "Monday, December 21, 2026, 9:30 AM" — full words (name kept for old callers) */
export function whenShort(iso: string, timeSlot: string, lang: 'tl' | 'en' = 'tl'): string {
  return `${smsDate(iso, lang)}, ${startTime(timeSlot).replace(/^0/, '')}`;
}

/** Parent SMS (Filipino or English, set in Settings) — date and time only (place = the Guidance Office). No offense, no case details. Aim: 1 SMS. */
export function buildConferenceSms(p: {
  kind: MessageKind;
  parentName: string;
  studentName: string;
  date: string;
  timeSlot: string;
}): string {
  // the words come from Settings › SMS templates ({student} and {when} are filled in)
  const t = getAppConfig().smsTemplates;
  const en = t.language === 'en';
  const when = whenShort(p.date, p.timeSlot, en ? 'en' : 'tl');
  // the reminder may go out 1-3 days before (Friday for a Monday), so never say "bukas"/"tomorrow"
  const reminder = en ? t.reminderEn.replace(/tomorrow,?\s*(on\s*)?\{when\}/i, 'on {when}') : t.reminder.replace(/bukas\s*\{when\}/i, 'sa {when}');
  const tpl = p.kind === 'reminder' ? reminder : p.kind === 'reschedule' ? (en ? t.rescheduleEn : t.reschedule) : en ? t.noticeEn : t.notice;
  return fillTemplate(tpl, p.studentName, when);
}

/** Words that must never reach a parent (offense details) */
const SENSITIVE = /offense|violation|kaso|case|tardiness|cutting|vape|vaping|bully|fight|away|disrespect|uniform|haircut|suspension|sanction|major|minor|serious|grave/i;
export const findSensitiveWords = (msg: string): string[] =>
  [...new Set((msg.match(new RegExp(SENSITIVE.source, 'gi')) || []).map((w) => w.toLowerCase()))];

export interface SendResult {
  sms?: { ok: boolean; code: string; error?: string };
  email?: { ok: boolean; error?: string };
  /** true when at least one channel really accepted the message */
  anyDelivered: boolean;
  /** true when SMS was wanted but did not go out → a "Call parent" task is needed */
  smsFailed: boolean;
  /** plain sentence for the screen */
  summaryEn: string;
  summaryTl: string;
}

let smsConfiguredCache: boolean | null = null;
export async function isSmsConfigured(): Promise<boolean> {
  if (smsConfiguredCache !== null) return smsConfiguredCache;
  try {
    if (!smsApiAvailable) return (smsConfiguredCache = false);
    smsConfiguredCache = await getSmsStatus();
  } catch {
    smsConfiguredCache = false;
  }
  return smsConfiguredCache;
}

export async function sendParentMessage(p: {
  channel: Channel;
  phone: string;
  email: string;
  message: string;
  kind: MessageKind;
  parentName: string;
  studentName: string;
  gradeSection: string;
  caseCode?: string;
  appointmentCode?: string;
  scheduleText?: string;
  /** false = do not open the "text from your own phone" pop-up (automatic reminders) */
  phoneFallback?: boolean;
}): Promise<SendResult> {
  const ch = String(p.channel || 'both').toLowerCase();
  const wantSms = ch === 'sms' || ch === 'both';
  const wantEmail = (ch === 'gmail' || ch === 'email' || ch === 'both') && !!p.email;
  const result: SendResult = { anyDelivered: false, smsFailed: false, summaryEn: '', summaryTl: '' };
  // a send the staff started: show the "Sending to parent…" screen right away, then the result
  const showFlow = p.phoneFallback !== false && typeof window !== 'undefined';
  const flowId = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  if (showFlow) window.dispatchEvent(new CustomEvent(SMS_SEND_START_EVENT, { detail: { id: flowId } }));

  const smsMode = getAppConfig().smsTemplates.smsDeliveryMode ?? 'auto';
  if (wantSms && smsMode === 'qr') {
    result.sms = { ok: false, code: 'qr_mode', error: 'QR Code mode is enabled in Settings.' };
  } else if (wantSms && !smsApiAvailable) {
    result.sms = { ok: false, code: 'not_configured', error: 'SMS is not set up yet.' };
  } else if (wantSms) {
    result.sms = await postSms(p.phone, toSmsSafe(p.message));
  }
  if (wantEmail) {
    try {
      const d = await postMail('parent-notice', {
        email: p.email,
        parentName: p.parentName,
        studentName: p.studentName,
        gradeSection: p.gradeSection,
        scheduleText: p.scheduleText || '',
        message: p.message,
        locale: getAppConfig().smsTemplates.language === 'en' ? 'en' : 'tl',
      });
      result.email = { ok: !!d?.ok, error: d?.error };
    } catch (e) {
      result.email = { ok: false, error: e instanceof Error ? e.message : 'Network error' };
    }
  }

  result.anyDelivered = !!(result.sms?.ok || result.email?.ok);
  // QR Code mode with the QR pop-up shown = staff texts from the office phone, not a failure.
  // Automatic sends (no pop-up) still count as not sent, so the 'call the parent' task appears.
  result.smsFailed = wantSms && !result.sms?.ok && !(result.sms?.code === 'qr_mode' && showFlow);

  const smsWord = (tl: boolean) =>
    !wantSms
      ? ''
      : result.sms?.ok
      ? tl ? 'Naipadala ang SMS' : 'SMS sent'
      : result.sms?.code === 'qr_mode'
      ? tl ? 'QR Code mode — ipadala gamit ang office phone' : 'QR Code mode — send from office phone'
      : result.sms?.code === 'not_configured'
      ? tl ? 'Hindi naipadala ang SMS (wala pang SMS service)' : 'SMS not sent (no SMS service set up yet)'
      : result.sms?.code === 'bad_number'
      ? tl ? 'Hindi naipadala ang SMS (mali ang number)' : 'SMS not sent (wrong number)'
      : tl ? 'Hindi naipadala ang SMS' : 'SMS failed';
  const emailWord = (tl: boolean) =>
    !wantEmail ? '' : result.email?.ok ? (tl ? 'naipadala ang email' : 'email sent') : tl ? 'hindi naipadala ang email' : 'email failed';
  result.summaryEn = [smsWord(false), emailWord(false)].filter(Boolean).join(' · ');
  result.summaryTl = [smsWord(true), emailWord(true)].filter(Boolean).join(' · ');

  // honest log: one row per channel tried
  const base = {
    studentName: p.studentName,
    gradeSection: p.gradeSection,
    parentName: p.parentName,
    message: p.message,
    kind: p.kind,
    caseCode: p.caseCode,
    appointmentCode: p.appointmentCode,
  };
  if (wantSms)
    void insertSmsGmailLogInDb({
      ...base,
      phone: p.phone,
      email: '',
      channel: 'sms',
      deliveryStatus: result.sms?.ok ? 'Sent' : result.sms?.code === 'not_configured' || result.sms?.code === 'qr_mode' ? 'Not sent' : 'Failed',
      // QR mode is a choice, not an error: no error text (the office-phone send is logged separately as Sent)
      error: result.sms?.ok || result.sms?.code === 'qr_mode' ? undefined : result.sms?.error,
    });
  if (wantEmail)
    void insertSmsGmailLogInDb({
      ...base,
      phone: '',
      email: p.email,
      channel: 'gmail',
      deliveryStatus: result.email?.ok ? 'Sent' : 'Failed',
      error: result.email?.ok ? undefined : result.email?.error,
    });
  // SMS did not go out (provider still waiting for telco approval, or down) and the number is fine:
  // open the "text it from your own phone" helper (QR) — PhilSMS stays the main way.
  if (showFlow) {
    const detail: SmsFallbackDetail = {
      ...base,
      id: flowId,
      phone: wantSms ? p.phone : '',
      smsText: wantSms ? toSmsSafe(p.message) : '',
      smsOk: wantSms ? !!result.sms?.ok : null,
      smsCode: wantSms ? result.sms?.code || '' : '',
      email: wantEmail ? p.email : '',
      emailOk: wantEmail ? !!result.email?.ok : null,
    };
    window.dispatchEvent(new CustomEvent(SMS_FALLBACK_EVENT, { detail }));
  }
  return result;
}

export const SMS_FALLBACK_EVENT = 'aics:sms-fallback';
export const SMS_SEND_START_EVENT = 'aics:sms-send-start';
export interface SmsFallbackDetail {
  /** matches the "send started" event */
  id: string;
  /** null = SMS not used, true = PhilSMS accepted it, false = did not go out */
  smsOk: boolean | null;
  smsCode: string;
  studentName: string;
  gradeSection: string;
  parentName: string;
  message: string;
  kind: MessageKind;
  caseCode?: string;
  appointmentCode?: string;
  phone: string;
  /** exactly the text the SMS would have had */
  smsText: string;
  /** '' = no email was sent */
  email: string;
  /** null = email not used, true/false = what Gmail said */
  emailOk: boolean | null;
}
