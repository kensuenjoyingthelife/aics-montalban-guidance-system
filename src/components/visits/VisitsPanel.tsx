import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  CalendarClock,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  MessageSquare,
  RotateCcw,
  Search,
  X,
} from 'lucide-react';
import { STATUS, reasonText, shortWhen, statusLine, type VisitItem } from '../../services/visitText';
import { slotStart } from '../../services/scheduling';
import type { VisitRow } from '../../services/visitsDb';
import { StudentGenderAvatar } from '../students/StudentGenderAvatar';

/** Minutes after the visit start before we ask "Did they come?" (late students get a chance). */
const GRACE_MIN = 15;
export const visitStartMs = (v: { date: string; timeSlot: string }) => {
  const d = new Date(v.date + 'T00:00:00');
  return d.getTime() + slotStart(v.timeSlot) * 60_000;
};
/** needs the Guidance Office: time passed (+15 min) without Attended/Did not attend, or the student cannot come */
export const visitNeedsAction = (v: VisitItem, now = Date.now()) =>
  v.status === 'cant_come' || ((v.status === 'waiting' || v.status === 'confirmed') && now > visitStartMs(v) + GRACE_MIN * 60_000);

/** The visit card inside the desktop chat (read-only; actions live in Student visits). */
export const VisitCardStaff: React.FC<{ v: VisitItem | undefined; isTl: boolean }> = ({ v, isTl }) => {
  if (!v) return <span className="italic opacity-70">{isTl ? 'Request na pumunta sa office' : 'Request to visit the office'}</span>;
  const lang = isTl ? 'tl' : 'en';
  return (
    <div className="min-w-[240px] space-y-1.5">
      <p className="flex items-center gap-1.5 font-bold">
        <CalendarClock className="w-4 h-4" aria-hidden />
        {isTl ? 'Pinapapunta sa office' : 'Asked to visit the office'}
      </p>
      <p>
        {shortWhen(v.date, v.timeSlot, lang)} · {reasonText(v, lang)}
      </p>
      <span className={`inline-block px-2 py-0.5 rounded-full text-[11px] font-bold ${STATUS[v.status].tone}`}>
        {STATUS[v.status][lang]}
      </span>
      {v.status !== 'waiting' && <p className="text-[12px] opacity-80">{statusLine(v, lang)}</p>}
    </div>
  );
};

type SectionFilter = 'all' | 'action' | 'upcoming' | 'done';
type DoneFilter = 'all' | 'attended' | 'missed' | 'cancelled';

