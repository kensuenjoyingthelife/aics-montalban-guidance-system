// Run: node tests/functional/login.mjs staff   (or: portal)
// Opens a normal browser window. YOU sign in by hand (real PIN + email code, or student account + bot check).
// When the dashboard shows, the signed-in session is saved for the automated test run.
import { chromium } from 'playwright';
const who = process.argv[2] === 'portal' ? 'portal' : 'staff';
const url = who === 'staff' ? 'http://localhost:5173/?mode=staff' : 'http://localhost:5173/';
const b = await chromium.launch({ headless: false });
const ctx = await b.newContext({ viewport: { width: 1366, height: 768 } });
const p = await ctx.newPage();
await p.goto(url);
console.log(`Sign in as ${who} in the window that opened. Waiting up to 10 minutes...`);
const ok = await p.waitForFunction((w) => w === 'staff'
  ? !!localStorage.getItem('aics_staff_auth_v1')
  : !!localStorage.getItem('student_portal_user'), who, { timeout: 600000, polling: 1000 }).then(() => true, () => false);
if (ok) { await p.waitForTimeout(4000); await ctx.storageState({ path: `tests/functional/.auth/${who}.json` }); console.log('Saved. You can close the window.'); }
else console.log('Timed out, nothing saved.');
await b.close();
