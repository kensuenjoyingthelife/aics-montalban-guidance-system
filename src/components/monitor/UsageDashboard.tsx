/**
 * Usage monitor dashboard (?mode=monitor). Research/demo only — not part of the manuscript.
 * Shows real portal usage from usage_events: respondents, visits, busy and quiet days,
 * what users did, devices. Charts are plain HTML/CSS (no chart library), view-only.
 */
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { BarChart3, LogOut, Printer, RefreshCw, Users, Smartphone, MousePointerClick, Repeat, Timer, FileText, Monitor, Laptop, Tablet, UserPlus, Search, ChevronLeft, ChevronRight, Download, Award, Mail, ClipboardList } from 'lucide-react';
import { fetchUsageSummary, fetchMonitorAccounts, fetchCertificateRequests, fetchMonitorGradeCounts, fetchSurveyResponses, CertificateRequestRow, MonitorGradeCount, MonitorAccount, SurveyResponseRow, UsageSummary } from '../../services/monitoringService';
import { SurveyResponsesPanel } from './SurveyResponsesPanel';
import { BatchTrackerPanel } from './BatchTrackerPanel';

const RANGES = [1, 7, 30, 90] as const;
const DAY_NAMES = ['', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const PAGE_NAMES: Record<string, string> = {
  landing: 'Guide page (before sign-in)',
  sign_in: 'Sign-in / Create account',
  home: 'Home',
  submit: 'Report form',
  history: 'My reports',
  chat: 'Chat with Guidance',
  me: 'Profile & settings',
};
const NAME: Record<string, string> = {
  android_app: 'Android app', website: 'Website', phone: 'Phone', computer: 'Computer', tablet: 'Tablet', unknown: 'Unknown',
};

const pct = (n: number, total: number) => (total > 0 ? Math.round((n / total) * 100) : 0);
const fmtSecs = (s: number) => (s < 60 ? `${s}s` : `${Math.floor(s / 60)}m ${String(s % 60).padStart(2, '0')}s`);
const hourLabel = (h: number) => `${((h + 11) % 12) + 1}${h < 12 ? 'am' : 'pm'}`;
const shortDate = (iso: string) => new Date(`${iso}T00:00:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
const longDate = (iso: string) => new Date(`${iso}T00:00:00`).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });

function manilaDay(offset: number): string {
  const d = new Date(Date.now() + 8 * 3600_000 - offset * 86400_000);
  return d.toISOString().slice(0, 10);
}

/* ---------- desktop app download (newest installer on GitHub Releases) ---------- */

const REPO = 'kensuenjoyingthelife/aics-montalban-guidance-system';
const INSTALLER = 'AICS-Guidance-Office-Setup.exe'; // same file name every release, so this link is always the newest
type Release = { version: string; date: string; sizeMb: string } | 'none' | null;

const DesktopAppCard: React.FC = () => {
  const [rel, setRel] = useState<Release>(null);
  useEffect(() => {
    let alive = true;
    fetch(`https://api.github.com/repos/${REPO}/releases/latest`)
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => {
        if (!alive) return;
        const asset = j?.assets?.find((a: { name: string }) => a.name === INSTALLER);
        if (!j || !asset) return setRel('none');
        setRel({
          version: String(j.name || j.tag_name),
          date: new Date(j.published_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }),
          sizeMb: (asset.size / 1048576).toFixed(0),
        });
      })
      .catch(() => { if (alive) setRel('none'); });
    return () => { alive = false; };
  }, []);
  return (
    <section className="rounded-2xl bg-white border border-slate-200 px-5 py-4 flex flex-wrap items-center justify-between gap-3 print:hidden" aria-label="Guidance Office desktop app">
      <div className="flex items-center gap-3 min-w-0">
        <div className="w-10 h-10 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center shrink-0"><Monitor className="w-5 h-5" aria-hidden /></div>
        <div className="min-w-0">
          <h2 className="text-[15px] font-semibold text-slate-900">Guidance Office desktop app (Windows)</h2>
          <p className="text-[13px] text-slate-500">
            {rel === null
              ? 'Checking the newest version…'
              : rel === 'none'
              ? 'No installer uploaded yet. It shows here after the next update.'
              : `Newest: ${rel.version} · ${rel.date} · ${rel.sizeMb} MB. Download, open the .exe, then follow the steps. Installing over the old one keeps its data.`}
          </p>
        </div>
      </div>
      {rel && rel !== 'none' && (
        <a
          href={`https://github.com/${REPO}/releases/latest/download/${INSTALLER}`}
          className="h-10 px-4 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-[14px] font-semibold inline-flex items-center gap-2 shrink-0 outline-none focus-visible:ring-2 focus-visible:ring-sky-500 focus-visible:ring-offset-2"
        >
          <Download className="w-4 h-4" aria-hidden /> Download installer (.exe)
        </a>
      )}
    </section>
  );
};

/* ---------- small building blocks ---------- */

const Card: React.FC<{ id?: string; title: string; hint?: string; children: React.ReactNode; className?: string }> = ({ id, title, hint, children, className = '' }) => (
  <section id={id} className={`scroll-mt-24 rounded-2xl bg-white border border-slate-200 p-5 break-inside-avoid ${className}`}>
    <h2 className="text-[15px] font-semibold text-slate-900">{title}</h2>
    {hint && <p className="text-[13px] text-slate-500 mt-0.5">{hint}</p>}
    <div className="mt-4">{children}</div>
  </section>
);

const Kpi: React.FC<{ icon: React.ElementType; label: string; value: string | number; note: string; href: string }> = ({ icon: Icon, label, value, note, href }) => (
  <a href={href} className="group rounded-2xl bg-white border border-slate-200 p-4 hover:border-sky-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 transition-colors">
    <div className="flex items-center gap-2 text-slate-500">
      <Icon className="w-4 h-4" aria-hidden />
      <span className="text-[13px] font-medium">{label}</span>
    </div>
    <p className="mt-2 text-[28px] leading-none font-semibold text-slate-900 tabular-nums">{value}</p>
    <p className="mt-1.5 text-[12px] text-slate-500 group-hover:text-sky-700">{note}</p>
  </a>
);

