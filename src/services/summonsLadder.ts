/**
 * Parent summons messages that get firmer with each missed conference and with how heavy the matter is.
 * Rules: never name the offense or its level (parentComms SENSITIVE check), no threats, no "reply to this".
 */
import { getAppConfig } from './appConfig';

export type SummonsLevel = 'normal' | 'high' | 'urgent';
export type SummonsLang = 'taglish' | 'english';

/** level from the case severity text; only the part before "·" counts ("2nd Minor · Next is Major" stays normal) */
export function summonsLevel(severity: string): SummonsLevel {
  const s = (severity || '').split('·')[0];
  if (/grave|major/i.test(s)) return 'urgent';
  if (/serious|consecutive|3rd|[4-9]th/i.test(s)) return 'high';
  return 'normal';
}

/** summons limit from Settings → Offenses & rules (default 3, 2-5) */
export function maxSummons(): number {
  const n = Number(getAppConfig().caseRules?.maxNoShows ?? 3);
  return Math.min(5, Math.max(2, Number.isFinite(n) ? n : 3));
}

/** which summons this will be (1-based) and whether it is the last one before going on without the parent */
export function summonsAttempt(summonsCount: number | undefined): { n: number; isLast: boolean } {
  const n = Math.max(1, (summonsCount || 0) + 1);
  return { n, isLast: n >= maxSummons() };
}

const ORD_EN = ['', '1st', '2nd', '3rd', '4th', '5th', '6th'];
export const ordinal = (n: number, tl: boolean) => (tl ? `ika-${n}` : ORD_EN[n] || `${n}th`);

export const LEVEL_WORD: Record<SummonsLevel, [string, string]> = {
  normal: ['Usual', 'Karaniwan'],
  high: ['Important', 'Mahalaga'],
  urgent: ['Urgent', 'Agaran'],
};

/** "Agaran · ika-2 patawag" — why this message was picked */
export function summonsLabel(level: SummonsLevel, n: number, isLast: boolean, tl: boolean): string {
  const lv = LEVEL_WORD[level][tl ? 1 : 0];
  const at = tl ? `${ordinal(n, true)} patawag` : `${ordinal(n, false)} summons`;
  return isLast ? `${lv} · ${at} · ${tl ? 'huling paalala' : 'final notice'}` : `${lv} · ${at}`;
}

/**
 * The ready message. stage: 1 = first summons, 2 = after a no-show, 3 = last summons.
 * name = full student name, first = first name, when = "Wednesday, November 18, 9:00 AM".
 */
export function summonsMessage(o: { level: SummonsLevel; n: number; isLast: boolean; lang: SummonsLang; name: string; first: string; when: string }): string {
  const { level, n, isLast, lang, name, when } = o;
  const stage: 1 | 2 | 3 = isLast && n > 1 ? 3 : n >= 2 ? 2 : 1;
  // Aim: 1 SMS (160 letters) with a long student name. No offense words. The usual first invitation uses Settings > SMS templates.
  if (stage === 1 && level === 'normal') {
    const t = getAppConfig().smsTemplates;
    const tpl = lang === 'english' ? t.noticeEn : t.notice;
    if (tpl) return tpl.replace(/\{student\}/g, name).replace(/\{when\}/g, when);
  }
  const ordEn = ORD_EN[n] || `${n}th`;
  if (lang === 'english') {
    const head = 'AICS Guidance:';
    if (stage === 1) {
      if (level === 'normal') return `${head} You are invited to a parent conference for ${name} on ${when}. Thank you.`;
      if (level === 'high') return `${head} Your attendance is required for ${name} on ${when}. Please call us if you cannot come.`;
      return `${head} URGENT: Please come in person for ${name} on ${when}. Please call us to confirm.`;
    }
    if (stage === 2) {
      if (level === 'normal') return `${head} We missed you. You are invited again for ${name} on ${when}. Please call us if you cannot come.`;
      return `${head} ${level === 'urgent' ? 'URGENT, ' : ''}${ordEn} summons for ${name}: please come on ${when}. Call us today if the time does not work.`;
    }
    return `${head} FINAL NOTICE (${ordEn} summons) for ${name}: please come on ${when}. If no one comes, the process continues.`;
  }
  const head = 'AICS Guidance:';
  if (stage === 1) {
    if (level === 'normal') return `${head} Magandang araw po. Inaanyayahan po kayo sa Parent Conference para kay ${name} sa ${when}. Salamat po.`;
    if (level === 'high') return `${head} Kailangan po ang inyong pagdalo para kay ${name} sa ${when}. Tumawag po kung hindi makakarating.`;
    return `${head} AGARAN po. Kailangan po kayo nang personal para kay ${name} sa ${when}. Pakitawagan po kami.`;
  }
  if (stage === 2) {
    if (level === 'normal') return `${head} Muli po kayong inaanyayahan sa Parent Conference para kay ${name} sa ${when}. Salamat po.`;
    return `${head} ${level === 'urgent' ? 'AGARAN, ' : ''}${ordinal(n, true)} patawag para kay ${name}: pumunta po sa ${when}. Tumawag po kung hindi pwede ang oras.`;
  }
  return `${head} HULING PATAWAG (${ordinal(n, true)}) para kay ${name} sa ${when}. Kung walang dadalo, itutuloy po ang proseso.`;
}

/** Step 7: tell the parent a decision was made (no offense, no sanction words) */
export function decisionNoticeMessage(lang: SummonsLang, name: string): string {
  return lang === 'english'
    ? `AICS Guidance Office: Good day. The Guidance Office has finished reviewing the matter about ${name}. Please visit or call the office during office hours to hear the result. Thank you.`
    : `AICS Guidance: Magandang araw po. Tapos na po ang pagsusuri ng Guidance Office tungkol kay ${name}. Pakibisita o pakitawagan po ang opisina sa oras ng opisina para malaman ang resulta. Salamat po.`;
}
