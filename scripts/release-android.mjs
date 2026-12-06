// npm run android:release
// Builds the website, copies it into the Android app, builds the signed APK and replaces the file on
// GitHub release "android-latest" (same link every time; the portal Download buttons point there).
// Before each release: raise versionCode in android/app/build.gradle, or phones will not take the update.
// Needs: JDK 21 + Android SDK, android/keystore.properties (signing key), GitHub CLI signed in.
import { execSync } from 'node:child_process';
import { copyFileSync, mkdirSync } from 'node:fs';

const run = (cmd, cwd) => execSync(cmd, { stdio: 'inherit', cwd });
run('npx vite build');
run('npx cap copy android');
run(process.platform === 'win32' ? 'gradlew.bat assembleRelease' : './gradlew assembleRelease', 'android');
mkdirSync('release-out', { recursive: true });
copyFileSync('android/app/build/outputs/apk/release/app-release.apk', 'release-out/AICS-Report-Concern.apk');
run('gh release upload android-latest release-out/AICS-Report-Concern.apk --clobber');
console.log('\nDone. The portal "Download Android App" buttons now give the new APK.');
