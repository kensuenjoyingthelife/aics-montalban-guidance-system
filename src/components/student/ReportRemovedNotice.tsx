import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { ShieldCheck } from 'lucide-react';
import type { RemovedNotice } from '../../services/portalApi';

type Lang = 'tl' | 'en';

const TEXT = {
  finished: {
    tl: {
      title: 'Tapos na ang report mo',
      body: (code: string) =>
        `Natapos na ng Guidance Office ang report mo (${code}). Para sa kaligtasan at privacy mo, inalis na namin ito sa app mo, pati ang inyong usapan. Sa ganitong paraan, walang ibang makakaalam na ikaw ang nag-report, kahit mahiram o masilip ang phone mo.`,
    },
    en: {
      title: 'Your report is finished',
      body: (code: string) =>
        `The Guidance Office has finished your report (${code}). To keep you safe and protect your privacy, we removed it and its chat from your app. This way, no one else can find out that you made a report, even if someone borrows or looks at your phone.`,
    },
  },
  not_accepted: {
    tl: {
      title: 'Inalis na ang report mo sa app',
      body: (code: string) =>
        `Hindi natuloy ang report mo (${code}). Para sa kaligtasan at privacy mo, inalis na namin ito sa app mo. Sa ganitong paraan, walang ibang makakaalam na ikaw ang nag-report, kahit mahiram o masilip ang phone mo.`,
    },
    en: {
      title: 'Your report was removed from the app',
      body: (code: string) =>
        `Your report (${code}) did not go forward. To keep you safe and protect your privacy, we removed it from your app. This way, no one else can find out that you made a report, even if someone borrows or looks at your phone.`,
    },
  },
  after: {
    tl: 'Ligtas na nakatago ang buong record sa Guidance Office. Kung may kailangan ka pa, pumunta lang sa Guidance Office o magpadala ng bagong report.',
    en: 'The full record is kept safely by the Guidance Office. If you need anything else, visit the Guidance Office or send a new report.',
  },
  ok: { tl: 'Okay, naiintindihan ko', en: 'Okay, I understand' },
};

/** One notice at a time; the student picks Taglish or English and confirms with "Okay, I understand". */
export const ReportRemovedNotice: React.FC<{ notice: RemovedNotice; defaultTl: boolean; onOk: () => void; busy?: boolean }> = ({ notice, defaultTl, onOk, busy }) => {
  const [lang, setLang] = useState<Lang>(defaultTl ? 'tl' : 'en');
  const t = TEXT[notice.outcome][lang];
  return createPortal(
    <div className="fixed inset-0 z-[90] flex items-end sm:items-center justify-center bg-black/50 p-0 sm:p-4" role="dialog" aria-modal="true" aria-labelledby="removed-title">
      <div className="w-full sm:max-w-[440px] max-h-[92vh] overflow-y-auto rounded-t-[28px] sm:rounded-[28px] bg-white dark:bg-[#1C1C1E] text-[#1D1D1F] dark:text-[#F5F5F7] p-5 space-y-4 shadow-2xl">
        <div className="flex items-center justify-between gap-3">
          <span className="w-12 h-12 rounded-full flex items-center justify-center bg-[#34C759]/15 text-[#248A3D] dark:text-[#30D158]">
            <ShieldCheck className="w-6 h-6" aria-hidden />
          </span>
          {/* language: the student chooses */}
          <div className="inline-flex p-0.5 rounded-full bg-black/[0.06] dark:bg-white/[0.1]" role="group" aria-label="Language">
            {(['tl', 'en'] as Lang[]).map((l) => (
              <button
                key={l}
                type="button"
                onClick={() => setLang(l)}
                aria-pressed={lang === l}
                className={`h-9 px-4 rounded-full text-[14px] font-semibold ${lang === l ? 'bg-white dark:bg-[#3A3A3C] shadow' : 'opacity-70'}`}
              >
                {l === 'tl' ? 'Taglish' : 'English'}
              </button>
            ))}
          </div>
        </div>
        <h2 id="removed-title" className="text-[21px] font-bold leading-tight">{t.title}</h2>
        <p className="text-[16px] leading-relaxed">{t.body(notice.code)}</p>
        <p className="text-[15px] leading-relaxed text-[#3A3A3C] dark:text-[#D1D1D6]">{TEXT.after[lang]}</p>
        <button
          type="button"
          disabled={busy}
          onClick={onOk}
          className="w-full h-12 rounded-full bg-[#0A84FF] text-white text-[16px] font-semibold disabled:opacity-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#0A84FF]"
        >
          {TEXT.ok[lang]}
        </button>
      </div>
    </div>,
    document.body
  );
};
