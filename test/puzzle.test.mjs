import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import {
  generateLevel,
  solvePuzzle,
  applyStepMove,
  cascadeUnlink,
  findFreeRings,
} from '../src/puzzle.js';
import {
  DEFAULT_ECONOMY_STATE,
  ECONOMY_COSTS,
  ECONOMY_PAYOUTS,
  HOOP_THEMES,
  IAP_CATALOG,
  BUNDLE_ID,
  computeLevelWinCoins,
} from '../src/iap.js';
import { Ads, LIVE_AD_UNITS } from '../src/ads.js';

console.log('--- Hoop Twist Automated Verification ---');

// 1. Verify Levels 1..60 are 100% provably solvable and replay-verified
const t0 = performance.now();
let bandLevels = 0;
let pinnedLevels = 0;
let doubleGapLevels = 0;

for (let lvl = 1; lvl <= 60; lvl++) {
  const level = generateLevel(lvl);
  const n = level.rings.length;
  const fullMask = (1 << n) - 1;
  const startSteps = level.rings.map((r) => r.startStep);

  const initialFree = findFreeRings(level.rings, level.crossings, fullMask, startSteps);
  assert.equal(initialFree.length, 0, `Level ${lvl} started with free ring(s): ${initialFree}`);

  const sol = solvePuzzle(level, fullMask, startSteps, { maxStates: 35000 });
  assert.equal(sol.solvable, true, `Level ${lvl} is NOT solvable!`);
  assert.ok(sol.moves.length >= 2, `Level ${lvl} too trivial (${sol.moves.length} moves)`);

  let mask = fullMask;
  let steps = startSteps.slice();
  for (const mv of sol.moves) {
    steps = applyStepMove(level, mask, steps, mv.ringId, mv.delta);
    assert.ok(steps !== null, `Level ${lvl} invalid move on ring ${mv.ringId}`);
    const casc = cascadeUnlink(level, mask, steps);
    mask = casc.nextMask;
  }
  assert.equal(mask, 0, `Level ${lvl} solution replay left rings behind: mask=${mask}`);

  if (level.bands.length > 0) bandLevels++;
  if (level.rings.some((r) => r.pinned)) pinnedLevels++;
  if (level.rings.some((r) => r.gaps.length > 1)) doubleGapLevels++;
}

const lvl4 = generateLevel(4);
assert.ok(lvl4.bands.length >= 1, 'Level 4 must feature Linked Stretchy-Band Partner Rings');

console.log(`[PASS] Campaign Levels 1-60: 60/60 provably solvable & replay-verified (bands: ${bandLevels}, pinned: ${pinnedLevels}, double-gap: ${doubleGapLevels})`);

// 2. Verify 14 days of Daily Puzzles are 100% provably solvable
const baseDate = new Date('2026-12-18T12:00:00Z');
for (let d = 0; d < 14; d++) {
  const dt = new Date(baseDate.getTime() + d * 86400000);
  const key = dt.toISOString().slice(0, 10);
  const daily = generateLevel(1, { dailyKey: key });
  const n = daily.rings.length;
  const fullMask = (1 << n) - 1;
  const startSteps = daily.rings.map((r) => r.startStep);

  assert.equal(findFreeRings(daily.rings, daily.crossings, fullMask, startSteps).length, 0, `Daily ${key} started free`);
  const sol = solvePuzzle(daily, fullMask, startSteps, { maxStates: 35000 });
  assert.equal(sol.solvable, true, `Daily ${key} not solvable!`);

  let mask = fullMask;
  let steps = startSteps.slice();
  for (const mv of sol.moves) {
    steps = applyStepMove(daily, mask, steps, mv.ringId, mv.delta);
    mask = cascadeUnlink(daily, mask, steps).nextMask;
  }
  assert.equal(mask, 0, `Daily ${key} replay failed`);
}
console.log('[PASS] 14/14 Daily Puzzles provably solvable & replay-verified');

