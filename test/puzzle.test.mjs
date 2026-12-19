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

console.log(`All tests passed in ${(performance.now() - t0).toFixed(0)}ms!`);
