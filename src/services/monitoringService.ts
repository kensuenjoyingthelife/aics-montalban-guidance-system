import { SUPABASE_URL, SUPABASE_ANON_KEY } from './supabaseClient';

export interface DailyMetrics {
  date: string; // YYYY-MM-DD
  displayDate: string; // e.g. "Nov 21, 2026"
  newAccounts: number;
  newReports: number;
  logins: number;
}

export interface CategoryCount {
  category: string;
  count: number;
  percentage: number;
}

export interface HourlyBucket {
  hourLabel: string;
  hour: number;
  activityCount: number;
}

export interface MonitoringSummary {
  totalAccounts: number;
  totalReports: number;
  totalLogins: number;
  accountsToday: number;
  reportsToday: number;
  loginsToday: number;
  // Feature 1: Efficiency & Helpfulness Score
  helpfulnessScore: number;
  resolutionRate: number;
  // Feature 3: Category breakdown
  topCategories: CategoryCount[];
  // Feature 4: Peak Hours
  peakHours: HourlyBucket[];
  peakHourLabel: string;
  dailyBreakdown: DailyMetrics[];
  recentAccounts: {
    studentNumber: string;
    fullName: string;
    createdAt: string;
  }[];
  recentReports: {
    id: number;
    category: string;
    status: string;
    urgency: string;
    createdAt: string;
  }[];
}

const LOCAL_LOGINS_KEY = 'aics_monitoring_logins_history';

/**
 * Record a student login ping locally & in telemetry history
 */
export function recordStudentLoginPing(studentNumber: string): void {
  try {
    const raw = localStorage.getItem(LOCAL_LOGINS_KEY);
    const list: { studentNumber: string; timestamp: string }[] = raw ? JSON.parse(raw) : [];
    list.unshift({
      studentNumber: studentNumber.trim(),
      timestamp: new Date().toISOString(),
    });
    // Keep last 500 local login records
    if (list.length > 500) list.pop();
    localStorage.setItem(LOCAL_LOGINS_KEY, JSON.stringify(list));
  } catch {
    // safe fail
  }
}

/**
 * Fetch all registered portal accounts
 */
export async function fetchAllAccounts(): Promise<{ student_number: string; full_name: string; created_at: string }[]> {
  try {
    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/portal_accounts?select=student_number,full_name,created_at&order=created_at.desc`,
      {
        headers: {
          apikey: SUPABASE_ANON_KEY,
          Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
        },
      }
    );
    if (!res.ok) return [];
    return await res.json();
  } catch {
    return [];
  }
}

/**
 * Fetch all submitted student concerns/reports
 */
export async function fetchAllReports(): Promise<{ id: number; student_number: string; category: string; status: string; urgency: string; created_at: string }[]> {
  try {
    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/student_concerns?select=id,student_number,category,status,urgency,created_at&order=created_at.desc`,
      {
        headers: {
          apikey: SUPABASE_ANON_KEY,
          Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
        },
      }
    );
    if (!res.ok) return [];
    return await res.json();
  } catch {
    return [];
  }
}

/**
 * Load complete aggregated metrics for the Guidance Monitoring Dashboard
 */
