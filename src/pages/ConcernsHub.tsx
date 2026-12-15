// Concerns — page 11 (Submitted Reports) + page 12 (Concern Chats), features flowchart.
// - Urgent ("Happening now") waiting concerns always on top (not an alarm).
// - Approve (optional link to a case) opens a chat; Reject needs a reason the student will see.
// - Deactivate fake account. Chat messages are kept forever (no edit/delete in the DB).
// - Students never see case records; the chat shows the office as "Guidance Office".
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { officeHoursText, getAppConfig, type OffenseRow } from '../services/appConfig';
import { createPortal } from 'react-dom';
import type { CasePrefill } from './Stage3CasesHub';
import { useLanguage } from '../context/LanguageContext';
import { useConfirmChange } from '../components/ui/ConfirmChange';
import { soundFX } from '../services/soundEngine';
import type { ToastNextAction } from './DashboardPage';
import type { StudentRecord, DisciplineCaseRecord } from '../data/stage3MockData';
import { insertActivityLogInDb } from '../services/supabaseClient';
import {
  ConcernItem,
  ConcernMessage,
  PortalAccount,
  fetchConcerns,
  updateConcern,
  fetchMessages,
  fetchMessagesAfter,
  fetchLastMessages,
  fetchStudentMessageIds,
  ChatState,
  fetchChatState,
  markChatSeen,
  setChatTyping,
  sendMessage,
  fetchAccounts,
  setAccountStatus,
  insertPracticeConcern,
} from '../services/concernsDb';
import { chatPhotoSrc, chatPreview } from '../services/chatPhoto';
import { fetchVisits, setVisitStatus, type VisitRow } from '../services/visitsDb';
import { visitIdFromBody, type VisitItem } from '../services/visitText';
import { VisitRequestWindow } from '../components/visits/VisitRequestWindow';
import { VisitsPanel, VisitCardStaff, visitNeedsAction } from '../components/visits/VisitsPanel';
import { isOfficeDay, todayISO } from '../services/scheduling';
import { Legend } from '../components/ui/Charts';
import { StudentGenderAvatar } from '../components/students/StudentGenderAvatar';
import {
  Lock,
  CheckCircle,
  CheckCircle2,
  XCircle,
  HelpCircle,
  Clock,
  MapPin,
  Users,
  Eye,
  Maximize2,
  Phone,
  FileText,
  Send,
  Ban,
  User,
  AlertTriangle,
  Target,
  CheckCheck,
  Wind,
  Zap,
  Shirt,
  IdCard,
  Smartphone,
  Hammer,
  MessageSquareWarning,
  Users as UsersIcon,
  Clock as ClockIcon,
  MoreHorizontal,
  Check,
  BadgeCheck,
  Quote,
  UserCheck,
  FileEdit,
  Search,
  X as XIcon,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

export type ConcernsTab = 'reports' | 'chats' | 'visits' | 'accounts';

interface ConcernsHubProps {
  students: StudentRecord[];
  cases: DisciplineCaseRecord[];
  onTriggerToast: (msg: string, undo?: () => void, next?: ToastNextAction) => void;
  onOpenCase?: (caseCode: string) => void;
  /** open New Case filled in from this concern */
  onCreateCase?: (p: CasePrefill) => void;
  /** tell the shell to refresh the sidebar badge */
  onChanged?: () => void;
  initialTab?: ConcernsTab;
}

const PAGE = 50;
const SEEN_KEY = 'aics_chat_seen_v1';
const readSeen = (): Record<string, number> => {
  try {
    return JSON.parse(localStorage.getItem(SEEN_KEY) || '{}');
  } catch {
    return {};
  }
};
const REJECT_REASONS = [
  ['Not enough details. Please send it again with what, when and where.', 'Kulang ang detalye. Paki-send ulit kasama kung ano, kailan at saan.'],
  ['This is not a guidance concern. Please talk to your adviser or the office in charge.', 'Hindi ito concern ng Guidance. Kausapin ang adviser o ang tamang office.'],
  ['This was already reported. We are already handling it.', 'Naipadala na ito dati. Inaasikaso na namin ito.'],
] as const;

const btn = 'px-3.5 py-1.5 rounded-full text-[13px] font-semibold whitespace-nowrap';
const card = 'rounded-2xl saas-card overflow-hidden';
const sub = 'text-xs text-[#6E6E73] dark:text-[#A1A1A6]';

/** the name on the account (reporter); for a "report for a friend" the concern's studentName is the friend */
function reporterNameOf(c: ConcernItem): string {
  const m = c.submittedBy.match(/^Report for Friend by (.+?) \(/) ?? c.submittedBy.match(/^Self-Report: (.+)$/);
  return (m ? m[1] : c.studentName).trim();
}

/** one gradient color + icon per kind of report, so the list can be read at a glance */
type Tone = 'amber' | 'violet' | 'rose' | 'blue' | 'teal' | 'slate';
function typeTheme(type: string): { tone: Tone; Icon: LucideIcon } {
  const t = (type || '').toLowerCase();
  if (/vap|smok|sigarilyo|alcohol|alak/.test(t)) return { tone: 'amber', Icon: Wind };
  if (/bully|harass|tease|asar/.test(t)) return { tone: 'violet', Icon: UsersIcon };
  if (/fight|away|sakit|hurt|weapon|matalim/.test(t)) return { tone: 'rose', Icon: Zap };
  if (/late|tard|cutting|truan|takas|absent/.test(t)) return { tone: 'blue', Icon: ClockIcon };
  if (/uniform|dress|hair|gupit/.test(t)) return { tone: 'teal', Icon: Shirt };
  if (/\bid\b|school id/.test(t)) return { tone: 'teal', Icon: IdCard };
  if (/phone|gadget|cellphone/.test(t)) return { tone: 'blue', Icon: Smartphone };
  if (/vandal|sira|damage/.test(t)) return { tone: 'rose', Icon: Hammer };
  return { tone: 'slate', Icon: MessageSquareWarning };
}


function officeOpenNow(): boolean {
  const d = new Date();
  const h = d.getHours() + d.getMinutes() / 60;
  // same hours as Settings › Office hours
  const { start, end } = getAppConfig().officeHours;
  const toH = (s: string) => { const [hh, mm] = s.split(":").map(Number); return hh + (mm || 0) / 60; };
  return isOfficeDay(todayISO()) && h >= toH(start) && h < toH(end);
}

/** Match a report type to an ACTIVE handbook offense (Settings → Offenses & rules):
 *  1) the exact handbook name the portal saved, 2) a keyword match for older reports, 3) none. */
const SEV_ORDER = ['Minor', 'Less Serious', 'Serious', 'Grave'] as const;
const SEV_TL: Record<string, string> = { Minor: 'Minor', 'Less Serious': 'Hindi gaanong mabigat', Serious: 'Mabigat', Grave: 'Napakabigat', Other: 'Hindi pa naka-uri' };
const sevOf = (c: { type: string }): string => offenseForType(c.type)?.classification ?? 'Other';
const sevLabel = (k: string, isTl: boolean) => (isTl ? SEV_TL[k] ?? k : k === 'Other' ? 'Not sorted yet' : k);

function offenseForType(type: string): OffenseRow | undefined {
  const reportTypeLower = (type || '').toLowerCase();
  const activeOffenses = getAppConfig().offenses.filter((o) => o.active);
  const KEYWORDS: Array<[RegExp, RegExp]> = [
    [/cyber|social media|bully|harass/, /bullying/],
    [/fight|physical|away|assault|hit/, /physical assault/],
    [/vape|vaping|smok|cigarette|sigarilyo/, /smoking/],
    [/extort|threat|money|pera/, /extortion/],
    [/weapon|blade|matalim|knife/, /deadly weapons/],
    [/vandal|damage|property|sira/, /damage of school property/],
    [/cutting|class cut|truan/, /class cut/],
    [/forg|tamper|signature|pirma|record/, /forgery/],
    [/uniform|dress/, /uniform/],
    [/haircut|hair|gupit/, /hairstyle/],
    [/\bid\b|school id/, /wearing of id/],
    [/noise|ingay|disrupt/, /unnecessary noise/],
    [/litter|kalat|waste/, /littering/],
    [/phone|gadget|cellphone/, /cell phone/],
    [/drug|droga/, /prohibited drugs/],
    [/alcohol|alak|drink/, /alcoholic/],
    [/cheat|copy|kopya/, /cheating/],
    [/gambl|sugal/, /gambling/],
    [/disrespect|galang/, /disrespect/],
  ];
  const exactOffense = activeOffenses.find((o) => o.titleEn.trim().toLowerCase() === reportTypeLower.trim());
  const kw = KEYWORDS.find(([test]) => test.test(reportTypeLower));
  const kwOffense = kw ? activeOffenses.find((o) => kw[1].test(o.titleEn.toLowerCase())) : undefined;
  return exactOffense ?? kwOffense;
}

const ConcernsHub: React.FC<ConcernsHubProps> = ({ students, cases, onTriggerToast, onOpenCase, onCreateCase, onChanged, initialTab }) => {
  const { locale } = useLanguage();
  const isTl = locale === 'tl';
  const confirmChange = useConfirmChange();

  const [tab, setTab] = useState<ConcernsTab>(initialTab ?? 'reports');
  // Student visits ("Ask to visit the office")
  const [visits, setVisits] = useState<VisitRow[] | null>(null);
  const [visitFor, setVisitFor] = useState<{ concernId: number; studentName: string } | null>(null);
  const loadVisits = React.useCallback(() => {
    void fetchVisits().then((v) => v && setVisits(v));
  }, []);
  useEffect(() => {
    loadVisits();
    const t = window.setInterval(() => document.visibilityState === 'visible' && loadVisits(), 20_000);
    return () => window.clearInterval(t);
  }, [loadVisits]);
  const visitsById = React.useMemo(() => new Map<number, VisitItem>((visits ?? []).map((v) => [v.id, v])), [visits]);
  const visitsNeedingAction = (visits ?? []).filter((v) => visitNeedsAction(v)).length;
  const markVisit = async (v: VisitRow, status: 'attended' | 'missed' | 'cancelled' | 'closed') => {
    if (status === 'cancelled') {
      const ok = await confirmChange({
        title: isTl ? 'Kanselahin ang pagbisita?' : 'Cancel this visit?',
        description: `${v.studentName} · ${v.date} ${v.timeSlot}`,
        rows: [{ label: isTl ? 'Pagbisita' : 'Visit', before: isTl ? 'Naka-schedule' : 'Scheduled', after: isTl ? 'Kinansela' : 'Cancelled' }],
        note: isTl ? 'Makikita ng estudyante sa chat na kinansela ito. Mababakante ang oras.' : 'The student sees in the chat that it was cancelled. The time becomes free.',
        confirmLabel: isTl ? 'Oo, kanselahin' : 'Yes, cancel',
        tone: 'primary',
      });
      if (!ok) return false;
    }
    const r = await setVisitStatus(v.id, status);
    if (!r.ok) {
      onTriggerToast(isTl ? 'Hindi na-save. I-check ang internet, tapos subukan ulit.' : 'Not saved. Check the internet, then try again.');
      return false;
    }
    const done: Record<string, [string, string]> = {
      attended: ['Na-mark na Attended.', 'Marked as Attended.'],
      missed: ['Na-mark na Did not attend. Puwede mo siyang papuntahin ulit.', 'Marked as Did not attend. You can ask again.'],
      cancelled: ['Kinansela ang pagbisita. Nabakante ang oras.', 'Visit cancelled. The time is free again.'],
      closed: ['Isinara ang request.', 'Request closed.'],
    };
    onTriggerToast(isTl ? done[status][0] : done[status][1]);
    loadVisits();
    return true;
  };
  const [concerns, setConcerns] = useState<ConcernItem[] | null>(null);
  const [accounts, setAccounts] = useState<PortalAccount[]>([]);
  const [lastMsg, setLastMsg] = useState<Map<number, ConcernMessage>>(new Map());
  const [studentMsgIds, setStudentMsgIds] = useState<Map<number, number[]>>(new Map());
  const [seen, setSeen] = useState<Record<string, number>>(readSeen);
  const [filter, setFilter] = useState<'waiting' | 'approved' | 'rejected' | 'all'>('waiting');
  const [limit, setLimit] = useState(PAGE);
  const [concernQuery, setConcernQuery] = useState('');
  const [concernSort, setConcernSort] = useState<'cat-asc' | 'cat-desc' | 'newest' | 'oldest'>('cat-asc');
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [chatId, setChatId] = useState<number | null>(null);
  const [approveFor, setApproveFor] = useState<ConcernItem | null>(null);
  const [rejectFor, setRejectFor] = useState<ConcernItem | null>(null);
  const [busy, setBusy] = useState(false);
  const [loadError, setLoadError] = useState(false);

  const dateFmt = useMemo(
    () => new Intl.DateTimeFormat(isTl ? 'fil-PH' : 'en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }),
    [isTl]
  );
  const when = useCallback((iso: string) => (iso ? dateFmt.format(new Date(iso)) : ''), [dateFmt]);

  const reload = useCallback(async () => {
    const [c, a, l, sIds] = await Promise.all([fetchConcerns(), fetchAccounts(), fetchLastMessages(), fetchStudentMessageIds()]);
    if (c) {
      setConcerns(c);
      setLoadError(false);
    } else setLoadError(true);
    if (a) setAccounts(a);
    setLastMsg(l);
    setStudentMsgIds(sIds);
  }, []);

  useEffect(() => {
    void reload();
    // new reports / replies arrive from the student portal: check every 20 s while the window is visible
    const t = window.setInterval(() => {
      if (document.visibilityState === 'visible') void reload();
    }, 20000);
    return () => window.clearInterval(t);
  }, [reload]);

  const studentByNo = useMemo(() => new Map(students.map((s) => [s.studentNumber, s])), [students]);
  const studentByName = useMemo(() => new Map(students.map((s) => [s.fullName.trim().toLowerCase(), s])), [students]);
  const accountById = useMemo(() => new Map(accounts.map((a) => [a.id, a])), [accounts]);
  const matchOf = useCallback(
    (c: ConcernItem): StudentRecord | undefined =>
      (c.studentNumber && studentByNo.get(c.studentNumber)) || studentByName.get(c.studentName.trim().toLowerCase()),
    [studentByNo, studentByName]
  );

  /** the name on the account (the reporter). For a "report for a friend", studentName is the friend. */
  const reporterName = (c: ConcernItem): string => {
    const m = c.submittedBy.match(/^Report for Friend by (.+?) \(/) ?? c.submittedBy.match(/^Self-Report: (.+)$/);
    return (m ? m[1] : c.studentName).trim();
  };
  /** words of a name, so "SANTOS, ETHAN N." and "Ethan Noble Santos" compare fairly */
  const nameWords = (n: string) => n.toLowerCase().replace(/[^a-zñ\s]/g, ' ').split(/\s+/).filter((w) => w.length > 1);
  /** student no. found, but the account name shares no last/first name with the masterlist: borrowed or fake account */
  const nameMismatch = (c: ConcernItem): boolean => {
    const s = c.studentNumber ? studentByNo.get(c.studentNumber) : undefined;
    if (!s) return false;
    const a = new Set(nameWords(reporterName(c)));
    return !nameWords(s.fullName).some((w) => a.has(w));
  };

  const list = concerns ?? [];
  const waiting = useMemo(
    () =>
      list
        .filter((c) => c.status === 'Pending')
        .sort((a, b) => Number(b.urgent) - Number(a.urgent) || a.id - b.id), // urgent first, then oldest first
    [list]
  );
  const urgentWaiting = waiting.filter((c) => c.urgent);
  const shown = useMemo(() => {
    const base0 =
      filter === 'waiting'
        ? waiting
        : [...(filter === 'all' ? list : list.filter((c) => c.status === (filter === 'approved' ? 'Approved' : 'Rejected')))].sort((a, b) => b.id - a.id);
    // search: reporter name, student name, student no., concern code or concern type
    const q = concernQuery.trim().toLowerCase();
    const found = !q
      ? base0
      : base0.filter((c) =>
          [reporterName(c), c.studentName, c.studentNumber ?? '', c.code, c.type].some((v) => String(v).toLowerCase().includes(q))
        );
    if (concernSort === 'newest') return [...found].sort((a, b) => b.id - a.id);
    if (concernSort === 'oldest') return [...found].sort((a, b) => a.id - b.id);
    // by category (stable: keeps urgent-first / date order inside each category)
    const dir = concernSort === 'cat-asc' ? 1 : -1;
    const rank = (c: ConcernItem) => {
      const k = (SEV_ORDER as readonly string[]).indexOf(sevOf(c));
      return k < 0 ? 99 : k * dir; // 'Not sorted yet' always last
    };
    return [...found].sort((a, b) => rank(a) - rank(b));
  }, [filter, list, waiting, concernQuery, concernSort]);
  // how many in each category (for the group headers)
  const sevCounts = useMemo(() => {
    const m = new Map<string, number>();
    for (const c of shown) m.set(sevOf(c), (m.get(sevOf(c)) ?? 0) + 1);
    return m;
  }, [shown]);
  const byCategory = concernSort === 'cat-asc' || concernSort === 'cat-desc';
  const unreadMsgCount = useCallback(
    (c: ConcernItem): number => {
      const seenId = seen[String(c.id)] ?? 0;
      const ids = studentMsgIds.get(c.id) ?? [];
      let count = 0;
      for (const id of ids) {
        if (id > seenId) count++;
      }
      if (count === 0) {
        const m = lastMsg.get(c.id);
        if (m && m.sender === 'student' && m.id > seenId) return 1;
      }
      return count;
    },
    [studentMsgIds, lastMsg, seen]
  );
  const unread = useCallback((c: ConcernItem) => unreadMsgCount(c) > 0, [unreadMsgCount]);
  // Order: new (unread) student messages first, then by the student's latest message,
  // so a student reply never gets buried under chats the office replied to last.
  const chats = useMemo(() => {
    const lastStudent = (c: ConcernItem) => {
      const ids = studentMsgIds.get(c.id) ?? [];
      const m = lastMsg.get(c.id);
      const fromLast = m && m.sender === 'student' ? m.id : 0;
      return Math.max(fromLast, ids.length ? Math.max(...ids) : 0);
    };
    return list
      .filter((c) => c.chatStatus === 'Open' || c.chatStatus === 'Closed')
      .map((c) => ({ c, isNew: unreadMsgCount(c) > 0, s: lastStudent(c), l: lastMsg.get(c.id)?.id ?? 0 }))
      .sort((a, b) => {
        if (a.isNew !== b.isNew) return a.isNew ? -1 : 1;
        if (a.c.chatStatus !== b.c.chatStatus) return a.c.chatStatus === 'Open' ? -1 : 1;
        return b.s - a.s || b.l - a.l;
      })
      .map((x) => x.c);
  }, [list, lastMsg, studentMsgIds, unreadMsgCount]);
  const openChats = chats.filter((c) => c.chatStatus === 'Open');
  const totalUnreadMessages = chats.reduce((sum, c) => sum + unreadMsgCount(c), 0);
  const blocked = accounts.filter((a) => a.status === 'Deactivated');

  const selected = list.find((c) => c.id === selectedId) ?? null;
  useEffect(() => {
    if (selectedId == null && shown.length) setSelectedId(shown[0].id);
  }, [shown, selectedId]);

  const patchLocal = (id: number, p: Partial<ConcernItem>) =>
    setConcerns((l) => (l ? l.map((c) => (c.id === id ? { ...c, ...p } : c)) : l));

  // ---------- actions ----------
  /** Opens New Case pre-filled from a concern (used by the report panel and by the chat). */
  const startCaseFor = (selected: ConcernItem) => {
    if (!onCreateCase) return;
        let rawName = selected.who || '';
        const bracketMatch = rawName.match(/\[RESPONDENT[^:]*:\s*([^\-\]\n]+)/i);
        if (bracketMatch) {
          rawName = bracketMatch[1].trim();
        } else {
          rawName = rawName.replace(/^\[[^\]]+\]\s*/, '');
        }
        const pData = parseIncidentData(selected.whatHappened, selected.who);
        let autoMatchRespondent: StudentRecord | undefined = undefined;
        if (pData.respondentStudentNumber) {
          autoMatchRespondent = students.find((s) => s.studentNumber === pData.respondentStudentNumber);
        }
        if (!autoMatchRespondent && pData.respondentName) {
          const normN = pData.respondentName.trim().toLowerCase();
          if (normN.length > 2 && !/unknown|hindi/i.test(normN)) {
            autoMatchRespondent = students.find((s) => s.fullName.toLowerCase().includes(normN) || normN.includes(s.fullName.toLowerCase()));
          }
        }
        const firstName = autoMatchRespondent ? autoMatchRespondent.fullName : rawName.split(/,|;|\band\b|\bat\b|\(|\n/i)[0].trim().slice(0, 50);

        // Match the report type to an ACTIVE handbook offense (Settings → Offenses & rules):
        // 1) the exact handbook name the portal saved, 2) a keyword match for older reports, 3) none (staff picks)
        const matchedPolicyCode = offenseForType(selected.type)?.policyCode;

        onCreateCase({
          concernId: selected.id,
          concernCode: selected.code,
          place: selected.where || '',
          witnesses: selected.witnesses || '',
          // the reporter stays confidential: only the concern code goes on the case
          reportedBy: `Student concern (confidential) · ${selected.code}`,
          // clean, easy-to-read narrative (no [TAGS], no photo links, no reporter name: this text can be printed)
          notes: (() => {
            const p = parseIncidentData(selected.whatHappened, selected.who);
            const involved = p.respondentName && !/unknown|hindi/i.test(p.respondentName) ? p.respondentName : '';
            return [
              'What happened:',
              p.cleanNarrative.trim(),
              '',
              `When: ${selected.when || 'Not specified'}`,
              `Where: ${selected.where || 'Not specified'}`,
              `Witnesses: ${selected.witnesses || 'None'}`,
              ...(involved || p.respondentDetails ? [`Person involved: ${[involved, p.respondentDetails].filter(Boolean).join(' · ')}`] : []),
            ].join('\n').slice(0, 2000);
          })(),
          reporter: (() => {
            const p = parseIncidentData(selected.whatHappened, selected.who);
            const friend = /REPORT FOR FRIEND[^:]*:\s*(.+)/i.exec(p.reporterType)?.[1]?.trim();
            return { name: selected.studentName, gradeSection: selected.gradeSection, studentNumber: selected.studentNumber, forFriend: friend };
          })(),
          search: firstName,
          studentNumbers: pData.respondentStudentNumbers.length > 0 ? pData.respondentStudentNumbers : (autoMatchRespondent ? [autoMatchRespondent.studentNumber] : undefined),
          policyCode: matchedPolicyCode,
          // affected student: the friend in a "report for a friend", otherwise the reporter
          affectedStudentNumber: matchOf(selected) && !nameMismatch(selected) ? matchOf(selected)?.studentNumber : undefined,
        });
  };

  const doApprove = async (c: ConcernItem, caseCode: string) => {
    const ok = await confirmChange({
      title: isTl ? 'I-approve ang concern?' : 'Approve this concern?',
      description: `${c.studentName} · ${c.type}`,
      rows: [
        { label: 'Status', before: isTl ? 'Naghihintay' : 'Waiting', after: isTl ? 'Approved' : 'Approved' },
        { label: isTl ? 'Kaso' : 'Case', after: caseCode || (isTl ? 'Walang naka-link' : 'Not linked') },
        { label: 'Chat', after: isTl ? 'Magbubukas ng chat sa estudyante' : 'A chat with the student opens' },
      ],
      note: isTl ? 'Makikita ng estudyante na na-approve ang concern niya.' : 'The student will see that the concern was approved.',
      confirmLabel: isTl ? 'Oo, i-approve' : 'Yes, approve',
      tone: 'success',
    });
    if (!ok) return;
    setBusy(true);
    const patch = { status: 'Approved', reviewed_at: new Date().toISOString(), linked_case_code: caseCode || null, chat_status: 'Open', reject_reason: null };
    const saved = await updateConcern(c.id, patch, 'approveConcern');
    if (!saved) {
      setBusy(false);
      onTriggerToast(isTl ? 'Hindi na-save. I-check ang internet, tapos subukan ulit.' : 'Not saved. Check the internet, then try again.');
      return;
    }
    patchLocal(c.id, { status: 'Approved', reviewedAt: patch.reviewed_at, linkedCaseCode: caseCode, chatStatus: 'Open', rejectReason: '' });
    const first = await sendMessage(
      c.id,
      'office',
      `Natanggap na po ng Guidance Office ang iyong concern. Puwede kang mag-reply dito. Sasagot kami sa oras ng opisina (${officeHoursText(true)}).`
    );
    if (first) setLastMsg((m) => new Map(m).set(c.id, first));
    void insertActivityLogInDb({
      actor: 'Guidance Associate',
      actionEn: `Approved concern ${c.code} (${c.studentName})${caseCode ? ` · linked to ${caseCode}` : ''} · chat opened`,
      actionTl: `In-approve ang concern ${c.code} (${c.studentName})${caseCode ? ` · naka-link sa ${caseCode}` : ''} · nabuksan ang chat`,
      tag: 'Concern',
      tone: 'emerald',
    });
    setBusy(false);
    setApproveFor(null);
    onChanged?.();
    soundFX.playSuccessCheck();
    onTriggerToast(isTl ? `Na-approve. Bukas na ang chat kay ${c.studentName}.` : `Approved. The chat with ${c.studentName} is open.`, undefined, {
      label: isTl ? 'Buksan ang chat' : 'Open the chat',
      run: () => {
        setTab('chats');
        setChatId(c.id);
      },
    });
  };

  const doReject = async (c: ConcernItem, reason: string) => {
    const ok = await confirmChange({
      title: isTl ? 'I-reject ang concern?' : 'Reject this concern?',
      description: `${c.studentName} · ${c.type}`,
      rows: [
        { label: 'Status', before: isTl ? 'Naghihintay' : 'Waiting', after: 'Rejected' },
        { label: isTl ? 'Dahilan (makikita ng estudyante)' : 'Reason (the student will see it)', after: reason },
      ],
      confirmLabel: isTl ? 'Oo, i-reject' : 'Yes, reject',
      tone: 'danger',
    });
    if (!ok) return;
    setBusy(true);
    const at = new Date().toISOString();
    const saved = await updateConcern(c.id, { status: 'Rejected', reject_reason: reason, reviewed_at: at, chat_status: 'None' }, 'rejectConcern');
    setBusy(false);
    if (!saved) {
      onTriggerToast(isTl ? 'Hindi na-save. I-check ang internet, tapos subukan ulit.' : 'Not saved. Check the internet, then try again.');
      return;
    }
    patchLocal(c.id, { status: 'Rejected', rejectReason: reason, reviewedAt: at });
    void insertActivityLogInDb({
      actor: 'Guidance Associate',
      actionEn: `Rejected concern ${c.code} (${c.studentName}) · reason: ${reason}`,
      actionTl: `Ni-reject ang concern ${c.code} (${c.studentName}) · dahilan: ${reason}`,
      tag: 'Concern',
      tone: 'rose',
    });
    setRejectFor(null);
    onChanged?.();
    onTriggerToast(isTl ? `Ni-reject. Makikita ni ${c.studentName} ang dahilan.` : `Rejected. ${c.studentName} will see the reason.`);
  };

  const doDeactivate = async (c: ConcernItem) => {
    const acc = c.accountId != null ? accountById.get(c.accountId) : undefined;
    if (!acc) return;
    const ok = await confirmChange({
      title: isTl ? 'I-block ang account na ito?' : 'Block this account?',
      description: isTl
        ? 'Para sa account na hindi totoong estudyante. Hindi na ito makakapag-sign in o makakapagpadala ng concern.'
        : 'For accounts that are not real students. It can no longer sign in or send concerns.',
      rows: [
        { label: 'Account', after: `${acc.fullName}${acc.studentNumber ? ` · ${acc.studentNumber}` : ''}` },
        { label: 'Masterlist', after: matchOf(c) ? (isTl ? 'Nasa masterlist (mag-ingat!)' : 'In the masterlist (be careful!)') : isTl ? 'Wala sa masterlist' : 'Not in the masterlist' },
        { label: 'Status', before: 'Active', after: isTl ? 'Naka-block' : 'Blocked' },
      ],
      note: isTl ? 'Puwede itong i-unblock sa tab na "Naka-block na account".' : 'You can unblock it in the "Blocked accounts" tab.',
      confirmLabel: isTl ? 'Oo, i-block' : 'Yes, block',
      tone: 'danger',
    });
    if (!ok) return;
    const reason = matchOf(c) ? 'Blocked by the office' : 'Not in the masterlist (fake account)';
    if (!(await setAccountStatus(acc.id, false, reason))) {
      onTriggerToast(isTl ? 'Hindi na-save. I-check ang internet, tapos subukan ulit.' : 'Not saved. Check the internet, then try again.');
      return;
    }
    setAccounts((l) => l.map((a) => (a.id === acc.id ? { ...a, status: 'Deactivated', deactivatedReason: reason } : a)));
    void insertActivityLogInDb({
      actor: 'Guidance Associate',
      actionEn: `Blocked portal account of ${acc.fullName} · ${reason}`,
      actionTl: `Na-block ang portal account ni ${acc.fullName} · ${reason}`,
      tag: 'Concern',
      tone: 'rose',
    });
    onTriggerToast(isTl ? `Na-block ang account ni ${acc.fullName}.` : `${acc.fullName}'s account is blocked.`, async () => {
      if (await setAccountStatus(acc.id, true)) setAccounts((l) => l.map((a) => (a.id === acc.id ? { ...a, status: 'Active', deactivatedReason: '' } : a)));
    });
  };

  const doUnblock = async (a: PortalAccount) => {
    if (!(await setAccountStatus(a.id, true))) {
      onTriggerToast(isTl ? 'Hindi na-save. I-check ang internet, tapos subukan ulit.' : 'Not saved. Check the internet, then try again.');
      return;
    }
    setAccounts((l) => l.map((x) => (x.id === a.id ? { ...x, status: 'Active', deactivatedReason: '' } : x)));
    void insertActivityLogInDb({ actor: 'Guidance Associate', actionEn: `Unblocked portal account of ${a.fullName}`, actionTl: `Na-unblock ang portal account ni ${a.fullName}`, tag: 'Concern', tone: 'blue' });
    onTriggerToast(isTl ? `Na-unblock ang account ni ${a.fullName}.` : `${a.fullName}'s account is unblocked.`);
  };

  const markSeen = useCallback((id: number, msgId: number) => {
    setSeen((s0) => {
      if ((s0[String(id)] ?? 0) >= msgId) return s0;
      const next = { ...s0, [String(id)]: msgId };
      try {
        localStorage.setItem(SEEN_KEY, JSON.stringify(next));
      } catch {
        /* private mode */
      }
      return next;
    });
  }, []);

  // ---------- render helpers ----------
  const statusPill = (c: ConcernItem) => {
    const map: Record<string, [string, string, string]> = {
      Pending: ['Naghihintay', 'Waiting', 'bg-amber-100 text-amber-900 dark:bg-amber-900/40 dark:text-amber-200'],
      Approved: ['Approved', 'Approved', 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-200'],
      Rejected: ['Rejected', 'Rejected', 'bg-rose-100 text-rose-800 dark:bg-rose-900/40 dark:text-rose-200'],
    };
    const [tl, en, cls] = map[c.status] ?? [c.status, c.status, 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200'];
    return <span className={`px-2 py-0.5 rounded-full text-[11px] font-extrabold ${cls}`}>{isTl ? tl : en}</span>;
  };
  const matchPill = (c: ConcernItem) =>
    matchOf(c) && !nameMismatch(c) ? (
      <span className="px-2 py-0.5 rounded-full text-[11px] font-extrabold bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-200" title={isTl ? 'Tugma sa masterlist ng mga naka-enroll' : 'Matches the enrollment masterlist'}>
        {isTl ? 'Nasa masterlist' : 'In masterlist'}
      </span>
    ) : nameMismatch(c) ? (
      <span className="px-2 py-0.5 rounded-full text-[11px] font-extrabold bg-amber-100 text-amber-900 dark:bg-amber-900/40 dark:text-amber-200" title={isTl ? 'Tugma ang student no., pero iba ang pangalan sa masterlist' : 'The student no. matches, but the name in the masterlist is different'}>
        {isTl ? 'Hindi tugma ang pangalan' : 'Name does not match'}
      </span>
    ) : (
      <span className="px-2 py-0.5 rounded-full text-[11px] font-extrabold bg-rose-100 text-rose-800 dark:bg-rose-900/40 dark:text-rose-200" title={isTl ? 'Walang ganitong estudyante sa masterlist — baka fake account' : 'No such student in the masterlist — may be a fake account'}>
        {isTl ? 'Wala sa masterlist' : 'Not in masterlist'}
      </span>
    );

  const tabs: [ConcernsTab, string, string][] = [
    ['reports', isTl ? `Mga concern · ${waiting.length} naghihintay` : `Submitted concerns · ${waiting.length} waiting`, isTl ? 'Mga concern mula sa website o Android app ng estudyante' : 'Concerns sent from the student website or Android app'],
    ['chats', isTl ? 'Mga chat' : 'Chats', isTl ? 'Usapan sa estudyante pagka-approve ng concern' : 'Talk with the student after a concern is approved'],
    ['visits', `${isTl ? 'Pagbisita sa office' : 'Student visits'}${visitsNeedingAction ? ` · ${visitsNeedingAction}` : ''}`, isTl ? 'Mga estudyanteng pinapapunta sa office' : 'Students asked to visit the office'],
    ['accounts', `${isTl ? 'Naka-block na account' : 'Blocked accounts'} · ${blocked.length}`, isTl ? 'Mga account na hindi totoong estudyante' : 'Accounts that are not real students'],
  ];

  return (
    <main className="p-4 lg:p-5 max-w-[1920px] w-full mx-auto space-y-4 flex-1">
      <div className="shrink-0 min-h-[54px] flex flex-wrap items-center justify-between gap-3 border-b border-[#E5E5EA] dark:border-[#38383A] pb-2">
        <div className="seg-track flex-wrap" role="tablist">
          {tabs.map(([id, label, tip]) => {
            const hasChatUnread = id === 'chats' && totalUnreadMessages > 0;
            return (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={tab === id}
                title={tip}
                data-concerns-tab={id}
                onClick={() => {
                  soundFX.playToggleSwitch(true);
                  setTab(id);
                }}
                className={`px-4 py-2 rounded-lg text-xs sm:text-[13px] font-bold whitespace-nowrap transition-colors inline-flex items-center gap-2 ${
                  tab === id
                    ? hasChatUnread
                      ? 'seg-on ring-1 ring-orange-400/70 dark:ring-orange-400/50'
                      : 'seg-on'
                    : hasChatUnread
                      ? 'bg-orange-50 dark:bg-orange-500/15 text-orange-800 dark:text-orange-200 border border-orange-300/80 dark:border-orange-400/40 hover:bg-orange-100/80 dark:hover:bg-orange-500/25'
                      : 'seg-off'
                }`}
              >
                {hasChatUnread && (
                  <span className="w-2 h-2 rounded-full bg-orange-500 shrink-0" aria-hidden />
                )}
                <span>{label}</span>
                {hasChatUnread && (
                  <span
                    className="px-1.5 py-0.5 min-w-[20px] rounded-full text-[11px] font-extrabold leading-none text-center tabular-nums bg-orange-500 text-white"
                    title={isTl ? `${totalUnreadMessages} hindi pa nababasang mensahe` : `${totalUnreadMessages} unread messages`}
                  >
                    {totalUnreadMessages}
                  </span>
                )}
              </button>
            );
          })}
        </div>
        {import.meta.env.DEV && (
          <PracticeButton
            students={students}
            onDone={async (ok) => {
              if (ok) await reload();
              onTriggerToast(ok ? 'Practice concern added (dev only).' : ' Practice concern not saved.');
              onChanged?.();
            }}
          />
        )}
      </div>

      {loadError && (
        <div role="alert" className="px-4 py-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-300 dark:border-rose-800 text-xs flex flex-wrap items-center justify-between gap-3">
          <p className="font-bold text-rose-900 dark:text-rose-200">
            {isTl ? 'Hindi makuha ang mga concern. I-check ang internet, tapos pindutin ang "Subukan ulit".' : 'Could not load the concerns. Check the internet, then press "Try again".'}
          </p>
          <button type="button" onClick={() => void reload()} className={`${btn} bg-rose-600 text-white`}>
            {isTl ? 'Subukan ulit' : 'Try again'}
          </button>
        </div>
      )}

      {/* ================= SUBMITTED REPORTS (Mail-style: list + reading pane) ================= */}
      {tab === 'reports' && (
        <div className="grid grid-cols-1 lg:grid-cols-[340px_1fr] gap-4 items-stretch h-[calc(100dvh/var(--app-zoom,1)-210px)] min-h-[520px]" data-concern-grid>
          <section className="row-card !rounded-[20px] !p-0 !transform-none hover:!bg-white dark:hover:!bg-[#0F1B2E] hover:!border-[#DDE3EC] dark:hover:!border-white/10 flex flex-col min-h-0 overflow-hidden">
            <div className="p-3 border-b border-black/[0.06] dark:border-white/[0.08] space-y-2">
              <div className="seg-track w-full overflow-x-auto clean-scroll">
                {(
                  [
                    ['waiting', isTl ? 'Naghihintay' : 'Waiting', waiting.length],
                    ['approved', isTl ? 'Na-approve' : 'Approved', list.filter((c) => c.status === 'Approved').length],
                    ['rejected', isTl ? 'Tinanggihan' : 'Rejected', list.filter((c) => c.status === 'Rejected').length],
                    ['all', isTl ? 'Lahat' : 'All', list.length],
                  ] as const
                ).map(([id, label, n]) => (
                  <button
                    key={id}
                    type="button"
                    data-concern-filter={id}
                    onClick={() => {
                      setFilter(id);
                      setLimit(PAGE);
                      setSelectedId(null);
                    }}
                    className={`flex-1 px-1.5 py-1.5 text-[11px] sm:text-xs whitespace-nowrap ${filter === id ? 'seg-on' : 'seg-off'}`}
                  >
                    {label} <span className="tabular-nums opacity-70">{n}</span>
                  </button>
                ))}
              </div>
              <div className="flex gap-2">
              <div className="relative flex-1 min-w-0">
                <Search className="w-4 h-4 text-[#6E6E73] dark:text-[#A1A1A6] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden />
                <input
                  type="search"
                  value={concernQuery}
                  onChange={(e) => {
                    setConcernQuery(e.target.value);
                    setLimit(PAGE);
                  }}
                  aria-label={isTl ? 'Hanapin ang concern' : 'Search concerns'}
                  placeholder={isTl ? 'Hanapin: pangalan, student no., o code' : 'Search name, student no. or code'}
                  className="w-full pl-9 pr-8 py-2 rounded-xl bg-white dark:bg-[#1C1C1E] border border-[#E5E5EA] dark:border-[#38383A] text-[13px] text-[#1D1D1F] dark:text-white placeholder-[#6E6E73] focus:outline-none focus:border-[#007AFF] focus:ring-2 focus:ring-[#007AFF]/20 [&::-webkit-search-cancel-button]:hidden"
                />
                {concernQuery && (
                  <button type="button" onClick={() => setConcernQuery('')} aria-label={isTl ? 'Burahin ang hinahanap' : 'Clear search'} title={isTl ? 'Burahin' : 'Clear'} className="absolute right-2 top-1/2 -translate-y-1/2 p-1 rounded-full text-[#6E6E73] hover:bg-black/[0.06] dark:hover:bg-white/10">
                    <XIcon className="w-3.5 h-3.5" aria-hidden />
                  </button>
                )}
              </div>
              <select
                value={concernSort}
                onChange={(e) => {
                  setConcernSort(e.target.value as typeof concernSort);
                  setLimit(PAGE);
                }}
                aria-label={isTl ? 'Ayusin ayon sa' : 'Sort by'}
                title={isTl ? 'Ayusin ayon sa' : 'Sort by'}
                className="shrink-0 px-2 py-2 rounded-xl bg-white dark:bg-[#1C1C1E] border border-[#E5E5EA] dark:border-[#38383A] text-[12.5px] font-medium text-[#1D1D1F] dark:text-white focus:outline-none focus:border-[#007AFF] focus:ring-2 focus:ring-[#007AFF]/20"
              >
                <option value="cat-asc">{isTl ? 'Minor → Grave' : 'Minor → Grave'}</option>
                <option value="cat-desc">{isTl ? 'Grave → Minor' : 'Grave → Minor'}</option>
                <option value="newest">{isTl ? 'Pinakabago' : 'Newest'}</option>
                <option value="oldest">{isTl ? 'Pinakaluma' : 'Oldest'}</option>
              </select>
              </div>
              {urgentWaiting.length > 0 && !concernQuery && (
                <button
                  type="button"
                  onClick={() => {
                    setFilter('waiting');
                    setSelectedId(urgentWaiting[0].id);
                  }}
                  className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-slate-50 dark:bg-white/[0.04] border border-slate-200/80 dark:border-white/10 hover:border-rose-300 dark:hover:border-rose-500/40 text-left transition-colors"
                >
                  <span className="inline-flex items-center gap-1.5 text-[12px] font-bold text-rose-700 dark:text-rose-300">
                    <span className="w-2 h-2 rounded-full bg-rose-500" aria-hidden />
                    {isTl ? `${urgentWaiting.length} urgent` : `${urgentWaiting.length} urgent`}
                  </span>
                  <span className="text-[12px] font-medium text-[#6E6E73] dark:text-[#A1A1A6]">{isTl ? 'Basahin muna →' : 'Read first →'}</span>
                </button>
              )}
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto clean-scroll p-2 space-y-1">
              {concerns === null && !loadError && <p className={`${sub} p-6 text-center`}>{isTl ? 'Kinukuha ang mga concern…' : 'Loading concerns…'}</p>}
              {concerns !== null && shown.length === 0 && (
                <div className="px-6 py-12 text-center space-y-1.5">
                  <span className="w-11 h-11 mx-auto rounded-full bg-emerald-100 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300 flex items-center justify-center"><Check className="w-5 h-5" aria-hidden /></span>
                  <p className="text-[15px] font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                    {concernQuery.trim()
                      ? isTl ? `Walang tugma sa "${concernQuery.trim()}"` : `No match for "${concernQuery.trim()}"`
                      : filter === 'waiting' ? (isTl ? 'Wala nang naghihintay' : 'All caught up') : isTl ? 'Wala pang laman dito' : 'Nothing here yet'}
                  </p>
                  <p className="text-[13px] text-[#6E6E73] dark:text-[#A1A1A6]">
                    {concernQuery.trim()
                      ? isTl ? 'Subukan ang ibang spelling, o tingnan ang "Lahat".' : 'Try another spelling, or check "All".'
                      : isTl ? 'Dito lalabas ang mga concern mula sa website o app ng estudyante.' : 'Concerns students send from the website or app show up here.'}
                  </p>
                </div>
              )}
              {shown.slice(0, limit).map((c, idx, arr) => {
                const on = selectedId === c.id;
                const groupOf = (x: typeof c) =>
                  byCategory
                    ? `${sevLabel(sevOf(x), isTl)} · ${sevCounts.get(sevOf(x)) ?? 0}`
                    : (x.urgent && x.status === 'Pending' ? 'Urgent · ' : '') + dayGroup(x.createdAt, isTl);
                const group = groupOf(c);
                const showHeader = idx === 0 || groupOf(arr[idx - 1]) !== group;
                const isUrg = c.urgent && c.status === 'Pending';
                const hasMismatch = nameMismatch(c);
                return (
                  <React.Fragment key={c.id}>
                  {showHeader && (
                    <p className="px-3 pt-3 pb-1 text-[11px] font-semibold uppercase tracking-wide text-[#8E8E93]">{group}</p>
                  )}
                  <button
                    type="button"
                    data-concern-row={c.code}
                    onClick={() => setSelectedId(c.id)}
                    aria-current={on ? 'true' : undefined}
                    className={`w-full text-left rounded-xl px-3 py-2.5 border transition-[background-color,border-color] duration-150 ${
                      on
                        ? 'bg-[#007AFF]/[0.07] dark:bg-[#5B8DEF]/[0.14] border-[#007AFF]/40 dark:border-[#5B8DEF]/45'
                        : 'bg-transparent border-transparent hover:bg-black/[0.03] dark:hover:bg-white/[0.04]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-[13.5px] leading-snug font-semibold text-[#1D1D1F] dark:text-[#F5F5F7] line-clamp-1" title={reporterName(c)}>
                        {reporterName(c)}
                      </span>
                      <span className="text-[11px] tabular-nums text-[#8E8E93] whitespace-nowrap shrink-0 mt-0.5">{when(c.createdAt)}</span>
                    </div>
                    <div className="mt-1 flex items-center justify-between gap-2 text-[12px]">
                      <span className="truncate text-[#52525B] dark:text-[#A1A1A6]" title={c.type || undefined}>{c.type || (isTl ? 'Walang uri' : 'No type')}</span>
                      <span className="flex items-center gap-2 shrink-0">
                        {isUrg && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-rose-600 dark:text-rose-400">
                            <span className="w-1.5 h-1.5 rounded-full bg-rose-500" aria-hidden />
                            Urgent
                          </span>
                        )}
                        {hasMismatch && (
                          <span className="text-[11px] font-semibold text-amber-700 dark:text-amber-300">
                            {isTl ? 'Check ID' : 'Check ID'}
                          </span>
                        )}
                        {c.status !== 'Pending' && statusPill(c)}
                      </span>
                    </div>
                  </button>
                  </React.Fragment>
                );
              })}
              {shown.length > limit && (
                <button type="button" onClick={() => setLimit((n) => n + PAGE)} className="w-full h-9 rounded-full text-xs font-medium text-[#007AFF] dark:text-[#409CFF] hover:bg-black/[0.04]">
                  {isTl ? `Ipakita pa (${shown.length - limit} pa)` : `Show more (${shown.length - limit} more)`}
                </button>
              )}
            </div>
          </section>

          <section className="row-card !rounded-[20px] !p-0 !transform-none hover:!bg-white dark:hover:!bg-[#0F1B2E] hover:!border-[#DDE3EC] dark:hover:!border-white/10 flex flex-col min-h-0 overflow-hidden">
            {!selected ? (
              <div className="p-10 text-center">
                <p className="text-sm font-extrabold text-[#1D1D1F] dark:text-white">{isTl ? 'Pumili ng concern sa kaliwa.' : 'Pick a concern on the left.'}</p>
                <p className={sub}>{isTl ? 'Babasahin mo rito ang buong detalye bago mag-approve o mag-reject.' : 'Read the full details here before you approve or reject.'}</p>
              </div>
            ) : (
              <ConcernDetail
                c={selected}
                isTl={isTl}
                students={students}
                match={matchOf(selected) && !nameMismatch(selected) ? matchOf(selected) : undefined}
                numberFound={!!(selected.studentNumber && studentByNo.get(selected.studentNumber))}
                byNumber={selected.studentNumber ? studentByNo.get(selected.studentNumber) : undefined}
                account={selected.accountId != null ? accountById.get(selected.accountId) : undefined}
                when={when}
                statusPill={statusPill(selected)}
                matchPill={matchPill(selected)}
                busy={busy}
                onApprove={() => setApproveFor(selected)}
                onReject={() => setRejectFor(selected)}
                onDeactivate={() => void doDeactivate(selected)}
                onOpenChat={() => {
                  setTab('chats');
                  setChatId(selected.id);
                }}
                onAskVisit={() => setVisitFor({ concernId: selected.id, studentName: selected.studentName })}
                onOpenCase={onOpenCase}
                onCreateCase={
                  onCreateCase && selected.status !== 'Rejected'
                    ? () => startCaseFor(selected)
                    : undefined
                }
              />
            )}
          </section>
        </div>
      )}

      {/* ================= STUDENT VISITS ================= */}
      {tab === 'visits' && (
        <VisitsPanel
          isTl={isTl}
          visits={visits}
          onOpenChat={(id) => {
            setChatId(id);
            setTab('chats');
          }}
          onMark={(v, st) => void markVisit(v, st)}
          onAskAgain={async (v) => {
            // "cannot come" still holds the report's one open request: close it first, then ask with a new time
            if (v.status === 'cant_come' && !(await markVisit(v, 'closed'))) return;
            setVisitFor({ concernId: v.concernId, studentName: v.studentName });
          }}
        />
      )}
      {visitFor && (
        <VisitRequestWindow
          isTl={isTl}
          concernId={visitFor.concernId}
          studentName={visitFor.studentName}
          activeVisit={(() => {
            const v = (visits ?? []).filter((x) => x.concernId === visitFor.concernId && (x.status === 'waiting' || x.status === 'confirmed')).sort((a, b) => b.id - a.id)[0];
            return v ? { date: v.date, timeSlot: v.timeSlot, status: v.status } : null;
          })()}
          onOpenVisits={() => {
            setVisitFor(null);
            setTab('visits');
          }}
          onClose={() => setVisitFor(null)}
          onSent={() => {
            setVisitFor(null);
            loadVisits();
            onTriggerToast(isTl ? 'Naipadala ang request. Makikita mo ang sagot sa Pagbisita sa office.' : 'Request sent. You will see the answer in Student visits.');
          }}
        />
      )}

      {/* ================= CHATS ================= */}
      {tab === 'chats' && (
        <ChatsView
          isTl={isTl}
          visitsById={visitsById}
          onAskVisit={(c) => setVisitFor({ concernId: c.id, studentName: c.studentName })}
          chats={chats}
          unread={unread}
          unreadMsgCount={unreadMsgCount}
          lastMsg={lastMsg}
          chatId={chatId}
          setChatId={setChatId}
          when={when}
          onSent={(m) => setLastMsg((x) => new Map(x).set(m.concernId, m))}
          onSeen={markSeen}
          onShowReport={(c) => {
            setConcernQuery('');
            setFilter(c.status === 'Approved' ? 'approved' : c.status === 'Rejected' ? 'rejected' : 'waiting');
            setLimit(PAGE);
            setSelectedId(c.id);
            setTab('reports');
          }}
          onCreateCase={onCreateCase ? (c) => startCaseFor(c) : undefined}
          onOpenCase={onOpenCase}
          onClose={async (c) => {
            const ok = await confirmChange({
              title: isTl ? 'Isara ang chat?' : 'Close the chat?',
              description: `${c.studentName} · ${c.type}`,
              rows: [
                { label: 'Chat', before: isTl ? 'Bukas' : 'Open', after: isTl ? 'Sarado' : 'Closed' },
                { label: isTl ? 'Mga mensahe' : 'Messages', after: isTl ? 'Nasa office pa rin, hindi mabubura' : 'Kept in the office, never deleted' },
                { label: isTl ? 'Sa app ng estudyante' : 'In the student app', before: isTl ? 'Nakikita' : 'Visible', after: isTl ? 'Inalis agad (para sa privacy niya)' : 'Removed right away (for privacy)' },
              ],
              note: isTl
                ? 'Mawawala agad sa app ng estudyante ang report at ang chat (maliban kung may bukas pang pagbisita). Gawin ito kapag tapos na talaga.'
                : 'The report and chat leave the student app right away (unless a visit is still open). Do this only when it is really finished.',
              confirmLabel: isTl ? 'Oo, isara' : 'Yes, close',
              tone: 'primary',
            });
            if (!ok) return;
            const at = new Date().toISOString();
            if (!(await updateConcern(c.id, { chat_status: 'Closed', chat_closed_at: at }, 'closeChat'))) {
              onTriggerToast(isTl ? 'Hindi na-save. I-check ang internet, tapos subukan ulit.' : 'Not saved. Check the internet, then try again.');
              return;
            }
            patchLocal(c.id, { chatStatus: 'Closed', chatClosedAt: at });
            void insertActivityLogInDb({ actor: 'Guidance Associate', actionEn: `Closed the chat for concern ${c.code} (${c.studentName})`, actionTl: `Isinara ang chat ng concern ${c.code} (${c.studentName})`, tag: 'Concern', tone: 'blue' });
            onTriggerToast(isTl ? 'Sarado na ang chat. Nakatago pa rin ang mga mensahe.' : 'Chat closed. The messages are kept.');
          }}
          onFailed={() => onTriggerToast(isTl ? ' Hindi naipadala. I-check ang internet, tapos subukan ulit.' : ' Not sent. Check the internet, then try again.')}
        />
      )}

      {/* ================= BLOCKED ACCOUNTS ================= */}
      {tab === 'accounts' && (
        <section className={card}>
          <div className="px-6 py-4 border-b border-[#E5E5EA] dark:border-[#38383A]">
            <h2 className="text-base font-extrabold text-[#1D1D1F] dark:text-white">{isTl ? 'Mga naka-block na account' : 'Blocked accounts'}</h2>
            <p className={sub}>{isTl ? 'Hindi makakapag-sign in o makakapagpadala ng concern ang mga account na ito.' : 'These accounts cannot sign in or send concerns.'}</p>
          </div>
          <div className="p-4 space-y-2 bg-[#F5F5F7] dark:bg-[#1C1C1E]">
            {blocked.length === 0 && (
              <p className="py-8 text-center text-sm font-bold text-emerald-700 dark:text-emerald-400">
                {isTl ? 'Walang naka-block na account.' : 'No blocked accounts.'}
              </p>
            )}
            {blocked.slice(0, limit).map((a) => (
              <div key={a.id} className="rounded-xl bg-white dark:bg-[#1C1C1E] border border-[#E5E5EA] dark:border-[#38383A] px-4 py-3 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-extrabold text-[#1D1D1F] dark:text-white">
                    {a.fullName} {a.studentNumber && <span className={sub}>· {a.studentNumber}</span>}
                  </p>
                  <p className={sub}>{a.deactivatedReason || (isTl ? 'Walang dahilan' : 'No reason given')}</p>
                </div>
                <button type="button" onClick={() => void doUnblock(a)} className={`${btn} saas-card-subtle`}>
                  {isTl ? 'I-unblock' : 'Unblock'}
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {approveFor && (
        <ApproveWindow
          c={approveFor}
          isTl={isTl}
          busy={busy}
          studentCases={cases.filter((k) => {
            const m = matchOf(approveFor);
            const own = m ? k.studentNumber === m.studentNumber : k.studentName.trim().toLowerCase() === approveFor.studentName.trim().toLowerCase();
            // also the cases of the students the reporter named under "Who was involved"
            const who = (approveFor.who || '').toLowerCase();
            const last = k.studentName.split(',')[0].trim().toLowerCase();
            const named = who.length > 2 && last.length > 2 && who.includes(last);
            return own || named || k.caseCode === approveFor.linkedCaseCode;
          })}
          onCancel={() => setApproveFor(null)}
          onApprove={(code) => void doApprove(approveFor, code)}
        />
      )}
      {rejectFor && <RejectWindow c={rejectFor} isTl={isTl} busy={busy} onCancel={() => setRejectFor(null)} onReject={(r) => void doReject(rejectFor, r)} />}
    </main>
  );
};

// ---------------------------------------------------------------------------
const Field: React.FC<{ label: string; value: string; empty: string }> = ({ label, value, empty }) => (
  <div>
    <p className="text-[11px] font-extrabold uppercase tracking-wide text-[#6E6E73] dark:text-[#A1A1A6]">{label}</p>
    <p className={`text-sm whitespace-pre-wrap break-words ${value ? 'text-[#1D1D1F] dark:text-white' : 'italic text-[#6E6E73] dark:text-[#A1A1A6]'}`}>
      {value || empty}
    </p>
  </div>
);

// Smart helper: extracts structured cards from student submission narrative
/** List group for a report date, in Philippine time: Today, Yesterday, This week, Earlier. */
function dayGroup(iso: string, isTl: boolean): string {
  if (!iso) return isTl ? 'Mas luma' : 'Earlier';
  const ph = (d: Date) => new Date(d.getTime() + 8 * 3600_000).toISOString().slice(0, 10);
  const day = ph(new Date(iso));
  const now = new Date();
  if (day === ph(now)) return isTl ? 'Ngayong araw' : 'Today';
  if (day === ph(new Date(now.getTime() - 86400_000))) return isTl ? 'Kahapon' : 'Yesterday';
  if (now.getTime() - new Date(iso).getTime() < 7 * 86400_000) return isTl ? 'Ngayong linggo' : 'This week';
  return isTl ? 'Mas luma' : 'Earlier';
}

function parseIncidentData(whatHappened: string, rawWho: string) {
  // Extract [RESPONDENT_STUDENT_NUMBER: ...] or [#25-XXXX] (supports multiple numbers)
  let respondentStudentNumber = '';
  let respondentStudentNumbers: string[] = [];
  const rNoMatch = whatHappened.match(/\[RESPONDENT_STUDENT_NUMBER:\s*([^\]\n]+)\]/i) ||
                   whatHappened.match(/\[RESPONDENT[^:]*:[^\]]*-\s*ID:\s*([0-9\-]+)/i) ||
                   (rawWho || '').match(/\[#([0-9\-]+)\]/);
  if (rNoMatch) {
    const rawMatch = rNoMatch[1].trim();
    respondentStudentNumbers = rawMatch.split(',').map((s) => s.trim().replace(/^#/, '')).filter(Boolean);
    respondentStudentNumber = respondentStudentNumbers[0] || '';
  }
  let reporterType = '';
  let respondentRaw = rawWho || '';
  let narrativeText = whatHappened || '';

  // Extract [REPORT FOR FRIEND / SELF-REPORT]
  const reportTypeMatch = narrativeText.match(/\[(REPORT FOR FRIEND[^\n\]]*|SELF-REPORT[^\n\]]*)\]/i);
  if (reportTypeMatch) {
    reporterType = reportTypeMatch[1].trim();
    narrativeText = narrativeText.replace(reportTypeMatch[0], '').trim();
  }

  // Extract [RESPONDENT / INIREREKLAMO: ...]
  const respondentMatch = narrativeText.match(/\[RESPONDENT[^:]*:\s*([^\n\]]+)\]/i);
  if (respondentMatch) {
    if (!respondentRaw || respondentRaw.toLowerCase().includes('not answered')) {
      respondentRaw = respondentMatch[1].trim();
    }
    narrativeText = narrativeText.replace(respondentMatch[0], '').trim();
  }

  // Extract [SALAYSAY / WHAT HAPPENED]: ...
  const salaysayMatch = narrativeText.match(/\[SALAYSAY[^:]*:\s*([\s\S]*)$/i);
  if (salaysayMatch) {
    narrativeText = salaysayMatch[1].trim();
  }

  // Parse respondent details (e.g. "Mark Santos - Palatandaan: Grade 11 ICT-2")
  let respondentName = respondentRaw;
  let respondentDetails = '';
  if (respondentRaw.includes('- Palatandaan:')) {
    const parts = respondentRaw.split('- Palatandaan:');
    respondentName = parts[0].trim();
    respondentDetails = parts[1].trim();
  } else if (respondentRaw.includes('-')) {
    const parts = respondentRaw.split('-');
    respondentName = parts[0].trim();
    respondentDetails = parts.slice(1).join('-').trim();
  }

  // Extract [EVIDENCE_PHOTO_1]: ...
  const evidencePhotos: string[] = [];
  const photoRegex = /\[EVIDENCE_PHOTO_\d+\]:\s*(data:image\/[^\n\s]+|https?:\/\/[^\n\s]+)/gi;
  let matchPhoto: RegExpExecArray | null;
  while ((matchPhoto = photoRegex.exec(narrativeText)) !== null) {
    evidencePhotos.push(matchPhoto[1]);
  }
  // Strip evidence photo tags from clean narrative
  narrativeText = narrativeText.replace(/\[EVIDENCE_PHOTO_\d+\]:\s*(data:image\/[^\n\s]+|https?:\/\/[^\n\s]+)/gi, '').trim();

  return {
    reporterType,
    respondentName: respondentName.replace(/\[#?[0-9\-]+(?:\]|)/g, '').replace(/-\s*ID:\s*[0-9\-]+/gi, '').trim() || 'Hindi tinukoy (Unknown)',
    respondentDetails,
    respondentStudentNumber,
    respondentStudentNumbers,
    cleanNarrative: narrativeText || whatHappened,
    evidencePhotos,
  };
}

const ConcernDetail: React.FC<{
  c: ConcernItem;
  isTl: boolean;
  students?: StudentRecord[];
  match?: StudentRecord;
  /** the student no. exists in the masterlist (even if the name differs) */
  numberFound: boolean;
  /** the masterlist student who owns this student no. (even when the name differs) */
  byNumber?: StudentRecord;
  account?: PortalAccount;
  when: (s: string) => string;
  statusPill: React.ReactNode;
  matchPill: React.ReactNode;
  busy: boolean;
  onApprove: () => void;
  onReject: () => void;
  onDeactivate: () => void;
  onOpenChat: () => void;
  onAskVisit: () => void;
  onOpenCase?: (code: string) => void;
  onCreateCase?: () => void;
}> = ({ c, isTl, students = [], match, numberFound, byNumber, account, when, statusPill, matchPill, busy, onApprove, onReject, onDeactivate, onOpenChat, onAskVisit, onOpenCase, onCreateCase }) => {
  const none = isTl ? 'Hindi sinagot' : 'Not answered';
  const [moreOpen, setMoreOpen] = useState(false);
  // keyboard: A = approve, R = reject (only while waiting, never while typing in a box)
  useEffect(() => {
    if (c.status !== 'Pending') return;
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (e.ctrlKey || e.metaKey || e.altKey || /INPUT|TEXTAREA|SELECT/.test(t.tagName) || t.isContentEditable) return;
      if (document.querySelector('[data-confirm-open], [role="dialog"]')) return;
      if (e.key === 'a' || e.key === 'A') { e.preventDefault(); onApprove(); }
      if (e.key === 'r' || e.key === 'R') { e.preventDefault(); onReject(); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [c.status, onApprove, onReject]);
  const [view, setView] = useState<{ src: string; label: string } | null>(null);
  useEffect(() => {
    if (!view) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopImmediatePropagation();
        setView(null);
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [view]);

  const cardBox = 'rounded-2xl border border-[#E5E5EA] dark:border-[#38383A] bg-white dark:bg-[#1C1C1E] flex flex-col min-h-0';
  const cardHead = 'px-4 py-2.5 border-b border-[#E5E5EA] dark:border-[#38383A] text-[11px] font-extrabold uppercase tracking-wide text-[#6E6E73] dark:text-[#A1A1A6]';
  const cardFoot = 'mt-auto px-4 py-3 border-t border-[#E5E5EA] dark:border-[#38383A] flex flex-wrap items-center gap-2';
  const lab = 'text-[10px] font-extrabold uppercase tracking-wide text-[#6E6E73] dark:text-[#A1A1A6]';
  const val = 'text-[13px] leading-snug text-[#1D1D1F] dark:text-white break-words';


  return (
    <div data-concern-detail={c.code} className="h-full flex flex-col min-h-0">
      {(() => {
        const th = typeTheme(c.type);
        const Icon = th.Icon;
        const parsed = parseIncidentData(c.whatHappened, c.who);
        const matchedRespondent = (() => {
          if (parsed.respondentStudentNumber) {
            const byNo = students.find((s) => s.studentNumber === parsed.respondentStudentNumber);
            if (byNo) return byNo;
          }
          const qName = (parsed.respondentName || '').trim().toLowerCase();
          if (qName.length < 3 || /unknown|hindi/i.test(qName)) return undefined;
          return students.find((s) => {
            const sn = s.fullName.trim().toLowerCase();
            return sn.includes(qName) || qName.includes(sn);
          });
        })();
        const decided = c.status !== 'Pending';
        // where the report is: Sent → Reviewing → Decided → Case
        const stage = c.status === 'Pending' ? 2 : c.status === 'Rejected' ? 3 : c.linkedCaseCode ? 4 : 3;
        const steps = isTl
          ? ['Ipinadala', 'Sinusuri', c.status === 'Rejected' ? 'Tinanggihan' : 'Na-approve', 'Kaso']
          : ['Sent', 'Reviewing', c.status === 'Rejected' ? 'Rejected' : 'Approved', 'Case'];
        const forFriend = !!c.submittedBy && /^report for friend/i.test(c.submittedBy.trim());
        const checks: { ok: boolean; en: string; tl: string }[] = [
          { ok: numberFound, en: numberFound ? 'Student no. is in the masterlist' : 'Student no. is not in the masterlist', tl: numberFound ? 'Nasa masterlist ang student no.' : 'Wala sa masterlist ang student no.' },
          { ok: !!match, en: match ? 'Name matches the masterlist' : 'Name does not match the masterlist', tl: match ? 'Tugma ang pangalan sa masterlist' : 'Hindi tugma ang pangalan sa masterlist' },
          { ok: !!account?.email, en: account?.email ? 'Has a verified email' : 'No email on the account', tl: account?.email ? 'May email ang account' : 'Walang email ang account' },
        ];
        const allOk = checks.every((x) => x.ok);
        const row = 'px-4 py-3 flex items-start justify-between gap-4';
        const lab = 'text-[13px] text-[#6E6E73] dark:text-[#A1A1A6] shrink-0';
        const val = 'text-[14px] text-[#1D1D1F] dark:text-[#F5F5F7] text-right break-words min-w-0';
        return (
          <>
            {/* Calm, clean white header — easy on the eyes */}
            <div className="bg-white dark:bg-[#1C1C1E] px-6 py-4 border-b border-slate-200/80 dark:border-white/[0.08]">
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-[20px] leading-snug font-bold tracking-[-0.02em] text-[#1D1D1F] dark:text-[#F5F5F7] break-words">
                      {c.type || (isTl ? 'Concern' : 'Concern')}
                    </h2>
                    {c.urgent && c.status === 'Pending' && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11.5px] font-bold bg-rose-50 text-rose-700 border border-rose-200 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/30">
                        <span className="w-1.5 h-1.5 rounded-full bg-rose-500" aria-hidden />
                        {isTl ? 'Urgent' : 'Urgent'}
                      </span>
                    )}
                    {c.status !== 'Pending' && statusPill}
                  </div>
                  <p className="mt-1 text-[12.5px] text-[#6E6E73] dark:text-[#A1A1A6] flex flex-wrap items-center gap-x-2 gap-y-0.5">
                    <span className="font-mono">{c.code}</span>
                    <span>·</span>
                    <span>{isTl ? 'Ipinadala' : 'Sent'} {when(c.createdAt)}</span>
                  </p>
                </div>
                {/* rare actions live in ••• */}
                <details className="relative shrink-0">
                  <summary
                    aria-label={isTl ? 'Iba pa' : 'More'}
                    title={isTl ? 'Iba pa' : 'More'}
                    className="list-none [&::-webkit-details-marker]:hidden cursor-pointer w-9 h-9 rounded-full bg-slate-100 dark:bg-white/[0.08] flex items-center justify-center text-[#6E6E73] dark:text-[#A1A1A6] hover:bg-slate-200/80 dark:hover:bg-white/[0.14]"
                  >
                    <MoreHorizontal className="w-4 h-4" aria-hidden />
                  </summary>
                  <div className="absolute right-0 top-full mt-2 z-30 p-1.5 ring-card w-[260px]">
                    {account && account.status !== 'Deactivated' ? (
                      <button
                        type="button"
                        data-action="deactivate"
                        onClick={onDeactivate}
                        className="w-full flex items-start gap-2.5 px-3 py-2.5 rounded-xl text-left hover:bg-rose-50 dark:hover:bg-rose-950/30"
                      >
                        <Ban className="w-4 h-4 mt-0.5 text-rose-600 shrink-0" aria-hidden />
                        <span>
                          <span className="block text-[13px] font-medium text-rose-700 dark:text-rose-300">{isTl ? 'I-block ang fake account' : 'Block fake account'}</span>
                          <span className="block text-[11px] text-[#6E6E73] dark:text-[#A1A1A6]">{isTl ? 'Para sa account na hindi totoong estudyante' : 'For an account that is not a real student'}</span>
                        </span>
                      </button>
                    ) : (
                      <p className="px-3 py-2.5 text-[12px] text-[#6E6E73] dark:text-[#A1A1A6]">{account?.status === 'Deactivated' ? (isTl ? 'Naka-block na ang account.' : 'This account is already blocked.') : isTl ? 'Walang ibang gagawin.' : 'Nothing else to do here.'}</p>
                    )}
                  </div>
                </details>
              </div>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto clean-scroll px-6 py-4 space-y-4 bg-[#F8FAFC] dark:bg-[#141416]">
              {/* WHO SENT THIS: calm white card + compact inline mismatch notice only if needed */}
              {(() => {
                const shownName = account?.fullName || reporterNameOf(c);
                const norm = (x: string) => x.replace(/[^a-z]/gi, '').toLowerCase();
                const owner = match ?? byNumber;
                const nameDiffers = !!byNumber && !match && norm(shownName) !== norm(byNumber.fullName);
                const problems: { en: string; tl: string; acc?: string; list?: string }[] = [];
                if (!numberFound) problems.push({ en: 'Student no. not in masterlist', tl: 'Wala sa masterlist ang student no.', acc: `#${account?.studentNumber || c.studentNumber || '—'}` });
                if (nameDiffers) problems.push({ en: 'Name does not match masterlist', tl: 'Hindi tugma ang pangalan sa masterlist', acc: shownName, list: byNumber?.fullName });
                if (!account?.email) problems.push({ en: 'No email on account', tl: 'Walang email ang account' });
                const ok = problems.length === 0;
                return (
                  <section
                    data-concern-student
                    className="rounded-2xl border border-slate-200/90 dark:border-white/10 bg-white dark:bg-[#1C1C1E] p-4"
                  >
                    <div className="flex items-start gap-3">
                      <StudentGenderAvatar fullName={shownName} size="md" />
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="text-[11px] font-semibold uppercase tracking-wide text-[#8E8E93]">{isTl ? 'Nagpadala ng concern' : 'Sent by'}</p>
                            <p className="text-[16px] font-bold text-[#1D1D1F] dark:text-[#F5F5F7] leading-tight break-words">{shownName}</p>
                            <p className="text-[13px] text-[#6E6E73] dark:text-[#A1A1A6] mt-0.5">
                              #{account?.studentNumber || c.studentNumber || '—'} · {owner?.gradeSection || c.gradeSection || '—'}
                            </p>
                            {forFriend && (
                              <p className="text-[13px] text-[#1D1D1F] dark:text-[#F5F5F7] mt-1">
                                {isTl ? 'Report para sa kaibigan: ' : 'Reported for a friend: '}
                                <b>{c.studentName}</b>
                              </p>
                            )}
                          </div>
                          {ok ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200 dark:border-emerald-500/30 text-[11.5px] font-semibold text-emerald-700 dark:text-emerald-300">
                              <BadgeCheck className="w-3.5 h-3.5" aria-hidden />
                              {isTl ? 'Verified' : 'Verified'}
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-50 dark:bg-amber-500/15 border border-amber-200 dark:border-amber-500/30 text-[11.5px] font-semibold text-amber-800 dark:text-amber-300">
                              <AlertTriangle className="w-3.5 h-3.5" aria-hidden />
                              {isTl ? 'I-check ang ID' : 'Verify ID'}
                            </span>
                          )}
                        </div>

                        {problems.length > 0 && (
                          <div className="mt-2.5 rounded-xl bg-amber-50/70 dark:bg-amber-500/10 border border-amber-200/80 dark:border-amber-500/25 px-3 py-2 space-y-1">
                            {problems.map((pb) => (
                              <p key={pb.en} className="text-[12.5px] text-amber-950 dark:text-amber-100 leading-snug">
                                <span className="font-semibold">{isTl ? pb.tl : pb.en}:</span>{' '}
                                {pb.list
                                  ? `${pb.acc} (Masterlist #${byNumber?.studentNumber ?? ''}: ${pb.list})`
                                  : pb.acc || ''}
                              </p>
                            ))}
                          </div>
                        )}

                        {/* account details, folded */}
                        <button type="button" data-account-more onClick={() => setMoreOpen((v) => !v)} aria-expanded={moreOpen} className="mt-3 inline-flex items-center gap-1 text-[13px] font-medium text-[#007AFF] dark:text-[#409CFF]">
                          {moreOpen ? '▾' : '▸'} {isTl ? 'Detalye ng account' : 'Account details'}
                          {!moreOpen && account && (
                            <span className="text-[#6E6E73] dark:text-[#A1A1A6] font-normal">
                              {' · '}
                              {account.status === 'Deactivated' ? (isTl ? 'Naka-block' : 'Blocked') : isTl ? 'Aktibo' : 'Active'}
                            </span>
                          )}
                        </button>
                        {moreOpen && (
                          <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-[13px]">
                            {(
                              [
                                ['Email', account?.email || '—'],
                                ['Mobile', account?.contactNumber || '—'],
                                [isTl ? 'Ginawa ang account' : 'Account made', account?.createdAt ? new Date(account.createdAt).toLocaleString(isTl ? 'fil-PH' : 'en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' }) : '—'],
                                ['Status', account ? (account.status === 'Deactivated' ? `${isTl ? 'Naka-block' : 'Blocked'}${account.deactivatedReason ? ` · ${account.deactivatedReason}` : ''}` : isTl ? 'Aktibo' : 'Active') : '—'],
                                ...(owner ? [[isTl ? 'Magulang (masterlist)' : 'Parent (masterlist)', [owner.parentName, owner.parentPhone].filter(Boolean).join(' · ') || '—']] : []),
                              ] as Array<[string, string]>
                            ).map(([k, v]) => (
                              <React.Fragment key={k}>
                                <dt className="text-[#6E6E73] dark:text-[#A1A1A6]">{k}</dt>
                                <dd className="text-[#1D1D1F] dark:text-[#F5F5F7] break-words">{v}</dd>
                              </React.Fragment>
                            ))}
                          </dl>
                        )}
                      </div>
                    </div>
                  </section>
                );
              })()}

              {/* the story is the hero — clean, high-contrast, easy to read */}
              <div className="rounded-2xl bg-white dark:bg-[#1C1C1E] border border-slate-200/90 dark:border-white/10 p-4">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-[#8E8E93] mb-1.5">{isTl ? 'Ano ang nangyari' : 'What happened'}</p>
                <p className="text-[15.5px] leading-relaxed text-[#1D1D1F] dark:text-[#F5F5F7] whitespace-pre-wrap break-words">{parsed.cleanNarrative || (isTl ? 'Walang naisulat.' : 'Nothing written.')}</p>
                {parsed.evidencePhotos.length > 0 && (
                  <div className="mt-4 flex flex-wrap gap-2.5">
                    {parsed.evidencePhotos.map((imgSrc, pIdx) => (
                      <button
                        key={pIdx}
                        type="button"
                        onClick={() => setView({ src: imgSrc, label: `${isTl ? 'Litrato' : 'Photo'} ${pIdx + 1}` })}
                        title={isTl ? 'Pindutin para palakihin' : 'Press to enlarge'}
                        className="relative group w-28 h-20 rounded-xl overflow-hidden ring-1 ring-black/10 dark:ring-white/10 hover:ring-2 hover:ring-[#007AFF] transition-shadow"
                      >
                        <img src={imgSrc} alt={`${isTl ? 'Litrato' : 'Photo'} ${pIdx + 1}`} loading="lazy" className="w-full h-full object-cover" />
                        <span className="absolute inset-0 bg-black/35 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white"><Maximize2 className="w-4 h-4" aria-hidden /></span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* details as one grouped list */}
              <div className="rounded-2xl bg-white dark:bg-[#1C1C1E] border border-[#E5E5EA] dark:border-white/10 divide-y divide-black/[0.06] dark:divide-white/[0.06]">
                {matchedRespondent && (
                  <div className="p-3.5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/25 border border-emerald-200 dark:border-emerald-800/40 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-full bg-emerald-500 text-white flex items-center justify-center shrink-0">
                        <UserCheck className="w-5 h-5" />
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-800 dark:text-emerald-300">
                            {isTl ? 'Nakatugmang Estudyante (Respondent)' : 'Matched Enrolled Student (Respondent)'}
                          </span>
                          <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-200/70 text-emerald-900 dark:bg-emerald-900/60 dark:text-emerald-100 tabular-nums">
                            #{matchedRespondent.studentNumber}
                          </span>
                        </div>
                        <p className="text-[15px] font-bold text-[#1D1D1F] dark:text-[#F5F5F7] leading-tight">
                          {matchedRespondent.fullName}
                        </p>
                        <p className="text-[12px] text-[#6E6E73] dark:text-[#A1A1A6]">
                          {matchedRespondent.gradeSection} · Parent: {matchedRespondent.parentName || 'N/A'} ({matchedRespondent.parentPhone || 'No phone'})
                        </p>
                      </div>
                    </div>
                    {onCreateCase && !c.linkedCaseCode && c.status !== 'Rejected' && (
                      <button
                        type="button"
                        onClick={onCreateCase}
                        className="btn-lit btn-lit-green h-9 px-4 text-[13px] font-bold inline-flex items-center gap-1.5 shadow-sm active:scale-[0.97]"
                      >
                        <FileEdit className="w-4 h-4" />
                        {isTl ? 'Gumawa ng kaso para sa isinumbong' : 'Record a case for the reported student'}
                      </button>
                    )}
                  </div>
                )}
                <div className={row}>
                  <span className={lab}>{isTl ? 'Inireklamo' : 'Student reported'}</span>
                  <span className={val}>
                    {parsed.respondentName}
                    {parsed.respondentDetails && <span className="block text-[12px] text-[#6E6E73] dark:text-[#A1A1A6]">{parsed.respondentDetails}</span>}
                  </span>
                </div>
                <div className={row}>
                  <span className={lab}>{isTl ? 'Kailan · Saan' : 'When · Where'}</span>
                  <span className={val}>{c.when || none} · {c.where || none}</span>
                </div>
                <div className={row}>
                  <span className={lab}>{isTl ? 'Mga saksi' : 'Witnesses'}</span>
                  <span className={val}>{c.witnesses || (isTl ? 'Wala' : 'None')}</span>
                </div>
                <div className={row}>
                  <span className={lab}>{isTl ? 'Contact ng nag-report' : 'Reporter contact'}</span>
                  <span className={val}>
                    {account?.email || '—'}
                    {account?.contactNumber && <span className="block text-[12px] text-[#6E6E73] dark:text-[#A1A1A6] tabular-nums">{account.contactNumber}</span>}
                  </span>
                </div>
                {c.status === 'Rejected' && (
                  <div className={row}>
                    <span className={lab}>{isTl ? 'Dahilan ng pag-reject' : 'Reason for rejecting'}</span>
                    <span className={`${val} text-rose-700 dark:text-rose-300`}>{c.rejectReason || '—'}</span>
                  </div>
                )}
                {c.linkedCaseCode && (
                  <div className={row}>
                    <span className={lab}>{isTl ? 'Naka-link na kaso' : 'Linked case'}</span>
                    {onOpenCase ? (
                      <button type="button" onClick={() => onOpenCase(c.linkedCaseCode)} className="text-[14px] font-medium text-[#007AFF] dark:text-[#409CFF] hover:underline">
                        {c.linkedCaseCode} →
                      </button>
                    ) : (
                      <span className={val}>{c.linkedCaseCode}</span>
                    )}
                  </div>
                )}
              </div>
              {c.truthful && (
                <p className="px-1 text-[12px] text-[#6E6E73] dark:text-[#A1A1A6] flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" aria-hidden />
                  {isTl ? 'Nangako ang estudyante na totoo ang concern.' : 'The student promised the concern is true.'}
                </p>
              )}
            </div>

            {/* frosted action bar: the next step only */}
            <div className="glass-bar px-6 py-3.5 flex flex-wrap items-center justify-between gap-2">
              <p className="text-[12px] text-[#6E6E73] dark:text-[#A1A1A6]">
                {c.status === 'Pending'
                  ? isTl ? 'Basahin, tapos magdesisyon. (A = approve, R = reject)' : 'Read, then decide. (A = approve, R = reject)'
                  : c.status === 'Approved' && !c.linkedCaseCode
                  ? isTl ? 'Na-approve. Susunod: gawan ng kaso kung kailangan.' : 'Approved. Next: open a case if needed.'
                  : isTl ? 'Tapos na ang desisyon sa report na ito.' : 'This report is decided.'}
              </p>
              <div className="flex items-center gap-2">
                {c.status === 'Pending' ? (
                  <>
                    <button type="button" disabled={busy} data-action="reject" onClick={onReject} className="h-10 px-5 rounded-full text-[14px] font-medium text-rose-700 dark:text-rose-300 bg-white/80 dark:bg-white/[0.06] shadow-[0_0_0_0.5px_rgb(15_23_42/0.12)] hover:bg-rose-50 dark:hover:bg-rose-950/30 disabled:opacity-50 active:scale-[0.97] transition">
                      {isTl ? 'I-reject' : 'Reject'}
                    </button>
                    <button type="button" disabled={busy} data-action="approve" onClick={onApprove} className="btn-lit btn-lit-green h-10 px-6 text-[14px] font-semibold">
                      {isTl ? 'I-approve' : 'Approve'}
                    </button>
                  </>
                ) : (
                  <>
                    {(c.chatStatus === 'Open' || c.chatStatus === 'Closed') && (
                      <button type="button" onClick={onOpenChat} className="h-10 px-5 rounded-full text-[14px] font-medium text-[#007AFF] dark:text-[#409CFF] bg-white/80 dark:bg-white/[0.06] shadow-[0_0_0_0.5px_rgb(15_23_42/0.12)] hover:bg-white dark:hover:bg-white/[0.1] active:scale-[0.97] transition">
                        {c.chatStatus === 'Open' ? (isTl ? 'Buksan ang chat' : 'Open chat') : isTl ? 'Tingnan ang chat' : 'View chat'}
                      </button>
                    )}
                    {c.status === 'Approved' && (
                      <button type="button" data-action="ask-visit-report" onClick={onAskVisit} className="h-10 px-5 rounded-full text-[14px] font-semibold bg-[#007AFF] text-white active:scale-[0.97] transition">
                        {isTl ? 'Papuntahin sa office' : 'Ask to visit the office'}
                      </button>
                    )}
                    {c.status === 'Approved' && !c.linkedCaseCode && onCreateCase && (
                      <button type="button" data-action="create-case-always" onClick={onCreateCase} className="btn-lit h-10 px-6 text-[14px] font-semibold">
                        {isTl ? 'Gumawa ng kaso' : 'Create case'}
                      </button>
                    )}
                  </>
                )}
              </div>
            </div>
          </>
        );
      })()}

      {view &&
        createPortal(
          <div className="fixed inset-0 z-[90] !m-0 bg-black/80 flex flex-col items-center justify-center p-6 gap-3" data-photo-viewer onMouseDown={(e) => e.target === e.currentTarget && setView(null)}>
            <img src={view.src} alt={view.label} className="max-w-[90vw] max-h-[80vh] object-contain rounded-xl bg-white" />
            <div className="flex items-center gap-3">
              <span className="text-sm font-bold text-white">{view.label} · {c.studentName}</span>
              <button type="button" onClick={() => setView(null)} className="px-4 py-2 rounded-lg bg-white text-[#1D1D1F] text-xs font-extrabold">
                {isTl ? 'Isara (Esc)' : 'Close (Esc)'}
              </button>
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
};

// ---------------------------------------------------------------------------
const Modal: React.FC<{ title: string; onClose: () => void; children: React.ReactNode }> = ({ title, onClose, children }) => {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !document.querySelector('[data-confirm-open]')) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return createPortal(
    <div className="fixed inset-0 z-[80] !m-0 bg-black/50 flex items-center justify-center p-4" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-modal="true" aria-label={title} className="w-full max-w-lg rounded-2xl bg-white dark:bg-[#1C1C1E] border border-[#E5E5EA] dark:border-[#38383A] shadow-2xl">
        <div className="px-6 py-4 border-b border-[#E5E5EA] dark:border-[#38383A] flex items-center justify-between">
          <h3 className="text-base font-bold text-[#1D1D1F] dark:text-white">{title}</h3>
          <button type="button" onClick={onClose} aria-label="Close" className="w-8 h-8 rounded-lg flex items-center justify-center text-[#6E6E73] hover:bg-slate-100 dark:hover:bg-slate-800">
            ✕
          </button>
        </div>
        {children}
      </div>
    </div>,
    document.body
  );
};

const ApproveWindow: React.FC<{
  c: ConcernItem;
  isTl: boolean;
  busy: boolean;
  studentCases: DisciplineCaseRecord[];
  onCancel: () => void;
  onApprove: (caseCode: string) => void;
}> = ({ c, isTl, busy, studentCases, onCancel, onApprove }) => {
  const [code, setCode] = useState('');
  return (
    <Modal title={isTl ? `I-approve ang concern ni ${c.studentName}` : `Approve ${c.studentName}'s concern`} onClose={onCancel}>
      <div className="p-6 space-y-4">
        {/* Only asked when this student already has a case; otherwise nothing to choose */}
        {studentCases.length > 0 && (
          <div className="space-y-1.5">
            <label htmlFor="link-case" className="text-sm font-semibold text-[#1D1D1F] dark:text-white">
              {isTl
                ? `Tungkol ba ito sa kasong naitala mo na para kay ${c.studentName}?`
                : `Is this about a case you already recorded for ${c.studentName}?`}
            </label>
            <select
              id="link-case"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl border border-[#E5E5EA] dark:border-[#38383A] bg-white dark:bg-[#1C1C1E] text-sm text-[#1D1D1F] dark:text-white"
            >
              <option value="">{isTl ? 'Hindi, bagong pangyayari ito' : 'No, this is something new'}</option>
              {studentCases.map((k) => (
                <option key={k.caseCode} value={k.caseCode}>
                  {isTl ? 'Oo, ito: ' : 'Yes, this one: '}{isTl ? k.offenseTitleTl : k.offenseTitleEn} ({k.caseCode})
                </option>
              ))}
            </select>
            <p className="text-xs text-[#6E6E73] dark:text-[#A1A1A6]">
              {isTl
                ? 'Kapag "Oo", makikita ang report na ito sa loob ng kasong iyon. Hindi makikita ng estudyante ang kaso.'
                : 'If yes, this report is kept inside that case. The student never sees the case.'}
            </p>
          </div>
        )}
        <div className="rounded-xl saas-card-subtle p-3 space-y-1.5">
          <p className="text-xs font-semibold text-[#1D1D1F] dark:text-white">{isTl ? 'Pagka-approve:' : 'When you approve:'}</p>
          <ul className="text-xs text-[#1D1D1F] dark:text-white space-y-1 list-disc pl-4">
            <li>{isTl ? 'Makikita ng estudyante na "Approved" na ang report niya.' : 'The student sees that the report is "Approved".'}</li>
            <li>{isTl ? 'Magbubukas ang chat at matatanggap niya: "Natanggap na po ng Guidance Office ang iyong concern…"' : 'A chat opens and the student gets: "The Guidance Office has received your concern…"'}</li>
            {studentCases.length === 0 && (
              <li>{isTl ? 'Kung kailangan ng kaso, pindutin pagkatapos ang "＋ Gumawa ng kaso para sa isinumbong" sa report.' : 'If a case is needed, press "＋ Record a case for the reported student" in the report afterwards.'}</li>
            )}
          </ul>
        </div>
      </div>
      <div className="px-6 py-4 border-t border-[#E5E5EA] dark:border-[#38383A] flex justify-end gap-2">
        <button type="button" onClick={onCancel} className={`${btn} px-4 py-2.5 saas-card-subtle`}>
          {isTl ? 'Kanselahin' : 'Cancel'}
        </button>
        <button type="button" disabled={busy} data-action="approve-confirm" onClick={() => onApprove(code)} className={`${btn} px-5 py-2.5 bg-emerald-600 text-white disabled:opacity-50`}>
          {busy ? (isTl ? 'Sine-save…' : 'Saving…') : isTl ? 'I-approve' : 'Approve'}
        </button>
      </div>
    </Modal>
  );
};

const RejectWindow: React.FC<{ c: ConcernItem; isTl: boolean; busy: boolean; onCancel: () => void; onReject: (r: string) => void }> = ({ c, isTl, busy, onCancel, onReject }) => {
  const [preset, setPreset] = useState<number | null>(null);
  const [own, setOwn] = useState('');
  const reason = preset != null ? REJECT_REASONS[preset][1] : own.trim();
  const tooShort = preset == null && own.trim().length > 0 && own.trim().length < 10;
  return (
    <Modal title={isTl ? `I-reject ang concern ni ${c.studentName}` : `Reject ${c.studentName}'s concern`} onClose={onCancel}>
      <div className="p-6 space-y-3">
        <p className="text-xs font-extrabold text-[#1D1D1F] dark:text-white">{isTl ? 'Bakit? Makikita ito ng estudyante sa loob ng 1 araw, tapos kusang mawawala ang report sa app niya.' : 'Why? The student sees this for 1 day, then the report leaves their app.'}</p>
        {REJECT_REASONS.map(([en, tl], i) => (
          <label key={i} className={`flex gap-2 items-start rounded-xl border px-3 py-2 cursor-pointer text-sm ${preset === i ? 'border-[#007AFF] bg-[#EAF3FF] dark:bg-[#2C2C2E]' : 'border-[#E5E5EA] dark:border-[#38383A]'}`}>
            <input type="radio" name="reject" checked={preset === i} onChange={() => setPreset(i)} className="mt-1" />
            <span className="text-[#1D1D1F] dark:text-white">
              {tl}
              {!isTl && <span className="block text-xs text-[#6E6E73] dark:text-[#A1A1A6]">{en}</span>}
            </span>
          </label>
        ))}
        <label className={`flex gap-2 items-start rounded-xl border px-3 py-2 text-sm ${preset === null ? 'border-[#007AFF]' : 'border-[#E5E5EA] dark:border-[#38383A]'}`}>
          <input type="radio" name="reject" checked={preset === null} onChange={() => setPreset(null)} className="mt-1" />
          <span className="flex-1 space-y-1">
            <span className="text-[#1D1D1F] dark:text-white">{isTl ? 'Ibang dahilan:' : 'Other reason:'}</span>
            <textarea
              value={own}
              onChange={(e) => {
                setOwn(e.target.value.slice(0, 300));
                setPreset(null);
              }}
              rows={3}
              placeholder={isTl ? 'Isulat nang malinaw at magalang…' : 'Write it clearly and politely…'}
              className="w-full px-3 py-2 rounded-lg border border-[#E5E5EA] dark:border-[#38383A] bg-white dark:bg-[#1C1C1E] text-sm text-[#1D1D1F] dark:text-white leading-relaxed"
            />
            {tooShort && <span className="block text-xs font-bold text-rose-700 dark:text-rose-300">{isTl ? 'Masyadong maikli. Ipaliwanag nang kaunti pa (10+ letra).' : 'Too short. Explain a little more (10+ letters).'}</span>}
          </span>
        </label>
      </div>
      <div className="px-6 py-4 border-t border-[#E5E5EA] dark:border-[#38383A] flex justify-end gap-2">
        <button type="button" onClick={onCancel} className={`${btn} px-4 py-2.5 saas-card-subtle`}>
          {isTl ? 'Kanselahin' : 'Cancel'}
        </button>
        <button
          type="button"
          disabled={busy || reason.length < 10}
          data-action="reject-confirm"
          onClick={() => onReject(reason)}
          title={reason.length < 10 ? (isTl ? 'Pumili o magsulat muna ng dahilan' : 'Pick or write a reason first') : undefined}
          className={`${btn} px-5 py-2.5 bg-rose-600 text-white disabled:opacity-50`}
        >
          {isTl ? 'I-reject' : 'Reject'}
        </button>
      </div>
    </Modal>
  );
};

// ---------------------------------------------------------------------------
const SHOW_MSGS = 200;
const ChatsView: React.FC<{
  isTl: boolean;
  visitsById: Map<number, VisitItem>;
  onAskVisit: (c: ConcernItem) => void;
  chats: ConcernItem[];
  unread: (c: ConcernItem) => boolean;
  unreadMsgCount: (c: ConcernItem) => number;
  lastMsg: Map<number, ConcernMessage>;
  chatId: number | null;
  setChatId: (id: number) => void;
  when: (s: string) => string;
  onSent: (m: ConcernMessage) => void;
  onSeen: (concernId: number, msgId: number) => void;
  onClose: (c: ConcernItem) => void;
  onFailed: () => void;
  /** open the full report in "Submitted concerns" */
  onShowReport: (c: ConcernItem) => void;
  onCreateCase?: (c: ConcernItem) => void;
  onOpenCase?: (caseCode: string) => void;
}> = ({ isTl, visitsById, onAskVisit, chats, unread, unreadMsgCount, lastMsg, chatId, setChatId, when, onSent, onSeen, onClose, onFailed, onShowReport, onCreateCase, onOpenCase }) => {
  const active = chats.find((c) => c.id === chatId) ?? chats[0] ?? null;
  const [msgs, setMsgs] = useState<ConcernMessage[] | null>(null);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const [chatLimit, setChatLimit] = useState(PAGE);
  const endRef = useRef<HTMLDivElement>(null);
  const activeId = active?.id ?? null;
  const [chatState, setChatState] = useState<ChatState | null>(null);
  const lastTypingPing = useRef(0);

  useEffect(() => {
    if (activeId == null) return;
    let alive = true;
    let lastId = 0;
    setMsgs(null);
    setShowAll(false);
    const first = async () => {
      const m = await fetchMessages(activeId);
      if (!alive || !m) return;
      lastId = m.length ? m[m.length - 1].id : 0;
      setMsgs(m);
    };
    const load = async () => {
      const m = await fetchMessagesAfter(activeId, lastId);
      if (!alive || !m || m.length === 0) return;
      lastId = m[m.length - 1].id;
      setMsgs((prev) => {
        const have = new Set((prev ?? []).map((x) => x.id));
        const add = m.filter((x) => !have.has(x.id));
        return add.length ? [...(prev ?? []), ...add] : prev;
      });
    };
    void first();
    // new replies from the student: check every 4 s while this chat is on screen
    const t = window.setInterval(() => {
      if (document.visibilityState !== 'visible') return;
      void load();
      void fetchChatState(activeId).then((st) => { if (alive) setChatState(st); });
    }, 2000);
    return () => {
      alive = false;
      setChatState(null);
      window.clearInterval(t);
    };
  }, [activeId]);

  useEffect(() => {
    if (!msgs || activeId == null) return;
    const last = msgs[msgs.length - 1];
    if (last) onSeen(activeId, last.id);
    if (msgs.some((m) => m.sender === 'student') && document.visibilityState === 'visible') void markChatSeen(activeId, 'office');
    endRef.current?.scrollIntoView({ block: 'end' });
  }, [msgs, activeId, onSeen]);

  const send = async () => {
    const body = text.trim();
    if (!active || !body || sending) return;
    setSending(true);
    const m = await sendMessage(active.id, 'office', body);
    setSending(false);
    if (!m) return onFailed();
    setText('');
    setMsgs((l) => [...(l ?? []), m]);
    onSent(m);
  };

  if (chats.length === 0)
    return (
      <section className={`${card} p-10 text-center`}>
        <p className="text-sm font-extrabold text-[#1D1D1F] dark:text-white">{isTl ? 'Wala pang chat.' : 'No chats yet.'}</p>
        <p className={sub}>{isTl ? 'Magbubukas ang chat kapag in-approve mo ang isang concern sa "Mga concern".' : 'A chat opens when you approve a concern in "Submitted reports".'}</p>
      </section>
    );

  const open = officeOpenNow();
  return (
    <div className="grid grid-cols-1 lg:grid-cols-[minmax(280px,360px)_1fr] gap-4 items-start">
      <section className={card}>
        <div className="max-h-[calc(100vh-240px)] min-h-[300px] overflow-y-auto p-2 space-y-1.5 bg-[#F5F5F7] dark:bg-[#1C1C1E]">
          {(active && chats.indexOf(active) >= chatLimit ? [...chats.slice(0, chatLimit), active] : chats.slice(0, chatLimit)).map((c) => {
            const lm = lastMsg.get(c.id);
            const msgCount = unreadMsgCount(c);
            const isNew = unread(c);
            const isActive = active?.id === c.id;
            return (
              <button
                key={c.id}
                type="button"
                data-chat-row={c.code}
                onClick={() => setChatId(c.id)}
                className={`w-full text-left rounded-xl px-3 py-2.5 border transition-[background-color,border-color,transform] duration-150 active:scale-[0.985] ${
                  isNew
                    ? isActive
                      ? 'bg-orange-50 dark:bg-orange-500/20 border-orange-500 dark:border-orange-400 ring-1 ring-orange-400/50'
                      : 'bg-orange-50/95 dark:bg-orange-500/15 border-orange-300 dark:border-orange-400/50 hover:bg-orange-100/80 dark:hover:bg-orange-500/25'
                    : isActive
                      ? 'bg-white dark:bg-[#2C2C2E] border-[#007AFF] dark:border-[#0A84FF]'
                      : 'bg-white dark:bg-[#1C1C1E] border-[#E5E5EA] dark:border-[#38383A] hover:border-slate-300 dark:hover:border-white/15'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <p className={`text-sm font-extrabold truncate flex items-center gap-1.5 ${isNew ? 'text-orange-950 dark:text-orange-50' : 'text-[#1D1D1F] dark:text-white'}`}>
                    {isNew && <span className="inline-block w-2 h-2 rounded-full bg-orange-500 shrink-0" title={isTl ? 'Hindi pa nababasa' : 'Unread reply'} />}
                    <span className="truncate">{c.studentName}</span>
                  </p>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {isNew && (
                      <span
                        className="px-1.5 py-0.5 min-w-[20px] rounded-full text-[11px] font-extrabold leading-none text-center tabular-nums bg-orange-500 text-white"
                        title={isTl ? `${msgCount} bagong mensahe` : `${msgCount} unread message${msgCount === 1 ? '' : 's'}`}
                      >
                        {msgCount}
                      </span>
                    )}
                    <span className={`px-2 py-0.5 rounded-full text-[11px] font-extrabold ${c.chatStatus === 'Open' ? 'bg-sky-100 text-sky-800 dark:bg-sky-900/40 dark:text-sky-200' : 'bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-200'}`}>
                      {c.chatStatus === 'Open' ? (isTl ? 'Bukas' : 'Open') : isTl ? 'Sarado' : 'Closed'}
                    </span>
                  </div>
                </div>
                <p className={`mt-0.5 text-xs truncate ${isNew ? 'text-orange-900/85 dark:text-orange-200 font-semibold' : 'text-[#6E6E73] dark:text-[#A1A1A6]'}`}>
                  {lm ? `${lm.sender === 'office' ? (isTl ? 'Ikaw: ' : 'You: ') : ''}${chatPreview(lm.body, isTl)}` : c.type}
                </p>
              </button>
            );
          })}
          {chats.length > chatLimit && (
            <button type="button" onClick={() => setChatLimit((n) => n + PAGE)} className={`${btn} w-full saas-card-subtle`}>
              {isTl ? `Ipakita pa (${chats.length - chatLimit} pa)` : `Show more (${chats.length - chatLimit} more)`}
            </button>
          )}
        </div>
      </section>

      {active && (
        <section className={`${card} flex flex-col`} data-chat-thread={active.code}>
          <div className="px-5 py-3 border-b border-[#E5E5EA] dark:border-[#38383A] flex flex-wrap items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-base font-extrabold text-[#1D1D1F] dark:text-white">{active.studentName}</p>
              <p className={sub}>
                {active.type} · {active.code}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button type="button" data-action="show-report" onClick={() => onShowReport(active)} className={`${btn} saas-card-subtle`} title={isTl ? 'Buksan ang buong report ng estudyante' : 'Open the student\'s full report'}>
                {isTl ? 'Tingnan ang report' : 'View report'}
              </button>
              {active.linkedCaseCode && onOpenCase ? (
                <button type="button" data-action="open-case" onClick={() => onOpenCase(active.linkedCaseCode!)} className={`${btn} saas-card-subtle`} title={isTl ? 'Buksan ang kaso na naka-link' : 'Open the linked case'}>
                  {isTl ? `Buksan ang kaso ${active.linkedCaseCode}` : `Open case ${active.linkedCaseCode}`}
                </button>
              ) : (
                onCreateCase && active.status === 'Approved' && (
                  <button type="button" data-action="create-case" onClick={() => onCreateCase(active)} className={`${btn} saas-card-subtle`} title={isTl ? 'Gumawa ng kaso mula sa report na ito' : 'Start a case from this report'}>
                    {isTl ? '+ Gumawa ng kaso' : '+ Create case'}
                  </button>
                )
              )}
              {active.status === 'Approved' && (
                <button type="button" data-action="ask-visit" onClick={() => onAskVisit(active)} className={`${btn} bg-[#007AFF] text-white`}>
                  {isTl ? 'Papuntahin sa office' : 'Ask to visit the office'}
                </button>
              )}
              {active.chatStatus === 'Open' && (
                <button type="button" data-action="close-chat" onClick={() => onClose(active)} className={`${btn} saas-card-subtle`}>
                  {isTl ? 'Isara ang chat' : 'Close chat'}
                </button>
              )}
            </div>
          </div>
          <p className={`px-5 py-2 text-xs font-bold ${open ? 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950/30 dark:text-emerald-300' : 'bg-amber-50 text-amber-900 dark:bg-amber-950/30 dark:text-amber-200'}`}>
            
            {open
              ? isTl ? `Bukas ang office ngayon (${officeHoursText(true)}). Makikita ng estudyante ang mensahe mo bilang "Guidance Office".` : `The office is open now (${officeHoursText(false)}). The student sees your messages as "Guidance Office".`
              : isTl ? 'Sarado ang office ngayon. Makikita ng estudyante na sasagot kayo sa susunod na oras ng opisina.' : 'The office is closed now. The student is told you will reply during office hours.'}
          </p>
          <div className="h-[calc(100dvh/var(--app-zoom,1)-430px)] min-h-[260px] overflow-y-auto px-5 py-4 space-y-2 bg-[#F5F5F7] dark:bg-[#1C1C1E]">
            {msgs === null && <p className={`${sub} text-center`}>{isTl ? 'Kinukuha ang mga mensahe…' : 'Loading messages…'}</p>}
            {msgs && msgs.length > SHOW_MSGS && !showAll && (
              <button type="button" onClick={() => setShowAll(true)} className={`${btn} mx-auto block saas-card-subtle`}>
                {isTl ? `Ipakita ang mas luma (${msgs.length - SHOW_MSGS})` : `Show older (${msgs.length - SHOW_MSGS})`}
              </button>
            )}
            {msgs && msgs.length === 0 && <p className={`${sub} text-center`}>{isTl ? 'Wala pang mensahe.' : 'No messages yet.'}</p>}
            {msgs && <Bubbles msgs={msgs} showAll={showAll} studentName={active.studentName} when={when} seenUpTo={chatState?.officeSeenUpTo ?? 0} visitsById={visitsById} />}
            {chatState?.studentTyping && active.chatStatus === 'Open' && (
              <p className="text-xs font-bold text-[#6E6E73] dark:text-[#A1A1A6]" aria-live="polite">{active.studentName} {isTl ? 'ay nagta-type...' : 'is typing...'}</p>
            )}
            <div ref={endRef} />
          </div>
          {active.chatStatus === 'Open' ? (
            <div className="p-3 border-t border-[#E5E5EA] dark:border-[#38383A] flex gap-2 items-end">
              <textarea
                value={text}
                aria-label={isTl ? 'Isulat ang mensahe' : 'Write a message'}
                onChange={(e) => {
                  setText(e.target.value.slice(0, 2000));
                  const now = Date.now();
                  if (active && e.target.value.trim() && now - lastTypingPing.current > 2500) {
                    lastTypingPing.current = now;
                    void setChatTyping(active.id, 'office');
                  }
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    void send();
                  }
                }}
                rows={2}
                placeholder={isTl ? 'Isulat ang mensahe… (Enter = ipadala, Shift+Enter = bagong linya)' : 'Write a message… (Enter = send, Shift+Enter = new line)'}
                className="flex-1 px-3 py-2 rounded-xl border border-[#E5E5EA] dark:border-[#38383A] bg-white dark:bg-[#1C1C1E] text-sm text-[#1D1D1F] dark:text-white leading-relaxed resize-none"
              />
              <button type="button" data-action="send" disabled={!text.trim() || sending} onClick={() => void send()} className={`${btn} px-5 py-2.5 bg-[#007AFF] text-white disabled:opacity-50`}>
                {sending ? (isTl ? 'Ipinapadala…' : 'Sending…') : isTl ? 'Ipadala' : 'Send'}
              </button>
            </div>
          ) : (
            <p className="px-5 py-3 border-t border-[#E5E5EA] dark:border-[#38383A] text-xs font-bold text-[#6E6E73] dark:text-[#A1A1A6]">
              {isTl ? 'Sarado na ang chat na ito' : 'This chat is closed'}
              {active.chatClosedAt ? ` (${when(active.chatClosedAt)})` : ''}. {isTl ? 'Nakatago pa rin ang lahat ng mensahe.' : 'All messages are kept.'}
            </p>
          )}
          {import.meta.env.DEV && active.chatStatus === 'Open' && (
            <button
              type="button"
              data-action="practice-reply"
              onClick={async () => {
                const m = await sendMessage(active.id, 'student', 'Salamat po. (practice reply from the student — dev only)');
                if (m) {
                  setMsgs((l) => [...(l ?? []), m]);
                  onSent(m);
                }
              }}
              className="text-[11px] text-slate-500 underline px-5 pb-2 text-left"
            >
              Practice student reply (dev only)
            </button>
          )}
        </section>
      )}
    </div>
  );
};

// drawn once per new message — typing in the box does not redraw the chat
const Bubbles = React.memo(function Bubbles({ msgs, showAll, studentName, when, seenUpTo, visitsById }: { msgs: ConcernMessage[]; showAll: boolean; studentName: string; when: (s: string) => string; seenUpTo: number; visitsById: Map<number, VisitItem> }) {
  const visible = showAll ? msgs : msgs.slice(-SHOW_MSGS);
  const isTl = useLanguage().locale === 'tl';
  const [big, setBig] = useState<string | null>(null);
  return (
    <>
      {big &&
        createPortal(
          <div className="fixed inset-0 z-[96] bg-black/85 flex flex-col items-center justify-center p-6 gap-3" role="dialog" aria-modal="true" aria-label={isTl ? 'Litrato' : 'Photo'} onMouseDown={(e) => e.target === e.currentTarget && setBig(null)}>
            <img src={big} alt={isTl ? 'Litratong ipinadala ng estudyante' : 'Photo sent by the student'} className="max-w-[92vw] max-h-[82vh] rounded-xl object-contain" />
            <button type="button" onClick={() => setBig(null)} className="px-5 h-10 rounded-full bg-white text-[#1D1D1F] text-sm font-semibold">{isTl ? 'Isara' : 'Close'}</button>
          </div>,
          document.body
        )}
      {visible.map((m) => (
        <div key={m.id} className={`flex ${m.sender === 'office' ? 'justify-end' : 'justify-start'}`}>
          <div className={`max-w-[75%] rounded-2xl px-3.5 py-2 text-sm leading-relaxed whitespace-pre-wrap break-words ${m.sender === 'office' ? 'bg-[#007AFF] text-white rounded-br-md' : 'bg-white dark:bg-[#2C2C2E] text-[#1D1D1F] dark:text-white border border-[#E5E5EA] dark:border-[#38383A] rounded-bl-md'}`}>
            <div className={`flex items-center justify-between gap-2 text-[11px] font-extrabold mb-0.5 ${m.sender === 'office' ? 'text-white/80' : 'text-[#6E6E73] dark:text-[#A1A1A6]'}`}>
              <span>{m.sender === 'office' ? 'Guidance Office' : studentName}</span>
              <div className="flex items-center gap-1">
                <span>{when(m.createdAt)}</span>
                {m.sender === 'office' && (seenUpTo >= m.id ? (
                  <span className="inline-flex items-center gap-0.5 text-sky-200" title={isTl ? 'Nakita na ng estudyante' : 'The student has seen it'}>
                    <CheckCheck className="w-3 h-3 text-sky-300" />
                    <span className="text-[9px] font-sans font-black tracking-wider uppercase">{isTl ? 'Nakita na' : 'Seen'}</span>
                  </span>
                  ) : (
                  <span className="inline-flex items-center gap-0.5 text-sky-200" title={isTl ? 'Naipadala' : 'Sent'}>
                    <Check className="w-3 h-3 text-sky-300" />
                    <span className="text-[9px] font-sans font-black tracking-wider uppercase">{isTl ? 'Naipadala' : 'Sent'}</span>
                  </span>
                  ))}
              </div>
            </div>
            {m.sender === 'office' && visitIdFromBody(m.body) != null ? (
              <VisitCardStaff v={visitsById.get(visitIdFromBody(m.body)!)} isTl={isTl} />
            ) : chatPhotoSrc(m.body) ? (
              <button type="button" onClick={() => setBig(chatPhotoSrc(m.body))} title={isTl ? 'Pindutin para lumaki' : 'Click to see it bigger'} className="mt-1 block rounded-xl focus:outline-none focus-visible:ring-2 focus-visible:ring-[#007AFF]">
                <img src={chatPhotoSrc(m.body)!} alt={isTl ? 'Litratong ipinadala ng estudyante' : 'Photo sent by the student'} loading="lazy" className="block max-w-full max-h-[320px] rounded-xl cursor-zoom-in" />
              </button>
            ) : (
              m.body
            )}
          </div>
        </div>
      ))}
    </>
  );
});

// DEV only — lets us try the page before the student portal exists
const PracticeButton: React.FC<{ students: StudentRecord[]; onDone: (ok: boolean) => void }> = ({ students, onDone }) => {
  if (!import.meta.env.DEV) return null;
  return (
  <details className="relative">
    <summary
      title="Practice data (dev server only)"
      className="list-none [&::-webkit-details-marker]:hidden cursor-pointer h-9 px-3 rounded-full text-[12px] font-medium text-[#8E8E93] border border-dashed border-[#C7C7CC] dark:border-white/20 hover:text-[#1D1D1F] dark:hover:text-white"
    >
      Dev
    </summary>
    <div className="absolute right-0 top-full mt-2 z-30 p-1.5 ring-card w-[240px] flex flex-col">
    <button
      type="button"
      data-action="practice-concern"
      onClick={async () => {
        const s = students[Math.floor(Math.random() * Math.max(1, students.length))];
        onDone(
          await insertPracticeConcern({
            studentName: s?.fullName ?? 'Practice Student',
            gradeSection: s?.gradeSection ?? 'Grade 11',
            studentNumber: s?.studentNumber ?? '',
            urgent: Math.random() < 0.4,
            confidential: Math.random() < 0.5,
            type: 'Peer conflict',
            what: 'May nang-aasar po sa akin araw-araw sa canteen at ayaw na po nilang tumigil.',
          })
        );
      }}
      className="w-full text-left px-3 py-2 rounded-xl text-[13px] text-[#1D1D1F] dark:text-[#F5F5F7] hover:bg-black/[0.04] dark:hover:bg-white/[0.06]"
    >
      + Practice concern
    </button>
    <button
      type="button"
      data-action="practice-fake"
      onClick={async () =>
        onDone(
          await insertPracticeConcern({
            studentName: 'Hindi Totoong Pangalan',
            gradeSection: 'Grade 12',
            studentNumber: '',
            urgent: false,
            confidential: false,
            type: 'Other',
            what: 'test test',
          })
        )
      }
      className="w-full text-left px-3 py-2 rounded-xl text-[13px] text-[#1D1D1F] dark:text-[#F5F5F7] hover:bg-black/[0.04] dark:hover:bg-white/[0.06]"
    >
      + Practice fake account
    </button>
    </div>
  </details>
  );
};

export default ConcernsHub;
