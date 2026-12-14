// Reports and Statistics — features flowchart page 14.
// Offense statistics · Recidivism · Monthly report (automatic) · Case summaries & handover notes.
// Every number is counted from the real records; empty periods say "no data" instead of fake numbers.
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useLanguage } from '../context/LanguageContext';
import { soundFX } from '../services/soundEngine';
import type { ToastNextAction } from './DashboardPage';
import type { DisciplineCaseRecord } from '../data/stage3MockData';
import type { ParentAppointmentItem, FollowUpTaskItem } from '../data/dashboardMockData';
import {
  PeriodKind,
  GroupKind,
  periodRange,
  shiftRef,
  offenseStats,
  trend,
  recidivism,
  monthlyReport,
  levelOf,
  schoolYearLabel,
  OVERDUE_DAYS,
  caseStatusWord,
  caseBoardWord,
  periodSeries,
  changeOf,
  Direction,
  attendanceWord,
  CountRow,
} from '../services/reportStats';
import { fetchHandoverNotes, fetchHandoverCounts, addHandoverNote, HandoverNote } from '../services/handoverDb';
import { todayISO } from '../services/scheduling';
import { useTheme } from '../context/ThemeContext';
import { fetchContactLogsFromDb, type ContactLogEntry } from '../services/supabaseClient';
import { summarizeContacts } from '../services/contactSummary';
import { LineChart, GroupedBars, Legend, Sparkline } from '../components/ui/Charts';
import { TrendCard } from '../components/reports/TrendCard';
import { fetchConcerns, type ConcernItem } from '../services/concernsDb';
import { useAppConfig } from '../services/appConfig';
import { useConfirmChange } from '../components/ui/ConfirmChange';
import { buildMonthlyExtras, buildGlance } from '../services/reportGlance';
import { printIncidentSlip, printMonthlyExecutivePdf, printDepEdCompliancePdf, setNextPrintNote } from '../services/documentPrintEngine';
import { usePrintInfo, confirmPrint, recordPrint, reprintNote, printedBadgeText, loadPrints } from '../services/printLog';
import { Download, Printer, FileText, BarChart3, TrendingUp, Calendar, Award, ShieldCheck } from 'lucide-react';

// Chart colors, validated for color-blind readers (blue/green, blue/orange) with separate dark-mode steps.
// (Red vs green failed the color-blind check, so "New cases" is blue.)
const PAL = {
  light: { NEW: '#007AFF', SOLVED: '#34C759', ATT: '#007AFF', MISS: '#FF9500' },
  dark: { NEW: '#0A84FF', SOLVED: '#28B04E', ATT: '#0A84FF', MISS: '#D4740A' },
};

type Tab = 'overview' | 'stats' | 'repeat' | 'monthly' | 'handover';
interface Props {
  cases: DisciplineCaseRecord[];
  appointments: ParentAppointmentItem[];
  followUps: FollowUpTaskItem[];
  staffEmail: string;
  onTriggerToast: (msg: string, undo?: () => void, next?: ToastNextAction) => void;
  onOpenCase?: (caseCode: string) => void;
}

const btn = 'px-3.5 py-1.5 rounded-full text-[13px] font-semibold whitespace-nowrap';
const card = 'rounded-2xl saas-card';
const sub = 'text-xs text-[#6E6E73] dark:text-[#A1A1A6]';
const h2 = 'text-base font-extrabold text-[#1D1D1F] dark:text-white';
const LEVEL_TL: Record<string, string> = { Minor: 'Minor', 'Less serious': 'Less serious', Serious: 'Serious', Grave: 'Grave' };
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c] as string);

const Bars: React.FC<{ rows: CountRow[]; isTl: boolean; empty: string; limit?: number }> = ({ rows, isTl, empty, limit = 10 }) => {
  const max = Math.max(1, ...rows.map((r) => r.count));
  if (!rows.length) return <p className={`${sub} py-4`}>{empty}</p>;
  return (
    <div className="space-y-2.5">
      {rows.slice(0, limit).map((r) => (
        <div key={r.label} className="space-y-1">
          <div className="flex items-center justify-between gap-3 text-xs">
            <span className="font-bold text-[#1D1D1F] dark:text-white min-w-0 break-words">{isTl && r.labelTl ? r.labelTl : isTl ? LEVEL_TL[r.label] ?? r.label : r.label}</span>
            <span className="font-mono font-bold text-[#007AFF] dark:text-[#409CFF] whitespace-nowrap">
              {r.count} · {r.pct}%
            </span>
          </div>
          <div className="h-2 rounded-full bg-[#EAF3FF] dark:bg-[#2C2C2E] overflow-hidden">
            <div className="h-full rounded-full bg-[#007AFF] dark:bg-[#0A84FF]" style={{ width: `${(r.count / max) * 100}%` }} />
          </div>
        </div>
      ))}
      {rows.length > limit && <p className={sub}>{isTl ? `+${rows.length - limit} pa` : `+${rows.length - limit} more`}</p>}
    </div>
  );
};

/** "▲ 2 (+25%) vs last month" — the arrow shows the direction, the color (outside) shows good or bad */
function arrowText(dir: Direction, diff: number, pct: number | null, suf: string, unit: 'month' | 'week', tl: boolean): string {
  const vs = unit === 'month' ? (tl ? 'kumpara noong nakaraang buwan' : 'vs last month') : tl ? 'kumpara noong nakaraang linggo' : 'vs last week';
  if (dir === 'none') return tl ? 'Walang maikukumpara' : 'Nothing to compare yet';
  if (dir === 'same') return `= ${tl ? 'Walang pagbabago' : 'No change'} ${vs}`;
  const arrow = dir === 'up' ? '▲' : '▼';
  return `${arrow} ${diff > 0 ? '+' : ''}${diff}${suf}${pct !== null ? ` (${pct > 0 ? '+' : ''}${pct}%)` : ''} ${vs}`;
}
/** one plain sentence: are cases going up or down? */
function trendSentence(now: number, before: number | null, solved: number, unit: 'month' | 'week', tl: boolean): string {
  const p = unit === 'month' ? (tl ? 'buwan' : 'month') : tl ? 'linggo' : 'week';
  if (before === null) return '';
  if (now > before) return tl ? ` Tumaas ang bagong kaso ngayong ${p}: ${now} mula ${before}. ${solved} ang naayos.` : ` New cases went UP this ${p}: ${now}, up from ${before}. ${solved} solved.`;
  if (now < before) return tl ? ` Bumaba ang bagong kaso ngayong ${p}: ${now} mula ${before}. ${solved} ang naayos.` : ` New cases went DOWN this ${p}: ${now}, down from ${before}. ${solved} solved.`;
  return tl ? `Pareho ang bilang ng bagong kaso ngayong ${p} (${now}). ${solved} ang naayos.` : `Same number of new cases this ${p} (${now}). ${solved} solved.`;
}