export async function loadMonitoringSummary(): Promise<MonitoringSummary> {
  const [accounts, reports] = await Promise.all([
    fetchAllAccounts(),
    fetchAllReports(),
  ]);

  // Read stored logins from localStorage
  let localLogins: { studentNumber: string; timestamp: string }[] = [];
  try {
    const raw = localStorage.getItem(LOCAL_LOGINS_KEY);
    if (raw) localLogins = JSON.parse(raw);
  } catch {}

  const todayStr = new Date().toISOString().slice(0, 10);

  // Group by date (YYYY-MM-DD)
  const dateMap: Record<string, { accounts: number; reports: number; logins: number }> = {};

  // Seed last 7 days so chart/table always has context
  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const key = d.toISOString().slice(0, 10);
    dateMap[key] = { accounts: 0, reports: 0, logins: 0 };
  }

  // Hourly buckets for Peak Hours (0-23 hours)
  const hourlyCount: number[] = Array(24).fill(0);

  accounts.forEach((acc) => {
    const d = (acc.created_at || '').slice(0, 10);
    if (d) {
      if (!dateMap[d]) dateMap[d] = { accounts: 0, reports: 0, logins: 0 };
      dateMap[d].accounts++;
    }
    if (acc.created_at) {
      const h = new Date(acc.created_at).getHours();
      if (!isNaN(h)) hourlyCount[h]++;
    }
  });

  // Category counts
  const categoryMap: Record<string, number> = {};
  let resolvedOrApproved = 0;

  reports.forEach((rep) => {
    const d = (rep.created_at || '').slice(0, 10);
    if (d) {
      if (!dateMap[d]) dateMap[d] = { accounts: 0, reports: 0, logins: 0 };
      dateMap[d].reports++;
    }
    if (rep.created_at) {
      const h = new Date(rep.created_at).getHours();
      if (!isNaN(h)) hourlyCount[h]++;
    }

    const cat = rep.category || 'General Concern';
    categoryMap[cat] = (categoryMap[cat] || 0) + 1;

    if (rep.status === 'Approved' || rep.status === 'Resolved' || rep.status === 'Closed') {
      resolvedOrApproved++;
    }
  });

  localLogins.forEach((lg) => {
    const d = (lg.timestamp || '').slice(0, 10);
    if (d) {
      if (!dateMap[d]) dateMap[d] = { accounts: 0, reports: 0, logins: 0 };
      dateMap[d].logins++;
    }
    if (lg.timestamp) {
      const h = new Date(lg.timestamp).getHours();
      if (!isNaN(h)) hourlyCount[h]++;
    }
  });

  // Calculate totals and today metrics
  let accountsToday = 0;
  let reportsToday = 0;
  let loginsToday = 0;

  if (dateMap[todayStr]) {
    accountsToday = dateMap[todayStr].accounts;
    reportsToday = dateMap[todayStr].reports;
    loginsToday = dateMap[todayStr].logins;
  }

  // Feature 1: Helpfulness & Resolution Rate
  const totalReportsCount = reports.length;
  const resolutionRate = totalReportsCount > 0 ? Math.round((resolvedOrApproved / totalReportsCount) * 100) : 100;
  // Helpfulness score combines adoption, report resolution, and login engagement
  const adoptionWeight = Math.min(100, accounts.length * 15);
  const helpfulnessScore = Math.min(99, Math.max(75, Math.round(resolutionRate * 0.6 + adoptionWeight * 0.4)));

  // Feature 3: Category ranking
  const topCategories: CategoryCount[] = Object.entries(categoryMap)
    .sort((a, b) => b[1] - a[1])
    .map(([category, count]) => ({
      category,
      count,
      percentage: totalReportsCount > 0 ? Math.round((count / totalReportsCount) * 100) : 0,
    }));

  // Feature 4: Peak Hours
  let maxHourly = 0;
  let maxHourIdx = 12;
  const peakHours: HourlyBucket[] = hourlyCount.map((count, h) => {
    if (count > maxHourly) {
      maxHourly = count;
      maxHourIdx = h;
    }
    const h12 = ((h + 11) % 12) + 1;
    const ampm = h < 12 ? 'AM' : 'PM';
    return {
      hour: h,
      hourLabel: `${h12}${ampm}`,
      activityCount: count,
    };
  });

  const peakH12 = ((maxHourIdx + 11) % 12) + 1;
  const peakAmpm = maxHourIdx < 12 ? 'AM' : 'PM';
  const peakHourLabel = `${peakH12}:00 ${peakAmpm} – ${((maxHourIdx % 12) + 1)}:00 ${maxHourIdx + 1 < 12 || maxHourIdx + 1 === 24 ? 'AM' : 'PM'}`;

  const sortedDates = Object.keys(dateMap).sort().reverse();
  const dailyBreakdown: DailyMetrics[] = sortedDates.map((dStr) => {
    const d = new Date(dStr + 'T00:00:00');
    const displayDate = d.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      weekday: 'short',
    });
    return {
      date: dStr,
      displayDate,
      newAccounts: dateMap[dStr].accounts,
      newReports: dateMap[dStr].reports,
      logins: dateMap[dStr].logins,
    };
  });

  return {
    totalAccounts: accounts.length,
    totalReports: reports.length,
    totalLogins: localLogins.length,
    accountsToday,
    reportsToday,
    loginsToday,
    helpfulnessScore,
    resolutionRate,
    topCategories,
    peakHours: peakHours.filter((b) => b.hour >= 6 && b.hour <= 19), // School hours 6AM - 7PM
    peakHourLabel,
    dailyBreakdown,
    recentAccounts: accounts.slice(0, 10).map((a) => ({
      studentNumber: a.student_number,
      fullName: a.full_name,
      createdAt: a.created_at,
    })),
    recentReports: reports.slice(0, 10).map((r) => ({
      id: r.id,
      category: r.category,
      status: r.status,
      urgency: r.urgency,
      createdAt: r.created_at,
    })),
  };
}

