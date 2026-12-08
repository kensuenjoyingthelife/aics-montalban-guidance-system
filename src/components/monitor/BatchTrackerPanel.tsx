import React, { useEffect, useMemo, useState } from 'react';
import { Users, Play, CheckCircle2, RotateCcw, Trash2, Hash, GraduationCap, Target } from 'lucide-react';
import {
  fetchSurveyBatches, startSurveyBatch, markBatchDone, reopenBatch, deleteBatch, SurveyBatch,
} from '../../services/monitoringService';

const phTime = (iso: string) =>
  new Date(iso).toLocaleString('en-PH', { timeZone: 'Asia/Manila', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
const durationMin = (a: string, b: string | null) => {
  const ms = (b ? new Date(b).getTime() : Date.now()) - new Date(a).getTime();
  const m = Math.max(0, Math.round(ms / 60000));
  return m < 60 ? `${m} min` : `${Math.floor(m / 60)}h ${m % 60}m`;
};

export const BatchTrackerPanel: React.FC<{ pass: string; refreshKey: number }> = ({ pass, refreshKey }) => {
  const [rows, setRows] = useState<SurveyBatch[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [tick, setTick] = useState(0);

  // new-batch form
  const [section, setSection] = useState('');
  const [grade, setGrade] = useState('Grade 11');
  const [quota, setQuota] = useState('');
  const [formErr, setFormErr] = useState<string | null>(null);

  const load = async () => {
    const r = await fetchSurveyBatches(pass);
    if (r) { setRows(r); setFailed(false); } else setFailed(true);
  };
  useEffect(() => { void load(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [pass, refreshKey, tick]);
  // live refresh every 30s so the active batch count keeps climbing
  useEffect(() => { const t = setInterval(() => setTick((n) => n + 1), 30_000); return () => clearInterval(t); }, []);

  const active = (rows ?? []).find((b) => b.status === 'active') || null;
  const done = (rows ?? []).filter((b) => b.status !== 'active').sort((a, b) => a.batch_no - b.batch_no);
  const totals = useMemo(() => {
    const list = rows ?? [];
    return {
      batches: list.length,
      target: list.reduce((n, b) => n + b.quota, 0),
      answered: list.reduce((n, b) => n + b.submitted, 0),
    };
  }, [rows]);

  const batchName = (b: SurveyBatch) => b.label || `Batch ${b.batch_no}`;
  const onStart = async () => {
    setFormErr(null);
    const s = section.trim().toUpperCase();
    const q = parseInt(quota, 10);
    if (!s) return setFormErr('Enter a section (e.g. IC2AC).');
    if (!q || q < 1) return setFormErr('Enter how many students (e.g. 20).');
    if (active) return setFormErr('A section is still active. Mark it “Done” before starting a new one.');
    setBusy(true);
    const res = await startSurveyBatch(pass, s, grade, q);
    setBusy(false);
    if (!res.ok) return setFormErr(res.error === 'active_exists' ? 'A section is still active. Mark it Done first.' : 'Could not start. Please try again.');
    setSection(''); setQuota('');
    void load();
  };
  const act = async (fn: Promise<{ ok: boolean }>) => { setBusy(true); await fn; setBusy(false); void load(); };

  return (
    <div className="space-y-5">
      {/* Totals */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <p className="text-[13px] font-semibold text-slate-600">Total batches</p>
          <p className="mt-1 text-[40px] font-semibold leading-none tabular-nums text-slate-900">{rows ? totals.batches : '–'}</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <p className="text-[13px] font-semibold text-slate-600">Target students</p>
          <p className="mt-1 text-[40px] font-semibold leading-none tabular-nums text-slate-900">{rows ? totals.target : '–'}</p>
        </div>
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5">
          <p className="text-[13px] font-semibold text-emerald-800">Answered (all batches)</p>
          <p className="mt-1 text-[40px] font-semibold leading-none tabular-nums text-emerald-900">{rows ? totals.answered : '–'}</p>
        </div>
      </section>

      {/* New batch form */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5">
        <p className="text-[14px] font-bold text-slate-800">Add a batch</p>
        <p className="text-[12.5px] text-slate-500 mb-3">Enter the section, grade, and number of students. From the moment you start it, every survey submitted counts toward this section until you mark it “Done”.</p>
        <div className="grid grid-cols-1 sm:grid-cols-[160px_1fr_150px_auto] gap-3 items-end">
          <label className="block">
            <span className="text-[12px] font-semibold text-slate-600 inline-flex items-center gap-1"><Hash className="w-3.5 h-3.5" />Section</span>
            <input value={section} onChange={(e) => setSection(e.target.value.replace(/[^A-Za-z0-9-]/g, '').toUpperCase().slice(0, 12))} placeholder="IC2AC"
              className="mt-1 w-full h-10 px-3 rounded-lg border border-slate-300 text-[14px] uppercase tracking-wide focus:ring-2 focus:ring-sky-500 outline-none" />
          </label>
          <label className="block">
            <span className="text-[12px] font-semibold text-slate-600 inline-flex items-center gap-1"><GraduationCap className="w-3.5 h-3.5" />Grade level</span>
            <select value={grade} onChange={(e) => setGrade(e.target.value)}
              className="mt-1 w-full h-10 px-3 rounded-lg border border-slate-300 text-[14px] bg-white focus:ring-2 focus:ring-sky-500 outline-none">
              <option>Grade 11</option><option>Grade 12</option><option>Mixed (11 &amp; 12)</option>
            </select>
          </label>
          <label className="block">
            <span className="text-[12px] font-semibold text-slate-600 inline-flex items-center gap-1"><Target className="w-3.5 h-3.5" />No. of students</span>
            <input value={quota} onChange={(e) => setQuota(e.target.value.replace(/\D/g, '').slice(0, 4))} inputMode="numeric" placeholder="20"
              className="mt-1 w-full h-10 px-3 rounded-lg border border-slate-300 text-[14px] focus:ring-2 focus:ring-sky-500 outline-none" />
          </label>
          <button type="button" onClick={onStart} disabled={busy || !!active}
            className="h-10 px-4 rounded-lg bg-sky-600 hover:bg-sky-700 disabled:opacity-45 text-white text-[13.5px] font-semibold inline-flex items-center justify-center gap-1.5">
            <Play className="w-4 h-4" /> Start Batch
          </button>
        </div>
        {active && <p className="mt-2 text-[12.5px] text-amber-700">Section {batchName(active)} is still active. Mark it “Done” before starting a new one.</p>}
        {formErr && <p className="mt-2 text-[12.5px] text-rose-600">{formErr}</p>}
      </section>

      {/* Active batch */}
      {active && (() => {
        const pct = active.quota > 0 ? Math.min(100, Math.round((active.submitted / active.quota) * 100)) : 0;
        const remaining = Math.max(0, active.quota - active.submitted);
        const over = active.quota > 0 && active.submitted > active.quota;
        const complete = active.submitted >= active.quota && active.quota > 0;
        return (
          <section className="rounded-2xl border-2 border-sky-500 bg-sky-50/40 p-5">
            <div className="flex items-start justify-between gap-3 flex-wrap">
              <div>
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-sky-600 text-white text-[11.5px] font-bold uppercase tracking-wider">Active now</span>
                <p className="mt-1.5 text-[18px] font-bold text-slate-900">{batchName(active)} · {active.grade_level}</p>
                <p className="text-[12.5px] text-slate-500">Started: {phTime(active.started_at)} · {durationMin(active.started_at, null)} ago</p>
              </div>
              <div className="text-right">
                <p className="text-[44px] font-semibold leading-none tabular-nums text-slate-900">{active.submitted} <span className="text-[22px] text-slate-400">/ {active.quota}</span></p>
                <p className="text-[12.5px] text-slate-500">answered the survey · {active.accounts} created an account</p>
              </div>
            </div>
            <div className="mt-4 h-3 rounded-full bg-slate-200 overflow-hidden">
              <div className={`h-full rounded-full ${complete ? 'bg-emerald-500' : 'bg-sky-600'}`} style={{ width: `${pct}%` }} />
            </div>
            <div className="mt-3 flex items-center justify-between gap-3 flex-wrap">
              {over
                ? <span className="inline-flex items-center gap-1.5 text-[13.5px] font-bold text-emerald-700"><CheckCircle2 className="w-4 h-4" /> Complete · {active.submitted - active.quota} over target</span>
                : complete
                ? <span className="inline-flex items-center gap-1.5 text-[13.5px] font-bold text-emerald-700"><CheckCircle2 className="w-4 h-4" /> Complete ({active.submitted}/{active.quota})</span>
                : <span className="text-[13.5px] font-bold text-amber-700">{remaining} more to go</span>}
              <button type="button" disabled={busy} onClick={() => void act(markBatchDone(pass, active.id))}
                className="h-10 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-45 text-white text-[13.5px] font-semibold inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4" /> Mark Done
              </button>
            </div>
          </section>
        );
      })()}

      {/* Finished batches */}
      <section className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-100">
          <p className="text-[14px] font-bold text-slate-800">Finished batches</p>
        </div>
        {failed && !rows ? (
          <p className="px-5 py-4 text-[13px] text-amber-800">Could not load batches. Please press Refresh.</p>
        ) : !rows ? (
          <p className="px-5 py-4 text-[13px] text-slate-500">Loading…</p>
        ) : done.length === 0 ? (
          <p className="px-5 py-4 text-[13px] text-slate-500">No finished batches yet. They appear here once you press “Mark Done”.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-[13.5px]">
              <thead>
                <tr className="text-left text-[11.5px] uppercase tracking-wide text-slate-500 border-b border-slate-100">
                  <th className="px-5 py-2.5 font-semibold">Section</th>
                  <th className="px-3 py-2.5 font-semibold">Grade</th>
                  <th className="px-3 py-2.5 font-semibold text-center">Answered / Target</th>
                  <th className="px-3 py-2.5 font-semibold text-center">Accounts</th>
                  <th className="px-3 py-2.5 font-semibold">Finished</th>
                  <th className="px-3 py-2.5 font-semibold">Duration</th>
                  <th className="px-3 py-2.5 font-semibold text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {done.map((b) => {
                  const ok = b.submitted >= b.quota && b.quota > 0;
                  const over = b.quota > 0 && b.submitted > b.quota;
                  return (
                    <tr key={b.id} className="border-b border-slate-50 last:border-0">
                      <td className="px-5 py-3 font-bold text-slate-900">{batchName(b)}</td>
                      <td className="px-3 py-3 text-slate-600">{b.grade_level}</td>
                      <td className="px-3 py-3 text-center">
                        <span className="tabular-nums font-semibold text-slate-900">{b.submitted} / {b.quota}</span>{' '}
                        {over ? <span className="ml-1 text-emerald-700 font-semibold">+{b.submitted - b.quota}</span>
                          : ok ? <span className="ml-1 text-emerald-700 font-semibold">✓</span>
                          : <span className="ml-1 text-rose-600 font-semibold">short {Math.max(0, b.quota - b.submitted)}</span>}
                      </td>
                      <td className="px-3 py-3 text-center tabular-nums text-slate-600">{b.accounts}</td>
                      <td className="px-3 py-3 text-slate-600">{b.ended_at ? phTime(b.ended_at) : '—'}</td>
                      <td className="px-3 py-3 text-slate-600">{durationMin(b.started_at, b.ended_at)}</td>
                      <td className="px-3 py-3">
                        <div className="flex items-center justify-end gap-1.5">
                          <button type="button" disabled={busy} title="Reopen" onClick={() => void act(reopenBatch(pass, b.id))}
                            className="h-8 px-2.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 inline-flex items-center"><RotateCcw className="w-3.5 h-3.5" /></button>
                          <button type="button" disabled={busy} title="Delete" onClick={() => void act(deleteBatch(pass, b.id))}
                            className="h-8 px-2.5 rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50 inline-flex items-center"><Trash2 className="w-3.5 h-3.5" /></button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
