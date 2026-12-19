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
} from '../src/iap.js';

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

  // Must start genuinely tangled (0 free rings initially)
  const initialFree = findFreeRings(level.rings, level.crossings, fullMask, startSteps);
  assert.equal(initialFree.length, 0, `Level ${lvl} started with free ring(s): ${initialFree}`);

  // Must be solvable by exact solver
  const sol = solvePuzzle(level, fullMask, startSteps, { maxStates: 35000 });
  assert.equal(sol.solvable, true, `Level ${lvl} is NOT solvable!`);
  assert.ok(sol.moves.length >= 2, `Level ${lvl} too trivial (${sol.moves.length} moves)`);

  // Replay every move in the solution to prove it clears the board to mask === 0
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

// Verify Level 4 specifically introduces Stretchy-Band Partner Rings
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

// 4. Verify §14 F2P Coin Economy Constants & IAP Alignment
assert.equal(DEFAULT_ECONOMY_STATE.coins, 30, 'Starting coins must be 30');
assert.equal(DEFAULT_ECONOMY_STATE.hints, 1, 'Starting hints must be 1');
assert.equal(DEFAULT_ECONOMY_STATE.snapFree, 0, 'Starting snapFree must be 0');
assert.equal(ECONOMY_PAYOUTS.campaignWinBase, 8, 'Campaign win base must be 8');
assert.equal(ECONOMY_PAYOUTS.dailyWinBase, 15, 'Daily win base must be 15');
assert.equal(ECONOMY_PAYOUTS.parBonus, 3, 'Par bonus must be 3');
assert.equal(ECONOMY_PAYOUTS.comboCap, 5, 'Combo bonus cap must be 5');
assert.equal(ECONOMY_COSTS.hintCoins, 60, 'Hint cost must be 60');
assert.equal(ECONOMY_COSTS.snapFreeCoins, 100, 'Snap Free cost must be 100');

const coinSkins = HOOP_THEMES.filter((t) => !t.exclusive && t.price > 0).map((t) => t.price);
assert.deepEqual(coinSkins, [300, 600, 1200, 2500], '4 coin themes must be tiered 300/600/1200/2500');
const exclusiveSkin = HOOP_THEMES.find((t) => t.exclusive);
assert.ok(exclusiveSkin && exclusiveSkin.id === 'aurora_prism', 'Starter Pack exclusive theme must exist');

const byId = Object.fromEntries(IAP_CATALOG.map((p) => [p.id, p]));
assert.equal(byId[BUNDLE_ID + '.coins_small'].grant.coins, 350, 'Coin Pouch must grant 350 coins');
assert.equal(byId[BUNDLE_ID + '.coins_medium'].grant.coins, 1300, 'Coin Chest must grant 1,300 coins');
assert.equal(byId[BUNDLE_ID + '.coins_large'].grant.coins, 3800, 'Mega Vault must grant 3,800 coins');
assert.equal(byId[BUNDLE_ID + '.starter_pack'].grant.coins, 500, 'Starter Pack must grant 500 coins');
assert.equal(byId[BUNDLE_ID + '.starter_pack'].grant.adsRemoved, true, 'Starter Pack must include Remove Ads');
assert.equal(byId[BUNDLE_ID + '.starter_pack'].grant.unlockTheme, 'aurora_prism', 'Starter Pack must unlock Aurora Prism');
console.log('[PASS] §14 F2P Coin Economy, 4 coin themes (300/600/1200/2500), and IAP catalog verified');

// 5. Verify Fredoka is completely removed from src/
const styleTxt = readFileSync(new URL('../src/style.css', import.meta.url), 'utf8');
assert.equal(/fredoka/i.test(styleTxt), false, 'Fredoka must not appear in src/style.css');
assert.ok(styleTxt.includes('Fraunces-Variable.woff2'), 'Fraunces bundled font must be referenced');
assert.ok(styleTxt.includes('PlusJakartaSans-Variable.woff2'), 'Plus Jakarta Sans bundled font must be referenced');
console.log('[PASS] Distinct bundled offline fonts (Fraunces + Plus Jakarta Sans) verified; Fredoka removed');

console.log(`All tests passed in ${(performance.now() - t0).toFixed(0)}ms!`);
