// npm run android:release
// Builds the website, copies it into the Android app, builds the signed APK and puts it at
// public/aics-kalang-ba.apk. The portal "Download Android App" buttons download it straight from
// our own website (works inside Messenger / Facebook browsers too). Commit + merge to main to publish.
// Before each release: raise versionCode in android/app/build.gradle, or phones will not take the update.
// Needs: JDK 21 + Android SDK, android/keystore.properties (signing key).
import { execSync } from 'node:child_process';
import { copyFileSync, rmSync } from 'node:fs';

const run = (cmd, cwd) => execSync(cmd, { stdio: 'inherit', cwd });
run('npx vite build');
// Keep the download file OUT of the app bundle: public/aics-kalang-ba.apk is copied into dist by Vite,
// and cap would embed it inside the new APK (the APK would contain a copy of itself and grow every release).
// Vercel still serves it because Vercel builds its own dist from public/.
rmSync('dist/aics-kalang-ba.apk', { force: true });
run('npx cap sync android');
run(process.platform === 'win32' ? 'gradlew.bat assembleRelease' : './gradlew assembleRelease', 'android');
copyFileSync('android/app/build/outputs/apk/release/app-release.apk', 'public/aics-kalang-ba.apk');
console.log('\nDone: public/aics-kalang-ba.apk is the new APK. Commit it and merge to main; Vercel publishes it.');