// 3. Verify ZERO system emojis across src/
const emojiRe = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;
function scanDir(dir) {
  for (const entry of readdirSync(dir)) {
    const p = join(dir, entry);
    const st = statSync(p);
    if (st.isDirectory()) scanDir(p);
    else if (/\.(html|css|js|mjs)$/.test(entry)) {
      const txt = readFileSync(p, 'utf8');
      const m = txt.match(emojiRe);
      assert.equal(m, null, `Found forbidden emoji ${m ? m[0] : ''} in ${p}`);
    }
  }
}
scanDir(new URL('../src', import.meta.url).pathname);
console.log('[PASS] Zero system emojis found across src/');

// 4. Verify tightened §14 F2P Coin Economy Constants & IAP Alignment
assert.equal(DEFAULT_ECONOMY_STATE.coins, 15, 'Starting coins must be 15');
assert.equal(DEFAULT_ECONOMY_STATE.hints, 1, 'Starting hints must be 1');
assert.equal(DEFAULT_ECONOMY_STATE.snapFree, 0, 'Starting snapFree must be 0');
assert.equal(ECONOMY_PAYOUTS.campaignWinBase, 5, 'Campaign win base must be 5');
assert.equal(ECONOMY_PAYOUTS.dailyWinBase, 10, 'Daily win base must be 10');
assert.equal(ECONOMY_PAYOUTS.parBonus, 2, 'Par bonus must be 2');
assert.equal(ECONOMY_PAYOUTS.comboCap, 2, 'Combo bonus cap must be 2');
assert.equal(ECONOMY_PAYOUTS.shopRewardedCoins, 35, 'Shop rewarded ad must pay 35 coins');
assert.equal(ECONOMY_COSTS.hintCoins, 80, 'Hint cost must be 80');
assert.equal(ECONOMY_COSTS.snapFreeCoins, 100, 'Snap Free cost must be 100');

const coinSkins = HOOP_THEMES.filter((t) => !t.exclusive && t.price > 0).map((t) => t.price);
assert.deepEqual(coinSkins, [400, 900, 1800, 3000], '4 coin themes must be tiered 400/900/1800/3000');
const exclusiveSkin = HOOP_THEMES.find((t) => t.exclusive);
assert.ok(exclusiveSkin && exclusiveSkin.id === 'aurora_prism', 'Starter Pack exclusive theme must exist');

const byId = Object.fromEntries(IAP_CATALOG.map((p) => [p.id, p]));
assert.equal(byId[BUNDLE_ID + '.coins_small'].grant.coins, 350, 'Coin Pouch must grant 350 coins');
assert.equal(byId[BUNDLE_ID + '.coins_medium'].grant.coins, 1300, 'Coin Chest must grant 1,300 coins');
assert.equal(byId[BUNDLE_ID + '.coins_large'].grant.coins, 3800, 'Mega Vault must grant 3,800 coins');
assert.equal(byId[BUNDLE_ID + '.starter_pack'].grant.coins, 500, 'Starter Pack must grant 500 coins');
assert.equal(byId[BUNDLE_ID + '.starter_pack'].grant.adsRemoved, true, 'Starter Pack must include Remove Ads');
assert.equal(byId[BUNDLE_ID + '.starter_pack'].grant.unlockTheme, 'aurora_prism', 'Starter Pack must unlock Aurora Prism');
console.log('[PASS] Tightened §14 F2P Coin Economy (15 starter, 5 base, 2 par, 2 combo cap, 80 hint, 35 shop ad, 400-3000 themes) verified');

