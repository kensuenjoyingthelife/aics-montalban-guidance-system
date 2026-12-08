import React, { useMemo, useState } from 'react';
import {
  BarChart3,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Download,
  ExternalLink,
  Mail,
  Search,
  ShieldCheck,
  TrendingUp,
  User,
  Users,
} from 'lucide-react';
import {
  ALL_SURVEY_QUESTIONS,
  interpretLikertMean,
  LIKERT_SCALE_OPTIONS,
  LikertValue,
  SURVEY_FORM_TITLE,
  SURVEY_SECTIONS,
} from '../../data/studentQuestionnaireData';
import type { SurveyResponseRow } from '../../services/monitoringService';

type SubTab = 'summary' | 'question' | 'individual';

const fmtDateTime = (iso: string) =>
  new Date(iso).toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    timeZone: 'Asia/Manila',
  });

const manilaToday = () =>
  new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Manila' });

const toneBadgeCls: Record<'emerald' | 'sky' | 'amber' | 'rose', string> = {
  emerald: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  sky: 'bg-sky-50 text-sky-700 border-sky-200',
  amber: 'bg-amber-50 text-amber-700 border-amber-200',
  rose: 'bg-rose-50 text-rose-700 border-rose-200',
};

export const SurveyResponsesPanel: React.FC<{ rows: SurveyResponseRow[] }> = ({ rows }) => {
  const [subTab, setSubTab] = useState<SubTab>('summary');
  const [selectedQuestionIdx, setSelectedQuestionIdx] = useState(0);
  const [search, setSearch] = useState('');
  const [individualIdx, setIndividualIdx] = useState(0);

  const total = rows.length;

  const stats = useMemo(() => {
    const todayStr = manilaToday();
    let consentYes = 0;
    let consentNo = 0;
    let todayCount = 0;

    const perQuestion: Record<
      string,
      { counts: Record<LikertValue, number>; totalAnswered: number; sum: number; mean: number }
    > = {};

    for (const q of ALL_SURVEY_QUESTIONS) {
      perQuestion[q.id] = {
        counts: { 4: 0, 3: 0, 2: 0, 1: 0 },
        totalAnswered: 0,
        sum: 0,
        mean: 0,
      };
    }

    for (const r of rows) {
      if (r.consent) consentYes += 1;
      else consentNo += 1;

      const rowDate = new Date(r.created_at).toLocaleDateString('en-CA', { timeZone: 'Asia/Manila' });
      if (rowDate === todayStr) todayCount += 1;

      for (const q of ALL_SURVEY_QUESTIONS) {
        const v = Number(r.answers?.[q.id]) as LikertValue;
        if (v === 4 || v === 3 || v === 2 || v === 1) {
          perQuestion[q.id].counts[v] += 1;
          perQuestion[q.id].totalAnswered += 1;
          perQuestion[q.id].sum += v;
        }
      }
    }

    let grandSum = 0;
    let grandCount = 0;
    for (const q of ALL_SURVEY_QUESTIONS) {
      const pq = perQuestion[q.id];
      pq.mean = pq.totalAnswered > 0 ? pq.sum / pq.totalAnswered : 0;
      grandSum += pq.sum;
      grandCount += pq.totalAnswered;
    }

    const grandMean = grandCount > 0 ? grandSum / grandCount : 0;

    const sectionMeans = SURVEY_SECTIONS.map((sec) => {
      let sSum = 0;
      let sCount = 0;
      for (const item of sec.items) {
        sSum += perQuestion[item.id].sum;
        sCount += perQuestion[item.id].totalAnswered;
      }
      const mean = sCount > 0 ? sSum / sCount : 0;
      return {
        id: sec.id,
        title: sec.title,
        partBadge: sec.partBadge,
        mean,
        interpretation: interpretLikertMean(mean),
      };
    });

    return {
      consentYes,
      consentNo,
      todayCount,
      grandMean,
      grandInterpretation: interpretLikertMean(grandMean),
      perQuestion,
      sectionMeans,
    };
  }, [rows]);

  const filteredIndividuals = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter(
      (r) =>
        r.respondent_name.toLowerCase().includes(q) ||
        r.respondent_email.toLowerCase().includes(q) ||
        (r.student_number || '').toLowerCase().includes(q)
    );
  }, [rows, search]);

  const safeIndIdx = Math.min(individualIdx, Math.max(0, filteredIndividuals.length - 1));
  const currentRespondent = filteredIndividuals[safeIndIdx] ?? null;
  const activeQuestion = ALL_SURVEY_QUESTIONS[selectedQuestionIdx] ?? ALL_SURVEY_QUESTIONS[0];

  const handleExportCsv = () => {
    const headers = [
      'Submitted At (PH)',
      'Consent (RA 10173)',
      'Name (Surname, First Name)',
      'Email',
      'Student Number',
      'Overall Mean',
      ...ALL_SURVEY_QUESTIONS.flatMap((q) => [`Q${q.globalIndex}: ${q.en}`, `Q${q.globalIndex} Feedback (if rated 1 or 2)`]),
    ];

    const escCsv = (val: unknown) => {
      const s = String(val ?? '');
      return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };

    const csvLines = [
      headers.map(escCsv).join(','),
      ...rows.map((r) =>
        [
          fmtDateTime(r.created_at),
          r.consent ? 'Yes' : 'No',
          r.respondent_name,
          r.respondent_email,
          r.student_number || '',
          Number(r.overall_mean || 0).toFixed(2),
          ...ALL_SURVEY_QUESTIONS.flatMap((q) => [r.answers?.[q.id] ?? '', r.reasons?.[q.id] ?? '']),
        ]
          .map(escCsv)
          .join(',')
      ),
    ];

    const blob = new Blob(['\uFEFF' + csvLines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `AICS_Research_Questionnaire_Responses_${manilaToday()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  /* SVG Donut helper for Consent Yes vs No */
  const yesPct = total > 0 ? Math.round((stats.consentYes / total) * 100) : 0;
  const noPct = total > 0 ? 100 - yesPct : 0;
  const circumference = 2 * Math.PI * 42;
  const yesDash = total > 0 ? (stats.consentYes / total) * circumference : 0;

  return (
    <div className="space-y-5">
      {/* Google Forms "Responses" Top Header Card */}
      <div className="rounded-2xl bg-white border border-slate-200 shadow-xs overflow-hidden">
        <div className="h-2 bg-[#5B35D5]" />
        <div className="p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-1 max-w-2xl">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#5B35D5]/10 text-[#5B35D5] text-[11.5px] font-bold uppercase tracking-wider">
                <ClipboardList className="w-3.5 h-3.5" />
                Research Questionnaire Responses
              </div>
              <h2 className="text-[22px] sm:text-[26px] font-bold text-slate-900 tabular-nums">
                {total} {total === 1 ? 'response' : 'responses'}
              </h2>
              <p className="text-[13px] text-slate-500 leading-snug">
                {SURVEY_FORM_TITLE}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 print:hidden">
              <a
                href="/?mode=survey"
                target="_blank"
                rel="noopener noreferrer"
                className="h-9 px-3.5 rounded-lg border border-[#5B35D5]/30 bg-[#5B35D5]/[0.06] hover:bg-[#5B35D5]/12 text-[#5B35D5] text-[13px] font-semibold inline-flex items-center gap-1.5 active:scale-[0.97] transition-all"
              >
                <span>Open Questionnaire Form</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
              <button
                type="button"
                disabled={total === 0}
                onClick={handleExportCsv}
                className="h-9 px-3.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-45 text-white text-[13px] font-semibold inline-flex items-center gap-1.5 active:scale-[0.97] transition-all cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download CSV</span>
              </button>
            </div>
          </div>

          {/* Google Forms 3-Tab Switcher: Summary | Question | Individual */}
          <div className="grid grid-cols-3 border-t border-slate-200 pt-3 gap-1.5 print:hidden">
            {([
              ['summary', 'Summary', BarChart3],
              ['question', 'Question', ClipboardList],
              ['individual', 'Individual', Users],
            ] as const).map(([key, label, Icon]) => {
              const active = subTab === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setSubTab(key)}
                  className={`h-10 rounded-xl text-[13.5px] font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#5B35D5] text-white shadow-xs'
                      : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Empty State */}
      {total === 0 ? (
        <div className="rounded-2xl bg-white border border-slate-200 p-10 text-center space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-[#5B35D5]/10 text-[#5B35D5] flex items-center justify-center mx-auto">
            <BarChart3 className="w-6 h-6" />
          </div>
          <h3 className="text-[16px] font-semibold text-slate-900">Waiting for responses</h3>
          <p className="text-[13.5px] text-slate-500 max-w-md mx-auto">
            No student questionnaire submissions yet. Click &ldquo;Open Questionnaire Form&rdquo; above to preview and submit a test response — charts and individual records will appear here automatically.
          </p>
        </div>
      ) : (
        <>
          {/* ===========================================================
              SUB-TAB 1: SUMMARY (GOOGLE FORMS CHARTS + ISO 25010 MEANS)
             =========================================================== */}
          {subTab === 'summary' && (
            <div className="space-y-5">
              {/* Top 4 KPI Summary Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                <div className="rounded-2xl bg-white border border-slate-200 p-4 space-y-1">
                  <div className="flex items-center justify-between text-slate-500 text-[12.5px] font-medium">
                    <span>Total Respondents</span>
                    <Users className="w-4 h-4 text-[#5B35D5]" />
                  </div>
                  <p className="text-[30px] font-bold text-slate-900 tabular-nums leading-tight">{total}</p>
                  <p className="text-[12px] text-emerald-700 font-medium">+{stats.todayCount} submitted today</p>
                </div>

                <div className="rounded-2xl bg-white border border-slate-200 p-4 space-y-1">
                  <div className="flex items-center justify-between text-slate-500 text-[12.5px] font-medium">
                    <span>RA 10173 Consent</span>
                    <ShieldCheck className="w-4 h-4 text-emerald-600" />
                  </div>
                  <p className="text-[30px] font-bold text-slate-900 tabular-nums leading-tight">{yesPct}%</p>
                  <p className="text-[12px] text-slate-500">{stats.consentYes} Yes · {stats.consentNo} No</p>
                </div>

                <div className="rounded-2xl bg-white border border-slate-200 p-4 space-y-1">
                  <div className="flex items-center justify-between text-slate-500 text-[12.5px] font-medium">
                    <span>Overall Grand Mean</span>
                    <TrendingUp className="w-4 h-4 text-sky-600" />
                  </div>
                  <p className="text-[30px] font-bold text-slate-900 tabular-nums leading-tight">
                    {stats.grandMean.toFixed(2)} <span className="text-[14px] font-medium text-slate-400">/ 4.00</span>
                  </p>
                  <span className={`inline-block px-2 py-0.5 rounded-full border text-[11px] font-semibold ${toneBadgeCls[stats.grandInterpretation.tone]}`}>
                    {stats.grandInterpretation.label}
                  </span>
                </div>

                <div className="rounded-2xl bg-white border border-slate-200 p-4 space-y-1">
                  <div className="flex items-center justify-between text-slate-500 text-[12.5px] font-medium">
                    <span>Questionnaire Items</span>
                    <CheckCircle2 className="w-4 h-4 text-indigo-600" />
                  </div>
                  <p className="text-[30px] font-bold text-slate-900 tabular-nums leading-tight">21</p>
                  <p className="text-[12px] text-slate-500">Web · Mobile · ISO/IEC 25010</p>
                </div>
              </div>

              {/* Section 1: Data Privacy Agreement Donut Chart + Respondent Profile List */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {/* Google Forms style Donut Chart for Consent */}
                <div className="rounded-2xl bg-white border border-slate-200 p-5 space-y-4">
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-[#5B35D5]">Page 2 · Data Privacy Agreement (RA 10173)</p>
                    <h3 className="text-[15px] font-bold text-slate-900 mt-0.5">
                      I confirm that I have read, understood, and agreed to the Data Privacy Agreement
                    </h3>
                    <p className="text-[12px] text-slate-500">{total} {total === 1 ? 'response' : 'responses'}</p>
                  </div>

                  <div className="flex items-center justify-center sm:justify-start gap-8 py-2">
                    <div className="relative w-28 h-28 shrink-0">
                      <svg viewBox="0 0 100 100" className="w-full h-full -rotate-90">
                        <circle cx="50" cy="50" r="42" fill="none" stroke="#E11D48" strokeWidth="16" />
                        <circle
                          cx="50"
                          cy="50"
                          r="42"
                          fill="none"
                          stroke="#2563EB"
                          strokeWidth="16"
                          strokeDasharray={`${yesDash} ${circumference}`}
                        />
                      </svg>
                      <div className="absolute inset-0 flex flex-col items-center justify-center">
                        <span className="text-[18px] font-bold text-slate-900 tabular-nums">{yesPct}%</span>
                        <span className="text-[10px] uppercase font-semibold text-slate-500">Agreed</span>
                      </div>
                    </div>

                    <div className="space-y-2.5 text-[13.5px]">
                      <div className="flex items-center gap-2.5">
                        <span className="w-3.5 h-3.5 rounded-full bg-blue-600 shrink-0" />
                        <span className="font-semibold text-slate-800">Yes</span>
                        <span className="text-slate-500 tabular-nums">
                          — {stats.consentYes} ({yesPct}%)
                        </span>
                      </div>
                      <div className="flex items-center gap-2.5">
                        <span className="w-3.5 h-3.5 rounded-full bg-rose-600 shrink-0" />
                        <span className="font-semibold text-slate-800">No</span>
                        <span className="text-slate-500 tabular-nums">
                          — {stats.consentNo} ({noPct}%)
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Respondent's Profile Summary List (like Google Forms Short-Answer list) */}
                <div className="rounded-2xl bg-white border border-slate-200 p-5 space-y-3">
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-[#5B35D5]">Page 3 · Respondent&apos;s Profile</p>
                    <h3 className="text-[15px] font-bold text-slate-900 mt-0.5">Name (Surname, First Name) &amp; Email</h3>
                    <p className="text-[12px] text-slate-500">{total} {total === 1 ? 'response' : 'responses'}</p>
                  </div>

                  <div className="max-h-44 overflow-y-auto divide-y divide-slate-100 border border-slate-200 rounded-xl bg-slate-50/60">
                    {rows.map((r, i) => (
                      <div key={r.id} className="px-3.5 py-2 flex items-center justify-between gap-3 text-[13px]">
                        <div className="min-w-0">
                          <p className="font-semibold text-slate-900 truncate">
                            {i + 1}. {r.respondent_name}
                          </p>
                          <p className="text-[12px] text-slate-500 truncate">{r.respondent_email}</p>
                        </div>
                        <span className="text-[11.5px] text-slate-400 shrink-0 tabular-nums">
                          {fmtDateTime(r.created_at)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Section Summary Bar Chart (Weighted Mean per Part & ISO 25010 Characteristic) */}
              <div className="rounded-2xl bg-white border border-slate-200 p-5 space-y-4">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#5B35D5]">Category Weighted Means</p>
                  <h3 className="text-[16px] font-bold text-slate-900 mt-0.5">
                    Summary by Feature Group &amp; ISO/IEC 25010:2011 Software Quality
                  </h3>
                </div>

                <div className="space-y-3">
                  {stats.sectionMeans.map((sec) => {
                    const widthPct = Math.min(100, Math.max(0, (sec.mean / 4) * 100));
                    return (
                      <div key={sec.id} className="space-y-1">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-[13px]">
                          <span className="font-semibold text-slate-800">{sec.title}</span>
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-slate-900 tabular-nums">{sec.mean.toFixed(2)} / 4.00</span>
                            <span className={`px-2 py-0.5 rounded-full border text-[11px] font-semibold ${toneBadgeCls[sec.interpretation.tone]}`}>
                              {sec.interpretation.label}
                            </span>
                          </div>
                        </div>
                        <div className="h-3 rounded-full bg-slate-100 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-[#5B35D5] transition-all duration-200"
                            style={{ width: `${widthPct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Per-question charts — collapsed by Part so the Summary stays short (tap a Part to open) */}
              <p className="px-1 pt-2 text-[12.5px] text-slate-500">Per-question charts · i-tap ang bawat Part para makita</p>
              {SURVEY_SECTIONS.map((sec) => (
                <details key={sec.id} className="group rounded-2xl border border-slate-200 bg-white overflow-hidden">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-5 py-3.5 hover:bg-slate-50">
                    <div>
                      {sec.partBadge && (
                        <p className="text-[11.5px] font-extrabold uppercase tracking-wider text-[#5B35D5]">
                          {sec.partBadge}
                        </p>
                      )}
                      <h3 className="text-[15px] font-bold text-slate-900">{sec.title}</h3>
                    </div>
                    <span className="shrink-0 text-[12px] font-semibold text-[#5B35D5]">
                      <span className="group-open:hidden">Show charts ▾</span>
                      <span className="hidden group-open:inline">Hide ▴</span>
                    </span>
                  </summary>

                  <div className="grid grid-cols-1 gap-4 p-4 pt-0 border-t border-slate-100">
                    {sec.items.map((item) => {
                      const qStat = stats.perQuestion[item.id];
                      const maxCount = Math.max(
                        1,
                        qStat.counts[4],
                        qStat.counts[3],
                        qStat.counts[2],
                        qStat.counts[1]
                      );
                      const interp = interpretLikertMean(qStat.mean);

                      return (
                        <div key={item.id} className="rounded-2xl bg-white border border-slate-200 p-5 space-y-4">
                          <div className="flex flex-wrap items-start justify-between gap-3">
                            <div className="space-y-1 max-w-3xl">
                              <p className="text-[14.5px] font-semibold text-slate-900 leading-snug">
                                {item.numberLabel} {item.en}
                              </p>
                              <p className="text-[13px] text-slate-500">({item.tl})</p>
                              <p className="text-[12px] text-slate-400 tabular-nums">
                                {qStat.totalAnswered} {qStat.totalAnswered === 1 ? 'response' : 'responses'}
                              </p>
                            </div>

                            <div className="flex items-center gap-2 shrink-0">
                              <span className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-800 text-[12.5px] font-bold tabular-nums">
                                Mean: {qStat.mean.toFixed(2)}
                              </span>
                              <span className={`px-2.5 py-1 rounded-lg border text-[12px] font-semibold ${toneBadgeCls[interp.tone]}`}>
                                {interp.label}
                              </span>
                            </div>
                          </div>

                          {/* Google Forms 4-Column Vertical Bar Graph */}
                          <div className="grid grid-cols-4 gap-3 sm:gap-6 pt-4 pb-1 px-2 sm:px-6 border-t border-slate-100">
                            {LIKERT_SCALE_OPTIONS.map((opt) => {
                              const count = qStat.counts[opt.value];
                              const pct = qStat.totalAnswered > 0 ? Math.round((count / qStat.totalAnswered) * 100) : 0;
                              const barHeightPx = count > 0 ? Math.max(10, Math.round((count / maxCount) * 108)) : 3;

                              return (
                                <div key={opt.value} className="flex flex-col items-center">
                                  <span className="text-[12px] font-bold text-slate-700 tabular-nums mb-1.5">
                                    {count} ({pct}%)
                                  </span>
                                  <div className="w-full max-w-[84px] h-[112px] bg-slate-50 rounded-t-lg border-b border-slate-300 flex items-end justify-center px-2">
                                    <div
                                      className="w-full rounded-t-md transition-all duration-200"
                                      style={{
                                        height: `${barHeightPx}px`,
                                        backgroundColor: count > 0 ? opt.barHex : '#CBD5E1',
                                      }}
                                    />
                                  </div>
                                  <span className="mt-2 text-[12px] font-semibold text-slate-700 text-center leading-tight">
                                    {opt.label}
                                  </span>
                                </div>
                              );
                            })}
                          </div>

                          {(() => {
                            const itemReasons = rows
                              .map((r) => ({
                                name: r.respondent_name,
                                rating: Number(r.answers?.[item.id]),
                                text: (r.reasons?.[item.id] || '').trim(),
                              }))
                              .filter((x) => (x.rating === 1 || x.rating === 2) && x.text.length > 0);
                            if (itemReasons.length === 0) return null;
                            return (
                              <div className="pt-3 border-t border-slate-100 space-y-2">
                                <p className="text-[11.5px] font-bold uppercase tracking-wider text-rose-700">
                                  Respondent Feedback for Disagree / Strongly Disagree ({itemReasons.length})
                                </p>
                                <div className="space-y-1.5">
                                  {itemReasons.map((ir, idx) => (
                                    <div
                                      key={idx}
                                      className={`rounded-xl border px-3.5 py-2.5 text-[13px] text-slate-800 ${
                                        ir.rating === 2
                                          ? 'bg-amber-50/70 border-amber-200'
                                          : 'bg-rose-50/70 border-rose-200'
                                      }`}
                                    >
                                      <span className="font-semibold text-slate-900">{ir.name} </span>
                                      <span
                                        className={`inline-block mr-1.5 px-1.5 py-0.5 rounded text-[11px] font-bold ${
                                          ir.rating === 2 ? 'bg-amber-100 text-amber-800' : 'bg-rose-100 text-rose-800'
                                        }`}
                                      >
                                        {ir.rating === 2 ? '2 – Disagree' : '1 – Strongly Disagree'}
                                      </span>
                                      <span className="break-words [overflow-wrap:anywhere]">{ir.text}</span>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            );
                          })()}
                        </div>
                      );
                    })}
                  </div>
                </details>
              ))}
            </div>
          )}

          {/* ===========================================================
              SUB-TAB 2: PER QUESTION VIEW
             =========================================================== */}
          {subTab === 'question' && activeQuestion && (() => {
            const qStat = stats.perQuestion[activeQuestion.id];
            const interp = interpretLikertMean(qStat.mean);
            return (
              <div className="space-y-4">
                <div className="rounded-2xl bg-white border border-slate-200 p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
                  <select
                    aria-label="Select question"
                    value={selectedQuestionIdx}
                    onChange={(e) => setSelectedQuestionIdx(Number(e.target.value))}
                    className="h-10 px-3 rounded-xl border border-slate-300 bg-white text-[13.5px] font-semibold text-slate-800 max-w-full sm:max-w-lg truncate"
                  >
                    {ALL_SURVEY_QUESTIONS.map((q, idx) => (
                      <option key={q.id} value={idx}>
                        Q{q.globalIndex} ({q.sectionTitle}): {q.en}
                      </option>
                    ))}
                  </select>

                  <div className="flex items-center gap-2">
                    <span className="text-[13px] font-medium text-slate-600 tabular-nums mr-1">
                      Question {selectedQuestionIdx + 1} of {ALL_SURVEY_QUESTIONS.length}
                    </span>
                    <button
                      type="button"
                      disabled={selectedQuestionIdx === 0}
                      onClick={() => setSelectedQuestionIdx((i) => Math.max(0, i - 1))}
                      className="h-9 w-9 rounded-lg border border-slate-200 inline-flex items-center justify-center disabled:opacity-40 hover:bg-slate-50 cursor-pointer"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      disabled={selectedQuestionIdx >= ALL_SURVEY_QUESTIONS.length - 1}
                      onClick={() => setSelectedQuestionIdx((i) => Math.min(ALL_SURVEY_QUESTIONS.length - 1, i + 1))}
                      className="h-9 w-9 rounded-lg border border-slate-200 inline-flex items-center justify-center disabled:opacity-40 hover:bg-slate-50 cursor-pointer"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div className="rounded-2xl bg-white border border-slate-200 p-6 space-y-5">
                  <div className="space-y-1">
                    <p className="text-[11.5px] font-bold uppercase tracking-wider text-[#5B35D5]">
                      {activeQuestion.sectionTitle}
                    </p>
                    <h3 className="text-[17px] font-bold text-slate-900">
                      {activeQuestion.numberLabel} {activeQuestion.en}
                    </h3>
                    <p className="text-[14px] text-slate-600">({activeQuestion.tl})</p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="px-3 py-1 rounded-lg bg-slate-100 text-slate-800 text-[13px] font-bold tabular-nums">
                      Weighted Mean: {qStat.mean.toFixed(2)} / 4.00
                    </span>
                    <span className={`px-3 py-1 rounded-lg border text-[12.5px] font-semibold ${toneBadgeCls[interp.tone]}`}>
                      {interp.label}
                    </span>
                    <span className="text-[12.5px] text-slate-500 tabular-nums">
                      · {qStat.totalAnswered} {qStat.totalAnswered === 1 ? 'response' : 'responses'}
                    </span>
                  </div>

                  <div className="space-y-3 pt-2">
                    {LIKERT_SCALE_OPTIONS.map((opt) => {
                      const count = qStat.counts[opt.value];
                      const pct = qStat.totalAnswered > 0 ? Math.round((count / qStat.totalAnswered) * 100) : 0;
                      return (
                        <div key={opt.value} className="rounded-xl border border-slate-200 p-3.5 space-y-2">
                          <div className="flex items-center justify-between text-[13.5px]">
                            <span className="font-semibold text-slate-800">{opt.label}</span>
                            <span className="font-bold text-slate-900 tabular-nums">
                              {count} {count === 1 ? 'respondent' : 'respondents'} ({pct}%)
                            </span>
                          </div>
                          <div className="h-3 rounded-full bg-slate-100 overflow-hidden">
                            <div
                              className="h-full rounded-full transition-all duration-200"
                              style={{ width: `${pct}%`, backgroundColor: opt.barHex }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            );
          })()}

          {/* ===========================================================
              SUB-TAB 3: INDIVIDUAL RESPONSES VIEW
             =========================================================== */}
          {subTab === 'individual' && (
            <div className="space-y-4">
              {/* Search & Pager Controls */}
              <div className="rounded-2xl bg-white border border-slate-200 p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
                <div className="relative w-full sm:w-80">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="search"
                    value={search}
                    onChange={(e) => {
                      setSearch(e.target.value);
                      setIndividualIdx(0);
                    }}
                    placeholder="Search respondent name or email…"
                    className="w-full h-10 pl-9 pr-3 rounded-xl border border-slate-200 bg-slate-50 text-[13.5px] text-slate-900 focus:bg-white focus:ring-2 focus:ring-[#5B35D5] outline-none"
                  />
                </div>

                <div className="flex items-center gap-2">
                  <span className="text-[13px] font-semibold text-slate-700 tabular-nums mr-1">
                    {filteredIndividuals.length === 0
                      ? '0 matches'
                      : `${safeIndIdx + 1} of ${filteredIndividuals.length}`}
                  </span>
                  <button
                    type="button"
                    disabled={safeIndIdx === 0}
                    onClick={() => setIndividualIdx((i) => Math.max(0, i - 1))}
                    className="h-9 w-9 rounded-lg border border-slate-200 inline-flex items-center justify-center disabled:opacity-40 hover:bg-slate-50 cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    disabled={safeIndIdx >= filteredIndividuals.length - 1}
                    onClick={() => setIndividualIdx((i) => Math.min(filteredIndividuals.length - 1, i + 1))}
                    className="h-9 w-9 rounded-lg border border-slate-200 inline-flex items-center justify-center disabled:opacity-40 hover:bg-slate-50 cursor-pointer"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {currentRespondent ? (
                <div className="rounded-2xl bg-white border border-slate-200 p-5 sm:p-6 space-y-5">
                  {/* Respondent Profile Header */}
                  <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-slate-200">
                    <div className="space-y-1.5">
                      <div className="flex items-center gap-2 text-[16px] font-bold text-slate-900">
                        <User className="w-4 h-4 text-[#5B35D5]" />
                        <span>{currentRespondent.respondent_name}</span>
                      </div>
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] text-slate-600">
                        <span className="inline-flex items-center gap-1.5">
                          <Mail className="w-3.5 h-3.5 text-slate-400" />
                          {currentRespondent.respondent_email}
                        </span>
                        <span>Submitted: {fmtDateTime(currentRespondent.created_at)}</span>
                        <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11.5px] font-semibold">
                          RA 10173 Consent: {currentRespondent.consent ? 'Yes' : 'No'}
                        </span>
                      </div>
                    </div>

                    <div className="text-right">
                      <span className="text-[11.5px] uppercase font-bold text-slate-400 block">Respondent Mean</span>
                      <span className="text-[22px] font-bold text-[#5B35D5] tabular-nums">
                        {Number(currentRespondent.overall_mean || 0).toFixed(2)} / 4.00
                      </span>
                    </div>
                  </div>

                  {/* Respondent's 21 Answers */}
                  <div className="space-y-4">
                    {SURVEY_SECTIONS.map((sec) => (
                      <div key={sec.id} className="rounded-xl border border-slate-200 overflow-hidden">
                        <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 font-bold text-[13px] text-slate-800">
                          {sec.title}
                        </div>
                        <div className="divide-y divide-slate-100">
                          {sec.items.map((item) => {
                            const ans = Number(currentRespondent.answers?.[item.id]) as LikertValue;
                            const opt = LIKERT_SCALE_OPTIONS.find((o) => o.value === ans);
                            const reasonText = (currentRespondent.reasons?.[item.id] || '').trim();
                            return (
                              <div key={item.id} className="px-4 py-3 space-y-2 text-[13.5px]">
                                <div className="flex items-center justify-between gap-4">
                                  <div className="text-slate-800">
                                    <span className="font-semibold">{item.numberLabel}</span> {item.en}
                                  </div>
                                  <span
                                    className="shrink-0 px-2.5 py-1 rounded-lg text-white text-[12px] font-bold tabular-nums"
                                    style={{ backgroundColor: opt ? opt.barHex : '#94A3B8' }}
                                  >
                                    {opt ? opt.label : '—'}
                                  </span>
                                </div>
                                {(ans === 1 || ans === 2) && reasonText && (
                                  <div
                                    className={`rounded-lg border px-3 py-2 text-[12.5px] break-words [overflow-wrap:anywhere] ${
                                      ans === 2
                                        ? 'bg-amber-50 border-amber-200 text-amber-950'
                                        : 'bg-rose-50 border-rose-200 text-rose-900'
                                    }`}
                                  >
                                    <span className="font-bold">
                                      Feedback ({ans === 2 ? 'Disagree' : 'Strongly Disagree'}):{' '}
                                    </span>
                                    {reasonText}
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="rounded-2xl bg-white border border-slate-200 p-8 text-center text-[13.5px] text-slate-500">
                  No respondent matches &ldquo;{search}&rdquo;.
                </div>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
};
