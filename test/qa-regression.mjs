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
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
};

const server = http.createServer((req, res) => {
  const urlPath = (req.url || '/').split('?')[0];
  const rel = urlPath === '/' ? 'index.html' : urlPath.replace(/^\/+/, '');
  const full = join(SRC_DIR, rel);
  if (!existsSync(full)) {
    res.writeHead(404);
    res.end('Not found');
    return;
  }
  const ext = extname(full);
  res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
  res.end(readFileSync(full));
});

await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const port = server.address().port;
const baseUrl = 'http://127.0.0.1:' + port + '/';

const DEVICES = [
  { name: 'iphone-6.9', viewport: { width: 440, height: 956 }, dpr: 3 },
  { name: 'ipad-13', viewport: { width: 1032, height: 1376 }, dpr: 2 },
];

const browser = await chromium.launch({ headless: true, executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });

try {
  for (const dev of DEVICES) {
    const context = await browser.newContext({
      viewport: dev.viewport,
      deviceScaleFactor: dev.dpr,
      hasTouch: true,
      isMobile: dev.name.startsWith('iphone'),
    });
    const page = await context.newPage();
    const consoleErrors = [];
    const pageErrors = [];
    const failedReqs = [];

    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page.on('pageerror', (err) => pageErrors.push(String(err)));
    page.on('requestfailed', (req) => failedReqs.push(req.url() + ' ' + (req.failure()?.errorText || '')));

    // 1. Fresh Cold Start
    await page.goto(baseUrl, { waitUntil: 'networkidle' });
    await page.evaluate(async () => { await document.fonts.ready; });
    await page.waitForTimeout(300);

    // Verify distinct offline fonts loaded (no Fredoka)
    const loadedFonts = await page.evaluate(() =>
      Array.from(document.fonts).filter((f) => f.status === 'loaded').map((f) => f.family)
    );
    assert.ok(loadedFonts.some((f) => /Fraunces/i.test(f)), dev.name + ': Fraunces font must load: ' + loadedFonts);
    assert.ok(loadedFonts.some((f) => /Plus Jakarta Sans/i.test(f)), dev.name + ': Plus Jakarta Sans font must load: ' + loadedFonts);
    assert.equal(loadedFonts.some((f) => /Fredoka/i.test(f)), false, dev.name + ': Fredoka must NOT load');

    const homeState = await page.evaluate(() => window.__HOOP_TWIST__.getState());
    assert.equal(homeState.viewMode, 'home', dev.name + ': must start on home');
    assert.equal(homeState.economy.coins, 30, dev.name + ': starting coins must be 30');
    assert.equal(homeState.economy.hints, 1, dev.name + ': starting hints must be 1');
    assert.equal(homeState.economy.snapFree, 0, dev.name + ': starting snapFree must be 0');
    assert.equal(homeState.economy.equippedTheme, 'emerald_atelier', dev.name + ': default theme must be emerald_atelier');

    await page.screenshot({ path: join(OUT_DIR, dev.name + '-b4-01-home.png') });

    // 2. Tap PLAY -> Level 1 Move-1 Once-Ever Floating Cue (§9)
    await page.click('#btn-play');
    await page.waitForTimeout(350);

    const tipCheck = await page.evaluate(() => {
      const tip = document.getElementById('hud-tip-bar');
      const canvas = document.getElementById('game-canvas');
      const cs = getComputedStyle(tip);
      return {
        visible: !tip.classList.contains('hidden'),
        position: cs.position,
        pointerEvents: cs.pointerEvents,
        text: document.getElementById('hud-tip-text').textContent,
        canvasRect: canvas.getBoundingClientRect().toJSON(),
        hudTopRect: document.querySelector('.hud-top').getBoundingClientRect().toJSON(),
        plaqueHeight: document.querySelector('.hud-plaque').getBoundingClientRect().height,
      };
    });
    assert.equal(tipCheck.visible, true, dev.name + ': Move-1 floating tip must be visible on first-ever play');
    assert.equal(tipCheck.position, 'absolute', dev.name + ': §9 tip must be position: absolute');
    assert.equal(tipCheck.pointerEvents, 'none', dev.name + ': §9 tip must have pointer-events: none');
    assert.ok(tipCheck.plaqueHeight < 75, dev.name + ': HUD plaque must stay compact without wrapping');

    await page.screenshot({ path: join(OUT_DIR, dev.name + '-b4-02-level1-move1-cue.png') });

    // 3. Make Move 1 -> verify tip disappears FOREVER and canvas/HUD rects did NOT shift by even 1px
    const firstMove = await page.evaluate(() => window.__HOOP_TWIST__.getSolutionMoves()[0]);
    assert.ok(firstMove, dev.name + ': Level 1 must have solution move');
    await page.evaluate((mv) => window.__HOOP_TWIST__.commitStep(mv.ringId, mv.delta), firstMove);
    await page.waitForTimeout(250);

    const afterMove1 = await page.evaluate(() => {
      const tip = document.getElementById('hud-tip-bar');
      const canvas = document.getElementById('game-canvas');
      return {
        tipVisible: !tip.classList.contains('hidden'),
        canvasRect: canvas.getBoundingClientRect().toJSON(),
        hudTopRect: document.querySelector('.hud-top').getBoundingClientRect().toJSON(),
        state: window.__HOOP_TWIST__.getState(),
      };
    });
    assert.equal(afterMove1.tipVisible, false, dev.name + ': §9 tip must vanish immediately after Move 1');
    assert.equal(afterMove1.state.progress.firstMoveTipSeen, true, dev.name + ': firstMoveTipSeen must persist');
    assert.deepEqual(afterMove1.canvasRect, tipCheck.canvasRect, dev.name + ': canvas rect must NOT shift when tip hides');
    assert.deepEqual(afterMove1.hudTopRect, tipCheck.hudTopRect, dev.name + ': hud-top rect must NOT shift when tip hides');

    // 4. Menu -> Play resume regression check
    await page.click('#btn-home');
    await page.waitForTimeout(200);
    const playLabel = await page.textContent('#btn-play-label');
    assert.equal(playLabel, 'RESUME LEVEL 1', dev.name + ': Play button must show RESUME LEVEL 1 mid-level');
    await page.click('#btn-play');
    await page.waitForTimeout(200);
    const resumedSt = await page.evaluate(() => window.__HOOP_TWIST__.getState());
    assert.equal(resumedSt.movesCount, 1, dev.name + ': Resume must preserve movesCount === 1');
    const tipStillHidden = await page.evaluate(() => document.getElementById('hud-tip-bar').classList.contains('hidden'));
    assert.equal(tipStillHidden, true, dev.name + ': §9 tip must stay hidden after Resume');

    // 5. Solve rest of Level 1 -> Win Modal & Double-Coins Label Match Check
    let guard = 0;
    while (guard++ < 15) {
      const st = await page.evaluate(() => window.__HOOP_TWIST__.getState());
      if (st.activeMask === 0) break;
      const mv = await page.evaluate(() => window.__HOOP_TWIST__.getSolutionMoves()[0]);
      if (!mv) break;
      await page.evaluate((m) => window.__HOOP_TWIST__.commitStep(m.ringId, m.delta), mv);
      await page.waitForTimeout(80);
    }
    await page.waitForTimeout(650);

    const winInfo = await page.evaluate(() => {
      const modalVisible = !document.getElementById('win-modal').classList.contains('hidden');
      const coinsText = document.getElementById('win-coins').textContent.trim();
      const doubleLabel = document.getElementById('btn-double-label').textContent.trim();
      const bonusAttr = Number(document.getElementById('btn-double-coins').dataset.bonusCoins);
      const st = window.__HOOP_TWIST__.getState();
      return { modalVisible, coinsText, doubleLabel, bonusAttr, coinsTotal: st.economy.coins };
    });
    assert.equal(winInfo.modalVisible, true, dev.name + ': Win modal must show after clearing Level 1');
    const awarded = Number(winInfo.coinsText.replace('+', ''));
    assert.ok(awarded >= 8 && awarded <= 16, dev.name + ': §14 Level 1 win payout must be 8-16 coins, got ' + awarded);
    assert.equal(winInfo.bonusAttr, awarded, dev.name + ': double button dataset.bonusCoins must equal winCoins');
    assert.ok(
      winInfo.doubleLabel.includes('+' + awarded + ' COINS'),
      dev.name + ': Win double-coins label must match exact +' + awarded + ' payout, got: ' + winInfo.doubleLabel
    );
    await page.screenshot({ path: join(OUT_DIR, dev.name + '-b4-03-win-modal.png') });

    // 6. Next Level -> Level 2 Clean No-Tip Board (§9) + Hint 60c / AD fallback check
    await page.click('#btn-next-level');
    await page.waitForTimeout(350);
    const l2Check = await page.evaluate(() => ({
      levelNum: window.__HOOP_TWIST__.getState().levelNum,
      tipHidden: document.getElementById('hud-tip-bar').classList.contains('hidden'),
      hintBadge: document.getElementById('hint-badge').textContent.trim(),
      snapBadge: document.getElementById('snap-badge').textContent.trim(),
    }));
    assert.equal(l2Check.levelNum, 2, dev.name + ': must advance to Level 2');
    assert.equal(l2Check.tipHidden, true, dev.name + ': §9 Level 2 must have NO tip banner');
    assert.equal(l2Check.hintBadge, '1', dev.name + ': Hint badge starts at 1 stock');
    assert.equal(l2Check.snapBadge, '100', dev.name + ': Snap Free badge must show 100 coins');
    await page.screenshot({ path: join(OUT_DIR, dev.name + '-b4-04-level2-clean.png') });

    // Spend the 1 free Hint -> badge must switch to 'AD' (since coins ~41 < 60!)
    await page.click('#btn-hint');
    await page.waitForTimeout(200);
    const hintAfterStock = await page.evaluate(() => ({
      hints: window.__HOOP_TWIST__.getState().economy.hints,
      coins: window.__HOOP_TWIST__.getState().economy.coins,
      badge: document.getElementById('hint-badge').textContent.trim(),
    }));
    assert.equal(hintAfterStock.hints, 0, dev.name + ': Hint stock decremented to 0');
    assert.equal(hintAfterStock.badge, 'AD', dev.name + ': Hint badge must switch to AD when hints=0 & coins<60');

    // 7. Open Velvet & Brass Atelier Shop -> verify Tab 1 (COINS & PACKS) & Tab 2 (HOOP ATELIER)
    await page.click('#btn-hud-shop');
    await page.waitForTimeout(300);
    const packsText = await page.textContent('#shop-list');
    assert.ok(packsText.includes('Starter Pack'), dev.name + ': Starter Pack must show');
    assert.ok(packsText.includes('Remove Ads + Aurora Prism Theme + 500 Coins'), dev.name + ': Starter Pack §14 value copy must show');
    assert.ok(packsText.includes('350 Gold Coins'), dev.name + ': Coin Pouch 350 must show');
    assert.ok(packsText.includes('1,300 Gold Coins'), dev.name + ': Coin Chest 1,300 must show');
    assert.ok(packsText.includes('3,800 Gold Coins'), dev.name + ': Mega Vault 3,800 must show');
    await page.screenshot({ path: join(OUT_DIR, dev.name + '-b4-05-shop-packs.png') });

    // Switch to HOOP ATELIER tab -> verify 4 coin skins (300/600/1,200/2,500) + Starter Pack exclusive
    await page.click('#tab-shop-skins');
    await page.waitForTimeout(250);
    const skinsText = await page.textContent('#shop-list');
    assert.ok(skinsText.includes('Emerald Atelier'), dev.name + ': default Emerald Atelier skin must show');
    assert.ok(skinsText.includes('300 COINS'), dev.name + ': 300 coin skin must show');
    assert.ok(skinsText.includes('600 COINS'), dev.name + ': 600 coin skin must show');
    assert.ok(skinsText.includes('1,200 COINS'), dev.name + ': 1,200 coin skin must show');
    assert.ok(skinsText.includes('2,500 COINS'), dev.name + ': 2,500 coin skin must show');
    assert.ok(skinsText.includes('Aurora Prism'), dev.name + ': Starter Pack exclusive skin must show');
    await page.screenshot({ path: join(OUT_DIR, dev.name + '-b4-06-shop-atelier.png') });

    // Buy Starter Pack (mock in browser) -> verify Remove Ads + Aurora Prism auto-unlocked & equipped + 500 coins
    await page.click('#tab-shop-packs');
    await page.waitForTimeout(150);
    const coinsBeforeStarter = await page.evaluate(() => window.__HOOP_TWIST__.getState().economy.coins);
    await page.click('button[data-product-id="com.riverdevelopment.hooptwist.starter_pack"]');
    await page.waitForTimeout(250);
    const afterStarter = await page.evaluate(() => window.__HOOP_TWIST__.getState().economy);
    assert.equal(afterStarter.adsRemoved, true, dev.name + ': Starter Pack must set adsRemoved = true');
    assert.equal(afterStarter.coins, coinsBeforeStarter + 500, dev.name + ': Starter Pack must grant +500 coins');
    assert.ok(afterStarter.unlockedThemes.includes('aurora_prism'), dev.name + ': Starter Pack must unlock aurora_prism');
    assert.equal(afterStarter.equippedTheme, 'aurora_prism', dev.name + ': Starter Pack equips aurora_prism');

    // Buy 300-coin Royal Garnet skin & verify it equips cleanly
    await page.click('#tab-shop-skins');
    await page.waitForTimeout(150);
    await page.click('button[data-theme-action="royal_garnet"]');
    await page.waitForTimeout(200);
    const afterSkin = await page.evaluate(() => window.__HOOP_TWIST__.getState().economy);
    assert.equal(afterSkin.equippedTheme, 'royal_garnet', dev.name + ': Royal Garnet skin must equip after 300c purchase');
    assert.equal(afterSkin.coins, afterStarter.coins - 300, dev.name + ': Royal Garnet must deduct 300 coins');

    // Restore Purchases + Close Shop
    await page.click('#btn-restore-purchases');
    await page.waitForTimeout(200);
    await page.click('#btn-shop-close');
    await page.waitForTimeout(200);

    // 8. ? Help Modal open/close check
    await page.click('#hud-help-btn');
    await page.waitForTimeout(200);
    assert.equal(await page.evaluate(() => document.getElementById('help-modal').classList.contains('hidden')), false, dev.name + ': Help modal must open');
    await page.click('#btn-help-close');
    await page.waitForTimeout(150);
    assert.equal(await page.evaluate(() => document.getElementById('help-modal').classList.contains('hidden')), true, dev.name + ': Help modal must close');

    // 9. Reload persistence check (level 2, coins, theme, firstMoveTipSeen)
    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForTimeout(250);
    const persisted = await page.evaluate(() => window.__HOOP_TWIST__.getState());
    assert.equal(persisted.progress.level, 2, dev.name + ': Level 2 must persist');
    assert.equal(persisted.progress.firstMoveTipSeen, true, dev.name + ': firstMoveTipSeen must persist');
    assert.equal(persisted.economy.equippedTheme, 'royal_garnet', dev.name + ': equipped theme must persist');

    // Re-enter play after reload -> confirm §9 tip NEVER reappears
    await page.click('#btn-play');
    await page.waitForTimeout(250);
    const tipAfterReload = await page.evaluate(() => document.getElementById('hud-tip-bar').classList.contains('hidden'));
    assert.equal(tipAfterReload, true, dev.name + ': §9 tip must NEVER reappear after reload');

    assert.equal(consoleErrors.length, 0, dev.name + ' console errors: ' + consoleErrors.join('; '));
    assert.equal(pageErrors.length, 0, dev.name + ' page errors: ' + pageErrors.join('; '));
    assert.equal(failedReqs.length, 0, dev.name + ' failed requests: ' + failedReqs.join('; '));

    console.log('[PASS] ' + dev.name + ' (' + dev.viewport.width + 'x' + dev.viewport.height + ' @' + dev.dpr + 'x): Fraunces+Jakarta fonts, §14 economy, §9 once-ever floating tip (0px shift), Menu->Play resume, Win label match, 2-tab Velvet Atelier Shop, Starter Pack + 300c skin equip, ? Help, persistence — 0 errors!');
    await context.close();
  }
} finally {
  await browser.close();
  server.close();
}
