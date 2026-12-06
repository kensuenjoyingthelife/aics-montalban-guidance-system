// npm run desktop:release
// Builds the Windows installer and uploads it to GitHub Releases as AICS-Guidance-Office-Setup.exe.
// The download button on ?mode=monitor always gives the newest one.
// Needs: Rust + MS C++ Build Tools (for tauri build) and the GitHub CLI signed in (gh auth login).
import { execSync } from 'node:child_process';
import { copyFileSync, mkdirSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const run = (cmd) => execSync(cmd, { stdio: 'inherit' });
const skipBuild = process.argv.includes('--skip-build');

if (!skipBuild) run('npx tauri build');

const dir = 'src-tauri/target/release/bundle/nsis';
const exe = readdirSync(dir)
  .filter((f) => f.endsWith('-setup.exe'))
  .map((f) => ({ f, t: statSync(join(dir, f)).mtimeMs }))
  .sort((a, b) => b.t - a.t)[0];
if (!exe) throw new Error(`No installer found in ${dir}. Run "npm run desktop:build" first.`);

mkdirSync('release-out', { recursive: true });
const out = join('release-out', 'AICS-Guidance-Office-Setup.exe');
copyFileSync(join(dir, exe.f), out);

// one release per update: desktop-YYYY-MM-DD-HHMM (Philippine time)
const ph = new Date(Date.now() + 8 * 3600_000).toISOString();
const tag = `desktop-${ph.slice(0, 10)}-${ph.slice(11, 13)}${ph.slice(14, 16)}`;
const commit = execSync('git rev-parse --short HEAD').toString().trim();
const title = `Desktop app ${ph.slice(0, 10)}`;
run(`gh release create ${tag} "${out}" --title "${title}" --notes "Guidance Office desktop app (Windows). Built from ${commit}. Install over the old version." --latest`);
console.log(`\nDone. Newest installer: ${tag}. It shows on ?mode=monitor right away.`);