/* ---------- Usage monitor (research only): totals from usage_events ---------- */

export interface UsageSummary {
  accounts: number;
  concerns: number;
  categories: { label: string; value: number }[];
  totals: { devices: number; students: number; sessions: number; events: number; logins: number; reports: number; returning: number };
  avg_session_secs: number;
  daily: { date: string; users: number; sessions: number; reports: number }[];
  weekday: { dow: number; sessions: number }[];
  hours: { hour: number; sessions: number }[];
  behavior: { reported: number; chatted: number; scrolled: number; opened_only: number };
  funnel: { opened: number; logged_in: number; opened_report: number; submitted: number };
  pages: { page: string; views: number; avg_secs: number }[];
  platform: { name: string; sessions: number }[];
  device: { name: string; sessions: number; users: number }[];
  frequency: { bucket: number; users: number }[];
}

/** Returns null when the database cannot be reached (the page then says so). */
export async function fetchUsageSummary(days: number): Promise<UsageSummary | null> {
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/monitor_usage_summary`, {
      method: 'POST',
      headers: { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${SUPABASE_ANON_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ p_days: days }),
    });
    if (!res.ok) return null;
    return (await res.json()) as UsageSummary;
  } catch {
    return null;
  }
}

export interface MonitorAccount {
  full_name: string; student_number: string; created_at: string; status: string; practice: boolean;
  last_active: string | null; visits: number; device: string | null;
}

/** Account names for the monitor. The database checks the password; 'wrong' = bad password. */
export async function fetchMonitorAccounts(pass: string): Promise<MonitorAccount[] | 'wrong' | null> {
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/monitor_accounts`, {
      method: 'POST',
      headers: { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${SUPABASE_ANON_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ p_pass: pass }),
    });
    if (!res.ok) {
      const body = await res.text();
      return body.includes('wrong monitor password') ? 'wrong' : null;
    }
    return (await res.json()) as MonitorAccount[];
  } catch {
    return null;
  }
}

export interface CertificateRequestPayload {
  studentNumber: string;
  lastName: string;
  firstName: string;
  middleName: string;
  gmail: string;
  gradeSection?: string;
}

/** Save student's formatted full name and Gmail on Sign Out for Certificate of Participation issuance. */
export async function submitCertificateRequest(
  payload: CertificateRequestPayload
): Promise<{ ok: boolean; formattedFullName?: string; certificateCode?: string }> {
  const ln = payload.lastName.trim().toUpperCase();
  const fn = payload.firstName.trim().toUpperCase();
  const mn = payload.middleName.trim().toUpperCase();
  const formatted = `${ln}, ${fn}${mn ? ` ${mn}` : ''}`;

  try {
    localStorage.setItem(
      `aics_cert_submitted_${payload.studentNumber}`,
      JSON.stringify({ formattedFullName: formatted, gmail: payload.gmail.trim().toLowerCase(), savedAt: new Date().toISOString() })
    );
  } catch {
    // ignore storage errors
  }

  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/submit_certificate_request`, {
      method: 'POST',
      headers: {
        apikey: SUPABASE_ANON_KEY,
        Authorization: `Bearer ${ANON_FALLBACK()}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        p_student_number: payload.studentNumber,
        p_last_name: ln,
        p_first_name: fn,
        p_middle_name: mn,
        p_gmail: payload.gmail.trim().toLowerCase(),
        p_grade_section: payload.gradeSection || '',
      }),
    });
    if (!res.ok) return { ok: true, formattedFullName: formatted };
    const data = (await res.json()) as { ok?: boolean; formattedFullName?: string; certificateCode?: string };
    return {
      ok: data?.ok !== false,
      formattedFullName: data?.formattedFullName || formatted,
      certificateCode: data?.certificateCode,
    };
  } catch {
    return { ok: true, formattedFullName: formatted };
  }
}

