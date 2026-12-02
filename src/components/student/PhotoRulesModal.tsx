import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { ShieldAlert, Camera, CheckCircle2, X } from 'lucide-react';

/**
 * Shown BEFORE a student adds a photo (report form or chat).
 * 3 short steps: Reminder → How to use → Agree. No animation (portal stays light).
 */
export const PhotoRulesModal: React.FC<{
  isTl: boolean;
  onAgree: () => void;
  onCancel: () => void;
}> = ({ isTl, onAgree, onCancel }) => {
  const [step, setStep] = useState<0 | 1 | 2>(0);
  const [agreed, setAgreed] = useState(false);

  const steps = [
    {
      icon: <ShieldAlert className="w-6 h-6" aria-hidden />,
      tone: 'bg-[#FF9F0A]/15 text-[#B25E00] dark:text-[#FFB340]',
      title: isTl ? 'Paalala bago magpadala ng litrato' : 'Before you send a photo',
      points: isTl
        ? [
            'Para lang ito sa patunay na totoo ang report mo, o kapag hiningi ng Guidance Office.',
            'Bawal ang prank, paninira o pagpapahiya sa ibang tao, at edited o pekeng litrato.',
            'Bawal din ang bastos o hindi angkop na larawan.',
            'Ang maling paggamit ay maaaring maging kaso ayon sa patakaran ng paaralan.',
          ]
        : [
            'Photos are only to prove that your report is true, or when the Guidance Office asks for one.',
            'No pranks, no photos that shame or hurt someone, and no edited or fake photos.',
            'No rude or inappropriate pictures.',
            'Misusing this can become a case under the school rules.',
          ],
    },
    {
      icon: <Camera className="w-6 h-6" aria-hidden />,
      tone: 'bg-[#0A84FF]/15 text-[#0A6CD6] dark:text-[#409CFF]',
      title: isTl ? 'Paano gamitin' : 'How to use it',
      points: isTl
        ? [
            'Kunan lang ang mismong nangyari o ang ebidensya, halimbawa screenshot ng chat, sirang gamit o sugat.',
            'Dapat malinaw ang litrato. Huwag itong i-edit o lagyan ng filter.',
            'Iwasang makita ang mukha ng ibang tao kung hindi kailangan.',
            'Ang Guidance Office lang ang makakakita nito. Hindi ito ipapakita sa ibang estudyante.',
          ]
        : [
            'Only take a photo of what happened or of the proof, for example a chat screenshot, a broken item or an injury.',
            'Keep it clear. Do not edit it or add filters.',
            'Avoid showing other people’s faces unless needed.',
            'Only the Guidance Office can see it. It is never shown to other students.',
          ],
    },
  ];

  // rendered on <body> so no parent (blurred header, transformed card) can trap or clip it
  return createPortal(
    <div className="fixed inset-0 z-[80] flex items-end sm:items-center justify-center bg-black/50 p-0 sm:p-4" role="dialog" aria-modal="true" aria-labelledby="photo-rules-title">
      <div className="w-full sm:max-w-[440px] max-h-[92vh] overflow-y-auto rounded-t-[28px] sm:rounded-[28px] bg-white dark:bg-[#1C1C1E] text-[#1D1D1F] dark:text-[#F5F5F7] shadow-2xl">
        <div className="flex items-center justify-between px-5 pt-5">
          <span className="text-[13px] font-semibold text-[#6E6E73] dark:text-[#A1A1A6]">
            {isTl ? `Hakbang ${step + 1} sa 3` : `Step ${step + 1} of 3`}
          </span>
          <button type="button" onClick={onCancel} aria-label={isTl ? 'Isara' : 'Close'} className="w-11 h-11 -mr-2 rounded-full flex items-center justify-center hover:bg-black/[0.05] dark:hover:bg-white/[0.08] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0A84FF]">
            <X className="w-5 h-5" aria-hidden />
          </button>
        </div>
        {/* progress: 3 bars */}
        <div className="flex gap-1.5 px-5 pt-1" aria-hidden>
          {[0, 1, 2].map((i) => (
            <span key={i} className={`h-1.5 flex-1 rounded-full ${i <= step ? 'bg-[#0A84FF]' : 'bg-black/[0.08] dark:bg-white/[0.12]'}`} />
          ))}
        </div>

        <div className="px-5 pt-5 pb-2">
          {step < 2 ? (
            <>
              <div className={`w-12 h-12 rounded-full flex items-center justify-center ${steps[step].tone}`}>{steps[step].icon}</div>
              <h2 id="photo-rules-title" className="mt-3 text-[20px] font-bold leading-tight">{steps[step].title}</h2>
              <ul className="mt-3 space-y-2.5">
                {steps[step].points.map((p) => (
                  <li key={p} className="flex gap-2.5 text-[15px] leading-snug">
                    <span className="mt-[7px] w-1.5 h-1.5 rounded-full bg-current opacity-60 shrink-0" aria-hidden />
                    <span>{p}</span>
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <>
              <div className="w-12 h-12 rounded-full flex items-center justify-center bg-[#34C759]/15 text-[#248A3D] dark:text-[#30D158]">
                <CheckCircle2 className="w-6 h-6" aria-hidden />
              </div>
              <h2 id="photo-rules-title" className="mt-3 text-[20px] font-bold leading-tight">{isTl ? 'Pagsang-ayon' : 'Your promise'}</h2>
              <p className="mt-2 text-[15px] leading-snug text-[#3A3A3C] dark:text-[#D1D1D6]">
                {isTl ? 'Pindutin ang kahon kung sang-ayon ka.' : 'Tick the box if you agree.'}
              </p>
              <label className="mt-4 flex items-start gap-3 p-4 rounded-2xl bg-black/[0.04] dark:bg-white/[0.06] cursor-pointer">
                <input
                  type="checkbox"
                  checked={agreed}
                  onChange={(e) => setAgreed(e.target.checked)}
                  className="mt-0.5 w-5 h-5 accent-[#0A84FF] shrink-0"
                />
                <span className="text-[15px] leading-snug">
                  {isTl
                    ? 'Naiintindihan ko. Totoo ang ipapadala ko, para lang ito sa report ko, at hindi ko ito gagamitin sa kalokohan.'
                    : 'I understand. What I send is real, it is only for my report, and I will not use it for pranks.'}
                </span>
              </label>
            </>
          )}
        </div>

        <div className="flex gap-2 px-5 pt-3 pb-5">
          <button
            type="button"
            onClick={() => (step === 0 ? onCancel() : setStep((s) => (s - 1) as 0 | 1 | 2))}
            className="flex-1 h-12 rounded-full text-[16px] font-semibold bg-black/[0.05] dark:bg-white/[0.08] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0A84FF]"
          >
            {step === 0 ? (isTl ? 'Huwag muna' : 'Not now') : isTl ? 'Bumalik' : 'Back'}
          </button>
          {step < 2 ? (
            <button
              type="button"
              onClick={() => setStep((s) => (s + 1) as 0 | 1 | 2)}
              className="flex-1 h-12 rounded-full text-[16px] font-semibold bg-[#0A84FF] text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#0A84FF]"
            >
              {isTl ? 'Susunod' : 'Next'}
            </button>
          ) : (
            <button
              type="button"
              disabled={!agreed}
              onClick={onAgree}
              className="flex-1 h-12 rounded-full text-[16px] font-semibold bg-[#0A84FF] text-white disabled:opacity-40 focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#0A84FF]"
            >
              {isTl ? 'Pumili ng litrato' : 'Choose a photo'}
            </button>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
};
