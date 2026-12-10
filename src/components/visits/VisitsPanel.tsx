import React, { useMemo, useState } from 'react';
import { CalendarClock, ChevronDown, ChevronRight, Search } from 'lucide-react';
import { STATUS, reasonText, shortWhen, statusLine, type VisitItem } from '../../services/visitText';
import { slotStart } from '../../services/scheduling';
import type { VisitRow } from '../../services/visitsDb';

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
      <p className="flex items-center gap-1.5 font-bold"><CalendarClock className="w-4 h-4" aria-hidden />{isTl ? 'Pinapapunta sa office' : 'Asked to visit the office'}</p>
      <p>{shortWhen(v.date, v.timeSlot, lang)} · {reasonText(v, lang)}</p>
      <span className={`inline-block px-2 py-0.5 rounded-full text-[11px] font-bold ${STATUS[v.status].tone}`}>{STATUS[v.status][lang]}</span>
      {v.status !== 'waiting' && <p className="text-[12px] opacity-80">{statusLine(v, lang)}</p>}
    </div>
  );
};

/** Concerns → "Student visits": Needs your action · Upcoming · Done. One button per action. */
export const VisitsPanel: React.FC<{
  isTl: boolean;
  visits: VisitRow[] | null;
  onOpenChat: (concernId: number) => void;
  onMark: (v: VisitRow, status: 'attended' | 'missed' | 'cancelled' | 'closed') => void;
  onAskAgain: (v: VisitRow) => void;
}> = ({ isTl, visits, onOpenChat, onMark, onAskAgain }) => {
  const [q, setQ] = useState('');
  const [showDone, setShowDone] = useState(false);
  const lang = isTl ? 'tl' : 'en';

  const groups = useMemo(() => {
    const t = q.trim().toLowerCase();
    const list = (visits ?? []).filter((v) => !t || v.studentName.toLowerCase().includes(t) || v.studentNumber.toLowerCase().includes(t));
    const now = Date.now();
    const byTime = (a: VisitRow, b: VisitRow) => visitStartMs(a) - visitStartMs(b);
    const action = list.filter((v) => visitNeedsAction(v, now)).sort(byTime);
    const upcoming = list.filter((v) => (v.status === 'waiting' || v.status === 'confirmed') && !visitNeedsAction(v, now)).sort(byTime);
    const done = list.filter((v) => v.status === 'attended' || v.status === 'missed' || v.status === 'cancelled').sort((a, b) => byTime(b, a));
    return { action, upcoming, done };
  }, [visits, q]);

  const btn = 'h-9 px-3.5 rounded-full text-[13px] font-semibold whitespace-nowrap focus:outline-none focus-visible:ring-2 focus-visible:ring-[#007AFF]';
  const row = (v: VisitRow, actions: React.ReactNode) => (
    <div key={v.id} className="flex flex-wrap items-center gap-3 px-4 py-3 rounded-xl bg-white dark:bg-[#1C1C1E] shadow-[0_0_0_0.5px_rgb(15_23_42/0.1)]" data-visit-row={v.id}>
      <button type="button" onClick={() => onOpenChat(v.concernId)} className="min-w-0 flex-1 text-left group" title={isTl ? 'Buksan ang chat ng concern' : 'Open the concern chat'}>
        <p className="text-[14px] font-semibold text-[#1D1D1F] dark:text-white group-hover:text-[#007AFF] truncate">
          {v.studentName} <span className="font-normal text-[#8E8E93]">#{v.studentNumber}</span>
        </p>
        <p className="text-[12px] text-[#6E6E73] dark:text-[#A1A1A6] truncate">
          {shortWhen(v.date, v.timeSlot, lang)} · {reasonText(v, lang)}
          {v.movedCount >= 2 ? (isTl ? ` · Inilipat na ng ${v.movedCount} beses` : ` · Moved ${v.movedCount} times`) : ''}
        </p>
      </button>
      <span className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${STATUS[v.status].tone}`}>
        {v.status === 'cant_come' && v.cantReason ? `${STATUS.cant_come[lang]} · ${v.cantReason}` : STATUS[v.status][lang]}
      </span>
      <div className="flex gap-2">{actions}</div>
    </div>
  );

  const section = (title: string, count: number, children: React.ReactNode, empty: string) => (
    <section className="space-y-2">
      <h3 className="text-[13px] font-bold text-[#1D1D1F] dark:text-white">{title} <span className="text-[#8E8E93] font-semibold">({count})</span></h3>
      {count === 0 ? <p className="text-[13px] text-[#8E8E93] px-1">{empty}</p> : children}
    </section>
  );

  if (visits === null) return <p className="py-10 text-center text-[14px] text-[#6E6E73]">{isTl ? 'Kinukuha ang mga pagbisita…' : 'Loading visits…'}</p>;

  return (
    <div className="space-y-6 max-w-[980px]">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-[13px] text-[#6E6E73] dark:text-[#A1A1A6] max-w-[560px]">
          {isTl
            ? 'Mga estudyanteng pinapapunta sa office. Para magpadala ng bago: buksan ang chat ng concern, tapos pindutin ang "Papuntahin sa office".'
            : 'Students asked to visit the office. To send a new one: open the concern chat, then press "Ask to visit the office".'}
        </p>
        <label className="relative">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#8E8E93]" aria-hidden />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={isTl ? 'Hanapin ang pangalan o ID' : 'Search name or ID'} aria-label={isTl ? 'Hanapin' : 'Search'} className="h-9 pl-9 pr-3 rounded-full bg-white dark:bg-white/[0.06] text-[13px] shadow-[0_0_0_0.5px_rgb(15_23_42/0.1)] w-[220px]" />
        </label>
      </div>

      {section(
        isTl ? 'Kailangan ng aksyon mo' : 'Needs your action',
        groups.action.length,
        <div className="space-y-2">
          {groups.action.map((v) =>
            row(
              v,
              v.status === 'cant_come' ? (
                <>
                  <button type="button" className={`${btn} bg-[#007AFF] text-white`} onClick={() => onAskAgain(v)}>{isTl ? 'Papuntahin ulit' : 'Ask again'}</button>
                  <button type="button" className={`${btn} saas-card-subtle`} onClick={() => onMark(v, 'closed')}>{isTl ? 'Isara ang request' : 'Close request'}</button>
                </>
              ) : (
                <>
                  <button type="button" className={`${btn} bg-emerald-600 text-white`} onClick={() => onMark(v, 'attended')}>Attended</button>
                  <button type="button" className={`${btn} saas-card-subtle`} onClick={() => onMark(v, 'missed')}>Did not attend</button>
                </>
              )
            )
          )}
        </div>,
        isTl ? 'Wala. Lahat ay naasikaso na.' : 'Nothing. Everything is handled.'
      )}

      {section(
        isTl ? 'Paparating' : 'Upcoming',
        groups.upcoming.length,
        <div className="space-y-2">
          {groups.upcoming.map((v) =>
            row(v, <button type="button" className={`${btn} saas-card-subtle`} onClick={() => onMark(v, 'cancelled')}>{isTl ? 'Kanselahin' : 'Cancel'}</button>)
          )}
        </div>,
        isTl ? 'Walang paparating na pagbisita.' : 'No upcoming visits.'
      )}

      <section className="space-y-2">
        <button type="button" onClick={() => setShowDone((s) => !s)} className="flex items-center gap-1 text-[13px] font-bold text-[#1D1D1F] dark:text-white" aria-expanded={showDone}>
          {showDone ? <ChevronDown className="w-4 h-4" aria-hidden /> : <ChevronRight className="w-4 h-4" aria-hidden />}
          {isTl ? 'Tapos na' : 'Done'} <span className="text-[#8E8E93] font-semibold">({groups.done.length})</span>
        </button>
        {showDone && (
          <div className="space-y-2">
            {groups.done.slice(0, 200).map((v) =>
              row(v, v.status === 'missed' ? <button type="button" className={`${btn} saas-card-subtle`} onClick={() => onAskAgain(v)}>{isTl ? 'Papuntahin ulit' : 'Ask again'}</button> : null)
            )}
          </div>
        )}
      </section>
    </div>
  );
};