const ReportsHub: React.FC<Props> = ({ cases, appointments, followUps, staffEmail, onTriggerToast, onOpenCase }) => {
  const { locale } = useLanguage();
  const isTl = locale === 'tl';
  const confirm = useConfirmChange();
  const today = todayISO();
  const config = useAppConfig();
  // "overdue" = open longer than Settings › Offenses › overdue days
  const OVERDUE = config.caseRules.overdueDays || OVERDUE_DAYS;
  const [tab, setTab] = useState<Tab>('overview');

  // ---------- overview: up or down compared with the period before ----------
  const [unit, setUnit] = useState<'month' | 'week'>('month');
  const series = useMemo(() => periodSeries(cases, appointments, unit, unit === 'month' ? 6 : 8, new Date()), [cases, appointments, unit]);
  const { theme } = useTheme();
  const { NEW: C_NEW, SOLVED: C_SOLVED, ATT: C_ATT, MISS: C_MISS } = PAL[theme === 'dark' ? 'dark' : 'light'];
  const cur = series[series.length - 1];
  const prev = series[series.length - 2];
  const openNow = useMemo(() => cases.filter((c) => c.status !== 'Resolved').length, [cases]);
  // animated trend: when cases came in vs when they were solved
  const newDates = useMemo(() => cases.map((c) => c.incidentDate).filter(Boolean), [cases]);
  const solvedDates = useMemo(() => cases.filter((c) => c.status === 'Resolved').map((c) => c.closedAt || c.decidedAt || '').filter(Boolean), [cases]);
  // student reports from the website + phone app (counts only, no names)
  const [concerns, setConcerns] = useState<ConcernItem[]>([]);
  useEffect(() => {
    let alive = true;
    void fetchConcerns().then((l) => { if (alive && l) setConcerns(l.filter((c) => !c.practice)); });
    return () => { alive = false; };
  }, []);
  const repStats = useMemo(() => {
    const reviewed = concerns.filter((c) => c.status !== 'Pending');
    const accepted = reviewed.filter((c) => c.status === 'Approved').length;
    const hrs = reviewed.filter((c) => c.reviewedAt && c.createdAt).map((c) => (new Date(c.reviewedAt).getTime() - new Date(c.createdAt).getTime()) / 36e5).filter((h) => h >= 0);
    const avgH = hrs.length ? hrs.reduce((s, h) => s + h, 0) / hrs.length : null;
    return {
      total: concerns.length,
      waiting: concerns.length - reviewed.length,
      acceptedPct: reviewed.length ? Math.round((accepted / reviewed.length) * 100) : null,
      avgReview: avgH === null ? null : avgH < 24 ? `${Math.max(1, Math.round(avgH))} ${isTl ? 'oras' : avgH < 1.5 ? 'hour' : 'hours'}` : `${Math.round(avgH / 24 * 10) / 10} ${isTl ? 'araw' : 'days'}`,
      openChats: concerns.filter((c) => c.chatStatus === 'Open').length,
      sent: concerns.map((c) => c.createdAt),
      done: reviewed.map((c) => c.reviewedAt).filter(Boolean),
    };
  }, [concerns, isTl]);

  // ---------- statistics ----------
  const [kind, setKind] = useState<PeriodKind>('month');
  const [ref, setRef] = useState<Date>(new Date());
  const [group, setGroup] = useState<GroupKind>('type');
  const [from, to] = useMemo(() => periodRange(kind, ref), [kind, ref]);
  // parent contact attempts (calls / texts / student call-outs)
  const [contactLogs, setContactLogs] = useState<ContactLogEntry[]>([]);
  useEffect(() => {
    let alive = true;
    void fetchContactLogsFromDb(2000).then((l) => { if (alive && l) setContactLogs(l); });
    return () => { alive = false; };
  }, []);
  const contactStats = useMemo(() => {
    const inP = contactLogs.filter((l) => { const d = (l.when || '').slice(0, 10); return d >= from && d <= to; });
    const byCase = new Map<string, ContactLogEntry[]>();
    inP.forEach((l) => byCase.set(l.caseCode, [...(byCase.get(l.caseCode) ?? []), l]));
    const sums = [...byCase.values()].map((ls) => summarizeContacts(ls));
    const reachedCases = sums.filter((s) => s.firstReachedAt);
    const s = summarizeContacts(inP);
    return {
      attempts: inP.length,
      parents: byCase.size,
      reachedPct: byCase.size ? Math.round((reachedCases.length / byCase.size) * 100) : null,
      avgTries: reachedCases.length ? Math.round((reachedCases.reduce((a, x) => a + x.triesBeforeReached, 0) / reachedCases.length) * 10) / 10 : null,
      noAnswer: s.noAnswer,
      reschedule: s.reschedule,
      wrongNumber: s.wrongNumber,
    };
  }, [contactLogs, from, to]);
  const stats = useMemo(() => offenseStats(cases, from, to, group), [cases, from, to, group]);
  const bars = useMemo(() => trend(cases, kind, from, to), [cases, kind, from, to]);
  const isCurrent = to >= today && from <= today;
  const periodLabel = useMemo(() => {
    const f = new Date(from + 'T00:00:00');
    if (kind === 'sy') return `${isTl ? 'School year' : 'School year'} ${schoolYearLabel(f)}`;
    if (kind === 'month') return new Intl.DateTimeFormat(isTl ? 'fil-PH' : 'en-US', { month: 'long', year: 'numeric' }).format(f);
    const t = new Date(to + 'T00:00:00');
    const fmt = new Intl.DateTimeFormat(isTl ? 'fil-PH' : 'en-US', { month: 'short', day: 'numeric' });
    return `${fmt.format(f)} – ${fmt.format(t)}`;
  }, [from, to, kind, isTl]);

  // ---------- recidivism ----------
  const rec = useMemo(() => recidivism(cases), [cases]);

  // ---------- monthly ----------
  const [month, setMonth] = useState(today.slice(0, 7));
  const report = useMemo(() => monthlyReport(cases, appointments, month, today, OVERDUE), [cases, appointments, month, today]);
  const monthName = useMemo(() => {
    const [y, m] = month.split('-').map(Number);
    return new Intl.DateTimeFormat(isTl ? 'fil-PH' : 'en-US', { month: 'long', year: 'numeric' }).format(new Date(y, m - 1, 1));
  }, [month, isTl]);

  // "At a glance" for school heads (same numbers on screen and on page 1 of the Monthly PDF)
  const extras = useMemo(
    () => buildMonthlyExtras(cases, appointments, followUps, concerns, month, today, OVERDUE),
    [cases, appointments, followUps, concerns, month, today, OVERDUE]
  );
  const glance = useMemo(() => buildGlance(extras), [extras]);

  // print log: "Printed" badges + a clear question before any reprint
  const curQuarterLabel = (() => {
    const y = new Date().getFullYear();
    const q = Math.floor(new Date().getMonth() / 3) + 1;
    return `${['Q1 (Jan - Mar)', 'Q2 (Apr - Jun)', 'Q3 (Jul - Sep)', 'Q4 (Oct - Dec)'][q - 1]} ${y}`;
  })();
  const monthlyKey = `monthly:${month}`;
  const quarterlyKey = `quarterly:${curQuarterLabel}`;
  const printed = usePrintInfo([monthlyKey, quarterlyKey]);
  const badge = (key: string) => {
    const t = printedBadgeText(printed(key), isTl);
    return t ? (
      <span data-printed-badge={key} title={isTl ? 'Na-print na. Puwedeng i-print ulit (magtatanong muna).' : 'Already printed. You can print again (it asks first).'} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[12px] font-semibold bg-[#E8F5E9] text-[#166534] dark:bg-[#14301C] dark:text-[#4ADE80]">
        ✓ {t}
      </span>
    ) : null;
  };

  const reportRows = (): string[][] => [
    ['Item', 'Value'],
    ['Month', monthName],
    ['New cases', String(report.newCases)],
    ...report.byLevel.map((r) => [`Level: ${r.label}`, `${r.count} (${r.pct}%)`]),
    ...report.byType.map((r) => [`Type: ${r.label}`, `${r.count} (${r.pct}%)`]),
    ['Parent conferences held', String(report.conferencesHeld)],
    ['Parents attended', String(report.attended)],
    ['Parents did not attend', String(report.didNotAttend)],
    ['Parent attendance rate', report.attendanceRate === null ? 'No conferences' : `${report.attendanceRate}%`],
    ...report.noShowReasons.map((r) => [`Did not attend reason: ${r.label}`, String(r.count)]),
    [`Overdue cases (open more than ${OVERDUE} days)`, String(report.overdue.length)],
    ...report.overdue.map((c) => [`Overdue: ${c.caseCode}`, `${c.studentName} · ${c.offenseTitleEn} · since ${c.incidentDate.slice(0, 10)}`]),
    ['Cases closed', String(report.closed)],
    ['Average days to close', report.avgDaysToClose === null ? 'No closed cases' : String(report.avgDaysToClose)],
  ];
  const downloadCsv = () => {
    const csv = reportRows()
      .map((r) => r.map((c) => `"${c.replace(/"/g, '""')}"`).join(','))
      .join('\r\n');
    const blob = new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `AICS-Guidance-Monthly-Report-${month}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    onTriggerToast(isTl ? ' Na-download ang monthly report (CSV). Mabubuksan ito sa Excel.' : ' Monthly report downloaded (CSV). It opens in Excel.');
  };
  // ---------- handover ----------
  const [hq, setHq] = useState('');
  const [hLimit, setHLimit] = useState(50);
  const [selected, setSelected] = useState<string | null>(null);
  const [notes, setNotes] = useState<HandoverNote[] | null>(null);
  const [noteCounts, setNoteCounts] = useState<Map<string, number>>(new Map());
  const [draft, setDraft] = useState('');
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    if (tab === 'handover') void fetchHandoverCounts().then(setNoteCounts);
  }, [tab]);
  // sorted once (open first, oldest first) with a lowercase search text; typing only filters
  const sortedCases = useMemo(
    () =>
      cases
        .map((c) => ({ c, text: `${c.caseCode} ${c.studentName} ${c.studentNumber}`.toLowerCase() }))
        .sort((a, b) => Number(a.c.status === 'Resolved') - Number(b.c.status === 'Resolved') || a.c.incidentDate.localeCompare(b.c.incidentDate)),
    [cases]
  );
  const caseList = useMemo(() => {
    const q = hq.trim().toLowerCase();
    return (q ? sortedCases.filter((x) => x.text.includes(q)) : sortedCases).map((x) => x.c);
  }, [sortedCases, hq]);
  useEffect(() => setHLimit(50), [hq]);
  const sel = useMemo(() => cases.find((c) => c.caseCode === selected) ?? null, [cases, selected]);
  const loadNotes = useCallback(async (code: string) => {
    setNotes(null);
    const n = await fetchHandoverNotes(code);
    setNotes(n ?? []);
    if (!n) onTriggerToast(isTl ? ' Hindi makuha ang mga tala. I-check ang internet.' : ' Could not load the notes. Check the internet.');
  }, [isTl, onTriggerToast]);
  useEffect(() => {
    if (selected) void loadNotes(selected);
  }, [selected, loadNotes]);
  const caseApts = useMemo(
    () => (sel ? appointments.filter((a) => a.caseId === sel.caseCode).sort((a, b) => (a.date || '').localeCompare(b.date || '')) : []),
    [sel, appointments]
  );
  useEffect(() => {
    if (sel) void loadPrints([`slip:${sel.caseCode}`]);
  }, [sel]);
  const caseTasks = useMemo(() => (sel ? followUps.filter((t) => t.caseId === sel.caseCode && !t.resolved) : []), [sel, followUps]);
  const saveNote = async () => {
    if (!sel) return;
    const text = draft.trim();
    if (text.length < 3) return;
    setSaving(true);
    const n = await addHandoverNote(sel.caseCode, text, staffEmail);
    setSaving(false);
    if (!n) {
      onTriggerToast(isTl ? ' Hindi na-save ang tala. I-check ang internet, tapos subukan ulit.' : ' Note not saved. Check the internet, then try again.');
      return;
    }
    setDraft('');
    setNotes((l) => [n, ...(l ?? [])]);
    setNoteCounts((m) => new Map(m).set(sel.caseCode, (m.get(sel.caseCode) ?? 0) + 1));
    soundFX.playSuccessCheck();
    onTriggerToast(isTl ? ' Na-save ang handover note. Makikita ito ng susunod na staff.' : ' Handover note saved. The next staff member will see it.');
  };
  const dateFmt = useMemo(() => new Intl.DateTimeFormat(isTl ? 'fil-PH' : 'en-US', { month: 'short', day: 'numeric', year: 'numeric' }), [isTl]);
  const dt = (s: string) => (s ? dateFmt.format(new Date(s.length === 10 ? s + 'T00:00:00' : s)) : '—');
  const daysOpen = (c: DisciplineCaseRecord) => Math.max(0, Math.round((new Date(today + 'T00:00:00').getTime() - new Date(c.incidentDate.slice(0, 10) + 'T00:00:00').getTime()) / 86400000));

  const tabs: [Tab, string, string][] = [
    ['overview', isTl ? 'Overview' : 'Overview', isTl ? 'Tumataas ba o bumababa ang mga kaso? Naaayos ba?' : 'Are cases going up or down? Are they being solved?'],
    ['stats', isTl ? 'Offense statistics' : 'Offense statistics', isTl ? 'Bilang at porsyento ayon sa uri, antas o grade' : 'Counts and percentages by type, level or grade'],
    ['repeat', isTl ? `Umulit · ${rec.repeaters}` : `Repeat offenders · ${rec.repeaters}`, isTl ? 'Umulit ng parehong offense pagkatapos ng sanction' : 'Repeated the same offense after a sanction'],
    ['monthly', isTl ? 'Monthly report' : 'Monthly report', isTl ? 'Automatic na buod bawat buwan' : 'Automatic summary for each month'],
    ['handover', isTl ? 'Buod at handover notes' : 'Case summary & handover', isTl ? 'Para maituloy ng ibang staff ang kaso' : 'So another staff member can continue a case'],
  ];

  return (
    <main className="p-4 lg:p-5 max-w-[1920px] w-full mx-auto space-y-5 flex-1">
      {/* CLEAN EXECUTIVE REPORTS HUB HEADER (NO ALL-CAPS EYEBROW) */}
      <div className="px-1 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="sr-only">
            {isTl ? 'Mga report' : 'Reports'}
          </h1>
          <p className="text-[15px] text-[#6E6E73] dark:text-[#A1A1A6]">
            {isTl
              ? 'Tingnan kung paano ang mga kaso, at mag-print ng report.'
              : 'See how cases are going, and print reports.'}
          </p>
        </div>

        <div className="seg-track flex-wrap" role="tablist">
          {tabs.map(([id, label, tip]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={tab === id}
              title={tip}
              data-report-tab={id}
              onClick={() => {
                soundFX.playToggleSwitch(true);
                setTab(id);
              }}
              className={`px-4 py-2 rounded-lg text-xs sm:text-[13px] font-semibold whitespace-nowrap transition-colors ${
                tab === id ? 'seg-on' : 'seg-off'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* ================= AT A GLANCE (for school heads: plain words, a status color, what needs attention) ================= */}
      {/* shown on Overview only, so the other tabs start with their own content */}
      {tab === 'overview' && (
      <section data-glance className={`${card} p-5 space-y-4`}>
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className={h2}>{isTl ? `Sa isang tingin · ${monthName}` : `At a glance · ${monthName}`}</h2>
          <p className={sub}>{isTl ? 'Palitan ang buwan sa tab na "Monthly report".' : 'Change the month in the "Monthly report" tab.'}</p>
        </div>
        <div className="grid grid-cols-1 xl:grid-cols-[1.6fr_1fr] gap-4">
          <ul className="divide-y divide-black/[0.06] dark:divide-white/[0.08] rounded-xl border border-black/[0.08] dark:border-white/[0.1]">
            {glance.rows.map((g) => {
              const tone = {
                good: ['bg-[#16A34A]', 'text-[#166534] dark:text-[#4ADE80]', isTl ? 'Maayos' : 'Good'],
                watch: ['bg-[#F59E0B]', 'text-[#92400E] dark:text-[#FBBF24]', isTl ? 'Bantayan' : 'Watch'],
                action: ['bg-[#DC2626]', 'text-[#B91C1C] dark:text-[#F87171]', isTl ? 'Kailangang aksyunan' : 'Needs action'],
                info: ['bg-[#93C5FD]', 'text-[#1E469B] dark:text-[#93C5FD]', isTl ? 'Para malaman' : 'For info'],
              }[g.tone];
              return (
                <li key={g.key} data-glance-row={g.key} className="grid grid-cols-[120px_1fr] gap-3 px-4 py-3 items-start">
                  <span className={`inline-flex items-center gap-2 text-[12px] font-bold ${tone[1]}`}>
                    <i className={`w-2.5 h-2.5 rounded-full shrink-0 ${tone[0]}`} aria-hidden />
                    {tone[2]}
                  </span>
                  <span className="min-w-0">
                    <span className="block text-[13px] font-bold text-[#1D1D1F] dark:text-white">{isTl ? g.topicTl : g.topicEn}</span>
                    <span className="block text-[14px] text-[#3A3A3C] dark:text-[#D1D1D6]">{isTl ? g.tl : g.en}</span>
                  </span>
                </li>
              );
            })}
          </ul>
          <div className={`rounded-xl p-4 border-l-4 ${glance.attentionEn.length ? 'border-[#DC2626] bg-[#FFF7F7] dark:bg-[#3A1D1D]' : 'border-[#16A34A] bg-[#F3FBF5] dark:bg-[#132A1A]'}`}>
            <p className="text-[13px] font-extrabold text-[#1D1D1F] dark:text-white mb-2">{isTl ? 'Kailangang tutukan' : 'What needs attention'}</p>
            {glance.attentionEn.length ? (
              <ol className="list-decimal pl-5 space-y-1.5 text-[14px] text-[#1D1D1F] dark:text-white">
                {(isTl ? glance.attentionTl : glance.attentionEn).map((a) => (
                  <li key={a}>{a}</li>
                ))}
              </ol>
            ) : (
              <p className="text-[14px] text-[#166534] dark:text-[#4ADE80]">{isTl ? 'Walang kailangang aksyunan ngayong buwan.' : 'Nothing needs action this month.'}</p>
            )}
            <p className={`${sub} mt-3`}>{isTl ? 'Ito rin ang page 1 ng Monthly Report (PDF).' : 'This is also page 1 of the Monthly Report (PDF).'}</p>
          </div>
        </div>
      </section>
      )}

      {/* ================= OVERVIEW ================= */}
      {tab === 'overview' && cur && (
        <>
          <div className={`${card} p-4 flex flex-wrap items-center justify-between gap-3`}>
            <div className="flex flex-wrap items-center gap-2">
              <div className="seg-track">
                {(['month', 'week'] as const).map((u) => (
                  <button key={u} type="button" data-unit={u} onClick={() => setUnit(u)} className={`${btn} ${unit === u ? 'seg-on' : 'seg-off'}`}>
                    {u === 'month' ? (isTl ? 'Bawat buwan (6 buwan)' : 'By month (6 months)') : isTl ? 'Bawat linggo (8 linggo)' : 'By week (8 weeks)'}
                  </button>
                ))}
              </div>
            </div>
            <Legend
              items={[
                { color: '#34C759', label: isTl ? '▲▼ berde = gumaganda' : '▲▼ green = getting better', shape: 'dot' },
                { color: '#FF3B30', label: isTl ? '▲▼ pula = lumalala' : '▲▼ red = getting worse', shape: 'dot' },
              ]}
            />
          </div>
          <div className="grid grid-cols-2 xl:grid-cols-5 gap-3" data-kpis>
            {(
              [
                ['new', isTl ? 'Bagong kaso' : 'New cases', cur.newCases, prev?.newCases ?? null, 'bad-up', ''],
                ['solved', isTl ? 'Naayos na kaso' : 'Cases solved', cur.solved, prev?.solved ?? null, 'good-up', ''],
                ['att', unit === 'week' ? (isTl ? 'Pagdalo ngayong linggo' : 'Attendance this week') : (isTl ? 'Pagdalo ngayong buwan' : 'Attendance this month'), cur.attendanceRate, prev?.attendanceRate ?? null, 'good-up', '%'],
                ['days', isTl ? 'Araw bago maisara' : 'Days to close', cur.avgDaysToClose, prev?.avgDaysToClose ?? null, 'good-down', ''],
              ] as [string, string, number | null, number | null, 'bad-up' | 'good-up' | 'good-down', string][]
            ).map(([id, title, v, pv, kindOf, suf]) => {
              const ch = changeOf(v, pv);
              const good = ch.dir === 'same' || ch.dir === 'none' ? null : (kindOf === 'bad-up' ? ch.dir === 'down' : kindOf === 'good-up' ? ch.dir === 'up' : ch.dir === 'down');
              return (
                <div key={id} className={`${card} p-4`} data-kpi={id}>
                  <p className={sub}>{title}</p>
                  <p className="text-3xl font-extrabold text-[#1D1D1F] dark:text-white mt-1">{v === null ? '—' : `${v}${suf}`}</p>
                  <p className={`text-xs font-extrabold mt-1 ${good === null ? 'text-[#6E6E73] dark:text-[#A1A1A6]' : good ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-700 dark:text-rose-400'}`} data-change={ch.dir}>
                    {arrowText(ch.dir, ch.diff, ch.pct, suf, unit, isTl)}
                  </p>
                  <div className="mt-2 -mx-1">
                    <Sparkline
                      ariaLabel={`${title}: ${isTl ? 'galaw sa mga nakaraang' : 'trend over the last'} ${series.length} ${unit === 'week' ? (isTl ? 'linggo' : 'weeks') : isTl ? 'buwan' : 'months'}`}
                      color={id === 'new' ? C_NEW : id === 'att' ? C_ATT : C_SOLVED}
                      values={series.map((p) => (id === 'new' ? p.newCases : id === 'solved' ? p.solved : id === 'att' ? p.attendanceRate : p.avgDaysToClose))}
                    />
                  </div>
                </div>
              );
            })}
            <div className={`${card} p-4 col-span-2 xl:col-span-1`} data-kpi="open">
              <p className={sub}>{isTl ? 'Bukas pa ngayon' : 'Still open now'}</p>
              <p className="text-3xl font-extrabold text-[#1D1D1F] dark:text-white mt-1">{openNow}</p>
              <p className={sub}>{isTl ? 'lahat ng kasong hindi pa tapos' : 'all cases not done yet'}</p>
            </div>
          </div>
          <p className="text-sm font-bold text-[#1D1D1F] dark:text-white" data-summary>
            {trendSentence(cur.newCases, prev?.newCases ?? null, cur.solved, unit, isTl)}
          </p>
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
            <TrendCard
              className="xl:col-span-2"
              isTl={isTl}
              title={isTl ? 'Galaw ng mga kaso' : 'Case trend'}
              subtitle={isTl ? 'Bawat bar = bagong kaso. Ang makinis na linya = average, para makita kung pataas o pababa.' : 'Each bar = new cases. The smooth line = the average, so you can see if it is going up or down.'}
              aDates={newDates}
              bDates={solvedDates}
              aName={isTl ? 'Bagong kaso' : 'New cases'}
              bName={isTl ? 'Naayos' : 'Solved'}
              aColor={C_NEW}
              bColor={C_SOLVED}
              words={{ aUp: isTl ? 'Tumaas ang bagong kaso' : 'New cases went UP', aDown: isTl ? 'Bumaba ang bagong kaso' : 'New cases went DOWN', aSame: isTl ? 'Pareho ang bagong kaso' : 'New cases stayed the same', b: isTl ? 'ang naayos sa parehong panahon' : 'solved in the same time' }}
            />
            <TrendCard
              className="xl:col-span-2"
              isTl={isTl}
              sampleSeed={21}
              title={isTl ? 'Mga concern ng estudyante (website + app)' : 'Student concerns (website + app)'}
              subtitle={isTl ? 'Ilan ang nagpapadala ng concern at gaano kabilis natin sinusuri. Bilang lang, walang pangalan.' : 'How many concerns students send and how fast we review them. Counts only, no names.'}
              aDates={repStats.sent}
              bDates={repStats.done}
              aName={isTl ? 'Naipadala' : 'Sent'}
              bName={isTl ? 'Nasuri' : 'Reviewed'}
              aColor={C_ATT}
              bColor={C_SOLVED}
              words={{ aUp: isTl ? 'Dumami ang concern' : 'Concerns went UP', aDown: isTl ? 'Kumonti ang concern' : 'Concerns went DOWN', aSame: isTl ? 'Pareho ang dami ng concern' : 'Concerns stayed the same', b: isTl ? 'ang nasuri sa parehong panahon' : 'reviewed in the same time' }}
            >
              <div className="grid grid-cols-2 xl:grid-cols-4 gap-3" data-report-stats>
                {([
                  [String(repStats.total), isTl ? 'naipadala lahat' : 'sent in total', isTl ? `${repStats.waiting} naghihintay ng review` : `${repStats.waiting} waiting for review`],
                  [repStats.acceptedPct === null ? '—' : `${repStats.acceptedPct}%`, isTl ? 'tinanggap' : 'accepted', isTl ? 'sa mga nasuri na' : 'of reports reviewed'],
                  [repStats.avgReview ?? '—', isTl ? 'bago masuri' : 'to review', isTl ? 'average' : 'on average'],
                  [String(repStats.openChats), isTl ? 'bukas na chat' : 'open chats', isTl ? 'kasama ang estudyante' : 'with students'],
                ] as const).map(([v, l, s]) => (
                  <div key={l} className="rounded-xl bg-black/[0.03] dark:bg-white/[0.05] p-3">
                    <p className="text-2xl font-extrabold text-[#1D1D1F] dark:text-white tabular-nums">{v}</p>
                    <p className="text-xs font-semibold text-[#1D1D1F] dark:text-white">{l}</p>
                    <p className={sub}>{s}</p>
                  </div>
                ))}
              </div>
            </TrendCard>
            <section className={`${card} p-5 space-y-2`}>
              <h2 className={h2}>{isTl ? 'Dumalo ba ang mga magulang?' : 'Did parents attend?'}</h2>
              <p className={sub}>{isTl ? 'Bilang ng dumalo at hindi dumalo sa conference.' : 'Conferences parents attended and did not attend.'}</p>
              <GroupedBars
                ariaLabel={isTl ? 'Dumalo at hindi dumalo' : 'Attended and did not attend'}
                labels={series.map((p) => p.label)}
                series={[
                  { name: isTl ? 'Dumalo' : 'Attended', color: C_ATT, values: series.map((p) => p.attended) },
                  { name: isTl ? 'Hindi dumalo' : 'Did not attend', color: C_MISS, values: series.map((p) => p.missed) },
                ]}
              />
              <Legend items={[{ color: C_ATT, label: isTl ? 'Dumalo' : 'Attended', shape: 'box' }, { color: C_MISS, label: isTl ? 'Hindi dumalo' : 'Did not attend', shape: 'box' }]} />
            </section>
            <section className={`${card} p-5 space-y-3 xl:col-span-2`} data-contact-stats>
              <h2 className={h2}>{isTl ? 'Pag-contact sa magulang' : 'Parent contact'}</h2>
              <p className={sub}>{isTl ? 'Mga tawag, text at student call-out sa panahong ito.' : 'Calls, texts and student call-outs in this period.'}</p>
              {contactStats.attempts === 0 ? (
                <p className="text-sm text-[#6E6E73] dark:text-[#A1A1A6]">{isTl ? 'Walang naitalang tawag o text sa panahong ito.' : 'No calls or texts recorded in this period.'}</p>
              ) : (
                <>
                  <div className="grid grid-cols-2 xl:grid-cols-4 gap-3">
                    {([
                      [String(contactStats.attempts), isTl ? 'tawag / text' : 'calls / texts', isTl ? `sa ${contactStats.parents} magulang` : `to ${contactStats.parents} parent${contactStats.parents === 1 ? '' : 's'}`],
                      [contactStats.reachedPct === null ? '—' : `${contactStats.reachedPct}%`, isTl ? 'naabot' : 'reached', isTl ? 'ng mga magulang na tinawagan' : 'of parents contacted'],
                      [contactStats.avgTries === null ? '—' : String(contactStats.avgTries), isTl ? 'tawag bago maabot' : 'tries before reached', isTl ? 'average' : 'on average'],
                      [String(contactStats.reschedule), isTl ? 'humiling ng ibang araw' : 'asked for a new date', isTl ? `${contactStats.noAnswer} walang sumagot` : `${contactStats.noAnswer} no answer`],
                    ] as const).map(([n, label, hint], i) => (
                      <div key={i} className="rounded-xl saas-card-subtle p-3">
                        <p className="text-2xl font-extrabold text-[#1D1D1F] dark:text-white tabular-nums">{n}</p>
                        <p className="text-[13px] font-semibold text-[#1D1D1F] dark:text-white">{label}</p>
                        <p className={sub}>{hint}</p>
                      </div>
                    ))}
                  </div>
                  {contactStats.wrongNumber > 0 && (
                    <p className="text-xs font-semibold text-rose-700 dark:text-rose-300">{isTl ? `${contactStats.wrongNumber} tawag na maling number. Ayusin ang number sa record ng estudyante.` : `${contactStats.wrongNumber} call(s) hit a wrong number. Fix the number in the student's record.`}</p>
                  )}
                </>
              )}
            </section>
            <section className={`${card} p-5 space-y-2`}>
              <h2 className={h2}>{isTl ? 'Porsyento ng dumalong magulang' : 'Parent attendance rate'}</h2>
              <p className={sub}>{isTl ? 'Walang tuldok kapag walang conference sa panahong iyon.' : 'No dot when there was no conference in that period.'}</p>
              <LineChart
                ariaLabel={isTl ? 'Porsyento ng dumalo' : 'Attendance rate'}
                labels={series.map((p) => p.label)}
                series={[{ name: isTl ? 'Dumalo' : 'Attendance', color: C_ATT, values: series.map((p) => p.attendanceRate), area: true }]}
                suffix="%"
                max={100}
              />
              {series.every((p) => p.attendanceRate === null) && (
                <p className="text-xs font-bold text-[#6E6E73] dark:text-[#A1A1A6]">{isTl ? 'Wala pang conference sa mga panahong ito.' : 'No conferences in these periods yet.'}</p>
              )}
              <Legend items={[{ color: C_ATT, label: isTl ? '% ng dumalo sa lahat ng conference' : '% attended of all conferences' }]} />
            </section>
            <section className={`${card} p-5 space-y-2`}>
              <h2 className={h2}>{isTl ? 'Gaano kabilis naisasara ang kaso' : 'How fast cases are closed'}</h2>
              <p className={sub}>{isTl ? `Average na araw mula insidente hanggang maisara. Mas mababa = mas mabilis. Target: ${OVERDUE} araw pababa.` : `Average days from incident to closed. Lower = faster. Target: ${OVERDUE} days or less.`}</p>
              <LineChart
                ariaLabel={isTl ? 'Araw bago maisara' : 'Days to close'}
                labels={series.map((p) => p.label)}
                series={[
                  { name: isTl ? 'Araw bago maisara' : 'Days to close', color: C_SOLVED, values: series.map((p) => p.avgDaysToClose) },
                  { name: isTl ? 'Target' : 'Target', color: '#8E8E93', values: series.map(() => OVERDUE), dashed: true },
                ]}
              />
              {series.every((p) => p.avgDaysToClose === null) && (
                <p className="text-xs font-bold text-[#6E6E73] dark:text-[#A1A1A6]" data-empty-note>
                  {isTl ? 'Wala pang naisarang kaso sa mga panahong ito, kaya target lang ang nakikita.' : 'No case was closed in these periods yet, so only the target line shows.'}
                </p>
              )}
              <Legend items={[{ color: C_SOLVED, label: isTl ? 'Average na araw' : 'Average days' }, { color: '#8E8E93', label: isTl ? `Target (${OVERDUE} araw)` : `Target (${OVERDUE} days)`, shape: 'dash' }]} />
            </section>
          </div>
        </>
      )}

      {/* ================= STATISTICS ================= */}
      {tab === 'stats' && (
        <>
          <div className={`${card} p-4 flex flex-wrap items-center justify-between gap-3`}>
            <div className="flex flex-wrap items-center gap-2">
              <div className="seg-track">
                {(['week', 'month', 'sy'] as PeriodKind[]).map((k) => (
                  <button
                    key={k}
                    type="button"
                    data-period={k}
                    onClick={() => {
                      setKind(k);
                      setRef(new Date());
                    }}
                    className={`${btn} ${kind === k ? 'seg-on' : 'seg-off'}`}
                  >
                    {k === 'week' ? (isTl ? 'Linggo' : 'Week') : k === 'month' ? (isTl ? 'Buwan' : 'Month') : 'School year'}
                  </button>
                ))}
              </div>
              <button type="button" aria-label={isTl ? 'Nakaraan' : 'Previous'} title={isTl ? 'Nakaraan' : 'Previous'} data-period-step="-1" onClick={() => setRef((r) => shiftRef(kind, r, -1))} className={`${btn} saas-card-subtle`}>
                ←
              </button>
              <span className="text-sm font-extrabold text-[#1D1D1F] dark:text-white min-w-[150px] text-center" data-period-label>
                {periodLabel}
              </span>
              <button type="button" aria-label={isTl ? 'Susunod' : 'Next'} title={isTl ? 'Susunod' : 'Next'} data-period-step="1" disabled={isCurrent} onClick={() => setRef((r) => shiftRef(kind, r, 1))} className={`${btn} saas-card-subtle disabled:opacity-40`}>
                →
              </button>
            </div>
            <div className="flex items-center gap-2">
              <span className={sub}>{isTl ? 'Ayon sa' : 'By'}</span>
              <div className="seg-track">
                {(['type', 'level', 'grade'] as GroupKind[]).map((g) => (
                  <button key={g} type="button" data-group={g} onClick={() => setGroup(g)} className={`${btn} ${group === g ? 'seg-on' : 'seg-off'}`}>
                    {g === 'type' ? (isTl ? 'Uri' : 'Type') : g === 'level' ? (isTl ? 'Antas' : 'Level') : 'Grade'}
                  </button>
                ))}
              </div>
            </div>
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-5 gap-4">
            <section className={`${card} p-5 lg:col-span-3 space-y-3`}>
              <div>
                <h2 className={h2} data-stats-total>
                  {isTl ? `${stats.total} offense` : `${stats.total} offense${stats.total === 1 ? '' : 's'}`} · {periodLabel}
                </h2>
                <p className={sub}>{isTl ? 'Bilang at porsyento ng kabuuan · pinakamarami sa itaas' : 'Count and share of the total · most first'}</p>
              </div>
              <Bars rows={stats.rows} isTl={isTl} empty={isTl ? 'Walang naitalang offense sa panahong ito.' : 'No offenses were recorded in this period.'} />
              <Legend items={[{ color: '#007AFF', label: isTl ? 'Haba ng bar = bilang · % = bahagi ng lahat ng offense' : 'Bar length = count · % = share of all offenses', shape: 'box' }]} />
            </section>
            <section className={`${card} p-5 lg:col-span-2 space-y-3`}>
              <div>
                <h2 className={h2}>{isTl ? 'Takbo ng mga kaso' : 'Cases over time'}</h2>
                <p className={sub}>{kind === 'sy' ? (isTl ? 'Bawat buwan' : 'Per month') : kind === 'month' ? (isTl ? 'Bawat linggo' : 'Per week') : isTl ? 'Bawat araw' : 'Per day'}</p>
                <Legend items={[{ color: '#007AFF', label: isTl ? 'Bagong kaso (ayon sa petsa ng insidente)' : 'New cases (by incident date)', shape: 'box' }]} />
              </div>
              <div className="h-[180px] flex items-end gap-1.5" data-trend>
                {bars.map((b, i) => {
                  const max = Math.max(1, ...bars.map((x) => x.count));
                  return (
                    <div key={i} className="flex-1 min-w-0 flex flex-col items-center justify-end gap-1 h-full" title={`${b.label}: ${b.count}`}>
                      <span className="text-[10px] font-mono font-bold text-[#007AFF] dark:text-[#409CFF]">{b.count}</span>
                      <div className="w-full rounded-t-md bg-[#007AFF] dark:bg-[#0A84FF]" style={{ height: `${(b.count / max) * 130}px`, minHeight: b.count ? 4 : 1, opacity: b.count ? 1 : 0.25 }} />
                      <span className="text-[10px] text-[#6E6E73] dark:text-[#A1A1A6] truncate w-full text-center">{b.label}</span>
                    </div>
                  );
                })}
              </div>
            </section>
          </div>
        </>
      )}

      {/* ================= RECIDIVISM ================= */}
      {tab === 'repeat' && (
        <section className={`${card} overflow-hidden`}>
          <div className="px-6 py-4 border-b border-[#E5E5EA] dark:border-[#38383A] flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className={h2}>{isTl ? 'Mga umulit ng parehong offense pagkatapos ng sanction' : 'Students who repeated the same offense after a sanction'}</h2>
              <p className={sub}>
                {isTl
                  ? 'Kasama lang kapag ang naunang kaso ay may sanction na ("May sanction" o "Tapos na").'
                  : 'Only counted when the earlier case already had a sanction ("Serving sanction" or "Done").'}
              </p>
            </div>
            <div className="text-right" data-recid-rate>
              <p className="text-2xl font-extrabold text-[#1D1D1F] dark:text-white">{rec.sanctionedStudents ? `${rec.rate}%` : '—'}</p>
              <p className={sub}>
                {rec.sanctionedStudents
                  ? isTl
                    ? `${rec.repeaters} sa ${rec.sanctionedStudents} estudyanteng na-sanction`
                    : `${rec.repeaters} of ${rec.sanctionedStudents} sanctioned students`
                  : isTl
                  ? 'Wala pang na-sanction'
                  : 'Nobody sanctioned yet'}
              </p>
            </div>
          </div>
          <div className="p-4 space-y-2 bg-[#F5F5F7] dark:bg-[#1C1C1E]">
            {rec.rows.length === 0 && (
              <p className="py-8 text-center text-sm font-bold text-emerald-700 dark:text-emerald-400">
                 {isTl ? 'Walang umulit ng parehong offense pagkatapos ng sanction.' : 'No one repeated the same offense after a sanction.'}
              </p>
            )}
            {rec.rows.slice(0, 100).map((r) => (
              <div key={r.studentNumber + r.offense} data-repeat-row={r.studentNumber} className="rounded-xl bg-white dark:bg-[#1C1C1E] border border-[#E5E5EA] dark:border-[#38383A] px-4 py-3 flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-extrabold text-[#1D1D1F] dark:text-white">
                    {r.studentName} <span className={sub}>· {r.gradeSection}</span>
                  </p>
                  <p className={sub}>
                    {isTl ? r.offenseTl || r.offense : r.offense} · {isTl ? `${r.times}x lahat` : `${r.times} times in total`} · {isTl ? 'huli' : 'last'} {dt(r.lastDate)}
                  </p>
                </div>
                <div className="flex gap-2">
                  {[r.firstCase, r.lastCase].map((code, i) =>
                    onOpenCase ? (
                      <button key={code} type="button" onClick={() => onOpenCase(code)} className={`${btn} saas-card-subtle`} title={i === 0 ? (isTl ? 'Ang kasong may sanction' : 'The case with the sanction') : isTl ? 'Ang pag-ulit' : 'The repeat'}>
                        {i === 0 ? (isTl ? 'Unang kaso' : 'First') : isTl ? 'Inulit' : 'Repeat'}: {code}
                      </button>
                    ) : null
                  )}
                </div>
              </div>
            ))}
            {rec.rows.length > 100 && <p className={sub}>{isTl ? `+${rec.rows.length - 100} pa` : `+${rec.rows.length - 100} more`}</p>}
          </div>
        </section>
      )}

      {/* ================= MONTHLY REPORT ================= */}
      {tab === 'monthly' && (
        <>
          <div className={`${card} p-4 flex flex-wrap items-center justify-between gap-3`}>
            <label className="flex items-center gap-2">
              <span className="text-xs font-extrabold text-[#1D1D1F] dark:text-white">{isTl ? 'Buwan' : 'Month'}</span>
              <input
                type="month"
                data-month
                value={month}
                max={today.slice(0, 7)}
                onChange={(e) => e.target.value && setMonth(e.target.value)}
                className="px-3 py-2 rounded-xl border border-[#E5E5EA] dark:border-[#38383A] bg-white dark:bg-[#1C1C1E] text-sm text-[#1D1D1F] dark:text-white"
              />
            </label>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                data-action="print-executive-pdf"
                onClick={async () => {
                  const ok = await confirmPrint(confirm, {
                    docKey: monthlyKey,
                    titleEn: `Monthly Report (${monthName})`,
                    titleTl: `Buwanang Ulat (${monthName})`,
                    tl: isTl,
                    rows: [
                      { label: isTl ? 'Bagong kaso' : 'New cases', after: String(report.newCases) },
                      { label: isTl ? 'Dumalong magulang' : 'Parent attendance', after: report.attendanceRate !== null ? `${report.attendanceRate}%` : '—' },
                    ],
                  });
                  if (!ok) return;
                  setNextPrintNote(reprintNote(printed(monthlyKey)));

                  soundFX.playStepUnlock();
                  printMonthlyExecutivePdf({
                    monthName,
                    newCases: report.newCases,
                    attended: report.attended,
                    conferencesHeld: report.conferencesHeld,
                    attendanceRate: report.attendanceRate,
                    overdueCount: report.overdue.length,
                    avgDaysToClose: report.avgDaysToClose,
                    byLevel: report.byLevel,
                    noShowReasons: report.noShowReasons,
                    staffName: config.signatories?.guidanceAssociate,
                    byType: report.byType,
                    didNotAttend: report.didNotAttend,
                    closed: extras.closedThisMonth,
                    closedWithin14: extras.closedWithin14,
                    glance: {
                      rows: glance.rows.map((g) => ({ tone: g.tone, topic: isTl ? g.topicTl : g.topicEn, text: isTl ? g.tl : g.en })),
                      attention: isTl ? glance.attentionTl : glance.attentionEn,
                    },
                    repeatRows: extras.repeatRows.map((r) => ({ student: r.studentName, grade: r.gradeSection, offense: isTl ? r.offenseTl || r.offense : r.offense, times: r.times, last: r.lastDate })),
                    followUp: extras.followUp,
                    concerns: extras.concerns,
                    overdueRows: report.overdue.map((c) => ({
                      code: c.caseCode,
                      student: c.studentName,
                      offense: c.offenseTitleEn,
                      since: c.incidentDate.slice(0, 10),
                      days: Math.max(0, Math.floor((Date.now() - new Date(c.incidentDate.slice(0, 10) + 'T00:00:00').getTime()) / 86400000)),
                    })),
                  });
                  void recordPrint(monthlyKey, 'monthly', `Monthly Report ${monthName}`);
                }}
                className={`${btn} px-4 py-2 bg-[#007AFF] hover:bg-[#0062CC] text-white active:scale-[0.97] transition-all inline-flex items-center gap-1.5 shadow-sm`}
              >
                <Download className="w-3.5 h-3.5" />
                {isTl ? 'Download Monthly PDF' : 'Download Monthly PDF'}
              </button>
              <button
                type="button"
                onClick={() => {
                  window.print();
                  void recordPrint(monthlyKey, 'monthly', `Monthly Report ${monthName}`);
                }}
                className={`${btn} px-3.5 py-2 border border-slate-300 dark:border-white/15 bg-white dark:bg-[#0F1B2E] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-white/10 active:scale-[0.97] transition-all inline-flex items-center gap-1.5 shadow-sm`}
              >
                <Printer className="w-3.5 h-3.5" />
                <span>{isTl ? 'I-print' : 'Print'}</span>
              </button>
              {badge(monthlyKey)}
              <button
                type="button"
                data-action="print-deped-compliance"
                onClick={async () => {
                  const curYear = new Date().getFullYear();
                  const curMonth = new Date().getMonth(); // 0-11
                  const qNum = Math.floor(curMonth / 3) + 1;
                  const quarterNames = ['Q1 (Jan - Mar)', 'Q2 (Apr - Jun)', 'Q3 (Jul - Sep)', 'Q4 (Oct - Dec)'];
                  const qLabel = `${quarterNames[qNum - 1]} ${curYear}`;
                  // PH school year starts in June: Jan–May belongs to the year that started last June
                  const syStart = curMonth >= 5 ? curYear : curYear - 1;
                  const sYear = `S.Y. ${syStart} - ${syStart + 1}`;
                  // only this quarter, and never the cases withdrawn as filed in error
                  const qStart = new Date(curYear, (qNum - 1) * 3, 1);
                  const qEnd = new Date(curYear, qNum * 3, 1);
                  const qCases = cases.filter((c) => {
                    const d = new Date(`${c.incidentDate}T00:00:00`);
                    return d >= qStart && d < qEnd && !/^withdrawn/i.test(c.decision ?? '');
                  });

                  const ok = await confirmPrint(confirm, {
                    docKey: `quarterly:${qLabel}`,
                    titleEn: `Quarterly Report (${qLabel})`,
                    titleTl: `Quarterly Report (${qLabel})`,
                    tl: isTl,
                    rows: [
                      { label: 'School Year', after: sYear },
                      { label: isTl ? 'Mga kaso ngayong quarter' : 'Cases this quarter', after: String(qCases.length) },
                    ],
                  });
                  if (!ok) return;
                  setNextPrintNote(reprintNote(printed(`quarterly:${qLabel}`)));

                  soundFX.playStepUnlock();

                  // Filter child protection relevant cases
                  const cpCases = qCases.map((c) => ({
                    code: c.caseCode,
                    date: c.incidentDate,
                    studentName: c.studentName,
                    gradeSection: c.gradeSection,
                    offenseTitle: c.offenseTitleEn,
                    level: c.severity,
                    status: c.status,
                  }));

                  const bullying = qCases.filter((c) => /bullying|harass|away|fight/i.test(c.offenseTitleEn)).length;
                  const substance = qCases.filter((c) => /vape|smoking|sigarilyo|alcohol|substance/i.test(c.offenseTitleEn)).length;
                  const discrimination = qCases.filter((c) => /discrimination|gender|slur/i.test(c.offenseTitleEn)).length;
                  const resolved = qCases.filter((c) => c.status === 'Resolved' || !!c.closedAt).length;

                  printDepEdCompliancePdf({
                    quarter: qLabel,
                    schoolYear: sYear,
                    cases: cpCases,
                    childProtectionMetrics: {
                      totalIncidents: qCases.length,
                      bullyingCases: bullying,
                      substanceCases: substance,
                      discriminationCases: discrimination,
                      // real numbers only: 0 stays 0
                      interventionsProvided: resolved,
                      whistleblowerReportsReceived: qCases.filter((c) => /student (report|concern)|confidential/i.test(c.reportedBy ?? '')).length,
                    },
                    guidanceStaffName: config.signatories?.guidanceAssociate || '________________________',
                    counselorName: config.signatories?.guidanceCounselor || 'Registered Guidance Counselor (RGC)',
                    principalName: config.signatories?.principal || 'School Principal',
                  });
                  void recordPrint(`quarterly:${qLabel}`, 'quarterly', `Quarterly Report ${qLabel}`);
                }}
                className={`${btn} px-4 py-2 border border-emerald-600 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 active:scale-[0.97] transition-all inline-flex items-center gap-1.5 shadow-sm`}
                title={isTl ? 'Buod ng mga kaso ngayong quarter' : 'Summary of this quarter\'s cases'}
              >
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                <span>{isTl ? 'Download Quarterly PDF' : 'Download Quarterly PDF'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  window.print();
                  void recordPrint(quarterlyKey, 'quarterly', `Quarterly Report ${quarterlyKey}`);
                }}
                className={`${btn} px-3.5 py-2 border border-emerald-600/40 bg-white dark:bg-[#0F1B2E] text-emerald-800 dark:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-950/30 active:scale-[0.97] transition-all inline-flex items-center gap-1.5 shadow-sm`}
              >
                <Printer className="w-3.5 h-3.5" />
                <span>{isTl ? 'I-print' : 'Print'}</span>
              </button>
              {badge(quarterlyKey)}
              <button
                type="button"
                data-action="csv-report"
                onClick={async () => {
                  const ok = await confirm({
                    title: isTl ? 'I-download bilang CSV / Excel?' : 'Download as CSV / Excel?',
                    description: isTl ? 'I-eexport ang file bilang spreadsheet (.csv) para sa offline analysis.' : 'Export data to a spreadsheet file (.csv) for offline analysis.',
                    rows: [{ label: isTl ? 'Buwan' : 'Month', after: monthName }],
                    confirmLabel: isTl ? 'I-export ang CSV' : 'Export CSV',
                    tone: 'primary',
                  });
                  if (!ok) return;
                  downloadCsv();
                }}
                className={`${btn} px-4 py-2 saas-card-subtle active:scale-[0.97] inline-flex items-center gap-1.5`}
              >
                <FileText className="w-3.5 h-3.5" />
                {isTl ? 'Excel / CSV' : 'Excel / CSV'}
              </button>
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4" data-monthly>
            {[
              [isTl ? 'Bagong kaso' : 'New cases', String(report.newCases), isTl ? `naitala ngayong ${monthName}` : `reported in ${monthName}`],
              [
                isTl ? 'Dumalo ang magulang' : 'Parent attendance',
                report.attendanceRate === null ? '—' : `${report.attendanceRate}%`,
                report.attendanceRate === null ? (isTl ? 'walang conference' : 'no conferences') : isTl ? `${report.attended} sa ${report.conferencesHeld} conference` : `${report.attended} of ${report.conferencesHeld} conferences`,
              ],
              [isTl ? 'Overdue na kaso' : 'Overdue cases', String(report.overdue.length), isTl ? `bukas pa nang higit ${OVERDUE} araw` : `open more than ${OVERDUE} days`],
              [
                isTl ? 'Araw bago maisara' : 'Days to close',
                report.avgDaysToClose === null ? '—' : String(report.avgDaysToClose),
                report.avgDaysToClose === null
                  ? isTl ? 'walang naisarang kaso' : 'no case closed'
                  : report.closed === 1
                  ? isTl ? '1 kasong naisara' : '1 case closed'
                  : isTl ? `average ng ${report.closed} naisara (${report.fastestDays}–${report.slowestDays} araw)` : `average of ${report.closed} closed (${report.fastestDays}–${report.slowestDays} days)`,
              ],
            ].map(([t, v, s]) => (
              <div key={t} className={`${card} p-5`}>
                <p className={sub}>{t}</p>
                <p className="text-3xl font-extrabold text-[#1D1D1F] dark:text-white mt-1">{v}</p>
                <p className={sub}>{s}</p>
              </div>
            ))}
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <section className={`${card} p-5 space-y-3`}>
              <h2 className={h2}>{isTl ? 'Offense ayon sa antas' : 'Offenses by level'}</h2>
              <Bars rows={report.byLevel} isTl={isTl} empty={isTl ? 'Walang offense ngayong buwan.' : 'No offenses this month.'} />
            </section>
            <section className={`${card} p-5 space-y-3`}>
              <h2 className={h2}>{isTl ? 'Dahilan ng hindi pagdalo' : 'Reasons parents did not attend'}</h2>
              <Bars rows={report.noShowReasons} isTl={isTl} empty={isTl ? 'Walang hindi dumalo ngayong buwan.' : 'No missed conferences this month.'} />
            </section>
            <section className={`${card} p-5 space-y-3`}>
              <h2 className={h2}>{isTl ? `Overdue (higit ${OVERDUE} araw)` : `Overdue (over ${OVERDUE} days)`}</h2>
              {report.overdue.length === 0 ? (
                <p className="text-sm font-bold text-emerald-700 dark:text-emerald-400"> {isTl ? 'Walang overdue.' : 'Nothing overdue.'}</p>
              ) : (
                <div className="space-y-1.5 max-h-[260px] overflow-y-auto">
                  {report.overdue.slice(0, 50).map((c) => (
                    <button key={c.caseCode} type="button" onClick={() => onOpenCase?.(c.caseCode)} className="w-full text-left rounded-lg px-3 py-2 saas-card-subtle hover:border-[#007AFF]">
                      <span className="block text-xs font-extrabold text-[#1D1D1F] dark:text-white">
                        {c.caseCode} · {c.studentName}
                      </span>
                      <span className={sub}>{isTl ? `${daysOpen(c)} araw nang bukas` : `open ${daysOpen(c)} days`}</span>
                    </button>
                  ))}
                  {report.overdue.length > 50 && <p className={sub}>+{report.overdue.length - 50}</p>}
                </div>
              )}
            </section>
          </div>
        </>
      )}

      {/* ================= HANDOVER ================= */}
      {tab === 'handover' && (
        <div className="grid grid-cols-1 lg:grid-cols-[minmax(300px,380px)_1fr] gap-4 items-start">
          <section className={`${card} overflow-hidden`}>
            <div className="p-3 border-b border-[#E5E5EA] dark:border-[#38383A]">
              <input
                data-handover-search
                value={hq}
                onChange={(e) => setHq(e.target.value.slice(0, 60))}
                placeholder={isTl ? 'Hanapin ang kaso o estudyante' : 'Find a case or student'}
                className="w-full px-3 py-2 rounded-xl border border-[#E5E5EA] dark:border-[#38383A] bg-white dark:bg-[#1C1C1E] text-sm text-[#1D1D1F] dark:text-white"
              />
            </div>
            <div className="max-h-[calc(100vh-260px)] min-h-[260px] overflow-y-auto p-2 space-y-1.5 bg-[#F5F5F7] dark:bg-[#1C1C1E]">
              {caseList.length === 0 && <p className={`${sub} p-6 text-center`}>{isTl ? 'Walang tugmang kaso.' : 'No matching case.'}</p>}
              {caseList.slice(0, hLimit).map((c) => (
                <button
                  key={c.caseCode}
                  type="button"
                  data-handover-case={c.caseCode}
                  onClick={() => setSelected(c.caseCode)}
                  className={`w-full text-left rounded-xl px-3 py-2.5 border ${selected === c.caseCode ? 'bg-white dark:bg-[#2C2C2E] border-[#007AFF] dark:border-[#0A84FF]' : 'bg-white dark:bg-[#1C1C1E] border-[#E5E5EA] dark:border-[#38383A]'}`}
                >
                  <span className="flex items-center justify-between gap-2">
                    <span className="text-sm font-extrabold text-[#1D1D1F] dark:text-white truncate">{c.studentName}</span>
                    {(noteCounts.get(c.caseCode) ?? 0) > 0 && (
                      <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-sky-100 text-sky-800 dark:bg-sky-900/40 dark:text-sky-200 whitespace-nowrap" title={isTl ? 'Bilang ng handover note' : 'Number of handover notes'}>
                         {noteCounts.get(c.caseCode)}
                      </span>
                    )}
                  </span>
                  <span className={sub}>
                    {c.caseCode} · {caseBoardWord(c, isTl)}
                  </span>
                </button>
              ))}
              {caseList.length > hLimit && (
                <button type="button" onClick={() => setHLimit((n) => n + 50)} className={`${btn} w-full saas-card-subtle`}>
                  {isTl ? `Ipakita pa (${caseList.length - hLimit} pa)` : `Show more (${caseList.length - hLimit} more)`}
                </button>
              )}
            </div>
          </section>
          <section className={`${card} overflow-hidden`}>
            {!sel ? (
              <div className="p-10 text-center">
                <p className="text-sm font-extrabold text-[#1D1D1F] dark:text-white">{isTl ? 'Pumili ng kaso sa kaliwa.' : 'Pick a case on the left.'}</p>
                <p className={sub}>{isTl ? 'Makikita rito ang buod at ang mga tala para maituloy ito ng ibang staff.' : 'You will see its summary and notes so another staff member can continue it.'}</p>
              </div>
            ) : (
              <div data-handover-summary={sel.caseCode}>
                <div className="px-6 py-4 border-b border-[#E5E5EA] dark:border-[#38383A] flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h2 className={h2}>
                      {sel.studentName} <span className={sub}>· {sel.gradeSection}</span>
                    </h2>
                    <p className={sub}>
                      {sel.caseCode} · {isTl ? sel.offenseTitleTl || sel.offenseTitleEn : sel.offenseTitleEn}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={async () => {
                        const ok = await confirmPrint(confirm, {
                          docKey: `slip:${sel.caseCode}`,
                          titleEn: `Incident Slip (${sel.caseCode})`,
                          titleTl: `Incident Slip (${sel.caseCode})`,
                          tl: isTl,
                          rows: [{ label: isTl ? 'Estudyante' : 'Student', after: sel.studentName }],
                        });
                        if (!ok) return;
                        setNextPrintNote(reprintNote(printed(`slip:${sel.caseCode}`)));

                        soundFX.playStepUnlock();
                        printIncidentSlip({
                          caseCode: sel.caseCode,
                          incidentDate: dt(sel.incidentDate),
                          studentName: sel.studentName,
                          studentNumber: sel.studentNumber,
                          gradeSection: sel.gradeSection,
                          offenseType: levelOf(sel.severity),
                          offenseCommitted: isTl ? sel.offenseTitleTl || sel.offenseTitleEn : sel.offenseTitleEn,
                          details: sel.notes || sel.explanation || 'Incident details documented in system repository.',
                          penaltyAction: sel.sanction || (sel.status === 'Resolved' ? 'Resolved / Completed' : 'Under Guidance Evaluation'),
                          guidanceStaffName: 'Guidance Staff',
                        });
                        void recordPrint(`slip:${sel.caseCode}`, 'slip', `Incident Slip ${sel.caseCode}`);
                      }}
                      className={`${btn} bg-[#007AFF] hover:bg-[#0062CC] text-white active:scale-[0.97] transition-all inline-flex items-center gap-1.5 shadow-sm`}
                    >
                      <Download className="w-3.5 h-3.5" />
                      {isTl ? 'Download Incident Slip PDF' : 'Download Incident Slip PDF'}
                    </button>
                    <button
                      type="button"
                      onClick={() => window.print()}
                      className={`${btn} px-3 py-1.5 border border-slate-300 dark:border-white/15 bg-white dark:bg-[#0F1B2E] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-white/10 active:scale-[0.97] transition-all inline-flex items-center gap-1.5`}
                    >
                      <Printer className="w-3.5 h-3.5" />
                      <span>{isTl ? 'I-print' : 'Print'}</span>
                    </button>
                    {badge(`slip:${sel.caseCode}`)}
                    {onOpenCase && (
                      <button type="button" onClick={() => onOpenCase(sel.caseCode)} className={`${btn} saas-card-subtle active:scale-[0.97]`}>
                        {isTl ? 'Buksan sa Mga Kaso' : 'Open in Cases'}
                      </button>
                    )}
                  </div>
                </div>
                <dl className="px-6 py-4 grid grid-cols-2 md:grid-cols-3 gap-x-6 gap-y-3 text-sm">
                  {[
                    [isTl ? 'Status' : 'Status', `${caseBoardWord(sel, isTl)}${sel.status === 'Resolved' && sel.closedAt ? ` · ${dt(sel.closedAt)}` : ''}`],
                    [isTl ? 'Antas' : 'Level', levelOf(sel.severity)],
                    [isTl ? 'Petsa ng insidente' : 'Incident date', `${dt(sel.incidentDate)}${sel.status !== 'Resolved' ? ` · ${isTl ? `${daysOpen(sel)} araw` : `${daysOpen(sel)} days`}` : ''}`],
                    [isTl ? 'Complainant (Nag-ulat)' : 'Complainant', sel.reportedBy || '—'],
                    [
                      isTl ? 'Mga conference' : 'Conferences',
                      caseApts.length === 0
                        ? isTl ? 'Wala pa' : 'None yet'
                        : `${caseApts.length} · ${isTl ? 'huli' : 'last'}: ${attendanceWord(caseApts[caseApts.length - 1].status, isTl)} (${dt(caseApts[caseApts.length - 1].date || '')})`,
                    ],
                    [isTl ? 'Bukas na follow-up' : 'Open follow-ups', caseTasks.length ? String(caseTasks.length) : isTl ? 'Wala' : 'None'],
                  ].map(([k, v]) => (
                    <div key={k}>
                      <dt className="text-[11px] font-extrabold uppercase tracking-wide text-[#6E6E73] dark:text-[#A1A1A6]">{k}</dt>
                      <dd className="text-[#1D1D1F] dark:text-white break-words">{v}</dd>
                    </div>
                  ))}
                </dl>
                <div className="px-6 py-4 border-t border-[#E5E5EA] dark:border-[#38383A] space-y-3">
                  <h3 className="text-sm font-extrabold text-[#1D1D1F] dark:text-white">{isTl ? 'Handover notes' : 'Handover notes'}</h3>
                  <div className="space-y-2">
                    <textarea
                      data-handover-note
                      value={draft}
                      onChange={(e) => setDraft(e.target.value.slice(0, 1000))}
                      rows={3}
                      placeholder={isTl ? 'hal. Tinawagan ang nanay, babalik siya sa Biyernes. Hintayin ang sagot ng tatay.' : 'e.g. Called the mother, she will come on Friday. The father will reply soon.'}
                      className="w-full px-3 py-2 rounded-xl border border-[#E5E5EA] dark:border-[#38383A] bg-white dark:bg-[#1C1C1E] text-sm text-[#1D1D1F] dark:text-white leading-relaxed"
                    />
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className={sub}>{isTl ? 'Para sa susunod na staff · hindi counseling notes · hindi na mae-edit kapag na-save' : 'For the next staff member · not counseling notes · cannot be edited once saved'}</p>
                      <button type="button" data-action="save-note" disabled={draft.trim().length < 3 || saving} onClick={() => void saveNote()} className={`${btn} px-4 py-2 bg-[#007AFF] text-white disabled:opacity-50`}>
                        {saving ? (isTl ? 'Sine-save…' : 'Saving…') : isTl ? 'I-save ang tala' : 'Save note'}
                      </button>
                    </div>
                  </div>
                  <div className="space-y-2" data-handover-notes>
                    {notes === null && <p className={sub}>{isTl ? 'Kinukuha…' : 'Loading…'}</p>}
                    {notes?.length === 0 && <p className={sub}>{isTl ? 'Wala pang tala para sa kasong ito.' : 'No notes for this case yet.'}</p>}
                    {notes?.map((n) => (
                      <div key={n.id} className="rounded-xl saas-card-subtle px-3 py-2">
                        <p className="text-sm text-[#1D1D1F] dark:text-white whitespace-pre-wrap break-words">{n.note}</p>
                        <p className="text-[11px] text-[#6E6E73] dark:text-[#A1A1A6] mt-1">
                          {dt(n.at)} · {n.author || 'Guidance Office'}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </section>
        </div>
      )}
    </main>
  );
};

export default ReportsHub;
