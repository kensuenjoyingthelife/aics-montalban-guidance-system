/**
 * Usage monitor dashboard (?mode=monitor). Research/demo only — not part of the manuscript.
 * Shows real portal usage from usage_events: respondents, visits, busy and quiet days,
 * what users did, devices. Charts are plain HTML/CSS (no chart library), view-only.
 */
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { BarChart3, LogOut, Printer, RefreshCw, Users, Smartphone, MousePointerClick, Repeat, Timer, FileText, Monitor } from 'lucide-react';
import { fetchUsageSummary, UsageSummary } from '../../services/monitoringService';

const RANGES = [7, 30, 90] as const;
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

export const UsageDashboard: React.FC<{ onLogout: () => void }> = ({ onLogout }) => {
  const [days, setDays] = useState<(typeof RANGES)[number]>(30);
  const [data, setData] = useState<UsageSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [updatedAt, setUpdatedAt] = useState<Date | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    const u = await fetchUsageSummary(days);
    setFailed(!u);
    if (u) setData(u);
    setUpdatedAt(new Date());
    setLoading(false);
  }, [days]);

  useEffect(() => {
    void load();
    const t = setInterval(() => { if (document.visibilityState === 'visible') void load(); }, 60_000);
    return () => clearInterval(t);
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
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div role="group" aria-label="Date range" className="inline-flex rounded-lg border border-slate-200 bg-white p-1 print:hidden">
            {RANGES.map((r) => (
              <button key={r} type="button" onClick={() => setDays(r)} aria-pressed={days === r}
                className={`h-8 px-3 rounded-md text-[13px] font-medium outline-none focus-visible:ring-2 focus-visible:ring-sky-500 ${days === r ? 'bg-sky-600 text-white' : 'text-slate-600 hover:bg-slate-100'}`}>
                Last {r} days
              </button>
            ))}
          </div>
          <p className="text-[12px] text-slate-500">
            <span className="hidden print:inline">Last {days} days · </span>
            {updatedAt ? `Updated ${updatedAt.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })} · refreshes every minute` : 'Loading…'}
          </p>
        </div>

        {failed && (
          <div role="alert" className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-[13px] text-amber-900">
            Hindi makuha ang usage data ngayon. Check ang internet, tapos pindutin ang <b>Refresh</b>.
          </div>
        )}

        {empty && (
          <div className="rounded-xl border border-sky-200 bg-sky-50 px-4 py-3 text-[13px] text-sky-900">
            Wala pang nagbukas ng portal sa loob ng {days} araw. Magsisimula itong magbilang kapag may nag-open ng website o Android app
            (nagsimula ang pagbibilang noong Dec 3, 2026).
          </div>
        )}

        {/* KPIs */}
        <div className="grid grid-cols-2 lg:grid-cols-6 gap-3">
          <Kpi icon={Users} label="Respondents" value={t?.students ?? '–'} note="Students who signed in" href="#sec-days" />
          <Kpi icon={Smartphone} label="Devices" value={t?.devices ?? '–'} note="Phones/PCs that opened it" href="#sec-devices" />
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
            <div className="rounded-xl bg-sky-50 px-3 py-2.5"><p className="text-slate-500">Busiest day</p><p className="font-semibold text-slate-900">{dayStats.busiest ? `${longDate(dayStats.busiest.date)} · ${dayStats.busiest.users} users` : 'None yet'}</p></div>
            <div className="rounded-xl bg-amber-50 px-3 py-2.5"><p className="text-slate-500">Quietest day (with users)</p><p className="font-semibold text-slate-900">{dayStats.quietest ? `${longDate(dayStats.quietest.date)} · ${dayStats.quietest.users} users` : 'None yet'}</p></div>
            <div className="rounded-xl bg-slate-100 px-3 py-2.5"><p className="text-slate-500">Days with no users</p><p className="font-semibold text-slate-900">{dayStats.zeroDays} of {days} days</p></div>
          </div>
          <Legend items={[{ color: 'bg-sky-600', label: 'Busiest' }, { color: 'bg-amber-400', label: 'Quietest' }, { color: 'bg-slate-200', label: 'No users' }]} />
        </Card>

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

        <div className="grid lg:grid-cols-3 gap-5">
          <Card id="sec-devices" title="App or website" hint="Visits by where the portal was opened.">
            {data && <BarList unit="visits" rows={data.platform.map((p) => ({ label: NAME[p.name] ?? p.name, value: p.sessions, color: p.name === 'android_app' ? 'bg-emerald-500' : 'bg-sky-500' }))} />}
          </Card>
          <Card title="Device type" hint="Visits by kind of device.">
            {data && <BarList unit="visits" rows={data.device.map((p) => ({ label: NAME[p.name] ?? p.name, value: p.sessions, color: 'bg-slate-500' }))} />}
          </Card>
          <Card title="Accounts & concerns (all time)" hint="From the portal database.">
            <div className="grid grid-cols-2 gap-3 mb-4">
              <div className="rounded-xl bg-slate-100 px-3 py-2.5"><p className="text-[12px] text-slate-500">Registered accounts</p><p className="text-[20px] font-semibold tabular-nums">{data?.accounts ?? '–'}</p></div>
              <div className="rounded-xl bg-slate-100 px-3 py-2.5"><p className="text-[12px] text-slate-500">Concerns sent</p><p className="text-[20px] font-semibold tabular-nums">{data?.concerns ?? '–'}</p></div>
            </div>
            {data && data.categories.length > 0 && <BarList unit="" rows={data.categories.map((c) => ({ ...c, color: 'bg-rose-400' }))} />}
          </Card>
        </div>

        <p className="flex items-start gap-2 text-[12px] text-slate-500 pb-6">
          <Monitor className="w-4 h-4 mt-px shrink-0" aria-hidden />
          Totals only. Hindi nire-record ang laman ng reports, chat, IP address o location. Hindi kasama ang staff app at ang page na ito.
        </p>
      </main>
    </div>
  );
};

export default UsageDashboard;
