// node look.js    (needs Playwright, which is not part of the tool)
// Does exercises of each kind in a real browser, with mouse and keyboard, and saves pictures in shots/.
// Fails on an error in the program, a refused connection, a wrong score or a page that is wider than the screen.
const { chromium } = require('playwright');
const { execFileSync } = require('node:child_process');
const TOOL = require('./tool.js');
const views = [['nl-NL', 'light', 1280, 800], ['en-GB', 'dark', 1280, 800], ['nl-NL', 'dark', 390, 844], ['en-GB', 'light', 390, 844]];
// One of each rare kind, found with the generator itself.
for (const f of ['fracture', 'exercise']) require(`./${f}.js`);
const find = (mode, ok) => { for (let i = 0; ; i++) { const code = `${mode}3-${String(i).padStart(4, '0')}`; if (ok(Exercise.build(code))) return code; } };
const extra = [find('E', (e) => e.why === 'tempered'), find('E', (e) => e.why === 'loose'), find('E', (e) => e.why === 'far'), find('C', (e) => e.lost), find('C', (e) => e.angle === 'left'), find('C', (e) => e.angle === 'right'), find('C', (e) => e.what === 'heat')];
console.log(extra.join(' '));
const codes = ['S1-0001', 'S2-0003', 'S3-0004', 'E1-0001', 'E2-0002', 'E3-0003', 'E3-0005', 'C1-0001', 'C2-0002', 'C3-0003', 'C3-0006', ...extra];
(async () => {
  execFileSync(process.execPath, [`${__dirname}/build.js`]);
  const browser = await chromium.launch(), problems = [];
  await Promise.all(views.map(async ([locale, colorScheme, width, height]) => {
    const name = `${locale.slice(0, 2)}-${colorScheme}-${width}`;
    const context = await browser.newContext({ locale, colorScheme, viewport: { width, height }, deviceScaleFactor: 1 });
    await context.route(/^https?:/, (r) => r.abort()); // no real requests during a test
    const page = await context.newPage();
    page.setDefaultTimeout(8000);
    const check = (ok, what) => { if (!ok) problems.push(`${name}: ${what}`); };
    page.on('pageerror', (e) => problems.push(`${name}: ${e.message}`));
    page.on('console', (m) => { if (m.type() === 'error' && !/ERR_FAILED/.test(m.text())) problems.push(`${name}: ${m.text()}`); });
    await page.goto(`file://${__dirname}/dist/${TOOL.file}`);
    const shot = async (part) => {
      const over = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      check(over <= 0, `${part}: ${over} px too wide`);
      await page.screenshot({ path: `${__dirname}/shots/${name}-${part}.png`, fullPage: true });
    };
    for (const code of codes) {
      await page.fill('#code', code);
      await page.press('#code', 'Enter');
      check(await page.evaluate(() => ex.code) === code, `${code} did not open`);
      if (code[0] === 'S') {
        const box = await page.locator('#pane').boundingBox();
        await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
        check(await page.locator('.loupe').isVisible(), 'no loupe');
        // Under the loupe the crack must really be drawn: hide the loupe's picture and see whether the pixels change.
        const spot = await page.evaluate(() => { const c = ex.centres[0], m = $('pane').getScreenCTM(); return [c[0] * m.a + m.e, c[1] * m.d + m.f]; });
        await page.mouse.move(...spot);
        const clip = { x: spot[0] - 40, y: spot[1] - 40, width: 80, height: 80 }, withArt = await page.screenshot({ clip });
        await page.evaluate(() => { document.querySelector('.loupe use').style.display = 'none'; });
        check(!withArt.equals(await page.screenshot({ clip })), `${code}: the loupe is empty`);
        await page.evaluate(() => { document.querySelector('.loupe use').style.display = ''; });
        await shot(code);
        const answers = await page.evaluate(() => ex.pairs.map((p) => ['a', 'b', 'none'].indexOf(p.answer)));
        for (const [i, k] of answers.entries()) await page.locator('.pair').nth(i).locator('.answers button').nth(k).click();
        await page.locator('#task .act').click();
        const stop = await page.locator('#pane .stop').first().boundingBox().catch(() => null);
        if (stop) await page.mouse.move(stop.x + stop.width / 2, stop.y + stop.height / 2);
        check(await page.locator('#task .good').count() === 1, `${code}: not everything was right`);
      } else {
        await shot(code);
        for (let n = 0; n < 4; n++) { // press the right answer, found through the key
          const target = await page.evaluate(() => {
            const open = [...document.querySelectorAll('#task .answers')].findIndex((g) => !g.querySelector('button:disabled'));
            if (open < 0) return null;
            const keys = ex.mode === 'E' ? [...(ex.kind ? [['radial', 'concentric'].indexOf(ex.kind)] : []), ['out', 'in', 'unknown'].indexOf(ex.answer)]
              : [['high', 'low', 'heat'].indexOf(ex.what), ['out', 'in', 'unknown'].indexOf(ex.side), ['left', 'straight', 'right'].indexOf(ex.angle)];
            return [open, keys[open]];
          });
          if (!target) break;
          await page.locator('#task .answers').nth(target[0]).locator('button').nth(target[1]).click();
        }
        check(await page.locator('#task .bad').count() === 0 && await page.locator('#task .good').count() > 0, `${code}: not everything was right`);
      }
      await shot(`${code}-done`);
    }
    // A wrong answer, the keyboard and the help.
    await page.fill('#code', 'C1-0001'); await page.press('#code', 'Enter');
    const wrong = await page.evaluate(() => (ex.what === 'high' ? 2 : 0));
    await page.locator('#task .answers button').nth(wrong).focus();
    await page.keyboard.press('Enter');
    check(await page.locator('#task .bad').count() === 1, 'a wrong answer was not shown');
    check(await page.evaluate(() => !!document.activeElement.closest('#task')), 'the keyboard lost its place');
    await page.focus('#pane'); await page.keyboard.press('ArrowRight');
    check(await page.locator('.loupe').isVisible(), 'keyboard: no loupe');
    await page.fill('#code', 'X9'); await page.press('#code', 'Enter');
    check((await page.locator('#status').textContent()).includes('S2-4821'), 'no message for a bad code');
    await page.click('#help');
    await shot('help');
    check(await page.locator('#results tr').count() > 4, 'results are missing');
    await context.close();
  }));
  await browser.close();
  console.log(problems.length ? problems.join('\n') : 'No problems. Now look at the pictures in shots/.');
  process.exitCode = problems.length ? 1 : 0;
})();
