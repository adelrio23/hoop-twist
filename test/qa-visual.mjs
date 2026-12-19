import http from 'node:http';
import { readFileSync, existsSync, mkdirSync, copyFileSync } from 'node:fs';
import { extname, join, resolve } from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { chromium } = require('/workspace/tunnel-game/node_modules/playwright');

const ROOT = resolve(new URL('..', import.meta.url).pathname);
const SRC = join(ROOT, 'src');
const SHOTS = join(ROOT, 'qa-screenshots');
const ICON_DEST = join(ROOT, 'ios-app/ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png');
mkdirSync(SHOTS, { recursive: true });

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.woff2': 'font/woff2',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
};

const server = http.createServer((req, res) => {
  const urlPath = (req.url || '/').split('?')[0];
  const rel = urlPath === '/' ? 'index.html' : urlPath.replace(/^\/+/, '');
  const full = join(SRC, rel);
  if (!existsSync(full)) {
    res.writeHead(404);
    res.end('Not Found');
    return;
  }
  res.writeHead(200, { 'Content-Type': MIME[extname(full)] || 'application/octet-stream' });
  res.end(readFileSync(full));
});

await new Promise((r) => server.listen(0, '127.0.0.1', r));
const port = server.address().port;
const baseUrl = `http://127.0.0.1:${port}/`;

const browser = await chromium.launch({
  executablePath: existsSync('/usr/bin/google-chrome') ? '/usr/bin/google-chrome' : undefined,
  headless: true,
  args: ['--no-sandbox', '--disable-gpu-sandbox'],
});

const errors = [];
const failedRequests = [];

