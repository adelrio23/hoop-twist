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
    assert.equal(homeState.economy.coins, 15, dev.name + ': starting coins must be 15');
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
    assert.ok(awarded >= 5 && awarded <= 9, dev.name + ': §14 Level 1 win payout must be 5-9 coins, got ' + awarded);
    assert.equal(winInfo.bonusAttr, awarded, dev.name + ': double button dataset.bonusCoins must equal winCoins');
    assert.ok(
      winInfo.doubleLabel.includes('+' + awarded + ' COINS'),
      dev.name + ': Win double-coins label must match exact +' + awarded + ' payout, got: ' + winInfo.doubleLabel
    );
    await page.screenshot({ path: join(OUT_DIR, dev.name + '-b4-03-win-modal.png') });

    // 6. Next Level -> Level 2 Clean No-Tip Board (§9) + Hint 80c / AD fallback check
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

    // Spend the 1 free Hint -> badge must switch to 'AD' (since coins ~22 < 80!)
    await page.click('#btn-hint');
    await page.waitForTimeout(200);
    const hintAfterStock = await page.evaluate(() => ({
      hints: window.__HOOP_TWIST__.getState().economy.hints,
      coins: window.__HOOP_TWIST__.getState().economy.coins,
      badge: document.getElementById('hint-badge').textContent.trim(),
    }));
    assert.equal(hintAfterStock.hints, 0, dev.name + ': Hint stock decremented to 0');
    assert.equal(hintAfterStock.badge, 'AD', dev.name + ': Hint badge must switch to AD when hints=0 & coins<80');

    // 7. Open Velvet & Brass Atelier Shop -> verify Tab 1 (COINS & PACKS) & Tab 2 (HOOP ATELIER)
    await page.click('#btn-hud-shop');
    await page.waitForTimeout(300);
    const packsText = await page.textContent('#shop-list');
    assert.ok(packsText.includes('Starter Pack'), dev.name + ': Starter Pack must show');
    assert.ok(packsText.includes('Remove Ads + Aurora Prism Theme + 500 Coins'), dev.name + ': Starter Pack §14 value copy must show');
    assert.ok(packsText.includes('350 Gold Coins'), dev.name + ': Coin Pouch 350 must show');
    assert.ok(packsText.includes('1,300 Gold Coins'), dev.name + ': Coin Chest 1,300 must show');
    assert.ok(packsText.includes('3,800 Gold Coins'), dev.name + ': Mega Vault 3,800 must show');
    assert.ok(packsText.includes('+35 Free Gold Coins'), dev.name + ': Shop rewarded ad must show +35 Free Gold Coins');
    await page.screenshot({ path: join(OUT_DIR, dev.name + '-b4-05-shop-packs.png') });

    // Switch to HOOP ATELIER tab -> verify 4 coin skins (400/900/1,800/3,000) + Starter Pack exclusive
    await page.click('#tab-shop-skins');
    await page.waitForTimeout(250);
    const skinsText = await page.textContent('#shop-list');
    assert.ok(skinsText.includes('Emerald Atelier'), dev.name + ': default Emerald Atelier skin must show');
    assert.ok(skinsText.includes('400 COINS'), dev.name + ': 400 coin skin must show');
    assert.ok(skinsText.includes('900 COINS'), dev.name + ': 900 coin skin must show');
    assert.ok(skinsText.includes('1,800 COINS'), dev.name + ': 1,800 coin skin must show');
    assert.ok(skinsText.includes('3,000 COINS'), dev.name + ': 3,000 coin skin must show');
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

    // Buy 400-coin Royal Garnet skin & verify it equips cleanly
    await page.click('#tab-shop-skins');
    await page.waitForTimeout(150);
    await page.click('button[data-theme-action="royal_garnet"]');
    await page.waitForTimeout(200);
    const afterSkin = await page.evaluate(() => window.__HOOP_TWIST__.getState().economy);
    assert.equal(afterSkin.equippedTheme, 'royal_garnet', dev.name + ': Royal Garnet skin must equip after 400c purchase');
    assert.equal(afterSkin.coins, afterStarter.coins - 400, dev.name + ': Royal Garnet must deduct 400 coins');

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

    console.log('[PASS] ' + dev.name + ' (' + dev.viewport.width + 'x' + dev.viewport.height + ' @' + dev.dpr + 'x): Fraunces+Jakarta fonts, §14 economy, §9 once-ever floating tip (0px shift), Menu->Play resume, Win label match, 2-tab Velvet Atelier Shop, Starter Pack + 400c skin equip, ? Help, persistence — 0 errors!');

    // ---------------- 10. Build 5: §15 Zero Mid-Run Upsell / Auto-Pop Spam gate ----------------
    const ctx15 = await browser.newContext({
      viewport: dev.viewport,
      deviceScaleFactor: dev.dpr,
      hasTouch: true,
      isMobile: dev.name.startsWith('iphone'),
    });
    const p15 = await ctx15.newPage();
    const errs15 = [];
    const failed15 = [];
    p15.on('console', (msg) => { if (msg.type() === 'error') errs15.push(msg.text()); });
    p15.on('pageerror', (err) => errs15.push('pageerror: ' + String(err)));
    p15.on('requestfailed', (req) => failed15.push(req.url()));
    // Count every rewarded/interstitial ad presentation (browser dev preview overlay)
    await p15.addInitScript(() => {
      window.__adShows = 0;
      const start = () => new MutationObserver((muts) => {
        for (const m of muts) for (const n of m.addedNodes) {
          if (n.nodeType === 1 && n.classList && n.classList.contains('ad-preview-overlay')) window.__adShows++;
        }
      }).observe(document.documentElement, { childList: true, subtree: true });
      if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
    });

    const monet = () => p15.evaluate(() => {
      const vis = (id) => { const el = document.getElementById(id); return !!el && !el.classList.contains('hidden'); };
      return {
        win: vis('win-modal'),
        shop: vis('shop-modal'),
        help: vis('help-modal'),
        shortfall: vis('hint-shortfall-modal'),
        toast: vis('app-toast'),
        toastText: document.getElementById('app-toast').textContent,
        adOverlay: !!document.querySelector('.ad-preview-overlay'),
        adShows: window.__adShows,
        declined: window.__HOOP_TWIST__.getState().hintShortfallDeclinedThisRun,
        eco: window.__HOOP_TWIST__.getState().economy,
      };
    });
    const noMonet = (m, label) => {
      assert.equal(m.win || m.shop || m.help || m.shortfall || m.adOverlay, false, dev.name + ': §15 ' + label + ' must show 0 monetization UI: ' + JSON.stringify(m));
      assert.equal(m.adShows, 0, dev.name + ': §15 ' + label + ' must not auto-fire any ad');
    };

    await p15.goto(baseUrl, { waitUntil: 'networkidle' });
    await p15.evaluate(async () => { await document.fonts.ready; });
    await p15.waitForTimeout(2500); // boot + idle watch
    noMonet(await monet(), 'cold boot idle');

    await p15.click('#btn-play');
    await p15.waitForTimeout(200);
    await p15.evaluate(() => window.__HOOP_TWIST__.startLevel(12, null)); // deeper level with more moves
    const playMove = async () => {
      const mv = await p15.evaluate(() => window.__HOOP_TWIST__.getSolutionMoves()[0]);
      if (!mv) return false;
      await p15.evaluate((m) => window.__HOOP_TWIST__.commitStep(m.ringId, m.delta), mv);
      return true;
    };
    // Play just Move 1 of Level 1 (board stays unsolved)
    await p15.waitForTimeout(300);
    await playMove();
    await p15.waitForTimeout(150);
    {
      const st = await p15.evaluate(() => window.__HOOP_TWIST__.getState());
      assert.ok(st.activeMask !== 0, dev.name + ': board must stay unsolved for mid-run idle check');
    }
    await p15.waitForTimeout(5000); // long idle mid-run with boosters untouched
    noMonet(await monet(), 'idle mid-run');

    // Spend the 1 starting Hint so the next Hint tap is an empty tap
    await p15.click('#btn-hint');
    await p15.waitForTimeout(200);
    let m = await monet();
    assert.equal(m.eco.hints, 0, dev.name + ': stock Hint consumed');
    assert.ok(m.eco.coins < 80, dev.name + ': coins must be < 80 for shortfall, got ' + m.eco.coins);
    noMonet(m, 'after using stock Hint');
    // Play the hinted move so the active hint clears; the next Hint tap is a true empty tap
    await playMove();
    await p15.waitForTimeout(250);
    assert.equal(await p15.evaluate(() => window.__HOOP_TWIST__.getState().hintActive), false, dev.name + ': hint clears after move');

    // Empty Hint tap #1 -> player-controlled sheet, NO ad, NO shop
    await p15.click('#btn-hint');
    await p15.waitForTimeout(400);
    m = await monet();
    assert.equal(m.shortfall, true, dev.name + ': empty Hint tap must open the shortfall sheet');
    assert.equal(m.shop, false, dev.name + ': empty Hint tap must NOT open Shop');
    assert.equal(m.adShows, 0, dev.name + ': empty Hint tap must NOT fire a rewarded ad automatically');
    const sheetInfo = await p15.evaluate(() => ({
      balance: document.getElementById('hint-shortfall-balance').textContent.trim(),
      watch: document.getElementById('btn-hint-watch-ad').textContent.replace(/\s+/g, ' ').trim(),
      buyDisabled: document.getElementById('btn-hint-buy-coins').disabled,
      close: document.getElementById('btn-hint-shortfall-close').textContent.trim(),
      card: document.querySelector('#hint-shortfall-modal .shortfall-card').getBoundingClientRect().toJSON(),
    }));
    assert.ok(/^Need 80 coins \(you have \d+\)$/.test(sheetInfo.balance), dev.name + ': balance line, got ' + sheetInfo.balance);
    assert.equal(sheetInfo.watch, 'WATCH AD FOR 1 FREE HINT', dev.name + ': watch button label');
    assert.equal(sheetInfo.buyDisabled, true, dev.name + ': coin buy button must be quietly disabled when unaffordable');
    assert.equal(sheetInfo.close, 'NOT NOW', dev.name + ': close button');
    assert.ok(sheetInfo.card.left >= 0 && sheetInfo.card.right <= dev.viewport.width, dev.name + ': sheet fits viewport width');
    await p15.screenshot({ path: join(OUT_DIR, dev.name + '-b5-01-hint-shortfall-sheet.png') });

    // Ad failure inside the sheet (simulate rewarded unavailable) -> inline note, stay on sheet, NO Shop
    await p15.evaluate(() => { window.__HOOP_QA_REWARDED_FAIL__ = true; });
    await p15.click('#btn-hint-watch-ad');
    await p15.waitForTimeout(350);
    m = await monet();
    const failMsg = await p15.evaluate(() => {
      const el = document.getElementById('hint-shortfall-msg');
      return { visible: !el.classList.contains('hidden'), text: el.textContent.trim() };
    });
    assert.equal(m.shortfall, true, dev.name + ': ad failure keeps the player on the sheet');
    assert.equal(failMsg.visible && failMsg.text === 'Ad not ready right now', true, dev.name + ': ad failure shows inline "Ad not ready right now": ' + JSON.stringify(failMsg));
    assert.equal(m.shop, false, dev.name + ': ad failure must NEVER jump to the Shop');
    assert.equal(m.adShows, 0, dev.name + ': forced-fail ad must not present');
    await p15.screenshot({ path: join(OUT_DIR, dev.name + '-b5-01b-hint-ad-not-ready.png') });

    // Explicit Watch Ad success path -> hint granted, sheet closes
    await p15.evaluate(() => { window.__HOOP_QA_REWARDED_FAIL__ = false; });
    await p15.click('#btn-hint-watch-ad');
    await p15.waitForSelector('.ad-preview-overlay', { timeout: 3000 });
    await p15.waitForSelector('.ad-preview-btn:not([disabled])', { timeout: 5000 });
    await p15.evaluate(() => document.querySelector('.ad-preview-btn').click());
    await p15.waitForTimeout(350);
    m = await monet();
    assert.equal(m.adShows, 1, dev.name + ': exactly one ad, fired only by explicit Watch Ad tap');
    assert.equal(m.shortfall, false, dev.name + ': successful explicit Watch Ad closes the sheet');
    assert.equal(m.shop, false, dev.name + ': Watch Ad success must not open Shop');
        assert.equal(await p15.evaluate(() => window.__HOOP_TWIST__.getState().hintActive), true, dev.name + ': explicit Watch Ad must grant the hint');

    // Clear the shown hint by making a move, then empty tap again -> sheet
    await playMove();
    await p15.waitForTimeout(200);
    await p15.click('#btn-hint');
    await p15.waitForTimeout(350);
    m = await monet();
    assert.equal(m.shortfall, true, dev.name + ': empty Hint tap opens sheet again in same run before declining');

    // Close / Not Now -> declined this run
    await p15.click('#btn-hint-shortfall-close');
    await p15.waitForTimeout(250);
    m = await monet();
    assert.equal(m.shortfall, false, dev.name + ': NOT NOW closes sheet');
    assert.equal(m.declined, true, dev.name + ': closing sets declined-this-run');

    // Empty Hint tap #2 -> only badge wiggle, NO sheet, NO ad, NO shop, NO toast
    await p15.click('#btn-hint');
    const wig = await p15.evaluate(() => document.getElementById('btn-hint').classList.contains('badge-wiggle'));
    await p15.waitForTimeout(300);
    m = await monet();
    assert.equal(wig, true, dev.name + ': re-tap after decline must wiggle the Hint badge');
    assert.equal(m.shortfall, false, dev.name + ': re-tap after decline must NOT reopen sheet');
    assert.equal(m.shop, false, dev.name + ': re-tap after decline must NOT open Shop');
    assert.equal(m.toast, false, dev.name + ': re-tap after decline must NOT show a selling toast');
    await p15.click('#btn-hint');
    await p15.waitForTimeout(250);
    m = await monet();
    assert.equal(m.shortfall || m.shop, false, dev.name + ': third re-tap still no sheet/shop');
    assert.equal(m.adShows, 1, dev.name + ': only the one explicitly requested ad was shown');

    // Unaffordable Snap Free -> no Shop, no modal, wiggle + toast
    assert.ok(m.eco.snapFree === 0 && m.eco.coins < 100, dev.name + ': snap unaffordable precondition');
    await p15.click('#btn-snapfree');
    const snapWig = await p15.evaluate(() => document.getElementById('btn-snapfree').classList.contains('badge-wiggle'));
    await p15.waitForTimeout(250);
    m = await monet();
    assert.equal(snapWig, true, dev.name + ': unaffordable Snap Free must wiggle badge');
    assert.equal(m.shop || m.shortfall || m.help || m.win, false, dev.name + ': unaffordable Snap Free must NOT open Shop or any modal');
    assert.equal(m.toast, true, dev.name + ': unaffordable Snap Free shows non-blocking toast');
    assert.ok(m.toastText.startsWith('Need 100 coins for Snap Free'), dev.name + ': snap toast text, got ' + m.toastText);
    await p15.screenshot({ path: join(OUT_DIR, dev.name + '-b5-02-snapfree-toast.png') });

    // Finish level -> win modal (legit), next level -> declined flag resets for new run, no auto popups
    let guard15 = 0;
    while (guard15++ < 20) {
      const st = await p15.evaluate(() => window.__HOOP_TWIST__.getState());
      if (st.activeMask === 0) break;
      await playMove();
      await p15.waitForTimeout(100);
    }
    await p15.waitForTimeout(800);
    m = await monet();
    assert.equal(m.win, true, dev.name + ': win modal shows after clear');
    assert.equal(m.shop || m.shortfall, false, dev.name + ': no upsell on win');
    await p15.click('#btn-next-level');
    await p15.waitForTimeout(2500);
    m = await monet();
    assert.equal(m.win || m.shop || m.shortfall || m.help, false, dev.name + ': no auto-popup on level transition');
    assert.equal(m.declined, false, dev.name + ': new level resets declined-this-run');
    await p15.click('#btn-hint');
    await p15.waitForTimeout(300);
    m = await monet();
    const newLevelSheet = m.shortfall;
    // On the new level, Hint may be stock 0 and coins maybe >= 60? After level 1 payout ~ +8..16 from ~30s
    if (m.eco.hints === 0 && m.eco.coins < 80) {
      assert.equal(newLevelSheet, true, dev.name + ': new run allows the sheet again on explicit tap');
      await p15.click('#btn-hint-shortfall-close');
    }

    assert.equal(errs15.length, 0, dev.name + ' §15 console/page errors: ' + errs15.join('; '));
    assert.equal(failed15.length, 0, dev.name + ' §15 failed requests: ' + failed15.join('; '));
    console.log('[PASS] ' + dev.name + ' §15 Zero Mid-Run Upsell: 0 auto-popups (boot/idle/transition), empty Hint opens player sheet only, decline -> wiggle only, Snap Free unaffordable -> toast+wiggle, 0 Shop jumps — 0 errors');

    // ---------------- 11. Build 6: No-Replay-Farming & §16 Interstitial Cadence gate ----------------
    // First ensure Level 1 has par earned, then replay Level 1 -> must award +0 coins & hide double-coins button
    await p15.evaluate(() => window.__HOOP_TWIST__.triggerWinPreview({ levelNum: 1, combo: 3 }));
    await p15.waitForTimeout(550);
    const coinsBeforeReplay = (await p15.evaluate(() => window.__HOOP_TWIST__.getState())).economy.coins;
    await p15.evaluate(() => {
      document.getElementById('win-modal').classList.add('hidden');
      window.__HOOP_TWIST__.triggerWinPreview({ levelNum: 1, combo: 4 });
    });
    await p15.waitForTimeout(550);
    const replayInfo = await p15.evaluate(() => ({
      coinsText: document.getElementById('win-coins').textContent.trim(),
      doubleHidden: document.getElementById('btn-double-coins').classList.contains('hidden'),
      coinsAfter: window.__HOOP_TWIST__.getState().economy.coins,
    }));
    assert.equal(replayInfo.coinsText, '+0', dev.name + ': Replay of cleared Level 1 must show +0 coins');
    assert.equal(replayInfo.doubleHidden, true, dev.name + ': Double-coins button must be hidden when replay awards +0');
    assert.equal(replayInfo.coinsAfter, coinsBeforeReplay, dev.name + ': Replay must not add repeat win coins');

    const cadence = await p15.evaluate(() => {
      const { Ads } = window.__HOOP_TWIST__;
      let t = 3_000_000;
      Ads.setClock(() => t);
      Ads.resetSessionForTest({ sessionCount: 1, totalCompletedRuns: 0, priorPlayMs: 0, nowMs: t });
      const l1 = Ads.onLevelComplete(1, t + 10_000);
      const l2 = Ads.onLevelComplete(2, t + 20_000);
      const l3 = Ads.onLevelComplete(3, t + 30_000);
      const early = Ads.onLevelComplete(4, t + 100_000);
      const firstOk = Ads.onLevelComplete(5, t + 185_000);
      if (firstOk) Ads.recordInterstitialShown(t + 185_000);
      Ads.noteRewardWatched(t + 250_000);
      Ads.onLevelComplete(6, t + 260_000);
      Ads.onLevelComplete(7, t + 270_000);
      const postRewardBlocked = Ads.onLevelComplete(8, t + 350_000);
      const postRewardOk = Ads.onLevelComplete(9, t + 375_000);
      Ads.setClock(null);
      return {
        l1, l2, l3, early, firstOk, postRewardBlocked, postRewardOk,
        interstitial: Ads.admobIds.interstitial,
        rewarded: Ads.admobIds.rewarded,
        isTesting: Ads.admobIds.isTesting,
      };
    });
    assert.equal(cadence.l1 || cadence.l2 || cadence.l3 || cadence.early, false, dev.name + ': §16 first-session grace must block early interstitials');
    assert.equal(cadence.firstOk, true, dev.name + ': §16 interstitial fires after >=3 runs & >=180s');
    assert.equal(cadence.postRewardBlocked, false, dev.name + ': §16 post-rewarded 120s cooldown must block');
    assert.equal(cadence.postRewardOk, true, dev.name + ': §16 interstitial fires >=120s after rewarded ad');
    assert.equal(cadence.interstitial, 'ca-app-pub-8642308061772821/1863300758');
    assert.equal(cadence.rewarded, 'ca-app-pub-8642308061772821/6927925177');
    assert.equal(cadence.isTesting, false);
    console.log('[PASS] ' + dev.name + ' Build 6 §14/§16: replay clear +0 (double hidden), +35 shop ad, 80c hint, 400-3000 themes, §16 cadence & live AdMob IDs — 0 errors');
    await ctx15.close();

    await context.close();
  }
} finally {
  await browser.close();
  server.close();
}
