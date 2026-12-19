import assert from 'node:assert/strict';
import http from 'node:http';
import { readFileSync, existsSync, mkdirSync } from 'node:fs';
import { join, extname } from 'node:path';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('/workspace/tunnel-game/node_modules/playwright');

const SRC_DIR = new URL('../src', import.meta.url).pathname;
const OUT_DIR = new URL('../qa-screenshots', import.meta.url).pathname;
mkdirSync(OUT_DIR, { recursive: true });

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.woff2': 'font/woff2',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
};

const server = http.createServer((req, res) => {
  const cleanUrl = (req.url || '/').split('?')[0];
  const rel = cleanUrl === '/' ? '/index.html' : cleanUrl;
  const full = join(SRC_DIR, rel);
  if (!existsSync(full)) {
    res.writeHead(404);
    res.end('Not found');
    return;
  }
  res.writeHead(200, { 'Content-Type': MIME[extname(full)] || 'application/octet-stream' });
  res.end(readFileSync(full));
});

await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const { port } = server.address();
const BASE_URL = 'http://127.0.0.1:' + port + '/';

const DEVICES = [
  { name: 'iphone', viewport: { width: 440, height: 956 }, dpr: 3 },
  { name: 'ipad',   viewport: { width: 1032, height: 1376 }, dpr: 2 },
];

const browser = await chromium.launch({ executablePath: existsSync('/usr/bin/google-chrome') ? '/usr/bin/google-chrome' : undefined, headless: true, args: ['--no-sandbox', '--disable-gpu-sandbox'] });