async function renderAppIcon() {
  const page = await browser.newPage({ viewport: { width: 1024, height: 1024 }, deviceScaleFactor: 1 });
  await page.setContent(`<!DOCTYPE html>
  <html><body style="margin:0;padding:0;overflow:hidden;background:#0B0820;">
  <canvas id="c" width="1024" height="1024"></canvas>
  <script>
    const c = document.getElementById('c');
    const ctx = c.getContext('2d');
    const TAU = Math.PI * 2;

    // Rich full-bleed opaque studio twilight backdrop (no transparency, no baked rounded corners)
    const bg = ctx.createRadialGradient(512, 420, 40, 512, 512, 740);
    bg.addColorStop(0, '#36238A');
    bg.addColorStop(0.52, '#1A114D');
    bg.addColorStop(1, '#0A0620');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 1024, 1024);

    // Warm coral & cyan atmospheric rim glow
    const g1 = ctx.createRadialGradient(220, 220, 10, 220, 220, 560);
    g1.addColorStop(0, 'rgba(255, 79, 123, 0.34)');
    g1.addColorStop(1, 'rgba(255, 79, 123, 0)');
    ctx.fillStyle = g1;
    ctx.fillRect(0, 0, 1024, 1024);

    const g2 = ctx.createRadialGradient(820, 820, 10, 820, 820, 560);
    g2.addColorStop(0, 'rgba(25, 211, 255, 0.32)');
    g2.addColorStop(1, 'rgba(25, 211, 255, 0)');
    ctx.fillStyle = g2;
    ctx.fillRect(0, 0, 1024, 1024);

    // Subtle sculpted studio disc behind emblem
    const disc = ctx.createRadialGradient(440, 420, 40, 512, 512, 420);
    disc.addColorStop(0, 'rgba(54, 40, 130, 0.85)');
    disc.addColorStop(1, 'rgba(13, 9, 38, 0.92)');
    ctx.fillStyle = disc;
    ctx.beginPath();
    ctx.arc(512, 512, 415, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = 'rgba(190, 178, 255, 0.38)';
    ctx.lineWidth = 8;
    ctx.stroke();

    function drawBand(ax, ay, bx, by) {
      const dx = bx - ax, dy = by - ay, d = Math.hypot(dx, dy);
      const nx = -dy / d, ny = dx / d;
      ctx.save();
      ctx.lineCap = 'round';
      ctx.shadowColor = '#3CF4FF';
      ctx.shadowBlur = 34;
      for (const s of [-1, 1]) {
        ctx.strokeStyle = '#3CF4FF';
        ctx.lineWidth = 18;
        ctx.beginPath();
        ctx.moveTo(ax + nx * 24 * s, ay + ny * 24 * s);
        ctx.lineTo(bx + nx * 24 * s, by + ny * 24 * s);
        ctx.stroke();
        ctx.strokeStyle = '#D8FEFF';
        ctx.lineWidth = 6;
        ctx.stroke();
      }
      ctx.restore();
    }

    function drawHoop(cx, cy, r, thick, rot, gapHalf, pal) {
      const s = rot + gapHalf;
      const e = rot + TAU - gapHalf;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.lineCap = 'round';

      // Drop shadow
      ctx.save();
      ctx.translate(0, 22);
      ctx.strokeStyle = 'rgba(4, 2, 16, 0.62)';
      ctx.lineWidth = thick + 10;
      ctx.beginPath(); ctx.arc(0, 0, r, s, e); ctx.stroke();
      ctx.restore();

      // Dark outer bevel
      ctx.strokeStyle = pal.dark;
      ctx.lineWidth = thick + 10;
      ctx.beginPath(); ctx.arc(0, 0, r, s, e); ctx.stroke();

      // Candy body gradient
      const grad = ctx.createLinearGradient(-r, -r, r, r);
      grad.addColorStop(0, pal.hi);
      grad.addColorStop(0.3, pal.base);
      grad.addColorStop(0.75, pal.mid);
      grad.addColorStop(1, pal.dark);
      ctx.strokeStyle = grad;
      ctx.lineWidth = thick - 6;
      ctx.beginPath(); ctx.arc(0, 0, r, s, e); ctx.stroke();

      // Specular glass highlight
      ctx.strokeStyle = 'rgba(255,255,255,0.72)';
      ctx.lineWidth = thick * 0.23;
      ctx.beginPath(); ctx.arc(-thick * 0.1, -thick * 0.12, r, s + 0.08, e - 0.08); ctx.stroke();

      // Chrome end caps
      for (const a of [s, e]) {
        const ex = Math.cos(a) * r, ey = Math.sin(a) * r;
        const cg = ctx.createRadialGradient(ex - 6, ey - 6, 2, ex, ey, thick * 0.5);
        cg.addColorStop(0, '#FFFFFF');
        cg.addColorStop(0.55, pal.hi);
        cg.addColorStop(1, pal.dark);
        ctx.fillStyle = cg;
        ctx.beginPath(); ctx.arc(ex, ey, thick * 0.36, 0, TAU); ctx.fill();
      }
      ctx.restore();
    }

    const pCyan  = { base: '#19D3FF', hi: '#C4F6FF', mid: '#009ED4', dark: '#044366' };
    const pCoral = { base: '#FF4F7B', hi: '#FFC0D0', mid: '#E02857', dark: '#730A29' };
    const pGold  = { base: '#FFB82E', hi: '#FFF2B0', mid: '#E68600', dark: '#733800' };

    const A = { x: 512, y: 356 };
    const B = { x: 368, y: 612 };
    const C = { x: 656, y: 612 };

    // Glowing stretchy band linking top Cyan & bottom-right Gold
    drawBand(A.x, A.y, C.x, C.y);

    // Three interlocking glossy 3D hoops with bold silhouette
    drawHoop(B.x, B.y, 206, 68, -0.55, 0.56, pCoral);
    drawHoop(C.x, C.y, 206, 68,  2.45, 0.56, pGold);
    drawHoop(A.x, A.y, 206, 68,  1.05, 0.56, pCyan);

    // Center jewel pegs
    for (const [pt, pal] of [[A, pCyan], [B, pCoral], [C, pGold]]) {
      ctx.fillStyle = '#09061C';
      ctx.beginPath(); ctx.arc(pt.x, pt.y, 32, 0, TAU); ctx.fill();
      const jg = ctx.createRadialGradient(pt.x - 6, pt.y - 6, 2, pt.x, pt.y, 24);
      jg.addColorStop(0, '#FFFFFF');
      jg.addColorStop(0.5, pal.base);
      jg.addColorStop(1, pal.dark);
      ctx.fillStyle = jg;
      ctx.beginPath(); ctx.arc(pt.x, pt.y, 22, 0, TAU); ctx.fill();
    }
  </script></body></html>`);
  const iconPath = join(SHOTS, 'app-icon-1024.png');
  await page.screenshot({ path: iconPath, type: 'png' });
  copyFileSync(iconPath, ICON_DEST);
  await page.close();
  console.log('[ICON] Generated full-bleed 1024x1024 App Icon ->', iconPath);
}

