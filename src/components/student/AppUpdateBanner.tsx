import React, { useEffect, useState } from 'react';
import { Download, X } from 'lucide-react';
import { checkForAppUpdate, openApkDownload, AppUpdateInfo } from '../../services/appUpdate';

// Shows only inside the installed Android app when a newer APK is published.
// One tap opens the APK download; the user taps Install (Android requires it).
export const AppUpdateBanner: React.FC = () => {
  const [info, setInfo] = useState<AppUpdateInfo | null>(null);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    let alive = true;
    void checkForAppUpdate().then((r) => { if (alive) setInfo(r); });
    return () => { alive = false; };
  }, []);

  if (!info || dismissed) return null;

  return (
    <div
      role="status"
      className="fixed inset-x-0 top-0 z-[9999] px-3 py-2.5 bg-[#0071E3] text-white shadow-md"
      style={{ paddingTop: 'calc(env(safe-area-inset-top, 0px) + 10px)' }}
    >
      <div className="mx-auto max-w-[560px] flex items-center gap-3">
        <div className="flex-1 min-w-0">
          <p className="text-[14px] font-bold leading-tight">May bagong update ({info.versionName})</p>
          <p className="text-[12.5px] text-white/85 leading-snug truncate">{info.notes || 'I-update para sa pinakabago.'}</p>
        </div>
        <button
          type="button"
          onClick={() => openApkDownload(info.apkUrl)}
          className="shrink-0 h-9 px-3.5 rounded-full bg-white text-[#0071E3] text-[13px] font-bold inline-flex items-center gap-1.5 active:scale-[0.97] transition-transform"
        >
          <Download className="w-4 h-4" aria-hidden /> I-update
        </button>
        <button
          type="button"
          onClick={() => setDismissed(true)}
          aria-label="Isara"
          className="shrink-0 w-8 h-8 rounded-full hover:bg-white/15 inline-flex items-center justify-center"
        >
          <X className="w-4 h-4" aria-hidden />
        </button>
      </div>
    </div>
  );
};
