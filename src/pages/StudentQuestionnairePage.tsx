import React, { useEffect, useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  AlertCircle,
  Award,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  Lock,
  Mail,
  MessageSquareText,
  RotateCcw,
  Send,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import {
  ALL_SURVEY_QUESTIONS,
  LIKERT_SCALE_OPTIONS,
  LikertValue,
  SURVEY_CLOSING_PARAGRAPHS,
  SURVEY_CONTACT_RESEARCHER,
  SURVEY_COVER_PARAGRAPHS,
  SURVEY_FORM_TITLE,
  SURVEY_PRIVACY_PARAGRAPHS,
  SURVEY_SECTIONS,
} from '../data/studentQuestionnaireData';
import { submitCertificateRequest, submitSurveyResponse } from '../services/monitoringService';

const DRAFT_KEY = 'aics_student_survey_draft_v3';
const FEEDBACK_TARGET_LEN = 50; // Internal threshold only — never shown as a number in UI

interface SurveyDraft {
  page: 1 | 2 | 3 | 4 | 5;
  consent: 'yes' | 'no' | null;
  lastName: string;
  firstName: string;
  middleInitial: string;
  respondentEmail: string;
  answers: Record<string, LikertValue>;
  reasons: Record<string, string>;
}

const INITIAL_DRAFT: SurveyDraft = {
  page: 1,
  consent: null,
  lastName: '',
  firstName: '',
  middleInitial: '',
  respondentEmail: '',
  answers: {},
  reasons: {},
};

// 2026-12-16 (user): no more "explain why" box for 1 or 2 — no new reasons are asked or saved.
// Old saved reasons stay in the database untouched. Set back to `val === 1 || val === 2` to restore.
const needsFeedbackForRating = (_val?: LikertValue): boolean => false;

export const StudentQuestionnairePage: React.FC<{ onExit?: () => void; signOutGateMode?: boolean }> = ({
  onExit,
  signOutGateMode = false,
}) => {
  const [draft, setDraft] = useState<SurveyDraft>(() => {
    try {
      const saved = sessionStorage.getItem(DRAFT_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as Partial<SurveyDraft>;
        return {
          page: (parsed.page as SurveyDraft['page']) || 1,
          consent: parsed.consent ?? null,
          lastName: parsed.lastName ?? '',
          firstName: parsed.firstName ?? '',
          middleInitial: parsed.middleInitial ?? '',
          respondentEmail: parsed.respondentEmail ?? '',
          answers: parsed.answers ?? {},
          reasons: parsed.reasons ?? {},
        };
      }
    } catch {}
    return INITIAL_DRAFT;
  });

  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [missingIds, setMissingIds] = useState<string[]>([]);
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    if (submitted) return;
    try {
      sessionStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
    } catch {}
  }, [draft, submitted]);

  const formattedRespondentName = useMemo(() => {
    const ln = draft.lastName.trim().toUpperCase();
    const fn = draft.firstName.trim().toUpperCase();
    const mi = draft.middleInitial.trim().toUpperCase();
    if (!ln && !fn) return '';
    return `${ln || 'LAST NAME'}, ${fn || 'FIRST NAME'}${mi ? ` ${mi}` : ''}`;
  }, [draft.lastName, draft.firstName, draft.middleInitial]);

  /** A question is complete only when rated, AND if rated 1 or 2, its feedback reaches full bar. */
  const completionState = useMemo(() => {
    const completeById: Record<string, boolean> = {};
    const unlockedById: Record<string, boolean> = {};
    let allPrevComplete = true;
    let firstIncompleteId: string | null = null;

    for (const q of ALL_SURVEY_QUESTIONS) {
      unlockedById[q.id] = allPrevComplete;
      const ans = draft.answers[q.id];
      const reasonLen = (draft.reasons[q.id] || '').trim().length;
      const isComplete =
        ans !== undefined && (!needsFeedbackForRating(ans) || reasonLen >= FEEDBACK_TARGET_LEN);
      completeById[q.id] = isComplete;
      if (!isComplete) {
        if (!firstIncompleteId) firstIncompleteId = q.id;
        allPrevComplete = false;
      }
    }

    const completedCount = ALL_SURVEY_QUESTIONS.filter((q) => completeById[q.id]).length;
    return { completeById, unlockedById, firstIncompleteId, completedCount };
  }, [draft.answers, draft.reasons]);

  const overallMean = useMemo(() => {
    const vals = ALL_SURVEY_QUESTIONS.map((q) => draft.answers[q.id]).filter(
      (v): v is LikertValue => typeof v === 'number'
    );
    if (!vals.length) return 0;
    return vals.reduce((sum, n) => sum + n, 0) / vals.length;
  }, [draft.answers]);

  const handleMiddleInitialKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' || e.key === 'Delete') {
      e.preventDefault();
      setDraft((prev) => ({ ...prev, middleInitial: '' }));
    }
  };

  const handleMiddleInitialChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value;
    if (
      draft.middleInitial.endsWith('.') &&
      raw.length < draft.middleInitial.length &&
      !raw.endsWith('.')
    ) {
      setDraft((prev) => ({ ...prev, middleInitial: '' }));
      return;
    }
    const letters = raw.replace(/[^a-zA-ZñÑ]/g, '');
    if (!letters) {
      setDraft((prev) => ({ ...prev, middleInitial: '' }));
      return;
    }
    const prevLetter = draft.middleInitial.replace(/[^a-zA-ZñÑ]/g, '').toUpperCase();
    let chosen = letters.slice(-1).toUpperCase();
    if (letters.length > 1 && prevLetter) {
      const firstUp = letters[0].toUpperCase();
      const lastUp = letters.slice(-1).toUpperCase();
      chosen = firstUp !== prevLetter ? firstUp : lastUp;
    }
    setDraft((prev) => ({ ...prev, middleInitial: `${chosen}.` }));
    if (errorMsg) setErrorMsg(null);
  };

  const goToPage = (nextPage: 1 | 2 | 3 | 4 | 5) => {
    setErrorMsg(null);
    setMissingIds([]);
    setDraft((prev) => ({ ...prev, page: nextPage }));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const focusBlockingQuestion = (targetId: string) => {
    const q = ALL_SURVEY_QUESTIONS.find((x) => x.id === targetId);
    const ans = draft.answers[targetId];
    const reasonLen = (draft.reasons[targetId] || '').trim().length;
    setMissingIds([targetId]);
    if (needsFeedbackForRating(ans) && reasonLen < FEEDBACK_TARGET_LEN) {
      setErrorMsg(
        `Please share a little more detail in your feedback for Question #${q?.globalIndex ?? ''} until the feedback bar reaches "Done" before proceeding to the next item.`
      );
    } else {
      setErrorMsg(`Please answer Question #${q?.globalIndex ?? ''} first before answering the next item.`);
    }
    const el = document.getElementById(`survey-q-${targetId}`);
    el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  const handleNext = () => {
    setErrorMsg(null);
    setMissingIds([]);

    if (draft.page === 1) {
      goToPage(2);
      return;
    }

    if (draft.page === 2) {
      if (draft.consent !== 'yes') {
        setErrorMsg('Please select Yes to confirm that you agree to the Data Privacy Agreement (RA 10173).');
        return;
      }
      goToPage(3);
      return;
    }

    if (draft.page === 3) {
      const ln = draft.lastName.trim();
      const fn = draft.firstName.trim();
      const emailTrim = draft.respondentEmail.trim();
      if (!ln || !fn) {
        setErrorMsg('Please enter both your Last Name and First Name for your Certificate of Participation.');
        return;
      }
      if (!emailTrim || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailTrim)) {
        setErrorMsg('Please enter a valid personal Gmail address where we can send your certificate.');
        return;
      }
      goToPage(4);
      return;
    }

    if (draft.page === 4) {
      const incomplete = ALL_SURVEY_QUESTIONS.filter((q) => !completionState.completeById[q.id]);
      if (incomplete.length > 0) {
        const first = incomplete[0];
        setMissingIds(incomplete.map((q) => q.id));
        const firstAns = draft.answers[first.id];
        const firstReasonLen = (draft.reasons[first.id] || '').trim().length;
        if (needsFeedbackForRating(firstAns) && firstReasonLen < FEEDBACK_TARGET_LEN) {
          setErrorMsg(
            `Please elaborate a bit more on your feedback for "${first.numberLabel} ${first.en}" until the progress bar reaches "Done".`
          );
        } else {
          setErrorMsg(`Please complete all 21 required statements in order (${incomplete.length} remaining).`);
        }
        const firstEl = document.getElementById(`survey-q-${first.id}`);
        firstEl?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        return;
      }
      goToPage(5);
    }
  };

  const handleClearForm = () => {
    try {
      sessionStorage.removeItem(DRAFT_KEY);
    } catch {}
    setDraft(INITIAL_DRAFT);
    setErrorMsg(null);
    setMissingIds([]);
    setConfirmClearOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSubmit = async () => {
    if (submitting) return;
    setSubmitting(true);
    setErrorMsg(null);

    let studentNumber = '';
    let gradeSection = '';
    try {
      const portalUser = JSON.parse(localStorage.getItem('student_portal_user') || 'null');
      if (portalUser?.studentNumber) studentNumber = String(portalUser.studentNumber);
      if (portalUser?.gradeSection) gradeSection = String(portalUser.gradeSection);
    } catch {}

    // Keep explanations only for items currently rated 1 (Strongly Disagree) or 2 (Disagree)
    const activeReasons: Record<string, string> = {};
    for (const q of ALL_SURVEY_QUESTIONS) {
      if (needsFeedbackForRating(draft.answers[q.id]) && (draft.reasons[q.id] || '').trim()) {
        activeReasons[q.id] = draft.reasons[q.id].trim();
      }
    }

    const fullName = `${draft.lastName.trim().toUpperCase()}, ${draft.firstName.trim().toUpperCase()}${
      draft.middleInitial.trim() ? ` ${draft.middleInitial.trim().toUpperCase()}` : ''
    }`;

    await submitSurveyResponse({
      consent: draft.consent === 'yes',
      respondentName: fullName,
      respondentEmail: draft.respondentEmail.trim().toLowerCase(),
      studentNumber,
      answers: draft.answers,
      reasons: activeReasons,
      overallMean,
    });

    if (studentNumber) {
      await submitCertificateRequest({
        studentNumber,
        lastName: draft.lastName.trim(),
        firstName: draft.firstName.trim(),
        middleName: draft.middleInitial.trim(),
        gmail: draft.respondentEmail.trim(),
        gradeSection,
      });
    }

    try {
      sessionStorage.removeItem(DRAFT_KEY);
      if (signOutGateMode) {
        // Clear student session in storage so pressing Ctrl+R reloads cleanly to Sign In (logged out)
        // while keeping the Done Survey + Full Summary screen locked on display until Ctrl+R.
        localStorage.removeItem('student_portal_user');
        localStorage.removeItem('student_pin_locked');
      }
    } catch {}
    setSubmitting(false);
    setSubmitted(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const setAnswer = (questionId: string, val: LikertValue) => {
    if (!completionState.unlockedById[questionId]) {
      if (completionState.firstIncompleteId) {
        focusBlockingQuestion(completionState.firstIncompleteId);
      }
      return;
    }

    setDraft((prev) => ({
      ...prev,
      answers: { ...prev.answers, [questionId]: val },
    }));
    if (!needsFeedbackForRating(val) && missingIds.includes(questionId)) {
      setMissingIds((prev) => prev.filter((id) => id !== questionId));
    }
    if (errorMsg) setErrorMsg(null);
  };

  const setReason = (questionId: string, text: string) => {
    setDraft((prev) => ({
      ...prev,
      reasons: { ...prev.reasons, [questionId]: text },
    }));
    if (text.trim().length >= FEEDBACK_TARGET_LEN && missingIds.includes(questionId)) {
      setMissingIds((prev) => prev.filter((id) => id !== questionId));
    }
    if (errorMsg && text.trim().length >= FEEDBACK_TARGET_LEN) {
      setErrorMsg(null);
    }
  };

  if (submitted) {
    return (
      <div className="min-h-screen w-full bg-[#F0EBF8] text-[#1F2937] py-6 sm:py-9 px-3.5 sm:px-8 lg:px-10 font-sans">
        <div className="max-w-[1280px] mx-auto space-y-5">
          {/* Done Survey — Thank You Banner */}
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ duration: 0.18, ease: [0.23, 1, 0.32, 1] }}
            className="rounded-xl bg-white border border-[#94A3B8]/60 shadow-sm overflow-hidden"
          >
            <div className="h-2.5 bg-emerald-600" />
            <div className="p-6 sm:p-8 space-y-5">
              <div className="flex items-start gap-4">
                <div className="w-12 h-12 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-700 flex items-center justify-center shrink-0">
                  <CheckCircle2 className="w-7 h-7" />
                </div>
                <div className="space-y-1.5">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11.5px] font-bold uppercase tracking-wider">
                    Done Survey · Response Recorded
                  </span>
                  <h1 className="text-[22px] sm:text-[26px] font-bold text-[#111827] leading-[1.4]">
                    Done Survey — Thank You for Your Participation!
                  </h1>
                  <p className="text-[15px] font-medium text-[#374151] leading-[1.75]">
                    Your evaluation has been saved. Your <b>Certificate of Participation</b> will be emailed to{' '}
                    <span className="font-bold text-[#5B35D5]">{draft.respondentEmail.trim().toLowerCase()}</span> once all
                    students have finished the survey and the certificates are ready — this may take a few weeks, so please
                    just wait for it.
                  </p>
                </div>
              </div>

              {/* Respondent Summary Strip */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 rounded-xl bg-slate-50 border border-slate-200 p-4 text-[13.5px]">
                <div>
                  <span className="block text-[11px] font-bold uppercase tracking-wider text-slate-500">Name on Certificate</span>
                  <span className="font-bold text-slate-900">{formattedRespondentName}</span>
                </div>
                <div>
                  <span className="block text-[11px] font-bold uppercase tracking-wider text-slate-500">Personal Gmail</span>
                  <span className="font-semibold text-[#5B35D5] break-all">{draft.respondentEmail.trim().toLowerCase()}</span>
                </div>
                <div>
                  <span className="block text-[11px] font-bold uppercase tracking-wider text-slate-500">Overall Rating Mean</span>
                  <span className="font-bold text-emerald-700 tabular-nums">{overallMean.toFixed(2)} / 4.00 ({ALL_SURVEY_QUESTIONS.length} items)</span>
                </div>
              </div>

              {signOutGateMode ? (
                <div className="rounded-xl border-l-4 border-l-[#5B35D5] border border-[#5B35D5]/25 bg-[#5B35D5]/[0.06] px-4 py-3 text-[13.5px] font-semibold text-[#1E1B4B] leading-[1.7]">
                  Please show this summary screen to the researcher for verification, THANK YOU FOR YOUR PARTICIPATION
                </div>
              ) : (
                <div className="pt-2 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setSubmitted(false);
                      setDraft(INITIAL_DRAFT);
                    }}
                    className="text-[14px] font-semibold text-[#5B35D5] hover:underline cursor-pointer"
                  >
                    Submit another response
                  </button>
                  {onExit && (
                    <button
                      type="button"
                      onClick={onExit}
                      className="h-10 px-5 rounded-lg bg-[#5B35D5] hover:bg-[#4C28C4] text-white text-[13.5px] font-semibold active:scale-[0.97] transition-all cursor-pointer"
                    >
                      Return to Student Portal
                    </button>
                  )}
                </div>
              )}
            </div>
          </motion.div>

          {/* Complete Summary of All 21 Answers */}
          <div className="space-y-4">
            <h2 className="px-1 text-[16px] font-bold text-[#111827]">Summary of Your Submitted Answers</h2>
            {SURVEY_SECTIONS.map((sec) => (
              <div key={sec.id} className="rounded-xl bg-white border border-[#94A3B8]/60 shadow-xs overflow-hidden">
                <div className="px-5 sm:px-7 py-3.5 bg-slate-50 border-b border-slate-200">
                  {sec.partBadge && (
                    <p className="text-[11.5px] font-extrabold uppercase tracking-wider text-[#5B35D5]">{sec.partBadge}</p>
                  )}
                  <h3 className="text-[15px] font-bold text-[#111827]">{sec.title}</h3>
                </div>
                <div className="divide-y divide-slate-200">
                  {sec.items.map((item) => {
                    const ans = draft.answers[item.id];
                    const opt = LIKERT_SCALE_OPTIONS.find((o) => o.value === ans);
                    const reasonText = (draft.reasons[item.id] || '').trim();
                    return (
                      <div key={item.id} className="px-5 sm:px-7 py-4 space-y-2">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <div className="space-y-1">
                            <p className="text-[14.5px] font-semibold text-[#111827] leading-[1.6]">
                              {item.numberLabel} {item.en}
                            </p>
                            <p className="text-[13px] text-slate-600 leading-[1.6]">({item.tl})</p>
                          </div>
                          <span
                            className="shrink-0 self-start sm:self-center px-3 py-1 rounded-lg text-white text-[12.5px] font-bold tabular-nums"
                            style={{ backgroundColor: opt ? opt.barHex : '#94A3B8' }}
                          >
                            {opt ? opt.label : '—'}
                          </span>
                        </div>
                        {needsFeedbackForRating(ans) && reasonText && (
                          <div
                            className={`rounded-lg border px-3.5 py-2.5 text-[13px] leading-[1.7] break-words [overflow-wrap:anywhere] ${
                              ans === 2
                                ? 'bg-amber-50 border-amber-200 text-amber-950'
                                : 'bg-rose-50 border-rose-200 text-rose-900'
                            }`}
                          >
                            <span className="font-bold">Your Feedback: </span>
                            {reasonText}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen w-full bg-[#F0EBF8] text-[#1F2937] py-6 sm:py-9 px-3.5 sm:px-8 lg:px-10 font-sans">
      <div className="max-w-[1280px] mx-auto space-y-5">
        {/* Top Title Header Card (Google Forms style, 1.5 line spacing) */}
        <div className="rounded-xl bg-white border border-[#94A3B8]/60 shadow-xs overflow-hidden">
          <div className="h-2.5 bg-[#5B35D5]" />
          <div className="p-5 sm:p-8 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#5B35D5]/10 text-[#5B35D5] text-[11.5px] font-bold uppercase tracking-wider">
                <ClipboardCheck className="w-3.5 h-3.5" />
                Colegio de Montalban · BSIT Research Questionnaire
              </span>
              <span className="text-[12.5px] font-semibold text-slate-500 tabular-nums">
                Page {draft.page} of 5
              </span>
            </div>

            <h1 className="text-[20px] sm:text-[25px] font-bold text-[#111827] leading-[1.5]">
              {SURVEY_FORM_TITLE}
            </h1>

            {draft.page > 1 && (
              <p className="text-[13.5px] font-medium text-rose-600 pt-2 border-t border-slate-200 leading-[1.6]">
                * Indicates required question
              </p>
            )}
          </div>
        </div>

        {/* Page Body */}
        <AnimatePresence mode="wait">
          <motion.div
            key={draft.page}
            initial={{ opacity: 0, scale: 0.985, y: 6 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.985, y: -4 }}
            transition={{ duration: 0.16, ease: [0.23, 1, 0.32, 1] }}
            className="space-y-5"
          >
            {/* =====================================================
                PAGE 1: COVER / INVITATION LETTER
               ===================================================== */}
            {draft.page === 1 && (
              <div className="rounded-xl bg-white border border-[#94A3B8]/60 shadow-xs p-6 sm:p-9 space-y-5 text-[15px] leading-[1.9] text-[#1F2937]">
                {SURVEY_COVER_PARAGRAPHS.map((p, idx) => (
                  <p key={idx} className={idx === 0 ? 'font-semibold text-[#111827] text-[16.5px] leading-[1.7]' : ''}>
                    {p}
                  </p>
                ))}

                <div className="rounded-lg bg-slate-50 border border-slate-200 px-5 py-4 text-[14.5px] leading-[1.85] space-y-1">
                  <p className="text-slate-600">
                    Should you have any questions or concerns regarding this study, you may contact the researchers:
                  </p>
                  <p className="font-bold text-[#111827]">{SURVEY_CONTACT_RESEARCHER}</p>
                </div>

                {SURVEY_CLOSING_PARAGRAPHS.map((p, idx) => (
                  <p
                    key={idx}
                    className={idx === SURVEY_CLOSING_PARAGRAPHS.length - 1 ? 'font-semibold text-[#111827]' : ''}
                  >
                    {p}
                  </p>
                ))}
              </div>
            )}

            {/* =====================================================
                PAGE 2: DATA PRIVACY AGREEMENT (R.A10173)
               ===================================================== */}
            {draft.page === 2 && (
              <div className="space-y-5">
                <div className="rounded-xl overflow-hidden bg-white border border-[#94A3B8]/60 shadow-xs">
                  <div className="bg-[#5B35D5] text-white px-5 sm:px-7 py-3.5 font-bold text-[15.5px] tracking-wide flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 shrink-0" />
                    <span>DATA PRIVACY AGREEMENT (R.A10173)</span>
                  </div>
                  <div className="p-6 sm:p-8 space-y-5">
                    <div className="space-y-4 text-[15px] leading-[1.9] text-[#1F2937]">
                      {SURVEY_PRIVACY_PARAGRAPHS.map((p, idx) => (
                        <p
                          key={idx}
                          className={idx === SURVEY_PRIVACY_PARAGRAPHS.length - 1 ? 'font-semibold text-[#111827]' : ''}
                        >
                          {p}
                          {idx === SURVEY_PRIVACY_PARAGRAPHS.length - 1 && <span className="text-rose-600 ml-1">*</span>}
                        </p>
                      ))}
                    </div>

                    <div className="pt-2 space-y-3">
                      {([['yes', 'Yes']] as const).map(([val, label]) => {
                        const checked = draft.consent === val;
                        return (
                          <label
                            key={val}
                            className={`flex items-center gap-3.5 px-4 py-3.5 rounded-xl border transition-colors cursor-pointer select-none ${
                              checked
                                ? 'bg-[#5B35D5]/[0.06] border-[#5B35D5] text-[#111827]'
                                : 'bg-white border-slate-300 hover:bg-slate-50 text-[#1F2937]'
                            }`}
                          >
                            <input
                              type="radio"
                              name="survey-consent"
                              checked={checked}
                              onChange={() => {
                                setDraft((prev) => ({ ...prev, consent: val }));
                                setErrorMsg(null);
                              }}
                              className="w-4 h-4 accent-[#5B35D5] cursor-pointer"
                            />
                            <span className="text-[15.5px] font-medium">{label}</span>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* =====================================================
                PAGE 3: RESPONDENT'S PROFILE (REAL NAME & GMAIL FOR CERTIFICATE)
               ===================================================== */}
            {draft.page === 3 && (
              <div className="space-y-5">
                <div className="rounded-xl overflow-hidden bg-white border border-[#94A3B8]/60 shadow-xs">
                  <div className="bg-[#5B35D5] text-white px-5 sm:px-7 py-3.5 font-bold text-[15.5px] flex items-center gap-2">
                    <Award className="w-4 h-4 shrink-0" />
                    <span>Respondent&apos;s Profile &amp; Certificate of Participation Details</span>
                  </div>
                  <div className="p-6 sm:p-8 space-y-4 bg-white">
                    <p className="text-[15px] text-slate-600 leading-[1.8]">
                      We encourage you to respond honestly in this form.
                    </p>
                    {/* Redline Notice Banner for Certificate of Participation (1.5 line spacing) */}
                    <div className="rounded-xl border-l-4 border-l-rose-600 border border-rose-200 bg-rose-50/90 px-5 py-4 space-y-2">
                      <p className="text-[14.5px] sm:text-[15px] font-bold text-rose-700 leading-[1.75]">
                        IMPORTANT NOTICE: Please enter your REAL FULL NAME and active PERSONAL GMAIL ACCOUNT.
                      </p>
                      <p className="text-[14px] font-medium text-rose-700/95 leading-[1.85]">
                        Your official <b>Certificate of Participation</b> will be generated using the exact name you provide below and sent directly to your personal Gmail address.
                      </p>
                    </div>
                  </div>
                </div>

                {/* Split Name Fields Card: LAST NAME | FIRST NAME | MIDDLE INITIAL (OPTIONAL) */}
                <div className="rounded-xl bg-white border border-[#94A3B8]/60 shadow-xs p-6 sm:p-8 space-y-5">
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                    <label className="block space-y-2.5">
                      <span className="block text-[13px] font-extrabold uppercase tracking-wider text-[#111827] leading-[1.6]">
                        Last Name: <span className="text-rose-600">*</span>
                      </span>
                      <input
                        type="text"
                        required
                        placeholder="ENTER LAST NAME"
                        value={draft.lastName}
                        onChange={(e) => {
                          setDraft((prev) => ({ ...prev, lastName: e.target.value }));
                          if (errorMsg) setErrorMsg(null);
                        }}
                        className="w-full h-12 px-3.5 rounded-lg border border-[#94A3B8] bg-white text-[14.5px] font-semibold uppercase placeholder:text-[12px] placeholder:font-medium text-[#111827] focus:outline-none focus:ring-2 focus:ring-[#5B35D5] focus:border-[#5B35D5]"
                      />
                    </label>

                    <label className="block space-y-2.5">
                      <span className="block text-[13px] font-extrabold uppercase tracking-wider text-[#111827] leading-[1.6]">
                        First Name: <span className="text-rose-600">*</span>
                      </span>
                      <input
                        type="text"
                        required
                        placeholder="ENTER FIRST NAME"
                        value={draft.firstName}
                        onChange={(e) => {
                          setDraft((prev) => ({ ...prev, firstName: e.target.value }));
                          if (errorMsg) setErrorMsg(null);
                        }}
                        className="w-full h-12 px-3.5 rounded-lg border border-[#94A3B8] bg-white text-[14.5px] font-semibold uppercase placeholder:text-[12px] placeholder:font-medium text-[#111827] focus:outline-none focus:ring-2 focus:ring-[#5B35D5] focus:border-[#5B35D5]"
                      />
                    </label>

                    <label className="block space-y-2.5">
                      <span className="block text-[13px] font-extrabold uppercase tracking-wider text-[#111827] leading-[1.6]">
                        Middle Initial:{' '}
                        <span className="text-[11.5px] font-semibold text-slate-500">(OPTIONAL · 1 LETTER ONLY)</span>
                      </span>
                      <input
                        type="text"
                        inputMode="text"
                        maxLength={3}
                        placeholder="E.G. G."
                        value={draft.middleInitial}
                        onKeyDown={handleMiddleInitialKeyDown}
                        onChange={handleMiddleInitialChange}
                        className="w-full h-12 px-3.5 rounded-lg border border-[#94A3B8] bg-white text-[14.5px] font-semibold uppercase placeholder:text-[12px] placeholder:font-medium text-[#111827] focus:outline-none focus:ring-2 focus:ring-[#5B35D5] focus:border-[#5B35D5]"
                      />
                    </label>
                  </div>

                  {formattedRespondentName && (
                    <div className="px-4 py-3 rounded-lg bg-[#5B35D5]/[0.06] border border-[#5B35D5]/25 text-[14px] leading-[1.7]">
                      <span className="text-slate-600 font-medium">Name on Certificate: </span>
                      <span className="font-bold text-[#5B35D5]">{formattedRespondentName}</span>
                    </div>
                  )}
                </div>

                {/* Personal Gmail Account Card */}
                <div className="rounded-xl bg-white border border-[#94A3B8]/60 shadow-xs p-6 sm:p-8 space-y-3.5">
                  <label htmlFor="survey-email" className="block space-y-2">
                    <span className="flex items-center gap-1.5 text-[14px] font-extrabold uppercase tracking-wider text-[#111827] leading-[1.6]">
                      <Mail className="w-4 h-4 text-[#5B35D5]" />
                      Personal Gmail Account: <span className="text-rose-600">*</span>
                    </span>
                    <span className="block text-[13.5px] font-medium text-rose-600 leading-[1.85]">
                      Your official Certificate of Participation will be sent directly to this Gmail address.
                    </span>
                  </label>
                  <input
                    id="survey-email"
                    type="email"
                    required
                    placeholder="ENTER YOUR PERSONAL GMAIL ADDRESS"
                    value={draft.respondentEmail}
                    onChange={(e) => {
                      setDraft((prev) => ({ ...prev, respondentEmail: e.target.value }));
                      if (errorMsg) setErrorMsg(null);
                    }}
                    className="w-full sm:max-w-lg h-12 px-3.5 rounded-lg border border-[#94A3B8] bg-white text-[14.5px] placeholder:text-[12px] text-[#111827] focus:outline-none focus:ring-2 focus:ring-[#5B35D5] focus:border-[#5B35D5]"
                  />
                </div>
              </div>
            )}

            {/* =====================================================
                PAGE 4: 21-ITEM QUESTIONNAIRE (SEQUENTIAL UNLOCK + 4-3-2-1 + FEEDBACK PROGRESS BAR ON 2 & 1)
               ===================================================== */}
            {draft.page === 4 && (
              <div className="space-y-5">
                {/* Section Banner + Rating Scale Guide */}
                <div className="rounded-xl overflow-hidden bg-white border border-[#94A3B8]/60 shadow-xs">
                  <div className="bg-[#5B35D5] text-white px-5 sm:px-7 py-3.5 flex items-center justify-between gap-2">
                    <span className="font-bold text-[15.5px] tracking-wide">QUESTIONNAIRE</span>
                    <span className="px-3 py-0.5 rounded-full bg-white/20 text-white text-[12.5px] font-semibold tabular-nums">
                      {completionState.completedCount} / {ALL_SURVEY_QUESTIONS.length} completed
                    </span>
                  </div>
                  <div className="p-6 sm:p-8 space-y-4 text-[14.5px] text-[#1F2937]">
                    <p className="font-medium leading-[1.85]">
                      Instructions: After using and testing the system, please rate each statement in order based on your experience. Answer the current item first to unlock the next item. If you select <b>2 (Disagree)</b> or <b>1 (Strongly Disagree)</b>, kindly share your feedback so we can refine and improve the system based on your perspective.
                    </p>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-1">
                      {LIKERT_SCALE_OPTIONS.map((opt) => (
                        <div
                          key={opt.value}
                          className="px-3.5 py-2.5 rounded-lg bg-slate-50 border border-slate-200 text-[13px] font-semibold text-slate-800"
                        >
                          {opt.label}
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                {/* All 7 Questionnaire Blocks */}
                {SURVEY_SECTIONS.map((sec) => (
                  <div
                    key={sec.id}
                    className="rounded-xl bg-white border border-[#94A3B8]/60 shadow-xs overflow-hidden"
                  >
                    <div className="px-5 sm:px-7 py-4 bg-slate-50 border-b border-slate-200 space-y-1">
                      {sec.partBadge && (
                        <p className="text-[12px] font-extrabold uppercase tracking-wider text-[#5B35D5]">
                          {sec.partBadge}
                        </p>
                      )}
                      <h2 className="text-[16px] sm:text-[17.5px] font-bold text-[#111827]">
                        {sec.title} <span className="text-rose-600">*</span>
                      </h2>
                    </div>

                    <div className="divide-y divide-slate-200">
                      {sec.items.map((item) => {
                        const selected = draft.answers[item.id];
                        const isUnlocked = completionState.unlockedById[item.id];
                        const isComplete = completionState.completeById[item.id];
                        const isMissing = missingIds.includes(item.id);
                        const reasonText = draft.reasons[item.id] || '';
                        const trimmedReasonLen = reasonText.trim().length;
                        const progressPct = Math.min(100, Math.round((trimmedReasonLen / FEEDBACK_TARGET_LEN) * 100));
                        const feedbackDone = trimmedReasonLen >= FEEDBACK_TARGET_LEN;

                        const feedbackStatusLabel = feedbackDone
                          ? 'Done — You may now proceed to the next item'
                          : trimmedReasonLen === 0
                            ? 'Feedback required to unlock the next item'
                            : trimmedReasonLen < 25
                              ? 'Not enough detail yet — please elaborate further'
                              : 'Almost there — add a little more detail';

                        const feedbackBarColor = feedbackDone
                          ? 'bg-emerald-600'
                          : trimmedReasonLen < 25
                            ? 'bg-rose-500'
                            : 'bg-amber-500';

                        return (
                          <div
                            id={`survey-q-${item.id}`}
                            key={item.id}
                            onClick={() => {
                              if (!isUnlocked && completionState.firstIncompleteId) {
                                focusBlockingQuestion(completionState.firstIncompleteId);
                              }
                            }}
                            className={`p-6 sm:px-8 sm:py-7 transition-colors ${
                              isMissing
                                ? 'bg-rose-50/70'
                                : !isUnlocked
                                  ? 'bg-slate-50/60 opacity-60 cursor-not-allowed'
                                  : isComplete
                                    ? 'bg-[#5B35D5]/[0.02]'
                                    : 'bg-white'
                            }`}
                          >
                            <div className="lg:grid lg:grid-cols-[1fr_420px] lg:items-center gap-7 space-y-4 lg:space-y-0">
                              {/* Two-Line Spaced Statement Display (1.5 line spacing) */}
                              <div className="space-y-3.5">
                                <div className="flex items-start justify-between gap-2">
                                  <p className="text-[15.5px] sm:text-[17.5px] font-semibold leading-[1.65] text-[#111827]">
                                    <span>{item.numberLabel} </span>
                                    <span>{item.en}</span>
                                  </p>
                                  {!isUnlocked && (
                                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-slate-200/80 text-slate-600 text-[11.5px] font-semibold shrink-0">
                                      <Lock className="w-3 h-3" />
                                      Locked
                                    </span>
                                  )}
                                </div>

                                <p className="text-[14px] sm:text-[15.5px] leading-[1.85] text-slate-600">
                                  ({item.tl})
                                </p>
                              </div>

                              {/* Persistent 4 - 3 - 2 - 1 Rating Boxes on EVERY Question */}
                              <div className="grid grid-cols-4 gap-2.5 items-center">
                                {LIKERT_SCALE_OPTIONS.map((opt) => {
                                  const val = opt.value;
                                  const active = selected === val;
                                  const activeColorCls =
                                    val === 1
                                      ? 'bg-rose-600 border-rose-600 text-white ring-2 ring-rose-500/25'
                                      : val === 2
                                        ? 'bg-amber-600 border-amber-600 text-white ring-2 ring-amber-500/25'
                                        : 'bg-[#5B35D5] border-[#5B35D5] text-white ring-2 ring-[#5B35D5]/25';

                                  return (
                                    <button
                                      key={val}
                                      type="button"
                                      disabled={!isUnlocked}
                                      title={opt.label}
                                      aria-pressed={active}
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        setAnswer(item.id, val);
                                      }}
                                      className={`h-[60px] px-1.5 rounded-xl border flex flex-col items-center justify-center gap-1 select-none transition-all ${
                                        !isUnlocked
                                          ? 'bg-slate-100 border-slate-200 text-slate-400 cursor-not-allowed'
                                          : active
                                            ? `${activeColorCls} shadow-xs active:scale-[0.97] cursor-pointer`
                                            : 'bg-slate-50 border-[#94A3B8] text-slate-800 hover:border-[#5B35D5] hover:bg-[#5B35D5]/[0.05] active:scale-[0.97] cursor-pointer'
                                      }`}
                                    >
                                      <span className="text-[17px] font-extrabold leading-none tabular-nums">
                                        {val}
                                      </span>
                                      <span
                                        className={`text-[10px] sm:text-[10.5px] font-semibold leading-tight text-center ${
                                          active ? 'text-white/95' : 'text-slate-600'
                                        }`}
                                      >
                                        {val === 4
                                          ? 'Strongly Agree'
                                          : val === 3
                                            ? 'Agree'
                                            : val === 2
                                              ? 'Disagree'
                                              : 'Strongly Disagree'}
                                      </span>
                                    </button>
                                  );
                                })}
                              </div>
                            </div>

                            {/* Professional Feedback Box with Level Bar when Rating = 2 (Disagree) or 1 (Strongly Disagree) */}
                            <AnimatePresence initial={false}>
                              {needsFeedbackForRating(selected) && isUnlocked && (
                                <motion.div
                                  initial={{ opacity: 0, scale: 0.98, y: -4 }}
                                  animate={{ opacity: 1, scale: 1, y: 0 }}
                                  exit={{ opacity: 0, scale: 0.98, y: -4 }}
                                  transition={{ duration: 0.16, ease: [0.23, 1, 0.32, 1] }}
                                  onClick={(e) => e.stopPropagation()}
                                  className={`mt-4 rounded-xl border p-4 sm:p-5 space-y-3 ${
                                    feedbackDone
                                      ? 'bg-emerald-50/60 border-emerald-300'
                                      : selected === 2
                                        ? 'bg-amber-50/70 border-amber-300'
                                        : 'bg-rose-50/70 border-rose-300'
                                  }`}
                                >
                                  <div className="space-y-2">
                                    <label
                                      htmlFor={`reason-${item.id}`}
                                      className="text-[14.5px] font-bold text-slate-900 flex items-center gap-1.5 leading-[1.6]"
                                    >
                                      <MessageSquareText
                                        className={`w-4 h-4 shrink-0 ${
                                          feedbackDone
                                            ? 'text-emerald-600'
                                            : selected === 2
                                              ? 'text-amber-600'
                                              : 'text-rose-600'
                                        }`}
                                      />
                                      <span>
                                        We Value Your Constructive Feedback <span className="text-rose-600">*</span>
                                      </span>
                                    </label>
                                    <p className="text-[13.5px] text-slate-700 leading-[1.85]">
                                      Could you kindly share why you selected{' '}
                                      <b>{selected === 2 ? 'Disagree' : 'Strongly Disagree'}</b>? Your honest insights help us identify areas for improvement and refine the system based on your experience.
                                    </p>
                                  </div>

                                  <textarea
                                    id={`reason-${item.id}`}
                                    rows={3}
                                    value={reasonText}
                                    onChange={(e) => setReason(item.id, e.target.value)}
                                    placeholder="Share your specific experience or suggestions so we can improve this part of the system…"
                                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#94A3B8] bg-white text-[14px] leading-relaxed text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#5B35D5] focus:border-[#5B35D5]"
                                  />

                                  {/* Visual Feedback Completeness Bar (Zero mention of character count) */}
                                  <div className="space-y-1.5 pt-0.5">
                                    <div className="flex items-center justify-between gap-2 text-[12px] font-semibold">
                                      <span
                                        className={`inline-flex items-center gap-1.5 ${
                                          feedbackDone
                                            ? 'text-emerald-700'
                                            : trimmedReasonLen === 0
                                              ? 'text-slate-600'
                                              : trimmedReasonLen < 25
                                                ? 'text-rose-700'
                                                : 'text-amber-700'
                                        }`}
                                      >
                                        {feedbackDone && <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />}
                                        <span>{feedbackStatusLabel}</span>
                                      </span>
                                      <span
                                        className={`text-[11.5px] font-bold uppercase tracking-wider ${
                                          feedbackDone ? 'text-emerald-700' : 'text-slate-500'
                                        }`}
                                      >
                                        {feedbackDone ? 'Done' : trimmedReasonLen === 0 ? 'Required' : 'Not enough yet'}
                                      </span>
                                    </div>
                                    <div className="h-2 w-full rounded-full bg-slate-200/90 overflow-hidden">
                                      <div
                                        className={`h-full rounded-full transition-all duration-200 ${feedbackBarColor}`}
                                        style={{ width: `${progressPct}%` }}
                                      />
                                    </div>
                                  </div>
                                </motion.div>
                              )}
                            </AnimatePresence>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* =====================================================
                PAGE 5: FINAL PAGE BEFORE SUBMIT ("THANK YOU")
               ===================================================== */}
            {draft.page === 5 && (
              <div className="rounded-xl overflow-hidden bg-white border border-[#94A3B8]/60 shadow-xs">
                <div className="bg-[#5B35D5] text-white px-5 sm:px-7 py-3.5 font-bold text-[16px] tracking-wide flex items-center gap-2">
                  <Sparkles className="w-4 h-4 shrink-0" />
                  <span>THANK YOU</span>
                </div>
                <div className="p-5 sm:p-7 space-y-3 text-[15px] text-[#1F2937]">
                  <p className="font-semibold text-[#111827]">
                    All 21 items are complete. Please review your Certificate of Participation details below and click &ldquo;Submit&rdquo; to record your response.
                  </p>
                  <div className="rounded-lg bg-slate-50 border border-slate-200 px-4 py-3 text-[14px] space-y-1 text-slate-700">
                    <p>
                      <span className="font-semibold text-slate-900">Name on Certificate:</span> {formattedRespondentName}
                    </p>
                    <p>
                      <span className="font-semibold text-slate-900">Personal Gmail (Certificate Delivery):</span> {draft.respondentEmail}
                    </p>
                    <p>
                      <span className="font-semibold text-slate-900">Questionnaire Completed:</span> {completionState.completedCount} / {ALL_SURVEY_QUESTIONS.length} items
                    </p>
                  </div>
                </div>
              </div>
            )}
          </motion.div>
        </AnimatePresence>

        {/* Inline Validation Alert */}
        {errorMsg && (
          <div className="rounded-xl bg-rose-50 border border-rose-300 px-4 py-3 flex items-start gap-2.5 text-rose-800 text-[14px] font-medium">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Navigation Bar: Back / Next or Submit / Clear Form */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1 pb-8">
          <div className="flex items-center gap-2.5">
            {draft.page > 1 && (
              <button
                type="button"
                disabled={submitting}
                onClick={() => goToPage((draft.page - 1) as 1 | 2 | 3 | 4)}
                className="h-10 px-5 rounded-lg bg-white border border-[#94A3B8] text-[#5B35D5] text-[14px] font-semibold hover:bg-slate-50 inline-flex items-center gap-1.5 shadow-2xs active:scale-[0.97] transition-all cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
                <span>Back</span>
              </button>
            )}

            {draft.page < 5 ? (
              <button
                type="button"
                onClick={handleNext}
                className="h-10 px-6 rounded-lg bg-[#5B35D5] hover:bg-[#4C28C4] text-white text-[14px] font-semibold inline-flex items-center gap-1.5 shadow-xs active:scale-[0.97] transition-all cursor-pointer"
              >
                <span>Next</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="button"
                disabled={submitting}
                onClick={() => void handleSubmit()}
                className="h-10 px-6 rounded-lg bg-[#5B35D5] hover:bg-[#4C28C4] text-white text-[14px] font-semibold inline-flex items-center gap-2 shadow-xs disabled:opacity-60 active:scale-[0.97] transition-all cursor-pointer"
              >
                <Send className="w-4 h-4" />
                <span>{submitting ? 'Submitting…' : 'Submit'}</span>
              </button>
            )}
          </div>

          <div className="flex items-center gap-3">
            <div className="hidden sm:flex items-center gap-2">
              <div className="w-28 h-2 rounded-full bg-slate-300 overflow-hidden">
                <div
                  className="h-full bg-emerald-600 transition-all duration-200"
                  style={{ width: `${(draft.page / 5) * 100}%` }}
                />
              </div>
              <span className="text-[12px] font-medium text-slate-600 tabular-nums">
                Page {draft.page} of 5
              </span>
            </div>

            <button
              type="button"
              onClick={() => setConfirmClearOpen(true)}
              className="h-9 px-3 rounded-lg text-[13.5px] font-semibold text-[#5B35D5] hover:bg-[#5B35D5]/10 inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Clear form</span>
            </button>
          </div>
        </div>

        <p className="text-center text-[12px] text-slate-500 pb-4">
          Never submit passwords through this questionnaire. · Colegio de Montalban BSIT Capstone Research (RA 10173 Compliant)
        </p>
      </div>

      {/* Clear Form Confirmation Dialog */}
      {confirmClearOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 6 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ duration: 0.16, ease: [0.23, 1, 0.32, 1] }}
            className="w-full max-w-sm rounded-2xl bg-white border border-slate-200 p-6 shadow-xl space-y-4"
          >
            <h3 className="text-[17px] font-bold text-slate-900">Clear form?</h3>
            <p className="text-[14px] text-slate-600 leading-relaxed">
              This will remove your answers from all questions and return to Page 1.
            </p>
            <div className="flex items-center justify-end gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setConfirmClearOpen(false)}
                className="h-9 px-4 rounded-lg text-[13.5px] font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleClearForm}
                className="h-9 px-4 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[13.5px] font-semibold active:scale-[0.97] transition-all cursor-pointer"
              >
                Clear form
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </div>
  );
};

export default StudentQuestionnairePage;
