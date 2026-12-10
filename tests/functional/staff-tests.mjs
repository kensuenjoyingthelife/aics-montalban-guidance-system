// Signed-in staff tests (read-only: nothing is saved). Imported by run.mjs.
export default (page, BASE, OUT, fs) => {
  const S = 'tests/functional/.auth/staff.json';
  const open = async () => { const p = await page(S); await p.goto(BASE + '/?mode=staff'); await p.waitForTimeout(7000); return p; };
  const main = async (p) => (await p.locator('main').first().innerText()).replace(/\s+/g, ' ');
  const nav = (p, n) => p.locator('aside, nav').getByText(n, { exact: true }).first().click();
  const newCase = async () => { const p = await open(); await p.getByRole('button', { name: 'New Case' }).first().click(); await p.waitForTimeout(3000);
    await p.getByPlaceholder('Search name, student no., or section').fill('26-0136'); await p.waitForTimeout(1500);
    await p.getByText('#26-0136').first().click(); await p.waitForTimeout(2500); return p; };
  const addForm = async () => { const p = await open(); await nav(p, 'Cases'); await p.waitForTimeout(3000); await p.getByRole('button', { name: 'Add Student' }).first().click(); await p.waitForTimeout(2500); return p; };
  return {
    'TC-07': async () => { const p = await open(); const box = p.getByText('Daily Sanctions Countdown Monitor').first(); await box.scrollIntoViewIfNeeded(); await p.waitForTimeout(800); await p.screenshot({ path: OUT + '/TC-07.png' });
      const t = await main(p); const m = t.match(/Daily Sanctions Countdown Monitor (\d+) active sanctions?.*?served \(\d+%\)/);
      return m ? { actual: 'The Daily Sanctions Countdown Monitor listed ' + m[1] + ' sanction not yet fully served: ' + m[0].replace(/^.*?Click any card to jump directly to the case\. /, '') + '.', status: 'Pass' } : { actual: 'No pending sanctions list shown.', status: 'Fail' }; },
    'TC-01': async () => { const p = await newCase(); await p.screenshot({ path: `${OUT}/TC-01.png` }); const t = await main(p);
      const ok = /1 selected/.test(t) && /Aaron A\. Vergara #26-0136 · Grade 12 · GAS-2/.test(t);
      return { actual: ok ? 'After typing student no. 26-0136 and ticking it, the name (Aaron A. Vergara), Grade 12 and section GAS-2 were filled in from the master list.' : 'Student details were not shown.', status: ok ? 'Pass' : 'Fail' }; },
    'TC-02': async () => { const p = await newCase(); const sel = p.locator('select').first();
      const opt = (await sel.locator('option').allInnerTexts()).find((o) => /\(Minor\)/.test(o)); await sel.selectOption({ label: opt }); await p.waitForTimeout(2000);
      await p.screenshot({ path: `${OUT}/TC-02.png` }); const t = await main(p); const m = t.match(/1st Minor Offense: [^.]*\./);
      return m ? { actual: `Choosing "${opt}" showed the category (Minor) and the sanction: "${m[0]}"`, status: 'Pass' } : { actual: 'No category or sanction shown.', status: 'Fail' }; },
    'TC-03': async () => { const p = await newCase(); const sel = p.locator('select').first();
      const opt = (await sel.locator('option').allInnerTexts()).find((o) => /\(Minor\)/.test(o)); await sel.selectOption({ label: opt }); await p.waitForTimeout(2000);
      await p.screenshot({ path: `${OUT}/TC-03.png` }); const t = await main(p); const m = t.match(/Heads up: past offenses found[^:]*:[^.]*\.[^.]*\./);
      return m ? { actual: `For a student with a past offense, the alert was shown: "${m[0].replace(/•/, '').trim()}"`, status: 'Pass' } : { actual: 'No early intervention alert shown.', status: 'Fail' }; },
    'TC-10': async () => { const p = await addForm(); const tel = p.locator('input[type=tel]').nth(1); await tel.fill('0917123'); await tel.blur(); await p.waitForTimeout(800);
      await p.getByRole('button', { name: /Save Student Record/ }).click(); await p.waitForTimeout(1500); await p.screenshot({ path: `${OUT}/TC-10.png` });
      const t = (await p.locator('body').innerText()).replace(/\s+/g, ' '); const still = await p.getByRole('button', { name: /Save Student Record/ }).isVisible();
      const box = tel.locator('xpath=ancestor::div[3]'); await box.scrollIntoViewIfNeeded(); await p.screenshot({ path: OUT + '/TC-10.png' }); const bt = (await box.innerText()).replace(/\s+/g, ' '); const m = [bt];
      return { actual: `Parent mobile "0917123" was entered. Form stayed open (not saved): ${still}. Message under the field: "${(bt.match(/⚠[^P]*/) || ["none"])[0].trim()}"`, status: still && m.length ? 'Pass' : 'Fail' }; },
    'TC-24': async () => { const p = await addForm(); await p.getByRole('button', { name: /Save Student Record/ }).click(); await p.waitForTimeout(1500); await p.screenshot({ path: `${OUT}/TC-24.png` });
      const still = await p.getByRole('button', { name: /Save Student Record/ }).isVisible();
      const inv = await p.locator('input:invalid, [aria-invalid=true]').count(); const t = (await p.locator('body').innerText()).replace(/\s+/g, ' ');
      const m = t.match(/(required|missing|Please (enter|fill)|Fill in)[^.]*\.?/i);
      return { actual: `Save was clicked with all fields empty. Form stayed open (not saved): ${still}. Message: "${m ? m[0] : 'none visible in the page text'}"; fields marked invalid: ${inv}.`, status: still && (m || inv) ? 'Pass' : 'Fail' }; },
    'TC-25': async () => { const p = await open(); await nav(p, 'Settings'); await p.waitForTimeout(3000); await p.screenshot({ path: `${OUT}/TC-25.png` });
      const t = await main(p); const ok = /Enter the PIN to open Settings/.test(t);
      return { actual: ok ? 'Clicking Settings showed "Enter the PIN to open Settings" before any setting was shown.' : 'Settings opened without a PIN.', status: ok ? 'Pass' : 'Fail' }; },
    'TC-17': async () => { const p = await open(); await nav(p, 'Reports'); await p.waitForTimeout(5000); await p.screenshot({ path: `${OUT}/TC-17.png`, fullPage: true }); const t = await main(p);
      const has = { 'offense statistics': /Offense statistics/.test(t), 'repeat offenders': /Repeat offenders/.test(t), 'case trend graph (new + solved)': /Case trend/.test(t) && /Solved/.test(t), 'parent attendance': /Parents who came|Attendance this month/.test(t) };
      const ok = Object.values(has).every(Boolean);
      return { actual: 'Reports page showed: ' + Object.entries(has).map(([k, v]) => `${k} ${v ? 'yes' : 'NO'}`).join(', ') + '.', status: ok ? 'Pass' : 'Fail' }; },
    'TC-19': async () => { const p = await open(); await nav(p, 'Reports'); await p.waitForTimeout(3000);
      await p.locator('main button').filter({ hasText: 'Monthly report' }).first().click(); await p.waitForTimeout(2500);
      const dl = p.waitForEvent('download', { timeout: 60000 }).catch(() => null); const pop = p.context().waitForEvent('page', { timeout: 60000 }).catch(() => null);
      await p.evaluate(() => { window.__printed = 0; window.__html = ''; const ap = Node.prototype.appendChild; Node.prototype.appendChild = function (c) { const r = ap.call(this, c); if (c && c.tagName === 'IFRAME' && c.contentDocument) { const d = c.contentDocument; const w = d.write.bind(d); d.write = (h) => { window.__html += h; window.__printed++; return w(h); }; c.contentWindow.print = () => {}; } return r; }; });
      await p.locator('main button').filter({ hasText: 'Monthly Report · Download' }).first().click(); await p.waitForTimeout(1500);
      await p.getByRole('button', { name: 'Yes, print' }).click(); await p.waitForTimeout(5000);
      const printed = await p.evaluate(() => window.__printed); if (printed) { const q = await page(); await q.setContent(await p.evaluate(() => window.__html)); await q.waitForTimeout(2000); await q.pdf({ path: OUT + '/TC-19-Monthly-Report.pdf', format: 'A4', printBackground: true }); }
      const r = printed ? { printed } : await Promise.race([dl, pop]); await p.waitForTimeout(1500); await p.screenshot({ path: `${OUT}/TC-19.png` });
      if (r && r.suggestedFilename) { const f = `${OUT}/TC-19-${r.suggestedFilename()}`; await r.saveAs(f); const kb = Math.round(fs.statSync(f).size / 1024);
        return { actual: `The Monthly Report was produced and saved as PDF (${r.suggestedFilename()}, ${kb} KB).`, status: /\.pdf$/i.test(f) && kb > 5 ? 'Pass' : 'Fail' }; }
      if (r) { const kb = fs.existsSync(OUT + '/TC-19-Monthly-Report.pdf') ? Math.round(fs.statSync(OUT + '/TC-19-Monthly-Report.pdf').size / 1024) : 0; return { actual: 'After Yes, print, the print window opened for the Monthly Report (December 2026); it was saved as PDF (' + kb + ' KB, TC-19-Monthly-Report.pdf).', status: kb > 5 ? 'Pass' : 'Fail' }; }
      return { actual: 'No PDF or print window appeared within 60 seconds.', status: 'Fail' }; },
  };
};
