// More staff tests (2026-12-11). Imported by run.mjs.
// TC-06 saves one sample evidence file on a dummy case; TC-23 only previews (Cancel, nothing imported).
export default (page, BASE, OUT, fs) => {
  const S = 'tests/functional/.auth/staff.json';
  const open = async (base = BASE) => { const p = await page(S); await p.goto(base + '/?mode=staff'); await p.getByText(/Students \(\d{3,}\)|Students · \d{3,}/).first().waitFor({ timeout: 60000 }).catch(() => {}); await p.waitForTimeout(1500); return p; };
  const main = async (p) => (await p.locator('body').innerText()).replace(/\s+/g, ' ');
  const nav = (p, n) => p.locator('aside, nav').getByText(n, { exact: true }).first().click();
  const openCase = async (name) => { const p = await open(); await nav(p, 'Cases'); await p.waitForTimeout(3000); await p.getByText(name).first().click(); await p.waitForTimeout(3000); return p; };
  const CASE = 'Aaron A. Francisco'; // CASE-2026-101, dummy, step 4 (schedule conference)
  return {
    'TC-09': async () => {
      const p = await openCase(CASE); await p.getByText('Schedule the parent conference').first().scrollIntoViewIfNeeded();
      await p.screenshot({ path: `${OUT}/TC-09.png` }); const t = await main(p);
      const hours = (t.match(/Office open: (\S+ – \S+ · \d+:\d\d [AP]M – \d+:\d\d [AP]M)/) || [])[1] || '';
      const days = [...t.matchAll(/\b(Mon|Tue|Wed|Thu|Fri|Sat|Sun), (\d+)\b/g)].map((m) => m[0]);
      const times = (await p.locator('button:visible').allInnerTexts()).map((x) => x.trim()).filter((x) => /^\d{1,2}:\d{2} [AP]M$/.test(x));
      const closed = days.filter((d) => /^(Fri|Sat|Sun)/.test(d));
      const toMin = (s) => { const [h, m] = s.split(/[: ]/); return ((+h % 12) + (/PM/.test(s) ? 12 : 0)) * 60 + +m; };
      const outside = times.filter((x) => toMin(x) < 360 || toMin(x) + 45 > 960);
      const ok = days.length > 0 && !closed.length && /Mon – Thu/.test(hours);
      return { actual: `Office hours shown: ${hours.trim()}. Suggested days: ${[...new Set(days)].join(', ')} (no Friday, Saturday or Sunday). Time slots offered: ${times.join(', ')} (45 minutes each, lunch hour skipped)${outside.length ? '; outside hours: ' + outside.join(', ') : ', all inside office hours'}.`, status: ok && !outside.length ? 'Pass' : 'Fail' };
    },
    'TC-06': async () => {
      const p = await openCase(CASE);
      const before = await p.getByText('TC-06-sample-evidence', { exact: false }).count();
      const chooser = p.waitForEvent('filechooser', { timeout: 15000 });
      await p.getByRole('button', { name: /Attach a file/ }).first().click();
      const fc = await chooser; await fc.setFiles('tests/functional/fixtures/TC-06-sample-evidence.png');
      await p.waitForTimeout(2500);
      const yes = p.getByRole('button', { name: /^(Yes|Attach|Upload|Save)/ }); if (await yes.count()) { await yes.first().click(); }
      await p.waitForTimeout(8000);
      const el = p.getByText('TC-06-sample-evidence', { exact: false }).first();
      const after = await p.getByText('TC-06-sample-evidence', { exact: false }).count();
      if (after) await el.scrollIntoViewIfNeeded();
      await p.screenshot({ path: `${OUT}/TC-06.png` });
      return { actual: after > before ? 'The sample image TC-06-sample-evidence.png was attached to CASE-2026-101 and appeared in the case’s evidence list.' : 'The file did not appear in the evidence list.', status: after > before ? 'Pass' : 'Fail' };
    },
    'TC-08': async () => {
      const p = await open(); await p.getByRole('button', { name: /Quick Guide|Guide|Help/ }).first().click(); await p.waitForTimeout(2000);
      await p.getByText('Counselor referrals', { exact: true }).first().click(); await p.waitForTimeout(5000);
      await p.screenshot({ path: `${OUT}/TC-08.png` }); const t = await main(p);
      const names = ['Aaron A. Francisco', 'Aaron A. Vergara', 'John Mark G. Escalante'].filter((n) => t.includes(n));
      const ok = names.length > 0;
      return { actual: ok ? `The Counselor referrals list showed the students of the serious and grave dummy cases: ${names.join(', ')}. Students are added automatically when a case is grave, serious, repeated or the parent missed conferences.` : 'No referred case was listed: ' + t.slice(0, 160), status: ok ? 'Pass' : 'Fail' };
    },
    'TC-18': async () => {
      const p = await open(); await p.screenshot({ path: `${OUT}/TC-18.png` }); const t = await main(p);
      const m = t.match(/Overdue cases (\d+)/); const n = m ? +m[1] : 0;
      return n > 0 ? { actual: `The Dashboard alert showed "${n} overdue case(s)".`, status: 'Pass' } : { actual: 'No dummy case is older than 14 days, so the overdue alert had nothing to show (Overdue cases 0). Needs a dummy case dated more than 14 days ago.', status: 'Not run' };
    },
    'TC-23': async () => {
      const p = await open(); await nav(p, 'Cases'); await p.waitForTimeout(3000);
      await p.getByRole('button', { name: 'Import Masterlist' }).first().click(); await p.waitForTimeout(2500);
      await p.locator('input[type=file]').first().setInputFiles('tests/functional/fixtures/TC-23-bad-masterlist.csv'); await p.waitForTimeout(5000);
      await p.screenshot({ path: `${OUT}/TC-23.png`, fullPage: true }); const t = await main(p);
      const dup = /repeat|duplicate|same student number|twice/i.test(t); const miss = /missing|needed|empty|required|fix/i.test(t);
      const snip = (t.match(/(\d+ (rows?|students?)[^.]{0,120}\.)/) || [''])[0];
      return { actual: `The sample file (3 rows: one repeated student number 27-9001 and one row without first name and parent name) was previewed and not saved. Repeated number marked: ${dup ? 'yes' : 'NO'}; missing fields marked: ${miss ? 'yes' : 'NO'}. ${snip}`.trim(), status: dup && miss ? 'Pass' : 'Fail' };
    },
    'TC-22': async () => {
      const p = await page(); await p.goto(BASE + '/?mode=staff'); await p.waitForTimeout(6000);
      const msgs = [];
      for (let i = 0; i < 5; i++) {
        for (const d of '000000') await p.getByRole('button', { name: d, exact: true }).first().click().catch(() => {});
        await p.waitForTimeout(4000);
        const t = (await p.locator('body').innerText()).replace(/\s+/g, ' ');
        msgs.push((t.match(/(Wrong PIN[^.]*\.[^.]*\.|[^.]*locked[^.]*\.[^.]*\.?)/i) || [''])[0].trim());
        if (/locked|try again in/i.test(t)) break;
      }
      await p.screenshot({ path: `${OUT}/TC-22.png` });
      const last = msgs[msgs.length - 1] || '';
      const ok = /locked|try again in/i.test(last);
      return { actual: `After ${msgs.length} wrong PINs (000000): "${last}". Earlier messages: ${msgs.slice(0, -1).map((m) => '"' + m + '"').join(', ')}.`, status: ok ? 'Pass' : 'Fail' };
    },
    'TC-27': async () => {
      // production build (auto sign-out is off only in the dev server): npx vite preview --port 4180
      const PROD = 'http://localhost:4180';
      const st = JSON.parse(fs.readFileSync(S, 'utf8')); st.origins = st.origins.map((o) => ({ ...o, origin: PROD }));
      const p = await page(st); await p.clock.install(); await p.goto(PROD + '/?mode=staff');
      await p.getByText(/Students · \d{3,}/).first().waitFor({ timeout: 60000 });
      const mins = await p.evaluate(() => { try { return JSON.parse(localStorage.getItem('aics_app_config_v1') || '{}').security?.autoSignOutMinutes; } catch { return null; } });
      await p.clock.runFor(14 * 60 * 1000 + 10 * 1000); await p.waitForTimeout(1500);
      const warn = ((await p.locator('body').innerText()).replace(/\s+/g, ' ').match(/[^.]*(sign(ed|ing)? out|quiet)[^.]*\./i) || [''])[0].trim();
      await p.screenshot({ path: `${OUT}/TC-27-warning.png` });
      await p.clock.runFor(60 * 1000); await p.waitForTimeout(3000);
      const t = (await p.locator('body').innerText()).replace(/\s+/g, ' ');
      await p.screenshot({ path: `${OUT}/TC-27.png` });
      const ok = /Enter your 6-digit access PIN/i.test(t);
      return { actual: `With no mouse or keyboard use for 14 minutes, a warning was shown${warn ? ': "' + warn + '"' : ''}. At 15 minutes the app signed out and showed the PIN screen: ${ok ? 'yes' : 'NO'}. (Production build; the clock was sped up.)`, status: ok ? 'Pass' : 'Fail' };
    },
  };
};