// 5. Verify No-Replay-Farming Payout Logic
{
  const prog = { level: 1, clearedLevels: {}, lastDailyDate: null, lastDailyParDate: null };
  // First clear without par, combo 1 -> 5 coins
  const c1 = computeLevelWinCoins({ isDailyMode: false, levelNum: 1, beatPar: false, maxCombo: 1, progress: prog });
  assert.equal(c1.coins, 5);
  assert.equal(c1.isReplay, false);
  prog.clearedLevels[1] = { parEarned: c1.parEarnedNow };
  prog.level = 2;

  // Replay level 1 still without par, even with high combo -> 0 coins
  const c1ReplayNoPar = computeLevelWinCoins({ isDailyMode: false, levelNum: 1, beatPar: false, maxCombo: 5, progress: prog });
  assert.equal(c1ReplayNoPar.coins, 0);
  assert.equal(c1ReplayNoPar.isReplay, true);

  // Replay level 1 and beat par for first time -> +2 par-improvement delta ONLY
  const c1ReplayPar = computeLevelWinCoins({ isDailyMode: false, levelNum: 1, beatPar: true, maxCombo: 5, progress: prog });
  assert.equal(c1ReplayPar.coins, 2);
  assert.equal(c1ReplayPar.baseCoins, 0);
  assert.equal(c1ReplayPar.comboBonus, 0);
  assert.equal(c1ReplayPar.parBonus, 2);
  assert.equal(c1ReplayPar.isReplay, true);
  prog.clearedLevels[1] = { parEarned: c1ReplayPar.parEarnedNow };

  // Replay level 1 again after par already earned -> 0 coins
  const c1ReplayAgain = computeLevelWinCoins({ isDailyMode: false, levelNum: 1, beatPar: true, maxCombo: 5, progress: prog });
  assert.equal(c1ReplayAgain.coins, 0);
  assert.equal(c1ReplayAgain.isReplay, true);

  // First clear with par + maxCombo=5 -> 5 + 2 + 2 = 9 coins (cap respected)
  const c2 = computeLevelWinCoins({ isDailyMode: false, levelNum: 2, beatPar: true, maxCombo: 5, progress: prog });
  assert.equal(c2.coins, 9);
  assert.equal(c2.comboBonus, 2);

  // Daily first clear -> 10 + 2 + 2 = 14; Daily same-day replay -> 0
  const d1 = computeLevelWinCoins({ isDailyMode: true, todayKey: '2026-12-19', beatPar: true, maxCombo: 4, progress: prog });
  assert.equal(d1.coins, 14);
  prog.lastDailyDate = '2026-12-19';
  prog.lastDailyParDate = '2026-12-19';
  const d1Replay = computeLevelWinCoins({ isDailyMode: true, todayKey: '2026-12-19', beatPar: true, maxCombo: 4, progress: prog });
  assert.equal(d1Replay.coins, 0);
  assert.equal(d1Replay.isReplay, true);
}
console.log('[PASS] No-replay-farming payout & par-improvement delta verified');

