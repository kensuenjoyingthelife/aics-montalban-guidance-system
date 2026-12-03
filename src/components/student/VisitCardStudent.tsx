import React, { useMemo, useState } from 'react';
import { CalendarClock, RefreshCw } from 'lucide-react';
import * as portal from '../../services/portalApi';
import { fetchTakenSlots, freeTimesOn, type TakenSlot } from '../../services/visitsDb';
import { CANT_REASONS, requestMessage, statusLine, type VisitItem } from '../../services/visitText';
import { isOfficeDay, todayISO } from '../../services/scheduling';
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
  const [takenList, setTakenList] = useState<TakenSlot[] | null>(null);
  const [pickDate, setPickDate] = useState<string>(() => todayISO());
  const [otherOpen, setOtherOpen] = useState(false);
  const [otherText, setOtherText] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const dayTimes = useMemo(
    () => (takenList && pickDate && isOfficeDay(pickDate) ? freeTimesOn(takenList, pickDate) : []),
    [takenList, pickDate]
  );

  if (!v) return <span className="italic opacity-80">…</span>;
  const tl = v.lang === 'tl';
  const open = (v.status === 'waiting' || v.status === 'confirmed') && Date.now() < visitStartMs(v);

  const loadTimes = async () => {
    setTakenList(null);
    const taken = await fetchTakenSlots(token);
    setTakenList(taken ?? []);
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
        <div className="space-y-3 pt-1">
          <p className="text-[14px] font-semibold">{tl ? 'Pumili ng petsa at oras na puwede ka:' : 'Pick a date and time that works for you:'}</p>
          <input
            type="date"
            min={todayISO()}
            value={pickDate}
            onChange={(e) => setPickDate(e.target.value)}
            aria-label={tl ? 'Petsa' : 'Date'}
            className="w-full h-11 px-3.5 rounded-2xl border border-black/15 dark:border-white/20 bg-white dark:bg-[#2C2C2E] text-[14px] font-semibold text-[#1D1D1F] dark:text-white"
          />
          {pickDate && !isOfficeDay(pickDate) ? (
            <p className="text-[13px] font-medium text-[#C2410C] dark:text-[#FFB340]">
              {tl ? 'Sarado ang Guidance Office sa araw na ito. Pumili ng ibang petsa.' : 'The Guidance Office is closed on this day. Pick another date.'}
            </p>
          ) : takenList === null ? (
            <p className="text-[14px] opacity-70">{tl ? 'Kinukuha ang mga oras sa office…' : 'Loading office hours…'}</p>
          ) : dayTimes.length === 0 ? (
            <p className="text-[14px] opacity-70">{tl ? 'Walang bakanteng oras sa araw na ito.' : 'No free time left on this day.'}</p>
          ) : (
            <div className="grid grid-cols-3 gap-1.5">
              {dayTimes.map((t) => (
                <button
                  key={t}
                  type="button"
                  disabled={busy}
                  onClick={() => void answer('move', { date: pickDate, timeSlot: t })}
                  className="min-h-10 px-2.5 rounded-xl text-[13px] font-semibold bg-[#0A84FF] hover:bg-[#0071E3] text-white disabled:opacity-40 active:scale-[0.97] transition-all"
                >
                  {t}
                </button>
              ))}
            </div>
          )}
          <div className="flex flex-wrap gap-2 pt-1">
            <button type="button" disabled={busy} onClick={() => { setMode('reason'); setOtherOpen(false); }} className={`${btn} bg-black/[0.06] dark:bg-white/[0.12]`}>
              {tl ? 'Hindi talaga ako makakapunta' : "I really can't come"}
            </button>
            <button type="button" disabled={busy} onClick={() => { setMode('main'); setErr(null); }} className={`${btn}`}>
              {tl ? 'Bumalik' : 'Back'}
            </button>
          </div>
        </div>
      )}

      {open && mode === 'reason' && (
        <div className="space-y-2.5 pt-1">
          <p className="text-[14px] font-semibold">{tl ? 'Bakit? (pumili ng isa o isulat ang sagot)' : 'Why? (pick one or write your own)'}</p>
          <div className="flex flex-wrap gap-2">
            {CANT_REASONS.map((r) => {
              const isOther = /other|iba/i.test(r.en) || /other|iba/i.test(r.tl);
              return (
                <button
                  key={r.en}
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    if (isOther) {
                      setOtherOpen(true);
                    } else {
                      setOtherOpen(false);
                      void answer('cant', { reason: tl ? r.tl : r.en });
                    }
                  }}
                  className={`${btn} ${isOther && otherOpen ? 'bg-[#0A84FF] text-white' : 'bg-black/[0.06] dark:bg-white/[0.12]'}`}
                >
                  {tl ? r.tl : r.en}
                </button>
              );
            })}
          </div>
          {otherOpen && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!otherText.trim()) return;
                void answer('cant', { reason: otherText.trim() });
              }}
              className="flex items-center gap-2 pt-1"
            >
              <input
                type="text"
                value={otherText}
                onChange={(e) => setOtherText(e.target.value.slice(0, 160))}
                placeholder={tl ? 'Isulat ang dahilan o mensahe mo…' : 'Type your reason or message…'}
                className="flex-1 h-11 px-3.5 rounded-full border border-black/15 dark:border-white/20 bg-white dark:bg-[#2C2C2E] text-[14px] text-[#1D1D1F] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0A84FF]"
                autoFocus
              />
              <button
                type="submit"
                disabled={busy || !otherText.trim()}
                className="h-11 px-4 rounded-full bg-[#0A84FF] text-white text-[14px] font-semibold disabled:opacity-40 active:scale-[0.97]"
              >
                {tl ? 'Ipadala' : 'Send'}
              </button>
            </form>
          )}
          <button type="button" disabled={busy} onClick={() => setMode('cant')} className={`${btn}`}>{tl ? 'Bumalik' : 'Back'}</button>
        </div>
      )}
    </div>
  );
};