try {
  for (const dev of DEVICES) {
    const context = await browser.newContext({
      viewport: dev.viewport,
      deviceScaleFactor: dev.dpr,
    });
    const page = await context.newPage();

    const consoleErrors = [];
    const pageErrors = [];
    const failedReqs = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page.on('pageerror', (err) => pageErrors.push(err.message));
    page.on('requestfailed', (req) => failedReqs.push(req.url() + ' ' + req.failure()?.errorText));

    // 1. Cold-start load with fresh localStorage
    await page.goto(BASE_URL, { waitUntil: 'networkidle' });
    await page.evaluate(() => localStorage.clear());
    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForTimeout(350);

    // Check bundled Fredoka font loaded
    const fontLoaded = await page.evaluate(async () => {
      await document.fonts.ready;
      return [...document.fonts].some((f) => f.family.includes('Fredoka') && f.status === 'loaded');
    });
    assert.equal(fontLoaded, true, dev.name + ': Fredoka font did not load');

    await page.screenshot({ path: join(OUT_DIR, dev.name + '-qa-01-home.png') });

    // 2. Tap PLAY LEVEL 1 -> verify interactive coach cue
    await page.click('#btn-play');
    await page.waitForTimeout(350);
    const lvl1State = await page.evaluate(() => window.__HOOP_TWIST__.getState());
    assert.equal(lvl1State.viewMode, 'play', dev.name + ': should be in play mode');
    assert.equal(lvl1State.levelNum, 1, dev.name + ': should be on Level 1');
    assert.equal(lvl1State.coachActive, true, dev.name + ': Level 1 cold-start coach must be active');

    // Assert tip bar is visible and inside viewport
    const tipBox = await page.locator('#hud-tip-bar').boundingBox();
    assert.ok(tipBox && tipBox.width > 100 && tipBox.y >= 0 && tipBox.y + tipBox.height < dev.viewport.height, dev.name + ': tip bar out of viewport');

    await page.screenshot({ path: join(OUT_DIR, dev.name + '-qa-02-lvl1-coach.png') });

    // 3. Menu -> Play Resume Regression (Cycle 1) with REAL pointer click on ring 0
    const r0Pos = await page.evaluate(() => window.__HOOP_TWIST__.getRingScreenPos(0));
    await page.mouse.click(r0Pos.tapX, r0Pos.tapY);
    await page.waitForTimeout(200);
    const afterTap1 = await page.evaluate(() => window.__HOOP_TWIST__.getState());
    assert.ok(afterTap1.movesCount >= 1, dev.name + ': real pointer tap on ring must increment movesCount');

    // Go to Home, wait 500ms, check RESUME LEVEL 1
    await page.click('#btn-home');
    await page.waitForTimeout(500);
    const homeBtnText = await page.locator('#btn-play-label').textContent();
    assert.equal(homeBtnText, 'RESUME LEVEL 1', dev.name + ': Home button should say RESUME LEVEL 1');

    // Tap Play -> verify exact state resumed cleanly & rAF still alive
    await page.click('#btn-play');
    await page.waitForTimeout(250);
    const resumed = await page.evaluate(() => window.__HOOP_TWIST__.getState());
    assert.equal(resumed.viewMode, 'play', dev.name + ': resumed viewMode');
    assert.equal(resumed.movesCount, afterTap1.movesCount, dev.name + ': resumed movesCount must match');
    assert.deepEqual(resumed.steps, afterTap1.steps, dev.name + ': resumed steps must match');
    assert.equal(resumed.activeMask, afterTap1.activeMask, dev.name + ': resumed activeMask must match');

    // 4. Hint double-tap protection + Second Menu -> Play cycle
    const hintsBefore = resumed.economy.hints;
    await page.click('#btn-hint');
    await page.waitForTimeout(150);
    const hintsAfter1 = (await page.evaluate(() => window.__HOOP_TWIST__.getState())).economy.hints;
    assert.equal(hintsAfter1, hintsBefore - 1, dev.name + ': first hint should decrement by 1');
    await page.click('#btn-hint');
    await page.waitForTimeout(150);
    const hintsAfter2 = (await page.evaluate(() => window.__HOOP_TWIST__.getState())).economy.hints;
    assert.equal(hintsAfter2, hintsAfter1, dev.name + ': double-tapping hint must not double-charge');

    // Cycle 2: Home -> wait 500ms -> Resume
    await page.click('#btn-home');
    await page.waitForTimeout(500);
    await page.click('#btn-play');
    await page.waitForTimeout(200);

    // 5. Real pointer tap-to-win Level 1 from start to finish!
    const coinsBeforeWin = (await page.evaluate(() => window.__HOOP_TWIST__.getState())).economy.coins;
    for (let safety = 0; safety < 24; safety++) {
      const st = await page.evaluate(() => window.__HOOP_TWIST__.getState());
      if (st.activeMask === 0) break;
      const moves = await page.evaluate(() => window.__HOOP_TWIST__.getSolutionMoves());
      assert.ok(moves.length > 0, dev.name + ': solver must find move during playthrough');
      const mv = moves[0];
      const pos = await page.evaluate((id) => window.__HOOP_TWIST__.getRingScreenPos(id), mv.ringId);
      if (mv.delta > 0) {
        // Quick tap rotates +1 step clockwise
        await page.mouse.click(pos.tapX, pos.tapY);
      } else {
        // Real pointer drag counter-clockwise ~38 degrees around ring center
        const a0 = -Math.PI / 2;
        const a1 = a0 - 0.68;
        const sx = pos.cx + Math.cos(a0) * pos.rad;
        const sy = pos.cy + Math.sin(a0) * pos.rad;
        const ex = pos.cx + Math.cos(a1) * pos.rad;
        const ey = pos.cy + Math.sin(a1) * pos.rad;
        await page.mouse.move(sx, sy);
        await page.mouse.down();
        await page.mouse.move((sx + ex) / 2, (sy + ey) / 2, { steps: 4 });
        await page.mouse.move(ex, ey, { steps: 4 });
        await page.mouse.up();
      }
      await page.waitForTimeout(140);
    }

    // Wait for Win modal (460ms delay)
    await page.waitForTimeout(650);
    const winVisible = await page.locator('#win-modal').isVisible();
    assert.equal(winVisible, true, dev.name + ': Win modal must appear after winning Level 1');
    const afterWin = await page.evaluate(() => window.__HOOP_TWIST__.getState());
    assert.ok(afterWin.economy.coins > coinsBeforeWin, dev.name + ': coins must increase on win');
    assert.equal(afterWin.progress.tutorialSeen, true, dev.name + ': tutorialSeen must persist after Level 1');
    await page.screenshot({ path: join(OUT_DIR, dev.name + '-qa-03-win.png') });

    // 6. Tap NEXT LEVEL -> Level 2 loads cleanly + ? How to Play modal
    await page.click('#btn-next-level');
    await page.waitForTimeout(300);
    const lvl2 = await page.evaluate(() => window.__HOOP_TWIST__.getState());
    assert.equal(lvl2.levelNum, 2, dev.name + ': Next Level must load Level 2');
    const lvl2TipVisible = await page.locator('#hud-tip-bar').isVisible();
    assert.equal(lvl2TipVisible, true, dev.name + ': Level 2 early-player tip must be visible');

    // Open & close ? How to Play modal
    await page.click('#hud-help-btn');
    await page.waitForTimeout(250);
    assert.equal(await page.locator('#help-modal').isVisible(), true, dev.name + ': Help modal must open');
    await page.screenshot({ path: join(OUT_DIR, dev.name + '-qa-04-help.png') });
    await page.click('#btn-help-close');
    await page.waitForTimeout(200);
    assert.equal(await page.locator('#help-modal').isVisible(), false, dev.name + ': Help modal must close');

    // 7. Shop modal + Restore Purchases
    await page.click('#btn-hud-shop');
    await page.waitForTimeout(250);
    assert.equal(await page.locator('#shop-modal').isVisible(), true, dev.name + ': Shop modal must open');
    const shopItemsCount = await page.locator('#shop-list .shop-item').count();
    assert.ok(shopItemsCount >= 6, dev.name + ': Shop should render Reward + 5 IAP items');
    await page.click('#btn-restore-purchases');
    await page.waitForTimeout(250);
    await page.screenshot({ path: join(OUT_DIR, dev.name + '-qa-05-shop.png') });
    await page.click('#btn-shop-close');
    await page.waitForTimeout(200);

    // 8. Daily Puzzle
    await page.click('#btn-home');
    await page.waitForTimeout(250);
    await page.click('#btn-daily');
    await page.waitForTimeout(300);
    const dailySt = await page.evaluate(() => window.__HOOP_TWIST__.getState());
    assert.equal(dailySt.isDailyMode, true, dev.name + ': Daily mode must activate');
    await page.screenshot({ path: join(OUT_DIR, dev.name + '-qa-06-daily.png') });

    // 9. Reload persistence check
    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForTimeout(250);
    const persisted = await page.evaluate(() => window.__HOOP_TWIST__.getState());
    assert.equal(persisted.progress.level, 2, dev.name + ': Level 2 progress must persist across reload');
    assert.equal(persisted.economy.coins, afterWin.economy.coins, dev.name + ': coins must persist across reload');
    assert.equal(persisted.progress.tutorialSeen, true, dev.name + ': tutorialSeen must persist across reload');

    // Assert zero errors
    assert.equal(consoleErrors.length, 0, dev.name + ' console errors: ' + consoleErrors.join('; '));
    assert.equal(pageErrors.length, 0, dev.name + ' page errors: ' + pageErrors.join('; '));
    assert.equal(failedReqs.length, 0, dev.name + ' failed requests: ' + failedReqs.join('; '));

    console.log('[PASS] ' + dev.name + ' (' + dev.viewport.width + 'x' + dev.viewport.height + ' @' + dev.dpr + 'x): cold-start, coach, Menu->Play resume x2, real tap-to-win L1, L2 tip, ? Help, Shop/Restore, Daily, persistence — 0 errors!');
    await context.close();
  }
} finally {
  await browser.close();
  server.close();
}