// 6. Verify §16 Interstitial Cadence & Live AdMob IDs
{
  assert.equal(Ads.admobIds.interstitial, LIVE_AD_UNITS.interstitial);
  assert.equal(Ads.admobIds.rewarded, LIVE_AD_UNITS.rewarded);
  assert.equal(Ads.admobIds.isTesting, false);
  assert.equal(Ads.config.interstitialCooldownMs, 120_000);
  assert.equal(Ads.config.firstSessionGraceRuns, 3);
  assert.equal(Ads.config.firstSessionGraceMs, 180_000);
  assert.ok(Ads.config.laterSessionWarmupMs >= 60_000 && Ads.config.laterSessionWarmupMs <= 90_000);
  assert.equal(Ads.config.maxInterstitialsPerSession, 3);
  assert.equal(Ads.config.postRewardedCooldownMs, 120_000);

  let now = 1_000_000;
  Ads.setClock(() => now);

  // Session 1: grace period (3 runs AND 180s)
  Ads.resetSessionForTest({ sessionCount: 1, totalCompletedRuns: 0, priorPlayMs: 0, nowMs: now });
  assert.equal(Ads.onLevelComplete(1, now + 10_000), false, 'Lvl 1 never shows interstitial');
  assert.equal(Ads.onLevelComplete(2, now + 20_000), false, 'Lvl 2 never shows interstitial');
  assert.equal(Ads.onLevelComplete(3, now + 30_000), false, 'Lvl 3 never shows interstitial');
  // 4th run at 100s (< 180s grace) -> still false
  assert.equal(Ads.onLevelComplete(4, now + 100_000), false, 'First session < 180s must block interstitial');
  // 5th run at 181s (>= 180s, >= 3 runs, lvl > 3) -> true!
  assert.equal(Ads.onLevelComplete(5, now + 181_000), true, 'First session >= 180s & >= 3 runs should fire');
  Ads.recordInterstitialShown(now + 181_000);

  // Cooldown 120s AND 3 runs check
  assert.equal(Ads.onLevelComplete(6, now + 200_000), false, '< 3 runs & < 120s');
  assert.equal(Ads.onLevelComplete(7, now + 220_000), false, '< 3 runs & < 120s');
  assert.equal(Ads.onLevelComplete(8, now + 250_000), false, '3 runs done but only 69s since last interstitial');
  assert.equal(Ads.onLevelComplete(9, now + 302_000), true, '>= 3 runs & >= 120s should fire (2nd)');
  Ads.recordInterstitialShown(now + 302_000);

  // Post-rewarded 120s cooldown check
  Ads.noteRewardWatched(now + 400_000);
  assert.equal(Ads.onLevelComplete(10, now + 410_000), false);
  assert.equal(Ads.onLevelComplete(11, now + 430_000), false);
  assert.equal(Ads.onLevelComplete(12, now + 500_000), false, 'Only 100s after rewarded ad -> blocked');
  assert.equal(Ads.onLevelComplete(13, now + 521_000), true, '>= 120s after rewarded ad -> fires (3rd)');
  Ads.recordInterstitialShown(now + 521_000);

  // Session cap (max 3 per session)
  assert.equal(Ads.onLevelComplete(14, now + 700_000), false);
  assert.equal(Ads.onLevelComplete(15, now + 750_000), false);
  assert.equal(Ads.onLevelComplete(16, now + 800_000), false, '4th interstitial in same session must be blocked by cap=3');

  // Later session (session 2): 60-90s warm-up (75s)
  now = 5_000_000;
  Ads.resetSessionForTest({ sessionCount: 2, totalCompletedRuns: 16, priorPlayMs: 900_000, nowMs: now });
  assert.equal(Ads.onLevelComplete(17, now + 20_000), false);
  assert.equal(Ads.onLevelComplete(18, now + 40_000), false);
  assert.equal(Ads.onLevelComplete(19, now + 60_000), false, 'Later session < 75s warm-up must block');
  assert.equal(Ads.onLevelComplete(20, now + 76_000), true, 'Later session >= 75s warm-up & >= 3 runs fires');

  // Remove Ads permanently suppresses interstitials
  Ads.setAdsRemoved(true);
  assert.equal(Ads.onLevelComplete(21, now + 500_000), false);
  assert.equal(Ads.onLevelComplete(22, now + 600_000), false);
  assert.equal(Ads.onLevelComplete(23, now + 700_000), false, 'Remove Ads must always suppress interstitials');
  Ads.setAdsRemoved(false);
  Ads.setClock(null);
}
console.log('[PASS] §16 Interstitial cadence (120s cooldown, 3-run+3-min grace, 75s later warm-up, 3/session cap, 120s post-rewarded, Remove Ads) & live AdMob IDs verified');

// 7. Verify Fredoka is completely removed from src/
const styleTxt = readFileSync(new URL('../src/style.css', import.meta.url), 'utf8');
assert.equal(/fredoka/i.test(styleTxt), false, 'Fredoka must not appear in src/style.css');
assert.ok(styleTxt.includes('Fraunces-Variable.woff2'), 'Fraunces bundled font must be referenced');
assert.ok(styleTxt.includes('PlusJakartaSans-Variable.woff2'), 'Plus Jakarta Sans bundled font must be referenced');
console.log('[PASS] Distinct bundled offline fonts (Fraunces + Plus Jakarta Sans) verified; Fredoka removed');

console.log(`All tests passed in ${(performance.now() - t0).toFixed(0)}ms!`);