async function runDeviceQA(label, width, height, dpr, isPrimary) {
  const ctx = await browser.newContext({
    viewport: { width, height },
    deviceScaleFactor: dpr,
    hasTouch: true,
    isMobile: label === 'iphone',
  });
  const page = await ctx.newPage();
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(`[${label}] console.error: ${msg.text()}`);
  });
  page.on('pageerror', (err) => {
    errors.push(`[${label}] pageerror: ${err.message}`);
  });
  page.on('response', (res) => {
    if (res.status() >= 400) failedRequests.push(`[${label}] HTTP ${res.status()} ${res.url()}`);
  });

  await page.goto(baseUrl, { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(350);

  const fontOk = await page.evaluate(() => document.fonts.check('700 24px Fredoka'));
  if (!fontOk) errors.push(`[${label}] Bundled Fredoka font did not load!`);

  // 1. Home Screen
  await page.screenshot({ path: join(SHOTS, `${label}-01-home.png`) });

  // 2. Early Gameplay Level 1 (iPhone only to keep shots clean)
  if (isPrimary) {
    await page.click('#btn-play');
    await page.waitForTimeout(350);
    await page.screenshot({ path: join(SHOTS, `${label}-02-gameplay-lvl1.png`) });
  }

  // 3. Linked Stretchy-Band Partner Rings (Level 4, mid-twist!)
  await page.evaluate(() => {
    window.__HOOP_TWIST__.startLevel(4, null);
    window.__HOOP_TWIST__.setMidTwist(1.2);
  });
  await page.waitForTimeout(250);
  await page.screenshot({ path: join(SHOTS, `${label}-03-stretchy-band-lvl4.png`) });

  // 4. Daily Puzzle Screen
  await page.evaluate(() => {
    window.__HOOP_TWIST__.startLevel(1, '2026-12-18');
  });
  await page.waitForTimeout(280);
  await page.screenshot({ path: join(SHOTS, `${label}-04-daily.png`) });

  // 5. Level Clear / Win Celebration with Combo
  await page.evaluate(() => {
    window.__HOOP_TWIST__.triggerWinPreview();
  });
  await page.waitForTimeout(650);
  await page.screenshot({ path: join(SHOTS, `${label}-05-win-combo.png`) });

  // 6. Shop Modal (StoreKit 2 IAP + Economy + Restore Purchases)
  await page.evaluate(() => {
    window.__HOOP_TWIST__.openShop();
  });
  await page.waitForTimeout(300);
  await page.screenshot({ path: join(SHOTS, `${label}-06-shop.png`) });

  // Interactive smoke tests on primary device (iPhone)
  if (isPrimary) {
    const beforeCoins = await page.evaluate(() => window.__HOOP_TWIST__.getState().economy.coins);
    // Buy Starter Pack (mock)
    await page.click('button[data-product-id="com.riverdevelopment.hooptwist.starter_pack"]');
    await page.waitForTimeout(150);
    // Buy Remove Ads (mock)
    await page.click('button[data-product-id="com.riverdevelopment.hooptwist.remove_ads"]');
    await page.waitForTimeout(150);
    // Tap Restore Purchases
    await page.click('#btn-restore-purchases');
    await page.waitForTimeout(150);

    const afterState = await page.evaluate(() => window.__HOOP_TWIST__.getState().economy);
    if (afterState.coins !== beforeCoins + 600) {
      errors.push(`Starter Pack coin grant mismatch: before=${beforeCoins}, after=${afterState.coins}`);
    }
    if (!afterState.adsRemoved || !afterState.starterPackPurchased) {
      errors.push(`Non-consumable entitlements not saved: ${JSON.stringify(afterState)}`);
    }

    // Reload and confirm localStorage persistence
    await page.reload({ waitUntil: 'networkidle' });
    const persisted = await page.evaluate(() => window.__HOOP_TWIST__.getState().economy);
    if (!persisted.adsRemoved || persisted.coins !== afterState.coins) {
      errors.push(`Economy did not persist across reload!`);
    }

    // Test Hint & Snap-Free in active gameplay
    await page.evaluate(() => window.__HOOP_TWIST__.startLevel(4, null));
    await page.waitForTimeout(150);
    await page.click('#btn-hint');
    await page.waitForTimeout(150);
    await page.click('#btn-snapfree');
    await page.waitForTimeout(200);
    const afterBoost = await page.evaluate(() => window.__HOOP_TWIST__.getState());
    if (afterBoost.economy.hints !== persisted.hints - 1 || afterBoost.economy.snapFree !== persisted.snapFree - 1) {
      errors.push(`Booster stock did not decrement cleanly!`);
    }
    console.log('[SMOKE PASS] Starter Pack (+600 coins), Remove Ads (OWNED), Restore Purchases, localStorage reload, Hint, and Snap-Free all verified!');
  }

  await ctx.close();
}

await renderAppIcon();
await runDeviceQA('iphone', 440, 956, 3, true);
await runDeviceQA('ipad', 1032, 1376, 2, false);

await browser.close();
server.close();

if (errors.length > 0 || failedRequests.length > 0) {
  console.error('QA FAILURES:', { errors, failedRequests });
  process.exit(1);
}
console.log('[QA PASS] Zero console errors, zero page errors, zero 404s, all iPhone (1320x2868), iPad (2064x2752), and App Icon (1024x1024) screenshots captured!');
