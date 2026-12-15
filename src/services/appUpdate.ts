// In-app update check for the installed Android app (Capacitor).
// The website auto-updates, so this only matters for the bundled APK: it compares the installed
// versionCode with app-version.json on our website and, if a newer APK is published, the portal shows
// an "Update available" banner that opens the APK download (the user taps Install — Android requires it).
// No new library: uses @capacitor/app (already a dependency) and a plain fetch. Stays within the manuscript stack.
import { App } from '@capacitor/app';
import { isCapacitorNativeApp } from './devicePerformance';

const VERSION_URL = 'https://aics-montalban-report.vercel.app/app-version.json';

export interface AppUpdateInfo {
  versionName: string;
  notes: string;
  apkUrl: string;
}

/** Returns update info when a newer APK is published, else null. Only runs inside the installed Android app. */
export async function checkForAppUpdate(): Promise<AppUpdateInfo | null> {
  if (!isCapacitorNativeApp()) return null;
  try {
    const info = await App.getInfo();
    const installed = Number(info.build || '0'); // Android versionCode
    const res = await fetch(`${VERSION_URL}?t=${Date.now()}`, { cache: 'no-store' });
    if (!res.ok) return null;
    const latest = (await res.json()) as { versionCode?: number; versionName?: string; apkUrl?: string; notes?: string };
    const latestCode = Number(latest.versionCode || 0);
    if (!latestCode || latestCode <= installed) return null;
    return {
      versionName: String(latest.versionName || ''),
      notes: String(latest.notes || ''),
      apkUrl: String(latest.apkUrl || 'https://aics-montalban-report.vercel.app/aics-kalang-ba.apk'),
    };
  } catch {
    return null; // offline or no native bridge: show nothing
  }
}

/** Open the APK download in the system browser (Chrome), which starts the download → Android installer. */
export function openApkDownload(apkUrl: string): void {
  try {
    window.open(apkUrl, '_blank');
  } catch {
    window.location.href = apkUrl;
  }
}
