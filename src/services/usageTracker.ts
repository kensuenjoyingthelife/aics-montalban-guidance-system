/**
 * Usage tracker for the research monitor (?mode=monitor). Not part of the manuscript.
 * Safe by design: never throws, never awaits in the UI, batches events and sends them
 * in the background (max 1 request every 5 s, keepalive on page hide). Turn it off with
 * USAGE_TRACKING_ON = false.
 */
import { SUPABASE_URL, SUPABASE_ANON_KEY } from './supabaseClient';

export const USAGE_TRACKING_ON = true;

type UsageEvent = 'open' | 'login' | 'logout' | 'auto_logout' | 'page_view' | 'page_time' | 'scroll' | 'report_submit' | 'chat_send';

interface Row { s: string; d: string; u?: string; e: UsageEvent; p?: string; v?: number; pl: string; dv: string; b: string }

const queue: Row[] = [];
let timer: ReturnType<typeof setTimeout> | null = null;
let student: string | undefined;
let env: { pl: string; dv: string; b: string } | null = null;

function rid(): string {
  try { return crypto.randomUUID(); } catch { return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`; }
}

function stored(store: Storage, key: string): string {
  try {
    let v = store.getItem(key);
    if (!v) { v = rid(); store.setItem(key, v); }
    return v;
  } catch { return 'unknown'; }
}

function environment() {
  if (env) return env;
  const ua = navigator.userAgent || '';
  const cap = (window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor;
  const pl = cap?.isNativePlatform?.() ? 'android_app' : 'website';
  const dv = /iPad|Tablet/i.test(ua) ? 'tablet' : /Mobi|Android|iPhone/i.test(ua) ? 'phone' : 'computer';
  const b = /Edg\//.test(ua) ? 'edge' : /SamsungBrowser/.test(ua) ? 'samsung' : /Firefox\//.test(ua) ? 'firefox'
    : /Chrome\//.test(ua) ? 'chrome' : /Safari\//.test(ua) ? 'safari' : 'other';
  env = { pl, dv, b };
  return env;
}

function flush(keepalive = false) {
  timer = null;
  if (!queue.length) return;
  const batch = queue.splice(0, 50);
  try {
    void fetch(`${SUPABASE_URL}/rest/v1/rpc/track_usage`, {
      method: 'POST',
      keepalive,
      headers: { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${SUPABASE_ANON_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ p_events: batch }),
    }).catch(() => undefined);
  } catch { /* never break the app */ }
  if (queue.length) timer = setTimeout(() => flush(), 5000);
}

export function trackUsage(e: UsageEvent, page?: string, value?: number): void {
  if (!USAGE_TRACKING_ON || typeof window === 'undefined') return;
  try {
    if (new URLSearchParams(window.location.search).get('mode')) return; // staff / monitor / QA pages are not counted
    queue.push({
      s: stored(sessionStorage, 'aics_usage_session'),
      d: stored(localStorage, 'aics_usage_device'),
      u: student, e, p: page, v: value == null ? undefined : Math.round(value), ...environment(),
    });
    if (queue.length > 200) queue.splice(0, queue.length - 200);
    if (!timer) timer = setTimeout(() => flush(), 5000);
  } catch { /* ignore */ }
}

export function setUsageStudent(studentNumber: string | null): void {
  student = studentNumber?.trim() || undefined;
}

let installed = false;
/** Call once on portal start: records the open and sends pending events when the page is hidden. */
export function startUsageTracking(): void {
  if (installed || typeof window === 'undefined') return;
  installed = true;
  trackUsage('open');
  const out = () => { if (document.visibilityState === 'hidden') flush(true); };
  document.addEventListener('visibilitychange', out);
  window.addEventListener('pagehide', () => flush(true));
}

/**
 * Tracks one portal page: a page view, the deepest scroll (25/50/75/100 %) and seconds spent.
 * Returns a cleanup function for useEffect.
 */
export function trackPage(page: string): () => void {
  if (!USAGE_TRACKING_ON || typeof window === 'undefined') return () => undefined;
  trackUsage('page_view', page);
  const started = Date.now();
  let best = 0;
  let ticking = false;
  const onScroll = (ev: Event) => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => {
      ticking = false;
      const el = ev.target instanceof HTMLElement && ev.target.scrollHeight > ev.target.clientHeight + 40
        ? ev.target : document.documentElement;
      const room = el.scrollHeight - el.clientHeight;
      if (room <= 0) return;
      const pct = Math.min(100, Math.floor(((el.scrollTop / room) * 100) / 25) * 25);
      if (pct > best) { best = pct; trackUsage('scroll', page, pct); }
    });
  };
  window.addEventListener('scroll', onScroll, { passive: true, capture: true });
  return () => {
    window.removeEventListener('scroll', onScroll, { capture: true } as EventListenerOptions);
    const secs = Math.round((Date.now() - started) / 1000);
    if (secs > 0) trackUsage('page_time', page, Math.min(secs, 3600));
  };
}
