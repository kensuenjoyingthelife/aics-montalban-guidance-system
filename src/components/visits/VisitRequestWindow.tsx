import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { CalendarClock, X } from 'lucide-react';
import { fetchTakenSlots, nextFreeTimes, freeTimesOn, createVisit, isCounselorDay, type TakenSlot } from '../../services/visitsDb';
import { REASONS, requestMessage, shortWhen, whenText, type VisitLang, type VisitReason, type VisitItem } from '../../services/visitText';
import { isOfficeDay, todayISO } from '../../services/scheduling';

/** "Ask to visit the office" — ONE screen: reason, time, language, preview, Send. */
export const VisitRequestWindow: React.FC<{
  isTl: boolean;
  concernId: number;
  studentName: string;
  onClose: () => void;
  onSent: (v: VisitItem) => void;
  /** the request of this report that is still open (waiting for an answer or confirmed), if any */
  activeVisit?: { date: string; timeSlot: string; status: string } | null;
  /** open Student visits (to see / mark the open request) */
  onOpenVisits?: () => void;
}> = ({ isTl, concernId, studentName, onClose, onSent, activeVisit: activeProp, onOpenVisits }) => {
  const [active, setActive] = useState(activeProp ?? null);
  const [reason, setReason] = useState<VisitReason>('talk');
  const [other, setOther] = useState('');
  const [lang, setLang] = useState<VisitLang>('tl');
  const [taken, setTaken] = useState<TakenSlot[] | null>(null);
  const [pick, setPick] = useState<TakenSlot | null>(null);
  const [selectedDate, setSelectedDate] = useState<string>(() => todayISO());
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = () => {
    setTaken(null);
    void fetchTakenSlots().then((t) => {
      setTaken(t ?? []);
      if (!t) setError(isTl ? 'Hindi makuha ang mga bakanteng oras. I-check ang internet.' : 'Could not load the free times. Check the internet.');
    });
  };
  useEffect(load, []); // eslint-disable-line react-hooks/exhaustive-deps

  const suggestions = useMemo(() => (taken ? nextFreeTimes(taken, 3) : []), [taken]);
  useEffect(() => {
    if (!pick && suggestions[0]) {
      setPick(suggestions[0]);
      setSelectedDate(suggestions[0].date);
    }
  }, [suggestions, pick]);
  const dayTimes = useMemo(() => (taken && selectedDate && isOfficeDay(selectedDate) ? freeTimesOn(taken, selectedDate) : []), [taken, selectedDate]);

  const canSend = !!pick && (reason !== 'other' || other.trim().length >= 3) && !sending && !active;
  const activeText = active
    ? isTl
      ? `May bukas pang request para sa ${whenText(active.date, active.timeSlot, 'tl')} (${active.status === 'confirmed' ? 'pupunta ang estudyante' : 'hinihintay pa ang sagot'}). Markahan muna iyon sa Student visits bago magpadala ng bago.`
      : `This report already has an open request for ${whenText(active.date, active.timeSlot, 'en')} (${active.status === 'confirmed' ? 'the student will come' : 'waiting for the answer'}). Mark it in Student visits first, then send a new one.`
    : null;
  const preview = pick ? requestMessage({ studentName, date: pick.date, timeSlot: pick.timeSlot, reasonKey: reason, reasonText: other, lang }) : '';

  const send = async () => {
    if (!pick || !canSend) return;
    setSending(true);
    setError(null);
    const r = await createVisit({ concernId, reasonKey: reason, reasonText: other.trim(), lang, date: pick.date, timeSlot: pick.timeSlot });
    setSending(false);
    if (r.ok && r.visit) return onSent(r.visit);
    if (r.error === 'already_active' && r.active) {
      setActive(r.active);
      return;
    }
    const msg: Record<string, [string, string]> = {
      taken: ['May kumuha na ng oras na ito. Pumili ng iba (na-update na ang listahan).', 'Someone just took this time. Pick another one (the list was updated).'],
      already_active: ['May bukas pang request para sa report na ito. Tingnan ito sa Student visits.', 'This report already has an open request. See it in Student visits.'],
      not_approved: ['I-approve muna ang report bago papuntahin ang estudyante.', 'Approve the report first, then ask the student to visit.'],
      past: ['Lumipas na ang petsang ito. Pumili ng ibang petsa.', 'That date has passed. Pick another date.'],
    };
    const m = msg[r.error || ''] || ['Hindi naipadala. I-check ang internet, tapos subukan ulit.', 'Not sent. Check the internet, then try again.'];
    setError(isTl ? m[0] : m[1]);
    if (r.error === 'taken') {
      setPick(null);
      load();
    }
  };

  const chip = (on: boolean) =>
    `px-3 py-2 rounded-xl text-[13px] font-semibold border transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#007AFF] ${
      on ? 'bg-[#007AFF] border-[#007AFF] text-white' : 'bg-white dark:bg-[#2C2C2E] border-[#D1D1D6] dark:border-[#48484A] text-[#1D1D1F] dark:text-white hover:border-[#007AFF]'
    }`;
  const label = 'text-[12px] font-bold text-[#6E6E73] dark:text-[#A1A1A6] w-24 shrink-0 pt-2';

  return createPortal(
    <div className="fixed inset-0 z-[95] bg-black/45 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-labelledby="visit-title" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="w-full max-w-[620px] max-h-[94vh] flex flex-col rounded-2xl bg-white dark:bg-[#1C1C1E] shadow-2xl">
        <div className="px-6 py-4 border-b border-[#E5E5EA] dark:border-[#38383A] flex items-center justify-between gap-3">
          <h2 id="visit-title" className="text-[16px] font-bold text-[#1D1D1F] dark:text-white flex items-center gap-2">
            <CalendarClock className="w-5 h-5 text-[#007AFF]" aria-hidden />
            {isTl ? `Papuntahin si ${studentName} sa office` : `Ask ${studentName} to visit the office`}
          </h2>
          <button type="button" onClick={onClose} aria-label={isTl ? 'Isara' : 'Close'} className="w-9 h-9 rounded-full flex items-center justify-center hover:bg-black/[0.05] dark:hover:bg-white/[0.08]">
            <X className="w-5 h-5" aria-hidden />
          </button>
        </div>

        <div className="px-6 py-5 space-y-4 overflow-y-auto">
          {/* Reason */}
          <div className="flex gap-3">
            <span className={label}>{isTl ? 'Dahilan' : 'Reason'}</span>
            <div className="flex-1 space-y-2">
              <div className="flex flex-wrap gap-2">
                {(Object.keys(REASONS) as VisitReason[]).map((k) => (
                  <button key={k} type="button" onClick={() => setReason(k)} className={chip(reason === k)} aria-pressed={reason === k}>
                    {REASONS[k][isTl ? 'tl' : 'en']}
                  </button>
                ))}
              </div>
              {reason === 'other' && (
                <input
                  value={other}
                  onChange={(e) => setOther(e.target.value.slice(0, 120))}
                  placeholder={isTl ? 'Isulat ang maikling dahilan (walang detalye ng offense)' : 'Write a short reason (no offense details)'}
                  className="w-full h-10 px-3 rounded-xl border border-[#D1D1D6] dark:border-[#48484A] bg-white dark:bg-[#2C2C2E] text-sm text-[#1D1D1F] dark:text-white"
                />
              )}
            </div>
          </div>

          {/* When */}
          <div className="flex gap-3">
            <span className={label}>{isTl ? 'Kailan' : 'When'}</span>
            <div className="flex-1 space-y-3">
              {/* Fast Custom Date Picker */}
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="date"
                  min={todayISO()}
                  value={selectedDate}
                  onChange={(e) => {
                    const nextDate = e.target.value;
                    setSelectedDate(nextDate);
                    if (pick && pick.date !== nextDate) setPick(null);
                  }}
                  aria-label={isTl ? 'Petsa' : 'Date'}
                  className="h-10 px-3 rounded-xl border border-[#D1D1D6] dark:border-[#48484A] bg-white dark:bg-[#2C2C2E] text-sm font-semibold text-[#1D1D1F] dark:text-white"
                />
                {selectedDate && !isOfficeDay(selectedDate) && (
                  <span className="text-[12.5px] font-medium text-[#C2410C]">
                    {isTl ? 'Sarado ang Guidance Office sa araw na ito (Settings). Pumili ng ibang petsa.' : 'Guidance Office is closed on this day (Settings). Pick another date.'}
                  </span>
                )}
              </div>

              {/* Full 1-Hour Office Hours Time Picker Grid */}
              {taken === null ? (
                <p className="text-[13px] text-[#6E6E73]">{isTl ? 'Hinahanap ang mga bakanteng oras…' : 'Loading office hours…'}</p>
              ) : selectedDate && isOfficeDay(selectedDate) ? (
                dayTimes.length > 0 ? (
                  <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                    {dayTimes.map((t) => {
                      const on = !!pick && pick.date === selectedDate && pick.timeSlot === t;
                      return (
                        <button
                          key={t}
                          type="button"
                          onClick={() => setPick({ date: selectedDate, timeSlot: t })}
                          className={chip(on)}
                          aria-pressed={on}
                        >
                          {t}
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <p className="text-[13px] text-[#6E6E73]">{isTl ? 'Wala nang bakanteng oras sa araw na ito.' : 'No free time left on this day.'}</p>
                )
              ) : null}
            </div>
          </div>

          {/* Language */}
          <div className="flex gap-3">
            <span className={label}>{isTl ? 'Wika' : 'Language'}</span>
            <div className="seg-track">
              {(['tl', 'en'] as VisitLang[]).map((l) => (
                <button key={l} type="button" onClick={() => setLang(l)} aria-pressed={lang === l} className={`px-4 py-1.5 text-xs ${lang === l ? 'seg-on' : 'seg-off'}`}>
                  {l === 'tl' ? 'Taglish' : 'English'}
                </button>
              ))}
            </div>
          </div>

          {/* Preview */}
          <div className="rounded-xl bg-[#F2F2F7] dark:bg-[#2C2C2E] p-4">
            <p className="text-[11px] font-bold uppercase tracking-wide text-[#6E6E73] dark:text-[#A1A1A6]">{isTl ? 'Makikita ng estudyante' : 'The student will see'}</p>
            <p className="mt-1.5 text-[14px] leading-relaxed text-[#1D1D1F] dark:text-white">{preview || (isTl ? 'Pumili ng oras para makita ang mensahe.' : 'Pick a time to see the message.')}</p>
          </div>

          {activeText && (
            <div role="alert" data-visit-active className="rounded-xl border border-amber-300 dark:border-amber-700/60 bg-amber-50 dark:bg-amber-950/30 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
              <p className="text-[13px] font-semibold text-amber-900 dark:text-amber-200 flex-1 min-w-[240px]">{activeText}</p>
              {onOpenVisits && (
                <button type="button" onClick={onOpenVisits} className="px-4 h-9 rounded-xl text-[13px] font-semibold bg-white dark:bg-[#2C2C2E] border border-amber-300 dark:border-amber-700 text-amber-900 dark:text-amber-100 hover:bg-amber-100/60">
                  {isTl ? 'Buksan sa Student visits' : 'Open Student visits'}
                </button>
              )}
            </div>
          )}
          {error && <p role="alert" className="text-[13px] font-semibold text-[#D70015] dark:text-[#FF6961]">{error}</p>}
        </div>

        <div className="px-6 py-4 border-t border-[#E5E5EA] dark:border-[#38383A] flex justify-end gap-2">
          <button type="button" onClick={onClose} className="px-4 h-10 rounded-xl text-sm font-semibold saas-card-subtle">{isTl ? 'Kanselahin' : 'Cancel'}</button>
          <button type="button" onClick={() => void send()} disabled={!canSend} data-action="send-visit" className="px-5 h-10 rounded-xl text-sm font-semibold bg-[#007AFF] text-white disabled:opacity-40">
            {sending ? (isTl ? 'Ipinapadala…' : 'Sending…') : isTl ? 'Ipadala ang request' : 'Send request'}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};
