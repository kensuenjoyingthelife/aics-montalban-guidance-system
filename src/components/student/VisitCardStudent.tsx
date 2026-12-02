import React, { useState } from 'react';
import { CalendarClock, RefreshCw } from 'lucide-react';
import * as portal from '../../services/portalApi';
import { fetchTakenSlots, nextFreeTimes, type TakenSlot } from '../../services/visitsDb';
import { CANT_REASONS, requestMessage, shortWhen, statusLine, type VisitItem } from '../../services/visitText';
import { visitStartMs } from '../visits/VisitsPanel';

/**
 * The "visit the office" card in the student's chat. The student can only answer:
 * "I'll come", pick another free time, or "I really can't come". Words follow the language
 * the Guidance Office chose for this request.
 */
export const VisitCardStudent: React.FC<{
  v: VisitItem | undefined;
  token: string;
  studentName: string;
  onChanged: () => void;
}> = ({ v, token, studentName, onChanged }) => {
  const [mode, setMode] = useState<'main' | 'cant' | 'reason'>('main');
  const [times, setTimes] = useState<TakenSlot[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  if (!v) return <span className="italic opacity-80">…</span>;
  const tl = v.lang === 'tl';
  const open = (v.status === 'waiting' || v.status === 'confirmed') && Date.now() < visitStartMs(v);

  const loadTimes = async () => {
    setTimes(null);
    const taken = await fetchTakenSlots(token);
    setTimes(taken ? nextFreeTimes(taken, 3, { date: v.date, timeSlot: v.timeSlot }) : []);
  };
  const answer = async (action: 'confirm' | 'move' | 'cant', extra: { date?: string; timeSlot?: string; reason?: string } = {}) => {
    setBusy(true);
    setErr(null);
    const r = await portal.answerVisit(token, v.id, action, extra);
    setBusy(false);
    if (r.ok) {
      setMode('main');
      return onChanged();
    }
    if (r.error === 'taken') {
      setErr(tl ? 'May kumuha na ng oras na ito. Pumili ng iba:' : 'Someone just took this time. Pick another one:');
      void loadTimes();
      return;
    }
    setErr(
      r.error === 'too_late' || r.error === 'not_open'
        ? tl ? 'Hindi na ito mababago. Kausapin ang Guidance Office sa chat.' : 'This can no longer be changed. Message the Guidance Office in the chat.'
        : tl ? 'Hindi naipadala. Tingnan ang internet, tapos subukan ulit.' : 'Not sent. Check your internet, then try again.'
    );
  };

  const btn = 'min-h-11 px-4 rounded-full text-[15px] font-semibold disabled:opacity-40 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0A84FF]';
  return (
    <div className="space-y-2.5 min-w-[230px]">
      <p className="flex items-center gap-1.5 text-[13px] font-bold opacity-80"><CalendarClock className="w-4 h-4" aria-hidden />{tl ? 'Pagbisita sa Guidance Office' : 'Visit to the Guidance Office'}</p>
      <p className="text-[15px] leading-snug">{requestMessage({ studentName, date: v.date, timeSlot: v.timeSlot, reasonKey: v.reasonKey, reasonText: v.reasonText, lang: v.lang })}</p>
      {v.status !== 'waiting' && <p className="text-[14px] font-semibold">{statusLine(v, v.lang)}</p>}
      {err && <p role="alert" className="text-[14px] font-semibold text-[#D70015] dark:text-[#FF6961]">{err}</p>}

      {open && mode === 'main' && (
        <div className="flex flex-wrap gap-2 pt-1">
          {v.status === 'waiting' && (
            <button type="button" disabled={busy} onClick={() => void answer('confirm')} className={`${btn} bg-[#34C759] text-white`}>
              {busy ? <RefreshCw className="w-4 h-4 animate-spin" /> : tl ? 'Pupunta ako' : "I'll come"}
            </button>
          )}
          <button type="button" disabled={busy} onClick={() => { setMode('cant'); void loadTimes(); }} className={`${btn} bg-black/[0.06] dark:bg-white/[0.12]`}>
            {v.status === 'waiting' ? (tl ? 'Hindi ako puwede' : "I can't come") : tl ? 'Hindi na ako makakapunta' : "I can't come anymore"}
          </button>
        </div>
      )}

      {open && mode === 'cant' && (
        <div className="space-y-2 pt-1">
          <p className="text-[14px] font-semibold">{tl ? 'Pumili ng ibang oras:' : 'Pick another time:'}</p>
          {times === null ? (
            <p className="text-[14px] opacity-70">{tl ? 'Hinahanap ang bakanteng oras…' : 'Finding free times…'}</p>
          ) : times.length === 0 ? (
            <p className="text-[14px] opacity-70">{tl ? 'Walang ibang bakanteng oras ngayon.' : 'No other free time right now.'}</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {times.map((t) => (
                <button key={t.date + t.timeSlot} type="button" disabled={busy} onClick={() => void answer('move', { date: t.date, timeSlot: t.timeSlot })} className={`${btn} bg-[#0A84FF] text-white`}>
                  {shortWhen(t.date, t.timeSlot, v.lang)}
                </button>
              ))}
            </div>
          )}
          <div className="flex flex-wrap gap-2">
            <button type="button" disabled={busy} onClick={() => setMode('reason')} className={`${btn} bg-black/[0.06] dark:bg-white/[0.12]`}>
              {tl ? 'Hindi talaga ako makakapunta' : "I really can't come"}
            </button>
            <button type="button" disabled={busy} onClick={() => { setMode('main'); setErr(null); }} className={`${btn}`}>
              {tl ? 'Bumalik' : 'Back'}
            </button>
          </div>
        </div>
      )}

      {open && mode === 'reason' && (
        <div className="space-y-2 pt-1">
          <p className="text-[14px] font-semibold">{tl ? 'Bakit? (pumili ng isa)' : 'Why? (pick one)'}</p>
          <div className="flex flex-wrap gap-2">
            {CANT_REASONS.map((r) => (
              <button key={r.en} type="button" disabled={busy} onClick={() => void answer('cant', { reason: tl ? r.tl : r.en })} className={`${btn} bg-black/[0.06] dark:bg-white/[0.12]`}>
                {tl ? r.tl : r.en}
              </button>
            ))}
          </div>
          <button type="button" disabled={busy} onClick={() => setMode('cant')} className={`${btn}`}>{tl ? 'Bumalik' : 'Back'}</button>
        </div>
      )}
    </div>
  );
};