/** Concerns → "Student visits": Full-width layout with summary KPIs, Needs your action, Upcoming, and complete Done history. */
export const VisitsPanel: React.FC<{
  isTl: boolean;
  visits: VisitRow[] | null;
  onOpenChat: (concernId: number) => void;
  onMark: (v: VisitRow, status: 'attended' | 'missed' | 'cancelled' | 'closed') => void;
  onAskAgain: (v: VisitRow) => void;
}> = ({ isTl, visits, onOpenChat, onMark, onAskAgain }) => {
  const [q, setQ] = useState('');
  const [sectionFilter, setSectionFilter] = useState<SectionFilter>('all');
  const [doneFilter, setDoneFilter] = useState<DoneFilter>('all');
  const [showDone, setShowDone] = useState(true);
  const lang = isTl ? 'tl' : 'en';

  const groups = useMemo(() => {
    const t = q.trim().toLowerCase();
    const list = (visits ?? []).filter(
      (v) =>
        !t ||
        v.studentName.toLowerCase().includes(t) ||
        v.studentNumber.toLowerCase().includes(t) ||
        reasonText(v, lang).toLowerCase().includes(t)
    );
    const now = Date.now();
    const byTime = (a: VisitRow, b: VisitRow) => visitStartMs(a) - visitStartMs(b);
    const action = list.filter((v) => visitNeedsAction(v, now)).sort(byTime);
    const upcoming = list.filter((v) => (v.status === 'waiting' || v.status === 'confirmed') && !visitNeedsAction(v, now)).sort(byTime);
    const done = list
      .filter((v) => v.status === 'attended' || v.status === 'missed' || v.status === 'cancelled')
      .sort((a, b) => byTime(b, a));
    return { action, upcoming, done };
  }, [visits, q, lang]);

  const doneFiltered = useMemo(() => {
    if (doneFilter === 'all') return groups.done;
    return groups.done.filter((v) => v.status === doneFilter);
  }, [groups.done, doneFilter]);

  const doneCounts = useMemo(
    () => ({
      attended: groups.done.filter((v) => v.status === 'attended').length,
      missed: groups.done.filter((v) => v.status === 'missed').length,
      cancelled: groups.done.filter((v) => v.status === 'cancelled').length,
    }),
    [groups.done]
  );

  const btn =
    'h-9 px-3.5 rounded-full text-[13px] font-semibold whitespace-nowrap inline-flex items-center justify-center gap-1.5 transition-[transform,background-color,border-color] duration-150 active:scale-[0.97] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#007AFF]';

  const row = (v: VisitRow, actions: React.ReactNode) => {
    return (
      <div
        key={v.id}
        data-visit-row={v.id}
        className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3.5 rounded-2xl bg-[#F8FAFC] dark:bg-white/[0.03] border border-slate-200/80 dark:border-white/[0.08] hover:border-slate-300 dark:hover:border-white/15 transition-[border-color,background-color] duration-150"
      >
        <button
          type="button"
          onClick={() => onOpenChat(v.concernId)}
          className="min-w-0 flex-1 flex items-start sm:items-center gap-3 text-left group"
          title={isTl ? 'Buksan ang chat ng concern' : 'Open the concern chat'}
        >
          <StudentGenderAvatar fullName={v.studentName} size="md" />
          <div className="min-w-0 flex-1 space-y-0.5">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
              <p className="text-[14.5px] font-bold text-[#1D1D1F] dark:text-white group-hover:text-[#007AFF] dark:group-hover:text-[#409CFF] truncate">
                {v.studentName}
              </p>
              <span className="text-[12px] font-medium tabular-nums text-[#6E6E73] dark:text-[#A1A1A6]">
                #{v.studentNumber}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[12.5px] text-[#6E6E73] dark:text-[#A1A1A6]">
              <span className="inline-flex items-center gap-1 font-semibold text-[#1D1D1F]/80 dark:text-white/80">
                <CalendarClock className="w-3.5 h-3.5 text-[#007AFF] dark:text-[#409CFF]" aria-hidden />
                {shortWhen(v.date, v.timeSlot, lang)}
              </span>
              <span aria-hidden>·</span>
              <span className="truncate">{reasonText(v, lang)}</span>
              {v.movedCount >= 2 && (
                <>
                  <span aria-hidden>·</span>
                  <span className="text-amber-700 dark:text-amber-300 font-semibold">
                    {isTl ? `Inilipat nang ${v.movedCount}×` : `Moved ${v.movedCount}×`}
                  </span>
                </>
              )}
            </div>
          </div>
        </button>

        <div className="flex flex-wrap items-center gap-2 sm:justify-end shrink-0">
          <span className={`px-2.5 py-1 rounded-full text-[11.5px] font-bold whitespace-nowrap ${STATUS[v.status].tone}`}>
            {v.status === 'cant_come' && v.cantReason ? `${STATUS.cant_come[lang]} · ${v.cantReason}` : STATUS[v.status][lang]}
          </span>
          <button
            type="button"
            onClick={() => onOpenChat(v.concernId)}
            className={`${btn} bg-white dark:bg-white/[0.06] text-[#1D1D1F] dark:text-white border border-slate-300/80 dark:border-white/15 hover:bg-slate-50 dark:hover:bg-white/10`}
            title={isTl ? 'Buksan ang chat' : 'Open concern chat'}
          >
            <MessageSquare className="w-3.5 h-3.5" aria-hidden />
            <span>{isTl ? 'Chat' : 'Open chat'}</span>
          </button>
          {actions}
        </div>
      </div>
    );
  };

  if (visits === null) {
    return (
      <div className="w-full space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-[88px] rounded-2xl bg-slate-200/70 dark:bg-white/[0.05] animate-pulse" />
          ))}
        </div>
        <div className="h-[220px] rounded-2xl bg-slate-200/60 dark:bg-white/[0.04] animate-pulse" />
      </div>
    );
  }

  const showActionSec = sectionFilter === 'all' || sectionFilter === 'action';
  const showUpcomingSec = sectionFilter === 'all' || sectionFilter === 'upcoming';
  const showDoneSec = sectionFilter === 'all' || sectionFilter === 'done';

  return (
    <div className="w-full space-y-5">
      {/* Header & Search */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div>
          <h2 className="text-[16px] font-extrabold text-[#1D1D1F] dark:text-white">
            {isTl ? 'Mga pagbisita ng estudyante sa Guidance Office' : 'Student office visits'}
          </h2>
          <p className="text-[13px] text-[#6E6E73] dark:text-[#A1A1A6]">
            {isTl
              ? 'Para magpadala ng bagong request: buksan ang chat ng concern, tapos pindutin ang "Papuntahin sa office".'
              : 'To send a new visit request: open the concern chat, then press "Ask to visit the office".'}
          </p>
        </div>

        <label className="relative w-full md:w-[300px] shrink-0">
          <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[#8E8E93]" aria-hidden />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={isTl ? 'Hanapin ang pangalan, ID, o dahilan…' : 'Search student name, ID, or reason…'}
            aria-label={isTl ? 'Hanapin' : 'Search'}
            className="w-full h-10 pl-10 pr-9 rounded-full bg-white dark:bg-white/[0.06] text-[13px] text-[#1D1D1F] dark:text-white border border-slate-300/80 dark:border-white/15 focus:outline-none focus:ring-2 focus:ring-[#007AFF]/40"
          />
          {q && (
            <button
              type="button"
              onClick={() => setQ('')}
              aria-label={isTl ? 'Burahin ang hinahanap' : 'Clear search'}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 w-6 h-6 rounded-full flex items-center justify-center text-[#8E8E93] hover:bg-black/5 dark:hover:bg-white/10"
            >
              <X className="w-3.5 h-3.5" aria-hidden />
            </button>
          )}
        </label>
      </div>

      {/* Summary KPI Filter Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <button
          type="button"
          onClick={() => setSectionFilter((f) => (f === 'action' ? 'all' : 'action'))}
          className={`text-left p-4 rounded-2xl border transition-[transform,border-color,background-color] duration-150 active:scale-[0.985] ${
            sectionFilter === 'action'
              ? 'bg-amber-50 dark:bg-amber-500/15 border-amber-400 dark:border-amber-400/60 ring-1 ring-amber-400/40'
              : 'bg-white dark:bg-[#1C1C1E] border-slate-200/90 dark:border-white/10 hover:border-amber-300 dark:hover:border-amber-400/40'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[12px] font-bold uppercase tracking-wide text-amber-700 dark:text-amber-300">
              {isTl ? 'Kailangan ng aksyon' : 'Needs your action'}
            </span>
            <span className="w-8 h-8 rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-300 flex items-center justify-center">
              <AlertCircle className="w-4 h-4" aria-hidden />
            </span>
          </div>
          <p className="mt-1.5 text-[28px] leading-none font-extrabold tabular-nums text-[#1D1D1F] dark:text-white">
            {groups.action.length}
          </p>
          <p className="mt-1 text-[12px] text-[#6E6E73] dark:text-[#A1A1A6]">
            {isTl ? 'Lagpas na sa oras o hindi makakapunta' : 'Past schedule time or cannot come'}
          </p>
        </button>

        <button
          type="button"
          onClick={() => setSectionFilter((f) => (f === 'upcoming' ? 'all' : 'upcoming'))}
          className={`text-left p-4 rounded-2xl border transition-[transform,border-color,background-color] duration-150 active:scale-[0.985] ${
            sectionFilter === 'upcoming'
              ? 'bg-sky-50 dark:bg-sky-500/15 border-sky-400 dark:border-sky-400/60 ring-1 ring-sky-400/40'
              : 'bg-white dark:bg-[#1C1C1E] border-slate-200/90 dark:border-white/10 hover:border-sky-300 dark:hover:border-sky-400/40'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[12px] font-bold uppercase tracking-wide text-sky-700 dark:text-sky-300">
              {isTl ? 'Paparating' : 'Upcoming'}
            </span>
            <span className="w-8 h-8 rounded-xl bg-sky-500/15 text-sky-600 dark:text-sky-300 flex items-center justify-center">
              <Clock className="w-4 h-4" aria-hidden />
            </span>
          </div>
          <p className="mt-1.5 text-[28px] leading-none font-extrabold tabular-nums text-[#1D1D1F] dark:text-white">
            {groups.upcoming.length}
          </p>
          <p className="mt-1 text-[12px] text-[#6E6E73] dark:text-[#A1A1A6]">
            {isTl ? 'Naka-schedule at kumpirmado o naghihintay' : 'Scheduled, confirmed, or awaiting reply'}
          </p>
        </button>

        <button
          type="button"
          onClick={() => {
            setSectionFilter((f) => (f === 'done' ? 'all' : 'done'));
            setShowDone(true);
          }}
          className={`text-left p-4 rounded-2xl border transition-[transform,border-color,background-color] duration-150 active:scale-[0.985] ${
            sectionFilter === 'done'
              ? 'bg-emerald-50 dark:bg-emerald-500/15 border-emerald-400 dark:border-emerald-400/60 ring-1 ring-emerald-400/40'
              : 'bg-white dark:bg-[#1C1C1E] border-slate-200/90 dark:border-white/10 hover:border-emerald-300 dark:hover:border-emerald-400/40'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[12px] font-bold uppercase tracking-wide text-emerald-700 dark:text-emerald-300">
              {isTl ? 'Tapos na' : 'Done'}
            </span>
            <span className="w-8 h-8 rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 flex items-center justify-center">
              <CheckCircle2 className="w-4 h-4" aria-hidden />
            </span>
          </div>
          <p className="mt-1.5 text-[28px] leading-none font-extrabold tabular-nums text-[#1D1D1F] dark:text-white">
            {groups.done.length}
          </p>
          <p className="mt-1 text-[12px] text-[#6E6E73] dark:text-[#A1A1A6]">
            {isTl
              ? `${doneCounts.attended} dumalo · ${doneCounts.missed} hindi dumalo · ${doneCounts.cancelled} kinansela`
              : `${doneCounts.attended} attended · ${doneCounts.missed} missed · ${doneCounts.cancelled} cancelled`}
          </p>
        </button>
      </div>

      {/* Needs your action */}
      {showActionSec && (
        <section className="rounded-[20px] bg-white dark:bg-[#1C1C1E] border border-slate-200/90 dark:border-white/10 p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-amber-500" aria-hidden />
              <h3 className="text-[14px] font-extrabold text-[#1D1D1F] dark:text-white">
                {isTl ? 'Kailangan ng aksyon mo' : 'Needs your action'}
              </h3>
              <span className="px-2 py-0.5 rounded-full text-[11.5px] font-bold tabular-nums bg-amber-500/15 text-amber-700 dark:text-amber-300">
                {groups.action.length}
              </span>
            </div>
          </div>

          {groups.action.length === 0 ? (
            <p className="text-[13px] text-[#6E6E73] dark:text-[#A1A1A6] py-2">
              {isTl ? 'Wala. Lahat ay naasikaso na.' : 'Nothing needs action right now. Everything is handled.'}
            </p>
          ) : (
            <div className="space-y-2.5">
              {groups.action.map((v) =>
                row(
                  v,
                  v.status === 'cant_come' ? (
                    <>
                      <button type="button" className={`${btn} bg-[#007AFF] text-white hover:bg-[#0066D6]`} onClick={() => onAskAgain(v)}>
                        <RotateCcw className="w-3.5 h-3.5" aria-hidden />
                        {isTl ? 'Papuntahin ulit' : 'Ask again'}
                      </button>
                      <button type="button" className={`${btn} saas-card-subtle`} onClick={() => onMark(v, 'closed')}>
                        {isTl ? 'Isara ang request' : 'Close request'}
                      </button>
                    </>
                  ) : (
                    <>
                      <button type="button" className={`${btn} bg-emerald-600 text-white hover:bg-emerald-700`} onClick={() => onMark(v, 'attended')}>
                        <CheckCircle2 className="w-3.5 h-3.5" aria-hidden />
                        Attended
                      </button>
                      <button type="button" className={`${btn} saas-card-subtle`} onClick={() => onMark(v, 'missed')}>
                        Did not attend
                      </button>
                    </>
                  )
                )
              )}
            </div>
          )}
        </section>
      )}

      {/* Upcoming */}
      {showUpcomingSec && (
        <section className="rounded-[20px] bg-white dark:bg-[#1C1C1E] border border-slate-200/90 dark:border-white/10 p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-sky-500" aria-hidden />
              <h3 className="text-[14px] font-extrabold text-[#1D1D1F] dark:text-white">
                {isTl ? 'Paparating' : 'Upcoming'}
              </h3>
              <span className="px-2 py-0.5 rounded-full text-[11.5px] font-bold tabular-nums bg-sky-500/15 text-sky-700 dark:text-sky-300">
                {groups.upcoming.length}
              </span>
            </div>
          </div>

          {groups.upcoming.length === 0 ? (
            <p className="text-[13px] text-[#6E6E73] dark:text-[#A1A1A6] py-2">
              {isTl ? 'Walang paparating na pagbisita.' : 'No upcoming visits scheduled.'}
            </p>
          ) : (
            <div className="space-y-2.5">
              {groups.upcoming.map((v) =>
                row(
                  v,
                  <button
                    type="button"
                    className={`${btn} bg-rose-50 dark:bg-rose-500/10 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-500/25 hover:bg-rose-100 dark:hover:bg-rose-500/20`}
                    onClick={() => onMark(v, 'cancelled')}
                  >
                    {isTl ? 'Kanselahin' : 'Cancel'}
                  </button>
                )
              )}
            </div>
          )}
        </section>
      )}

      {/* Done (Expanded by default with outcome filters & actions) */}
      {showDoneSec && (
        <section className="rounded-[20px] bg-white dark:bg-[#1C1C1E] border border-slate-200/90 dark:border-white/10 p-5 space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => setShowDone((s) => !s)}
              className="flex items-center gap-2 text-[14px] font-extrabold text-[#1D1D1F] dark:text-white"
              aria-expanded={showDone}
            >
              {showDone ? <ChevronDown className="w-4 h-4 text-[#6E6E73]" aria-hidden /> : <ChevronRight className="w-4 h-4 text-[#6E6E73]" aria-hidden />}
              <span>{isTl ? 'Tapos na' : 'Done'}</span>
              <span className="px-2 py-0.5 rounded-full text-[11.5px] font-bold tabular-nums bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
                {groups.done.length}
              </span>
            </button>

            {showDone && groups.done.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    ['all', isTl ? 'Lahat' : 'All', groups.done.length],
                    ['attended', isTl ? 'Dumalo' : 'Attended', doneCounts.attended],
                    ['missed', isTl ? 'Hindi dumalo' : 'Did not attend', doneCounts.missed],
                    ['cancelled', isTl ? 'Kinansela' : 'Cancelled', doneCounts.cancelled],
                  ] as const
                ).map(([id, label, count]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setDoneFilter(id)}
                    className={`px-3 py-1 rounded-full text-[12px] font-bold transition-colors ${
                      doneFilter === id
                        ? 'bg-[#1D1D1F] text-white dark:bg-white dark:text-[#1D1D1F]'
                        : 'bg-slate-100 dark:bg-white/[0.06] text-[#6E6E73] dark:text-[#A1A1A6] hover:bg-slate-200/80 dark:hover:bg-white/10'
                    }`}
                  >
                    {label} <span className="tabular-nums opacity-75">{count}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {showDone && (
            doneFiltered.length === 0 ? (
              <p className="text-[13px] text-[#6E6E73] dark:text-[#A1A1A6] py-2">
                {isTl ? 'Walang rekord sa kategoryang ito.' : 'No completed visits in this category yet.'}
              </p>
            ) : (
              <div className="space-y-2.5">
                {doneFiltered.slice(0, 200).map((v) =>
                  row(
                    v,
                    v.status === 'missed' || v.status === 'cancelled' ? (
                      <button
                        type="button"
                        className={`${btn} bg-[#007AFF] text-white hover:bg-[#0066D6]`}
                        onClick={() => onAskAgain(v)}
                      >
                        <RotateCcw className="w-3.5 h-3.5" aria-hidden />
                        {isTl ? 'Papuntahin ulit' : 'Ask again'}
                      </button>
                    ) : null
                  )
                )}
              </div>
            )
          )}
        </section>
      )}
    </div>
  );
};