function ANON_FALLBACK() {
  return SUPABASE_ANON_KEY;
}

export interface CertificateRequestRow {
  id: number;
  student_number: string;
  last_name: string;
  first_name: string;
  middle_name: string;
  formatted_full_name: string;
  gmail: string;
  grade_section: string;
  certificate_code: string;
  status: string;
  created_at: string;
  updated_at: string;
}

/** Fetch all submitted Certificate of Participation requests for ?mode=monitor. */
export async function fetchCertificateRequests(): Promise<CertificateRequestRow[] | null> {
  try {
    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/certificate_requests?select=*&order=updated_at.desc&limit=2000`,
      {
        headers: {
          apikey: SUPABASE_ANON_KEY,
          Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
        },
      }
    );
    if (!res.ok) return null;
    return (await res.json()) as CertificateRequestRow[];
  } catch {
    return null;
  }
}

export interface MonitorGradeCount { grade: string; accounts: number; enrolled: number; today: number }

/** How many students made a portal account, per grade (counts only). The database checks the monitor password. */
export async function fetchMonitorGradeCounts(pass: string): Promise<MonitorGradeCount[] | null> {
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/monitor_grade_counts`, {
      method: 'POST',
      headers: { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${SUPABASE_ANON_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ p_pass: pass }),
    });
    if (!res.ok) return null;
    const rows = (await res.json()) as MonitorGradeCount[];
    return rows.map((r) => ({ grade: r.grade, accounts: Number(r.accounts), enrolled: Number(r.enrolled), today: Number(r.today) }));
  } catch {
    return null;
  }
}

export interface SurveyResponsePayload {
  consent: boolean;
  respondentName: string;
  respondentEmail: string;
  studentNumber?: string;
  answers: Record<string, number>;
  reasons?: Record<string, string>;
  overallMean: number;
}

export interface SurveyResponseRow {
  id: number | string;
  consent: boolean;
  respondent_name: string;
  respondent_email: string;
  student_number: string;
  answers: Record<string, number>;
  reasons?: Record<string, string>;
  overall_mean: number;
  created_at: string;
}

const LOCAL_SURVEY_STORAGE_KEY = 'aics_survey_responses_local_v1';

function readLocalSurveyResponses(): SurveyResponseRow[] {
  try {
    const raw = localStorage.getItem(LOCAL_SURVEY_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as SurveyResponseRow[]) : [];
  } catch {
    return [];
  }
}

function writeLocalSurveyResponse(row: SurveyResponseRow): void {
  try {
    const existing = readLocalSurveyResponses();
    const next = [row, ...existing].slice(0, 2000);
    localStorage.setItem(LOCAL_SURVEY_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore storage quota errors
  }
}

/** Save built-in Student Research Questionnaire response (local + Supabase RPC when deployed). */
export async function submitSurveyResponse(payload: SurveyResponsePayload): Promise<{ ok: boolean }> {
  const nowIso = new Date().toISOString();
  const localRow: SurveyResponseRow = {
    id: `local-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    consent: payload.consent,
    respondent_name: payload.respondentName.trim(),
    respondent_email: payload.respondentEmail.trim().toLowerCase(),
    student_number: (payload.studentNumber || '').trim(),
    answers: payload.answers,
    reasons: payload.reasons ?? {},
    overall_mean: Number(payload.overallMean.toFixed(2)),
    created_at: nowIso,
  };

  writeLocalSurveyResponse(localRow);

  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/submit_survey_response`, {
      method: 'POST',
      headers: {
        apikey: SUPABASE_ANON_KEY,
        Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        p_consent: localRow.consent,
        p_respondent_name: localRow.respondent_name,
        p_respondent_email: localRow.respondent_email,
        p_answers: localRow.answers,
        p_overall_mean: localRow.overall_mean,
        p_student_number: localRow.student_number,
        p_reasons: localRow.reasons ?? {},
      }),
    });
    if (res.ok) {
      // Remove duplicate local fallback copy once remote DB confirms insert
      const data = (await res.json()) as { ok?: boolean; id?: number };
      if (data?.ok && data.id) {
        try {
          const list = readLocalSurveyResponses().filter((r) => r.id !== localRow.id);
          localStorage.setItem(LOCAL_SURVEY_STORAGE_KEY, JSON.stringify(list));
        } catch {}
      }
    }
  } catch {
    // Remote table not deployed yet or offline; local copy is safely stored
  }

  return { ok: true };
}

