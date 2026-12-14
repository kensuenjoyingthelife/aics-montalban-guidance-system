// Functional test runner (Chapter IV). Run: node tests/functional/run.mjs
// Needs the dev server (npm run dev). Signed-in tests use sessions saved by login.mjs.
import fs from 'node:fs';
import { chromium } from 'playwright';
import staffTests from './staff-tests.mjs';
import extraTests from './extra-tests.mjs';
const env = Object.fromEntries(fs.readFileSync('.env.local', 'utf8').split(/\r?\n/).filter((l) => l.includes('=')).map((l) => { const i = l.indexOf('='); return [l.slice(0, i).trim(), l.slice(i + 1).trim().replace(/^"|"$/g, '')]; }));
const REF = 'mfkudukapnvbmwcfhhzn', BASE = 'http://localhost:5173', OUT = 'tests/functional/results';
fs.mkdirSync(OUT, { recursive: true });
async function sql(query) {
  const r = await fetch(`https://api.supabase.com/v1/projects/${REF}/database/query`, { method: 'POST', headers: { Authorization: `Bearer ${env.SUPABASE_ACCESS_TOKEN}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ query }) });
  return r.json();
}
const results = fs.existsSync(`${OUT}/results.json`) ? JSON.parse(fs.readFileSync(`${OUT}/results.json`, 'utf8')) : {};
const only = process.argv.slice(2);
const browser = await chromium.launch();
const page = async (state) => (await browser.newContext({ viewport: { width: 1366, height: 768 }, ...(state ? { storageState: state } : {}) })).newPage();
const text = async (p) => (await p.locator('body').innerText()).replace(/\s+/g, ' ');

const tests = {
  'TC-21': async () => {
    const p = await page();
    await p.goto(BASE + '/?mode=staff'); await p.waitForTimeout(6000);
    for (const d of '000000') await p.getByRole('button', { name: d, exact: true }).first().click();
    await p.waitForTimeout(5000);
    await p.screenshot({ path: `${OUT}/TC-21.png` });
    const t = await text(p); const m = t.match(/Wrong PIN[^.]*\.[^.]*\./);
    return m ? { actual: `Access was refused with the message “${m[0].trim()}”`, status: 'Pass' } : { actual: 'No wrong-PIN message was shown: ' + t.slice(0, 120), status: 'Fail' };
  },
  'TC-26': async () => {
    const q = (cmd) => `begin; set local role authenticated; ${cmd}; rollback;`;
    const u = await sql(q('update public.audit_changes set action = action where true'));
    const d = await sql(q('delete from public.audit_changes where false'));
    const msg = (r) => (r && r.message) ? r.message.replace(/^Failed to run sql query: /, '').split('\n')[0] : 'allowed';
    const ok = /permission denied/i.test(msg(u)) && /permission denied/i.test(msg(d));
    return { actual: `Update: ${msg(u)}. Delete: ${msg(d)}. (Run inside a transaction that was rolled back.)`, status: ok ? 'Pass' : 'Fail' };
  },
  'TC-35': async () => {
    const q = (role, extra) => `begin; set local role ${role}; ${extra || ''} select count(*) as n from public.student_concerns; rollback;`;
    const msg = (r) => (r && r.message) ? r.message.replace(/^Failed to run sql query: /, '').split('\n')[0] : 'rows returned: ' + JSON.stringify(r);
    const anon = await sql(q('anon'));
    const nonStaff = await sql(q('authenticated', "set local request.jwt.claims = '{\"sub\":\"00000000-0000-0000-0000-000000000000\",\"role\":\"authenticated\"}';"));
    const anonOk = /permission denied/i.test(msg(anon));
    const nsRows = Array.isArray(nonStaff) && nonStaff.length ? Number(nonStaff[nonStaff.length - 1].n) : NaN;
    const nsOk = /permission denied/i.test(msg(nonStaff)) || nsRows === 0;
    return { actual: `Signed-out request: ${msg(anon)}. Signed-in user who is not staff: ${Number.isNaN(nsRows) ? msg(nonStaff) : nsRows + ' concerns returned'}. (Database level; run inside a transaction that was rolled back.)`, status: anonOk && nsOk ? 'Pass' : 'Fail' };
  },
  'TC-29': async () => {
    const p = await page();
    await p.goto(BASE + '/'); await p.waitForTimeout(3000);
    await p.getByText('Open AICS Report Concern').first().click(); await p.waitForTimeout(4000);
    await p.getByPlaceholder('e.g. 23-0001').fill('26-0049');
    await p.getByPlaceholder('Enter your password').fill('WrongPass123!');
    await p.getByText(/Sign In to Student Portal/).click(); await p.waitForTimeout(5000);
    await p.screenshot({ path: `${OUT}/TC-29.png` });
    const t = await text(p); const signedIn = await p.evaluate(() => !!localStorage.getItem('student_portal_user'));
    const blocked = /security check/i.test(t) && !signedIn;
    return { actual: blocked ? 'Sign-in was refused with the message “One more step: Wait for the security check … then Sign In again.”' : 'Sign-in was not blocked.', status: blocked ? 'Pass' : 'Fail' };
  },
};
Object.assign(tests, staffTests(page, BASE, OUT, fs), extraTests(page, BASE, OUT, fs));
for (const [id, fn] of Object.entries(tests)) {
  if (only.length && !only.includes(id)) continue;
  try { const r = await fn(); results[id] = { ...r, date: new Date().toISOString().slice(0, 10), screenshot: fs.existsSync(`${OUT}/${id}.png`) ? `${id}.png` : '' }; }
  catch (e) { results[id] = { actual: 'Test could not run: ' + String(e.message || e).split('\n')[0], status: 'Not run', date: new Date().toISOString().slice(0, 10) }; }
  console.log(id, results[id].status, '-', results[id].actual);
}
fs.writeFileSync(`${OUT}/results.json`, JSON.stringify(results, null, 1));
await browser.close();