/** Horizontal bars: label, bar, number + percent. */
const BarList: React.FC<{ rows: { label: string; value: number; color?: string; sub?: string }[]; total?: number; unit: string }> = ({ rows, total, unit }) => {
  const max = Math.max(1, ...rows.map((r) => r.value));
  const sum = total ?? rows.reduce((a, r) => a + r.value, 0);
  return (
    <ul className="space-y-3">
      {rows.map((r) => (
        <li key={r.label}>
          <div className="flex items-baseline justify-between gap-3 text-[13px]">
            <span className="text-slate-700">{r.label}{r.sub && <span className="text-slate-400"> · {r.sub}</span>}</span>
            <span className="tabular-nums text-slate-900 font-medium whitespace-nowrap">{r.value} {unit} <span className="text-slate-400 font-normal">({pct(r.value, sum)}%)</span></span>
          </div>
          <div className="mt-1.5 h-2.5 rounded-full bg-slate-100 overflow-hidden">
            <div className={`h-full rounded-full ${r.color ?? 'bg-sky-500'}`} style={{ width: `${(r.value / max) * 100}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
};

/** Vertical column chart. Highlights one column; zero columns show a thin grey stub. */
const Columns: React.FC<{ items: { key: string; label: string; value: number; tip: string }[]; highlight?: string; low?: string; height?: number; everyNthLabel?: number }> = ({ items, highlight, low, height = 160, everyNthLabel = 1 }) => {
  const max = Math.max(1, ...items.map((i) => i.value));
  return (
    <div>
      <div className="flex items-end gap-[3px]" style={{ height }} role="img" aria-label={items.map((i) => i.tip).join('; ')}>
        {items.map((i) => (
          <div key={i.key} className="flex-1 min-w-0 h-full flex flex-col justify-end items-center group relative" title={i.tip}>
            {i.value > 0 && items.length <= 14 && <span className="text-[11px] tabular-nums text-slate-600 mb-1">{i.value}</span>}
            <div
              className={`w-full max-w-[44px] rounded-t-md ${i.value === 0 ? 'bg-slate-200' : i.key === highlight ? 'bg-sky-600' : i.key === low ? 'bg-amber-400' : 'bg-sky-300 group-hover:bg-sky-400'}`}
              style={{ height: i.value === 0 ? 3 : `${Math.max(4, (i.value / max) * 100)}%` }}
            />
          </div>
        ))}
      </div>
      <div className="relative h-6 mt-1.5 border-t border-slate-200" aria-hidden>
        {items.map((i, idx) => {
          if (idx % everyNthLabel !== 0) return null;
          const first = idx === 0;
          const last = idx === items.length - 1;
          const style: React.CSSProperties = last && !first
            ? { right: 0 }
            : { left: `${((idx + 0.5) / items.length) * 100}%`, transform: first ? 'translateX(-30%)' : 'translateX(-50%)' };
          return <span key={i.key} className="absolute top-1.5 text-[11px] text-slate-500 whitespace-nowrap" style={style}>{i.label}</span>;
        })}
      </div>
    </div>
  );
};

const Legend: React.FC<{ items: { color: string; label: string }[] }> = ({ items }) => (
  <div className="flex flex-wrap gap-x-4 gap-y-1 mt-3 text-[12px] text-slate-600">
    {items.map((l) => (
      <span key={l.label} className="inline-flex items-center gap-1.5"><span className={`w-2.5 h-2.5 rounded-sm ${l.color}`} />{l.label}</span>
    ))}
  </div>
);

/* ---------- page ---------- */

const DEVICE_META: Record<string, { label: string; icon: React.ElementType; color: string; soft: string }> = {
  phone: { label: 'Phone', icon: Smartphone, color: 'bg-sky-600', soft: 'bg-sky-50' },
  computer: { label: 'Computer', icon: Laptop, color: 'bg-indigo-500', soft: 'bg-indigo-50' },
  tablet: { label: 'Tablet', icon: Tablet, color: 'bg-teal-500', soft: 'bg-teal-50' },
};
const fmtDateTime = (iso: string | null) => (iso ? new Date(iso).toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' }) : '—');
const PAGE_SIZE = 15;

/** Phone vs computer vs tablet: three tiles, one split bar, one plain sentence. */
const DeviceSplit: React.FC<{ rows: { name: string; sessions: number; users: number }[] }> = ({ rows }) => {
  const by = (n: string) => rows.find((r) => r.name === n) ?? { name: n, sessions: 0, users: 0 };
  const list = ['phone', 'computer', 'tablet'].map(by);
  const total = list.reduce((a, r) => a + r.sessions, 0);
  const top = total > 0 ? list.reduce((b, r) => (r.sessions > b.sessions ? r : b)) : null;
  return (
    <div>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {list.map((r) => {
          const m = DEVICE_META[r.name];
          const Icon = m.icon;
          return (
            <div key={r.name} className={`rounded-xl ${m.soft} px-4 py-3`}>
              <div className="flex items-center gap-2 text-slate-600 text-[13px] font-medium"><Icon className="w-4 h-4" aria-hidden />{m.label}</div>
              <p className="mt-1.5 text-[26px] leading-none font-semibold tabular-nums text-slate-900">{pct(r.sessions, total)}%</p>
              <p className="mt-1 text-[12px] text-slate-500">{r.sessions} visits · {r.users} {r.users === 1 ? 'person' : 'people'}</p>
            </div>
          );
        })}
      </div>
      {total > 0 && (
        <div className="flex h-3 rounded-full overflow-hidden mt-4" role="img" aria-label={list.map((r) => `${DEVICE_META[r.name].label} ${pct(r.sessions, total)}%`).join(', ')}>
          {list.filter((r) => r.sessions > 0).map((r) => <div key={r.name} className={DEVICE_META[r.name].color} style={{ width: `${(r.sessions / total) * 100}%` }} />)}
        </div>
      )}
      <p className="mt-3 text-[13px] text-slate-600">
        {top ? <>Mas maraming gumagamit sa <b>{DEVICE_META[top.name].label}</b> ({pct(top.sessions, total)}% ng visits).</> : 'Wala pang visits.'}
      </p>
    </div>
  );
};

/* ---------- new users today (accounts created today, newest first, with time and gadget) ---------- */

const phDate = (iso: string) => new Date(new Date(iso).getTime() + 8 * 3600_000).toISOString().slice(0, 10);
const phTime = (iso: string) => new Date(iso).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Manila' });
const GADGET: Record<string, { label: string; icon: React.ElementType; cls: string }> = {
  phone: { label: 'Phone', icon: Smartphone, cls: 'bg-violet-50 text-violet-700 border-violet-200' },
  computer: { label: 'Computer', icon: Laptop, cls: 'bg-sky-50 text-sky-700 border-sky-200' },
  tablet: { label: 'Tablet', icon: Tablet, cls: 'bg-teal-50 text-teal-700 border-teal-200' },
};

/** Big counts: how many Grade 11 and Grade 12 students already made an account */
const GradeCountsCard: React.FC<{ pass: string; refreshKey: number }> = ({ pass, refreshKey }) => {
  const [rows, setRows] = useState<MonitorGradeCount[] | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let alive = true;
    void fetchMonitorGradeCounts(pass).then((r) => {
      if (!alive) return;
      if (r) { setRows(r); setFailed(false); } else setFailed(true);
    });
    return () => { alive = false; };
  }, [pass, refreshKey]);
  const pick = (g: string) => rows?.find((r) => r.grade === g) ?? { grade: g, accounts: 0, enrolled: 0, today: 0 };
  const total = (rows ?? []).reduce((n, r) => n + r.accounts, 0);
  return (
    <section id="sec-grades" aria-label="Accounts made per grade" className="grid grid-cols-1 sm:grid-cols-3 gap-3">
      {(['Grade 11', 'Grade 12'] as const).map((g) => {
        const r = pick(g);
        const pct = r.enrolled ? Math.round((r.accounts / r.enrolled) * 100) : 0;
        return (
          <div key={g} className="rounded-2xl border border-slate-200 bg-white p-5">
            <p className="text-[14px] font-semibold text-slate-700">{g} · accounts made</p>
            <p className="mt-1 text-[48px] font-semibold leading-none tabular-nums text-slate-900">{rows ? r.accounts : '–'}</p>
            <p className="mt-2 text-[13px] text-slate-600">
              {rows ? <>of {r.enrolled} students ({pct}%) · <b className="text-emerald-700">+{r.today} today</b></> : failed ? 'Hindi makuha. Pindutin ang Refresh.' : 'Loading…'}
            </p>
            <div className="mt-3 h-2 rounded-full bg-slate-100 overflow-hidden" aria-hidden>
              <div className="h-full bg-sky-600 rounded-full" style={{ width: pct + '%' }} />
            </div>
          </div>
        );
      })}
      <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5">
        <p className="text-[14px] font-semibold text-slate-700">Total accounts</p>
        <p className="mt-1 text-[48px] font-semibold leading-none tabular-nums text-slate-900">{rows ? total : '–'}</p>
        <p className="mt-2 text-[13px] text-slate-600">Grade 11 + Grade 12 · updates every minute</p>
      </div>
    </section>
  );
};

const NewUsersCard: React.FC<{ pass: string; refreshKey: number }> = ({ pass, refreshKey }) => {
  const [rows, setRows] = useState<MonitorAccount[] | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let alive = true;
    void fetchMonitorAccounts(pass).then((r) => {
      if (!alive) return;
      if (Array.isArray(r)) { setRows(r); setFailed(false); } else setFailed(true);
    });
    return () => { alive = false; };
  }, [pass, refreshKey]);

  const today = manilaDay(0);
  const yesterday = manilaDay(1);
  const list = useMemo(
    () => (rows ?? []).filter((r) => phDate(r.created_at) === today).sort((a, b) => b.created_at.localeCompare(a.created_at)),
    [rows, today],
  );
  const count = (d: string) => list.filter((r) => (r.device ?? '') === d).length;
  const yCount = (rows ?? []).filter((r) => phDate(r.created_at) === yesterday).length;
  const newest = list[0];
  const justNow = newest && Date.now() - new Date(newest.created_at).getTime() < 10 * 60_000;

  return (
    <Card id="sec-new" title="New users today" hint="Students who created their account today (Philippine time). Updates every minute.">
      {failed && !rows ? (
        <p className="text-[13px] text-amber-800">Hindi makuha ang new users ngayon. Check ang internet, tapos pindutin ang Refresh.</p>
      ) : !rows ? (
        <p className="text-[13px] text-slate-500">Loading new users…</p>
      ) : (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3">
              <p className="text-[12px] font-medium text-emerald-800">New today</p>
              <p className="text-[26px] font-semibold text-emerald-900 leading-tight">{list.length}</p>
            </div>
            <div className="rounded-xl border border-slate-200 p-3">
              <p className="text-[12px] font-medium text-slate-600 inline-flex items-center gap-1"><Smartphone className="w-3.5 h-3.5" aria-hidden /> On phone</p>
              <p className="text-[26px] font-semibold leading-tight">{count('phone')}</p>
            </div>
            <div className="rounded-xl border border-slate-200 p-3">
              <p className="text-[12px] font-medium text-slate-600 inline-flex items-center gap-1"><Laptop className="w-3.5 h-3.5" aria-hidden /> On computer</p>
              <p className="text-[26px] font-semibold leading-tight">{count('computer')}</p>
            </div>
            <div className="rounded-xl border border-slate-200 p-3">
              <p className="text-[12px] font-medium text-slate-600">Yesterday</p>
              <p className="text-[26px] font-semibold leading-tight text-slate-500">{yCount}</p>
            </div>
          </div>

          {list.length === 0 ? (
            <p className="mt-4 text-[13px] text-slate-500">Wala pang bagong account ngayong araw. Lalabas dito agad kapag may gumawa.</p>
          ) : (
            <>
              {justNow && newest && (
                <p role="status" className="mt-4 rounded-lg bg-emerald-600 text-white px-3 py-2 text-[13px] font-medium">
                  NEW USER using {(GADGET[newest.device ?? '']?.label ?? 'a device').toLowerCase()}: {newest.full_name} · {phTime(newest.created_at)}
                </p>
              )}
              <ul className="mt-4 divide-y divide-slate-100 max-h-[360px] overflow-y-auto">
                {list.map((r) => {
                  const g = GADGET[r.device ?? ''];
                  const Icon = g?.icon;
                  return (
                    <li key={r.student_number} className="py-2.5 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="w-16 shrink-0 text-[13px] tabular-nums text-slate-500">{phTime(r.created_at)}</span>
                        <div className="min-w-0">
                          <p className="text-[14px] font-medium text-slate-900 truncate">{r.full_name}</p>
                          <p className="text-[12px] text-slate-500">#{r.student_number}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-800 text-[11px] font-semibold">NEW</span>
                        {g && Icon ? (
                          <span className={`px-2 py-0.5 rounded-md border text-[12px] font-medium inline-flex items-center gap-1 ${g.cls}`}>
                            <Icon className="w-3.5 h-3.5" aria-hidden /> {g.label}
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-md border border-slate-200 text-[12px] text-slate-500" title="The gadget shows after the student opens the portal while signed in">Gadget not seen yet</span>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            </>
          )}
        </>
      )}
    </Card>
  );
};

/** Created accounts with names. The database checks the monitor password before sending names. */
const AccountsList: React.FC<{ pass: string; refreshKey: number }> = ({ pass, refreshKey }) => {
  const [rows, setRows] = useState<MonitorAccount[] | null>(null);
  const [state, setState] = useState<'loading' | 'ok' | 'wrong' | 'failed'>('loading');
  const [q, setQ] = useState('');
  const [page, setPage] = useState(0);

  useEffect(() => {
    let alive = true;
    void fetchMonitorAccounts(pass).then((r) => {
      if (!alive) return;
      if (r === 'wrong') setState('wrong');
      else if (!r) setState('failed');
      else { setRows(r); setState('ok'); }
    });
    return () => { alive = false; };
  }, [pass, refreshKey]);

  const filtered = useMemo(() => {
    const s = q.trim().toLowerCase();
    return (rows ?? []).filter((r) => !s || r.full_name.toLowerCase().includes(s) || r.student_number.toLowerCase().includes(s));
  }, [rows, q]);
  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const shown = filtered.slice(page * PAGE_SIZE, page * PAGE_SIZE + PAGE_SIZE);
  useEffect(() => { setPage(0); }, [q]);

  if (state === 'wrong') return <p className="text-[13px] text-amber-800">Hindi maipakita ang mga pangalan: nagbago ang monitor password. Mag-sign out at mag-sign in ulit.</p>;
  if (state === 'failed') return <p className="text-[13px] text-amber-800">Hindi makuha ang listahan ngayon. Check ang internet, tapos pindutin ang Refresh.</p>;
  if (state === 'loading') return <p className="text-[13px] text-slate-500">Loading accounts…</p>;

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
        <p className="text-[13px] text-slate-600"><b className="text-slate-900 text-[15px] tabular-nums">{rows?.length ?? 0}</b> accounts created{q && <> · {filtered.length} match</>}</p>
        <label className="relative print:hidden">
          <span className="sr-only">Search name or student number</span>
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" aria-hidden />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name or student no."
            className="h-9 w-64 max-w-full pl-9 pr-3 rounded-lg border border-slate-200 text-[13px] outline-none focus:border-sky-500 focus:ring-2 focus:ring-sky-100" />
        </label>
      </div>
      {filtered.length === 0 ? (
        <p className="text-[13px] text-slate-500 py-6 text-center">{rows?.length ? 'Walang tugma sa hinanap mo.' : 'Wala pang nakagawa ng account.'}</p>
      ) : (
        <div className="overflow-x-auto -mx-5 px-5">
          <table className="w-full text-[13px] min-w-[720px]">
            <thead>
              <tr className="text-left text-slate-500 border-b border-slate-200">
                <th className="py-2 pr-3 font-medium w-10">#</th>
                <th className="py-2 pr-3 font-medium">Name</th>
                <th className="py-2 pr-3 font-medium">Student no.</th>
                <th className="py-2 pr-3 font-medium">Account created</th>
                <th className="py-2 pr-3 font-medium">Last used</th>
                <th className="py-2 pr-3 font-medium text-right">Visits</th>
                <th className="py-2 font-medium">Device</th>
              </tr>
            </thead>
            <tbody>
              {shown.map((r, i) => (
                <tr key={r.student_number} className="border-b border-slate-100 last:border-0">
                  <td className="py-2.5 pr-3 text-slate-400 tabular-nums">{page * PAGE_SIZE + i + 1}</td>
                  <td className="py-2.5 pr-3 text-slate-900 font-medium">
                    {r.full_name}
                    {r.practice && <span className="ml-2 px-1.5 py-0.5 rounded bg-slate-100 text-slate-500 text-[11px] font-normal">Practice</span>}
                    {r.status.toLowerCase() !== 'active' && <span className="ml-2 px-1.5 py-0.5 rounded bg-amber-50 text-amber-700 text-[11px] font-normal capitalize">{r.status}</span>}
                  </td>
                  <td className="py-2.5 pr-3 text-slate-600 tabular-nums">{r.student_number}</td>
                  <td className="py-2.5 pr-3 text-slate-600">{fmtDateTime(r.created_at)}</td>
                  <td className="py-2.5 pr-3 text-slate-600">{r.last_active ? fmtDateTime(r.last_active) : <span className="text-slate-400">Not yet tracked</span>}</td>
                  <td className="py-2.5 pr-3 text-slate-900 tabular-nums text-right">{r.visits}</td>
                  <td className="py-2.5 text-slate-600">{r.device ? DEVICE_META[r.device]?.label ?? r.device : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {pages > 1 && (
        <div className="flex items-center justify-end gap-2 mt-3 print:hidden">
          <span className="text-[12px] text-slate-500 mr-1">Page {page + 1} of {pages}</span>
          <button type="button" aria-label="Previous page" disabled={page === 0} onClick={() => setPage(page - 1)} className="h-8 w-8 rounded-lg border border-slate-200 inline-flex items-center justify-center disabled:opacity-40 hover:bg-slate-50"><ChevronLeft className="w-4 h-4" /></button>
          <button type="button" aria-label="Next page" disabled={page >= pages - 1} onClick={() => setPage(page + 1)} className="h-8 w-8 rounded-lg border border-slate-200 inline-flex items-center justify-center disabled:opacity-40 hover:bg-slate-50"><ChevronRight className="w-4 h-4" /></button>
        </div>
      )}
      <p className="mt-3 text-[12px] text-slate-500">"Last used" at "Visits" ay nagsimulang bilangin noong Dec 3, 2026.</p>
    </div>
  );
};

// Certificates tab hidden for now (user, 2026-12-16). Set to true to show it again.
const SHOW_CERTIFICATES = false;

export const UsageDashboard: React.FC<{ onLogout: () => void; pass: string }> = ({ onLogout, pass }) => {
  const [monitorPage, setMonitorPage] = useState<'overview' | 'certificates' | 'questionnaire' | 'batches'>(() => {
    if (typeof window !== 'undefined') {
      const tab = new URLSearchParams(window.location.search).get('tab');
      if (tab === 'questionnaire' || tab === 'survey') return 'questionnaire';
      if (SHOW_CERTIFICATES && tab === 'certificates') return 'certificates';
    }
    return 'overview';
  });
  const [certRows, setCertRows] = useState<CertificateRequestRow[] | null>(null);
  const [surveyRows, setSurveyRows] = useState<SurveyResponseRow[] | null>(null);
  const [certSearch, setCertSearch] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);
  const [days, setDays] = useState<(typeof RANGES)[number]>(30);
  const [data, setData] = useState<UsageSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [updatedAt, setUpdatedAt] = useState<Date | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setRefreshKey((k) => k + 1);
    const [u, certs, surveys] = await Promise.all([
      fetchUsageSummary(days),
      fetchCertificateRequests(),
      fetchSurveyResponses(pass),
    ]);
    setFailed(!u);
    if (u) setData(u);
    setCertRows(certs);
    setSurveyRows(surveys);
    setUpdatedAt(new Date());
    setLoading(false);
  }, [days, pass]);

  useEffect(() => {
    void load();
    const t = setInterval(() => { if (document.visibilityState === 'visible') void load(); }, 60_000);
    const onStorage = (e: StorageEvent) => {
      if (e.key === 'aics_survey_responses_local_v1') void fetchSurveyResponses(pass).then(setSurveyRows);
    };
    window.addEventListener('storage', onStorage);
    return () => {
      clearInterval(t);
      window.removeEventListener('storage', onStorage);
    };
  }, [load]);

  /* Every day in range, including days with no users. */
  const dailyFull = useMemo(() => {
    const map = new Map((data?.daily ?? []).map((d) => [d.date, d]));
    return Array.from({ length: days }, (_, i) => {
      const date = manilaDay(days - 1 - i);
      return map.get(date) ?? { date, users: 0, sessions: 0, reports: 0 };
    });
  }, [data, days]);

  const dayStats = useMemo(() => {
    const used = dailyFull.filter((d) => d.users > 0);
    const busiest = used.reduce<typeof used[number] | null>((b, d) => (!b || d.users > b.users ? d : b), null);
    const quietest = used.reduce<typeof used[number] | null>((b, d) => (!b || d.users < b.users ? d : b), null);
    return { busiest, quietest: used.length > 1 ? quietest : null, zeroDays: dailyFull.length - used.length, activeDays: used.length };
  }, [dailyFull]);

  const weekday = useMemo(() => {
    const map = new Map((data?.weekday ?? []).map((w) => [w.dow, w.sessions]));
    const rows = [1, 2, 3, 4, 5, 6, 7].map((d) => ({ dow: d, sessions: map.get(d) ?? 0 }));
    const nonZero = rows.filter((r) => r.sessions > 0);
    const top = nonZero.reduce<typeof rows[number] | null>((b, r) => (!b || r.sessions > b.sessions ? r : b), null);
    const low = nonZero.length > 1 ? nonZero.reduce((b, r) => (r.sessions < b.sessions ? r : b)) : null;
    return { rows, top, low, none: rows.filter((r) => r.sessions === 0).map((r) => DAY_NAMES[r.dow]) };
  }, [data]);

  const hours = useMemo(() => {
    const map = new Map((data?.hours ?? []).map((h) => [h.hour, h.sessions]));
    const rows = Array.from({ length: 24 }, (_, h) => ({ hour: h, sessions: map.get(h) ?? 0 }));
    const top = rows.reduce((b, r) => (r.sessions > b.sessions ? r : b), rows[0]);
    return { rows, top: top.sessions > 0 ? top : null };
  }, [data]);

  const t = data?.totals;
  const b = data?.behavior;
  const behaviorTotal = b ? b.reported + b.chatted + b.scrolled + b.opened_only : 0;
  const empty = !loading && data && t?.sessions === 0;

  const behaviorRows = b ? [
    { label: 'Sent a report', value: b.reported, color: 'bg-sky-600' },
    { label: 'Chatted with Guidance', value: b.chatted, color: 'bg-indigo-500' },
    { label: 'Browsed / scrolled only', value: b.scrolled, color: 'bg-teal-500' },
    { label: 'Opened only, then left', value: b.opened_only, color: 'bg-slate-400' },
  ] : [];

  return (
    <div className="min-h-screen w-full bg-slate-50 text-slate-900 font-sans print:bg-white">
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200 print:static">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-sky-600 text-white flex items-center justify-center shrink-0"><BarChart3 className="w-5 h-5" aria-hidden /></div>
            <div className="min-w-0">
              <h1 className="text-[16px] font-semibold leading-tight">Portal Usage Monitor</h1>
              <p className="text-[12px] text-slate-500 truncate">AICS Montalban · student portal (website + Android app) · view only</p>
            </div>
          </div>
          <div className="flex items-center gap-2 print:hidden">
            <button type="button" onClick={() => void load()} disabled={loading} className="h-9 px-3 rounded-lg border border-slate-200 bg-white text-[13px] font-medium text-slate-700 hover:bg-slate-50 inline-flex items-center gap-1.5 disabled:opacity-60 focus-visible:ring-2 focus-visible:ring-sky-500 outline-none">
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} aria-hidden /> <span className="hidden sm:inline">Refresh</span>
            </button>
            <button type="button" onClick={() => window.print()} className="h-9 px-3 rounded-lg border border-slate-200 bg-white text-[13px] font-medium text-slate-700 hover:bg-slate-50 inline-flex items-center gap-1.5 focus-visible:ring-2 focus-visible:ring-sky-500 outline-none">
              <Printer className="w-4 h-4" aria-hidden /> <span className="hidden sm:inline">Print / PDF</span>
            </button>
            <button type="button" onClick={onLogout} className="h-9 px-3 rounded-lg text-[13px] font-medium text-slate-600 hover:bg-slate-100 inline-flex items-center gap-1.5 focus-visible:ring-2 focus-visible:ring-sky-500 outline-none">
              <LogOut className="w-4 h-4" aria-hidden /> <span className="hidden sm:inline">Sign out</span>
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-6 space-y-5">
        {/* Page Switcher: Usage Overview vs. Certificate Participants */}
        <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
          <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 shadow-xs">
            <button
              type="button"
              onClick={() => setMonitorPage('overview')}
              className={`h-9 px-4 rounded-lg text-[13.5px] font-semibold inline-flex items-center gap-2 transition-colors ${
                monitorPage === 'overview' ? 'bg-sky-600 text-white' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <BarChart3 className="w-4 h-4" />
              <span>Usage Overview</span>
            </button>
            {SHOW_CERTIFICATES && (<button
              type="button"
              onClick={() => setMonitorPage('certificates')}
              className={`h-9 px-4 rounded-lg text-[13.5px] font-semibold inline-flex items-center gap-2 transition-colors ${
                monitorPage === 'certificates' ? 'bg-sky-600 text-white' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <Award className="w-4 h-4" />
              <span>Certificates</span>
              <span className={`px-2 py-0.5 rounded-full text-[11px] font-bold tabular-nums ${
                monitorPage === 'certificates' ? 'bg-white/20 text-white' : 'bg-sky-100 text-sky-700'
              }`}>
                {certRows ? certRows.length : '–'}
              </span>
            </button>)}
            <button
              type="button"
              onClick={() => setMonitorPage('questionnaire')}
              className={`h-9 px-4 rounded-lg text-[13.5px] font-semibold inline-flex items-center gap-2 transition-colors ${
                monitorPage === 'questionnaire' ? 'bg-[#5B35D5] text-white' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <ClipboardList className="w-4 h-4" />
              <span>Questionnaire</span>
              <span className={`px-2 py-0.5 rounded-full text-[11px] font-bold tabular-nums ${
                monitorPage === 'questionnaire' ? 'bg-white/20 text-white' : 'bg-[#5B35D5]/12 text-[#5B35D5]'
              }`}>
                {surveyRows ? surveyRows.length : '–'}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setMonitorPage('batches')}
              className={`h-9 px-4 rounded-lg text-[13.5px] font-semibold inline-flex items-center gap-2 transition-colors ${
                monitorPage === 'batches' ? 'bg-sky-600 text-white' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <Users className="w-4 h-4" />
              <span>Batches</span>
            </button>
          </div>
          <p className="text-[12px] text-slate-500">
            {updatedAt ? `Updated ${updatedAt.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })} · refreshes every minute` : 'Loading…'}
          </p>
        </div>

        {monitorPage === 'batches' ? (
          <BatchTrackerPanel pass={pass} refreshKey={refreshKey} />
        ) : monitorPage === 'questionnaire' ? (
          <SurveyResponsesPanel rows={surveyRows ?? []} />
        ) : monitorPage === 'certificates' ? (
          <div className="space-y-5">
            {/* Summary KPIs */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              <Kpi
                icon={Award}
                label="Total Certificate Participants"
                value={certRows ? certRows.length : '–'}
                note="Students who submitted Full Name & Gmail on Sign Out"
                href="#cert-list"
              />
              <Kpi
                icon={Mail}
                label="Ready to Issue"
                value={certRows ? certRows.filter((r) => r.status !== 'sent').length : '–'}
                note="Waiting for Certificate of Participation batch send"
                href="#cert-list"
              />
              <Kpi
                icon={Users}
                label="Sent to Gmail"
                value={certRows ? certRows.filter((r) => r.status === 'sent').length : '–'}
                note="Already emailed to student Gmail"
                href="#cert-list"
              />
            </div>

            <Card
              id="cert-list"
              title="Certificate of Participation — Participant List"
              hint="Automatically collected when students sign out. Ready for batch Certificate generation and Gmail delivery."
            >
              {certRows === null ? (
                <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-[13px] text-amber-900">
                  Run <code>supabase/certificate-requests.sql</code> in Supabase SQL Editor to activate live Certificate collection.
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <p className="text-[13px] text-slate-600">
                      Total collected: <b className="text-slate-900 text-[15px] tabular-nums">{certRows.length}</b> student{certRows.length === 1 ? '' : 's'}
                    </p>
                    <label className="relative w-full sm:w-72">
                      <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" aria-hidden />
                      <input
                        type="search"
                        value={certSearch}
                        onChange={(e) => setCertSearch(e.target.value)}
                        placeholder="Search name, student #, or Gmail…"
                        className="w-full h-9 pl-9 pr-3 rounded-lg border border-slate-200 bg-white text-[13px] outline-none focus:border-sky-500 focus:ring-2 focus:ring-sky-500/20"
                      />
                    </label>
                  </div>

                  {(() => {
                    const q = certSearch.trim().toLowerCase();
                    const filtered = q
                      ? certRows.filter((r) =>
                          `${r.formatted_full_name} ${r.student_number} ${r.gmail} ${r.grade_section} ${r.certificate_code}`
                            .toLowerCase()
                            .includes(q)
                        )
                      : certRows;

                    if (filtered.length === 0) {
                      return (
                        <p className="text-[13px] text-slate-500 py-6 text-center">
                          {certRows.length === 0
                            ? 'Wala pang nag-sign out gamit ang Certificate form.'
                            : 'Walang tumugma sa hinahanap mo.'}
                        </p>
                      );
                    }

                    return (
                      <div className="overflow-x-auto">
                        <table className="w-full text-[13px] min-w-[780px]">
                          <thead>
                            <tr className="border-b border-slate-200 text-left text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                              <th className="py-2 pr-3">#</th>
                              <th className="py-2 pr-3">Full Name (LAST, FIRST, MIDDLE)</th>
                              <th className="py-2 pr-3">Student #</th>
                              <th className="py-2 pr-3">Grade &amp; Section</th>
                              <th className="py-2 pr-3">Gmail Address</th>
                              <th className="py-2 pr-3">Certificate ID</th>
                              <th className="py-2 text-right">Status</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {filtered.map((r, i) => (
                              <tr key={r.id} className="hover:bg-slate-50/70">
                                <td className="py-2.5 pr-3 text-slate-400 tabular-nums">{i + 1}</td>
                                <td className="py-2.5 pr-3 font-semibold text-slate-900">{r.formatted_full_name}</td>
                                <td className="py-2.5 pr-3 text-slate-600 tabular-nums">{r.student_number}</td>
                                <td className="py-2.5 pr-3 text-slate-600">{r.grade_section || '—'}</td>
                                <td className="py-2.5 pr-3 text-sky-700 font-medium">{r.gmail}</td>
                                <td className="py-2.5 pr-3 text-slate-500 font-mono text-[12px]">{r.certificate_code}</td>
                                <td className="py-2.5 text-right">
                                  <span
                                    className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                                      r.status === 'sent'
                                        ? 'bg-emerald-100 text-emerald-800'
                                        : 'bg-amber-100 text-amber-800'
                                    }`}
                                  >
                                    {r.status === 'sent' ? 'Sent' : 'Ready'}
                                  </span>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    );
                  })()}
                </div>
              )}
            </Card>
          </div>
        ) : (
          <>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div role="group" aria-label="Date range" className="inline-flex rounded-lg border border-slate-200 bg-white p-1 print:hidden">
            {RANGES.map((r) => (
              <button key={r} type="button" onClick={() => setDays(r)} aria-pressed={days === r}
                className={`h-8 px-3 rounded-md text-[13px] font-medium outline-none focus-visible:ring-2 focus-visible:ring-sky-500 ${days === r ? 'bg-sky-600 text-white' : 'text-slate-600 hover:bg-slate-100'}`}>
                {r === 1 ? 'Today' : `Last ${r} days`}
              </button>
            ))}
          </div>
          <p className="text-[12px] text-slate-500 print:inline hidden">
            {days === 1 ? 'Today' : `Last ${days} days`}
          </p>
        </div>

        {failed && (
          <div role="alert" className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-[13px] text-amber-900">
            Hindi makuha ang usage data ngayon. Check ang internet, tapos pindutin ang <b>Refresh</b>.
          </div>
        )}

        {empty && (
          <div className="rounded-xl border border-sky-200 bg-sky-50 px-4 py-3 text-[13px] text-sky-900">
            Wala pang nagbukas ng portal {days === 1 ? 'ngayong araw' : `sa loob ng ${days} araw`}. Magsisimula itong magbilang kapag may nag-open ng website o Android app
            (nagsimula ang pagbibilang noong Dec 3, 2026).
          </div>
        )}

        <GradeCountsCard pass={pass} refreshKey={refreshKey} />

        <NewUsersCard pass={pass} refreshKey={refreshKey} />

        <DesktopAppCard />

        {/* KPIs */}
        <div className="grid grid-cols-2 lg:grid-cols-6 gap-3">
          <Kpi icon={Users} label="Respondents" value={t?.students ?? '–'} note="Students who signed in" href="#sec-days" />
          <Kpi icon={UserPlus} label="Accounts created" value={data?.accounts ?? '–'} note="See the names below" href="#sec-accounts" />
          <Kpi icon={MousePointerClick} label="Visits" value={t?.sessions ?? '–'} note="Times the portal was opened" href="#sec-days" />
          <Kpi icon={Repeat} label="Came back" value={t?.returning ?? '–'} note="Used it on 2+ different days" href="#sec-freq" />
          <Kpi icon={Timer} label="Avg. visit" value={data ? fmtSecs(data.avg_session_secs) : '–'} note="Time spent per visit" href="#sec-pages" />
          <Kpi icon={FileText} label="Reports sent" value={t?.reports ?? '–'} note="Through the portal" href="#sec-do" />
        </div>

        {/* Daily */}
        <Card id="sec-days" title="Users per day" hint="How many different people used the portal each day (Philippine time).">
          <Columns
            height={180}
            everyNthLabel={days === 7 ? 1 : days === 30 ? 5 : 15}
            highlight={dayStats.busiest?.date}
            low={dayStats.quietest?.date}
            items={dailyFull.map((d) => ({ key: d.date, label: days === 7 ? longDate(d.date).split(',')[0] : shortDate(d.date), value: d.users, tip: `${longDate(d.date)}: ${d.users} users, ${d.sessions} visits, ${d.reports} reports` }))}
          />
          <div className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-3 text-[13px]">
            <div className="rounded-xl bg-sky-50 px-3 py-2.5"><p className="text-slate-500">Busiest day</p><p className="font-semibold text-slate-900">{dayStats.busiest ? `${longDate(dayStats.busiest.date)} · ${dayStats.busiest.users} ${dayStats.busiest.users === 1 ? "user" : "users"}` : 'None yet'}</p></div>
            <div className="rounded-xl bg-amber-50 px-3 py-2.5"><p className="text-slate-500">Quietest day (with users)</p><p className="font-semibold text-slate-900">{dayStats.quietest ? `${longDate(dayStats.quietest.date)} · ${dayStats.quietest.users} ${dayStats.quietest.users === 1 ? "user" : "users"}` : 'None yet'}</p></div>
            <div className="rounded-xl bg-slate-100 px-3 py-2.5"><p className="text-slate-500">Days with no users</p><p className="font-semibold text-slate-900">{dayStats.zeroDays} of {days} days</p></div>
          </div>
          <Legend items={[{ color: 'bg-sky-600', label: 'Busiest' }, { color: 'bg-amber-400', label: 'Quietest' }, { color: 'bg-slate-200', label: 'No users' }]} />
        </Card>

        <div className="grid lg:grid-cols-3 gap-5">
          <Card id="sec-devices" className="lg:col-span-2" title="Phone or computer" hint={`Which device people use the most. ${t?.devices ?? 0} different devices opened the portal.`}>
            {data && <DeviceSplit rows={data.device} />}
          </Card>
          <Card title="App or website" hint="Visits by where the portal was opened.">
            {data && <BarList unit="visits" rows={data.platform.map((p) => ({ label: NAME[p.name] ?? p.name, value: p.sessions, color: p.name === 'android_app' ? 'bg-emerald-500' : 'bg-sky-500' }))} />}
          </Card>
        </div>

        <div className="grid lg:grid-cols-2 gap-5">
          <Card title="Busy days of the week" hint="Visits by day of the week.">
            <Columns
              highlight={weekday.top ? String(weekday.top.dow) : undefined}
              low={weekday.low ? String(weekday.low.dow) : undefined}
              items={weekday.rows.map((r) => ({ key: String(r.dow), label: DAY_NAMES[r.dow].slice(0, 3), value: r.sessions, tip: `${DAY_NAMES[r.dow]}: ${r.sessions} visits` }))}
            />
            <p className="mt-3 text-[13px] text-slate-600">
              {weekday.top ? <>Most used on <b>{DAY_NAMES[weekday.top.dow]}</b>{weekday.low && <>, least on <b>{DAY_NAMES[weekday.low.dow]}</b></>}.</> : 'No visits yet.'}
              {weekday.none.length > 0 && weekday.top && <> No visits on {weekday.none.join(', ')}.</>}
            </p>
          </Card>

          <Card title="Busy hours" hint="When visits start during the day.">
            <Columns
              everyNthLabel={3}
              highlight={hours.top ? String(hours.top.hour) : undefined}
              items={hours.rows.map((r) => ({ key: String(r.hour), label: hourLabel(r.hour), value: r.sessions, tip: `${hourLabel(r.hour)}: ${r.sessions} visits` }))}
            />
            <p className="mt-3 text-[13px] text-slate-600">
              {hours.top ? <>Peak hour: <b>{hourLabel(hours.top.hour)}–{hourLabel((hours.top.hour + 1) % 24)}</b> ({hours.top.sessions} visits).</> : 'No visits yet.'}
            </p>
          </Card>
        </div>

        {/* What they did */}
        <div className="grid lg:grid-cols-2 gap-5">
          <Card id="sec-do" title="What users did" hint="Each visit is counted once, by the most important thing done.">
            {behaviorTotal > 0 && (
              <div className="flex h-4 rounded-full overflow-hidden mb-5" role="img" aria-label={behaviorRows.map((r) => `${r.label} ${pct(r.value, behaviorTotal)}%`).join(', ')}>
                {behaviorRows.filter((r) => r.value > 0).map((r) => <div key={r.label} className={r.color} style={{ width: `${pct(r.value, behaviorTotal)}%` }} title={`${r.label}: ${r.value}`} />)}
              </div>
            )}
            <BarList unit="visits" rows={behaviorRows} />
          </Card>

          <Card title="From opening to sending a report" hint="How many visits reached each step.">
            {data && (
              <BarList unit="visits" total={data.funnel.opened} rows={[
                { label: '1. Opened the portal', value: data.funnel.opened, color: 'bg-sky-300' },
                { label: '2. Signed in', value: data.funnel.logged_in, color: 'bg-sky-400' },
                { label: '3. Opened the report form', value: data.funnel.opened_report, color: 'bg-sky-500' },
                { label: '4. Sent a report', value: data.funnel.submitted, color: 'bg-sky-700' },
              ]} />
            )}
            <p className="mt-3 text-[12px] text-slate-500">Percent is out of all visits.</p>
          </Card>
        </div>

        <div className="grid lg:grid-cols-2 gap-5">
          <Card id="sec-pages" title="Pages opened" hint="Times each page was opened and average time spent on it.">
            {data && data.pages.length > 0 ? (
              <BarList unit="views" rows={data.pages.map((p) => ({ label: PAGE_NAMES[p.page] ?? p.page, sub: `avg ${fmtSecs(p.avg_secs)}`, value: p.views, color: 'bg-teal-500' }))} />
            ) : <p className="text-[13px] text-slate-500">No page views yet.</p>}
          </Card>

          <Card id="sec-freq" title="How often each person uses it" hint="Number of visits per person in this range.">
            {data && (() => {
              const map = new Map(data.frequency.map((f) => [f.bucket, f.users]));
              return (
                <BarList unit="people" rows={[1, 2, 3, 4, 5].map((n) => ({ label: n === 5 ? '5 or more visits' : `${n} visit${n > 1 ? 's' : ''}`, value: map.get(n) ?? 0, color: 'bg-indigo-500' }))} />
              );
            })()}
          </Card>
        </div>

        <Card id="sec-accounts" title="Accounts created" hint="Students who made a portal account, newest first (all time).">
          <AccountsList pass={pass} refreshKey={refreshKey} />
        </Card>

        <Card title="Concerns by category (all time)" hint={`${data?.concerns ?? 0} concerns sent through the portal.`}>
          {data && data.categories.length > 0 ? <BarList unit="" rows={data.categories.map((c) => ({ ...c, color: 'bg-rose-400' }))} /> : <p className="text-[13px] text-slate-500">Wala pang concerns.</p>}
        </Card>

        <p className="flex items-start gap-2 text-[12px] text-slate-500 pb-6">
          <Monitor className="w-4 h-4 mt-px shrink-0" aria-hidden />
          Hindi nire-record ang laman ng reports, chat, IP address o location. Lumalabas lang ang mga pangalan kapag tama ang monitor password. Hindi kasama ang staff app at ang page na ito.
        </p>
          </>
        )}
      </main>
    </div>
  );
};

export default UsageDashboard;