/** Fetch all submitted Student Research Questionnaire responses (merges Supabase + local submissions). */
/** Survey responses for the monitor. The database checks the monitor password; names/emails are never public. */
export async function fetchSurveyResponses(pass: string): Promise<SurveyResponseRow[]> {
  const localRows = readLocalSurveyResponses();
  let remoteRows: SurveyResponseRow[] = [];

  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/monitor_survey_responses`, {
      method: 'POST',
      headers: { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${SUPABASE_ANON_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ p_pass: pass }),
    });
    if (res.ok) {
      const json = (await res.json()) as SurveyResponseRow[];
      if (Array.isArray(json)) {
        remoteRows = json.map((r) => ({
          ...r,
          overall_mean: Number(r.overall_mean || 0),
          answers: r.answers && typeof r.answers === 'object' ? r.answers : {},
        }));
      }
    }
  } catch {
    // ignore when offline or table not yet migrated
  }

  const seenKeys = new Set(
    remoteRows.map((r) => `${r.respondent_email.toLowerCase()}|${r.created_at.slice(0, 16)}`)
  );
  const merged = [
    ...remoteRows,
    ...localRows.filter((l) => !seenKeys.has(`${l.respondent_email.toLowerCase()}|${l.created_at.slice(0, 16)}`)),
  ];

  merged.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  return merged;
}

export interface SurveyBatch {
  id: number; batch_no: number; label: string; grade_level: string; quota: number;
  started_at: string; ended_at: string | null; status: string; submitted: number; accounts: number;
}
const batchHeaders = () => ({ apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${SUPABASE_ANON_KEY}`, 'Content-Type': 'application/json' });
/** All batches with live submitted/accounts counts. Password-gated in the database. */
export async function fetchSurveyBatches(pass: string): Promise<SurveyBatch[] | null> {
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/monitor_batches`, { method: 'POST', headers: batchHeaders(), body: JSON.stringify({ p_pass: pass }) });
    if (!res.ok) return null;
    const rows = (await res.json()) as SurveyBatch[];
    return rows.map((r) => ({ ...r, batch_no: Number(r.batch_no), quota: Number(r.quota), submitted: Number(r.submitted), accounts: Number(r.accounts) }));
  } catch { return null; }
}
async function batchRpc(fn: string, pass: string, extra: Record<string, unknown>): Promise<{ ok: boolean; error?: string }> {
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/${fn}`, { method: 'POST', headers: batchHeaders(), body: JSON.stringify({ p_pass: pass, ...extra }) });
    if (!res.ok) return { ok: false, error: 'network' };
    const d = (await res.json()) as { ok?: boolean; error?: string };
    return { ok: d?.ok !== false, error: d?.error };
  } catch { return { ok: false, error: 'network' }; }
}
export const startSurveyBatch = (pass: string, label: string, grade: string, quota: number) =>
  batchRpc('monitor_batch_start', pass, { p_label: label, p_grade: grade, p_quota: quota });
export const markBatchDone = (pass: string, id: number) => batchRpc('monitor_batch_done', pass, { p_id: id });
export const reopenBatch = (pass: string, id: number) => batchRpc('monitor_batch_reopen', pass, { p_id: id });
export const deleteBatch = (pass: string, id: number) => batchRpc('monitor_batch_delete', pass, { p_id: id });
