// npm run android:release
// Builds the website, copies it into the Android app, builds the signed APK and puts it at
// public/aics-kalang-ba.apk. The portal "Download Android App" buttons download it straight from
// our own website (works inside Messenger / Facebook browsers too). Commit + merge to main to publish.
// Before each release: raise versionCode in android/app/build.gradle, or phones will not take the update.
// Needs: JDK 21 + Android SDK, android/keystore.properties (signing key).
import { execSync } from 'node:child_process';
import { copyFileSync } from 'node:fs';

const run = (cmd, cwd) => execSync(cmd, { stdio: 'inherit', cwd });
run('npx vite build');
run('npx cap copy android');
run(process.platform === 'win32' ? 'gradlew.bat assembleRelease' : './gradlew assembleRelease', 'android');
copyFileSync('android/app/build/outputs/apk/release/app-release.apk', 'public/aics-kalang-ba.apk');
console.log('\nDone: public/aics-kalang-ba.apk is the new APK. Commit it and merge to main; Vercel publishes it.');
