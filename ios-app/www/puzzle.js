// ---------------------------------------------------------------------------
// Hoop Twist — Core Ring-Untangling Geometry, Provably Solvable Generator & Solver
// ---------------------------------------------------------------------------

export const STEPS = 12; // 30 degrees per discrete detent step
export const STEP_RAD = (Math.PI * 2) / STEPS;
export const TAU = Math.PI * 2;

// Rich candy-gloss ring palettes (base, highlight, shadow, rim, glow)
export const HOOP_PALETTES = [
  { name: 'coral',    base: '#FF4F7B', hi: '#FFB4C7', mid: '#E32B5C', dark: '#7D0D2E', glow: 'rgba(255,79,123,0.55)' },
  { name: 'cyan',     base: '#19D3FF', hi: '#B8F3FF', mid: '#00A3D9', dark: '#054B6E', glow: 'rgba(25,211,255,0.55)' },
  { name: 'gold',     base: '#FFB82E', hi: '#FFF0A8', mid: '#E68A00', dark: '#783C00', glow: 'rgba(255,184,46,0.55)' },
  { name: 'mint',     base: '#2EE89E', hi: '#B8FFE2', mid: '#0FB875', dark: '#065738', glow: 'rgba(46,232,158,0.55)' },
  { name: 'violet',   base: '#9D6BFF', hi: '#E2D1FF', mid: '#7138E8', dark: '#36137D', glow: 'rgba(157,107,255,0.55)' },
  { name: 'tangerine',base: '#FF7A38', hi: '#FFD1B8', mid: '#DE4E0D', dark: '#732200', glow: 'rgba(255,122,56,0.55)' },
  { name: 'magenta',  base: '#F04CFF', hi: '#FBC2FF', mid: '#BF1CD4', dark: '#5E086B', glow: 'rgba(240,76,255,0.55)' },
];

export const BAND_COLORS = {
  sync:    { core: '#3CF4FF', glow: 'rgba(60, 244, 255, 0.72)', stroke: '#B8FBFF', label: 'SYNC' },
  counter: { core: '#FF5EC4', glow: 'rgba(255, 94, 196, 0.72)', stroke: '#FFC4EA', label: 'REVERSE' },
};

// Seeded PRNG (mulberry32)
export function createRng(seed) {
  let a = (seed >>> 0) || 1;
  return function next() {
    a |= 0;
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hashString(str) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function normAngle(a) {
  let x = a % TAU;
  if (x < 0) x += TAU;
  return x;
}

export function angleDiff(a, b) {
  let d = normAngle(a - b);
  if (d > Math.PI) d -= TAU;
  return Math.abs(d);
}

/**
 * Compute the 2 geometric intersection points between two circles.
 * Returns null if they do not intersect at two distinct points.
 */
export function circleIntersections(c1, c2) {
  const dx = c2.x - c1.x;
  const dy = c2.y - c1.y;
  const d = Math.hypot(dx, dy);
  if (d <= 1e-6 || d >= c1.r + c2.r - 1e-4 || d <= Math.abs(c1.r - c2.r) + 1e-4) {
    return null;
  }
  const a = (c1.r * c1.r - c2.r * c2.r + d * d) / (2 * d);
  const hSq = c1.r * c1.r - a * a;
  if (hSq <= 1e-6) return null;
  const h = Math.sqrt(hSq);
  const xm = c1.x + (a * dx) / d;
  const ym = c1.y + (a * dy) / d;
  const rx = (-dy * h) / d;
  const ry = (dx * h) / d;
  const p1 = { x: xm + rx, y: ym + ry };
  const p2 = { x: xm - rx, y: ym - ry };
  return [
    {
      x: p1.x,
      y: p1.y,
      ang1: normAngle(Math.atan2(p1.y - c1.y, p1.x - c1.x)),
      ang2: normAngle(Math.atan2(p1.y - c2.y, p1.x - c2.x)),
    },
    {
      x: p2.x,
      y: p2.y,
      ang1: normAngle(Math.atan2(p2.y - c1.y, p2.x - c1.x)),
      ang2: normAngle(Math.atan2(p2.y - c2.y, p2.x - c2.x)),
    },
  ];
}

/**
 * Precompute all pairwise circle intersections for a board layout.
 */
export function computeCrossings(rings) {
  const crossings = [];
  for (let i = 0; i < rings.length; i++) {
    for (let j = i + 1; j < rings.length; j++) {
      const pts = circleIntersections(rings[i], rings[j]);
      if (pts) {
        crossings.push({ i, j, pts });
      }
    }
  }
  return crossings;
}

/**
 * Check if a specific angle on a ring falls inside any of its open gaps.
 */
export function isAngleInGap(ring, step, targetAngle) {
  const rot = step * STEP_RAD;
  const half = ring.gapHalf;
  for (let g = 0; g < ring.gaps.length; g++) {
    const gapCenter = normAngle(ring.gaps[g] + rot);
    if (angleDiff(gapCenter, targetAngle) <= half + 1e-4) {
      return true;
    }
  }
  return false;
}

/**
 * Count how many crossing points between ring idx and all OTHER active rings are solid-on-solid (blocked).
 */
export function countBlockedCrossingsForRing(rings, crossings, activeMask, steps, idx) {
  let blocked = 0;
  for (let c = 0; c < crossings.length; c++) {
    const cr = crossings[c];
    if (cr.i !== idx && cr.j !== idx) continue;
    const other = cr.i === idx ? cr.j : cr.i;
    if (!(activeMask & (1 << other))) continue;
    const r1 = rings[cr.i];
    const r2 = rings[cr.j];
    const s1 = steps[cr.i];
    const s2 = steps[cr.j];
    for (let k = 0; k < 2; k++) {
      const pt = cr.pts[k];
      const clear1 = isAngleInGap(r1, s1, pt.ang1);
      const clear2 = isAngleInGap(r2, s2, pt.ang2);
      if (!clear1 && !clear2) {
        blocked++;
      }
    }
  }
  return blocked;
}

/**
 * Return list of active ring indices that currently have 0 blocked crossings (ready to unlink!).
 */
export function findFreeRings(rings, crossings, activeMask, steps) {
  const free = [];
  for (let i = 0; i < rings.length; i++) {
    if (!(activeMask & (1 << i))) continue;
    if (countBlockedCrossingsForRing(rings, crossings, activeMask, steps, i) === 0) {
      free.push(i);
    }
  }
  return free;
}

/**
 * Apply a single discrete step rotation (+1 or -1) to ringId, also rotating any
 * linked elastic-band partner if that partner is still active.
 */
export function applyStepMove(level, activeMask, steps, ringId, delta) {
  const ring = level.rings[ringId];
  if (!(activeMask & (1 << ringId)) || ring.pinned) return null;
  const nextSteps = steps.slice();
  nextSteps[ringId] = ((nextSteps[ringId] + delta) % STEPS + STEPS) % STEPS;

  // Apply linked partner stretchy bands (only if partner is still active)
  for (let b = 0; b < level.bands.length; b++) {
    const band = level.bands[b];
    if (band.a === ringId && (activeMask & (1 << band.b))) {
      const d2 = band.dir === 1 ? delta : -delta;
      nextSteps[band.b] = ((nextSteps[band.b] + d2) % STEPS + STEPS) % STEPS;
    } else if (band.b === ringId && (activeMask & (1 << band.a))) {
      const d2 = band.dir === 1 ? delta : -delta;
      nextSteps[band.a] = ((nextSteps[band.a] + d2) % STEPS + STEPS) % STEPS;
    }
  }
  return nextSteps;
}

/**
 * Repeatedly pop all free rings (cascade unlink) until none are free or board is empty.
 * Returns { nextMask, popped: number[][] (waves) }.
 */
export function cascadeUnlink(level, activeMask, steps) {
  let mask = activeMask;
  const waves = [];
  while (mask !== 0) {
    const free = findFreeRings(level.rings, level.crossings, mask, steps);
    if (free.length === 0) break;
    waves.push(free);
    for (const id of free) {
      mask &= ~(1 << id);
    }
  }
  return { nextMask: mask, waves };
}

/**
 * Total blocked crossing points across all active ring pairs (heuristic for solver).
 */
function totalBlockedPairs(rings, crossings, activeMask, steps) {
  let blocked = 0;
  for (let c = 0; c < crossings.length; c++) {
    const cr = crossings[c];
    if (!(activeMask & (1 << cr.i)) || !(activeMask & (1 << cr.j))) continue;
    const r1 = rings[cr.i];
    const r2 = rings[cr.j];
    const s1 = steps[cr.i];
    const s2 = steps[cr.j];
    for (let k = 0; k < 2; k++) {
      const pt = cr.pts[k];
      if (!isAngleInGap(r1, s1, pt.ang1) && !isAngleInGap(r2, s2, pt.ang2)) {
        blocked++;
      }
    }
  }
  return blocked;
}

/**
 * Count active rings in bitmask.
 */
function popcount(mask) {
  let c = 0;
  let m = mask;
  while (m) {
    m &= m - 1;
    c++;
  }
  return c;
}

/**
 * Exact Best-First / A* Solver for Hoop Twist.
 * Works from any initial or mid-game state (also powers the live Hint system).
 */
export function solvePuzzle(level, startMask = null, startSteps = null, options = {}) {
  const n = level.rings.length;
  const initMask = startMask === null ? (1 << n) - 1 : startMask;
  const initSteps = startSteps ? startSteps.slice() : level.rings.map((r) => r.startStep);
  const maxStates = options.maxStates || 45000;

  if (initMask === 0) {
    return { solvable: true, moves: [], statesExplored: 0 };
  }

  // Check if already cascading
  const initCasc = cascadeUnlink(level, initMask, initSteps);
  if (initCasc.nextMask === 0) {
    return { solvable: true, moves: [], statesExplored: 1 };
  }

  const encode = (mask, steps) => {
    let key = String(mask) + ':';
    for (let i = 0; i < n; i++) {
      key += (mask & (1 << i)) ? steps[i].toString(12) : '_';
    }
    return key;
  };

  // Min-heap priority queue
  const heap = [];
  const push = (node) => {
    heap.push(node);
    let idx = heap.length - 1;
    while (idx > 0) {
      const p = (idx - 1) >> 1;
      if (heap[p].score <= heap[idx].score) break;
      const tmp = heap[p]; heap[p] = heap[idx]; heap[idx] = tmp;
      idx = p;
    }
  };
  const pop = () => {
    const top = heap[0];
    const last = heap.pop();
    if (heap.length > 0) {
      heap[0] = last;
      let idx = 0;
      const len = heap.length;
      while (true) {
        let best = idx;
        const l = idx * 2 + 1;
        const r = idx * 2 + 2;
        if (l < len && heap[l].score < heap[best].score) best = l;
        if (r < len && heap[r].score < heap[best].score) best = r;
        if (best === idx) break;
        const tmp = heap[idx]; heap[idx] = heap[best]; heap[best] = tmp;
        idx = best;
      }
    }
    return top;
  };

  const visited = new Map();
  const startKey = encode(initCasc.nextMask, initSteps);
  visited.set(startKey, 0);

  const h0 = popcount(initCasc.nextMask) * 3 + totalBlockedPairs(level.rings, level.crossings, initCasc.nextMask, initSteps);
  push({
    mask: initCasc.nextMask,
    steps: initSteps,
    g: 0,
    score: h0,
    parent: null,
    move: null,
  });

  let explored = 0;
  while (heap.length > 0 && explored < maxStates) {
    const cur = pop();
    explored++;

    for (let i = 0; i < n; i++) {
      if (!(cur.mask & (1 << i))) continue;
      if (level.rings[i].pinned) continue;

      for (const delta of [1, -1]) {
        const nextSteps = applyStepMove(level, cur.mask, cur.steps, i, delta);
        if (!nextSteps) continue;
        const casc = cascadeUnlink(level, cur.mask, nextSteps);
        const ng = cur.g + 1;

        if (casc.nextMask === 0) {
          // Reconstruct moves
          const moves = [{ ringId: i, delta }];
          let p = cur;
          while (p && p.move) {
            moves.push(p.move);
            p = p.parent;
          }
          moves.reverse();
          return { solvable: true, moves, statesExplored: explored };
        }

        const key = encode(casc.nextMask, nextSteps);
        const prevG = visited.get(key);
        if (prevG !== undefined && prevG <= ng) continue;
        visited.set(key, ng);

        const rem = popcount(casc.nextMask);
        const blk = totalBlockedPairs(level.rings, level.crossings, casc.nextMask, nextSteps);
        const score = ng * 1.15 + rem * 3.2 + blk * 0.9;
        push({
          mask: casc.nextMask,
          steps: nextSteps,
          g: ng,
          score,
          parent: cur,
          move: { ringId: i, delta },
        });
      }
    }
  }

  return { solvable: false, moves: [], statesExplored: explored };
}

// ---------------------------------------------------------------------------
// Curated Geometric Board Archetypes (normalized around 0,0)
// ---------------------------------------------------------------------------
function makeLayout(type, rng) {
  const jitter = (s = 0.03) => (rng() - 0.5) * s;
  switch (type) {
    case 'duo':
      return [
        { x: -0.34, y: 0, r: 0.44 },
        { x:  0.34, y: 0, r: 0.44 },
      ];
    case 'tri-chain':
      return [
        { x: -0.56, y: 0.06, r: 0.38 },
        { x:  0.00, y: -0.06, r: 0.38 },
        { x:  0.56, y: 0.06, r: 0.38 },
      ];
    case 'triangle':
      return [
        { x:  0.00, y: -0.36, r: 0.40 },
        { x: -0.33, y:  0.22, r: 0.40 },
        { x:  0.33, y:  0.22, r: 0.40 },
      ];
    case 'diamond':
      return [
        { x:  0.00, y: -0.44, r: 0.36 },
        { x: -0.40, y:  0.00, r: 0.36 },
        { x:  0.40, y:  0.00, r: 0.36 },
        { x:  0.00, y:  0.44, r: 0.36 },
      ];
    case 'clover4':
      return [
        { x: -0.28, y: -0.28, r: 0.37 },
        { x:  0.28, y: -0.28, r: 0.37 },
        { x: -0.28, y:  0.28, r: 0.37 },
        { x:  0.28, y:  0.28, r: 0.37 },
      ];
    case 'pentagon': {
      const pts = [];
      for (let k = 0; k < 5; k++) {
        const a = -Math.PI / 2 + (k * TAU) / 5;
        pts.push({ x: Math.cos(a) * 0.46, y: Math.sin(a) * 0.46, r: 0.34 });
      }
      return pts;
    }
    case 'hub4':
      return [
        { x:  0.00, y:  0.00, r: 0.35 },
        { x:  0.00, y: -0.50, r: 0.33 },
        { x: -0.44, y:  0.26, r: 0.33 },
        { x:  0.44, y:  0.26, r: 0.33 },
      ];
    case 'hub5': {
      const pts = [{ x: 0, y: 0, r: 0.34 }];
      for (let k = 0; k < 4; k++) {
        const a = -Math.PI / 4 + (k * TAU) / 4;
        pts.push({ x: Math.cos(a) * 0.48, y: Math.sin(a) * 0.48, r: 0.31 });
      }
      return pts;
    }
    case 'hex': {
      const pts = [];
      for (let k = 0; k < 6; k++) {
        const a = (k * TAU) / 6 + Math.PI / 6;
        pts.push({ x: Math.cos(a) * 0.50 + jitter(0.01), y: Math.sin(a) * 0.50 + jitter(0.01), r: 0.31 });
      }
      return pts;
    }
    default:
      return [
        { x: -0.34, y: 0, r: 0.44 },
        { x:  0.34, y: 0, r: 0.44 },
      ];
  }
}

/**
 * Tier profile for campaign level numbers 1..100+
 */
function getLevelSpec(levelNum) {
  if (levelNum === 1) {
    return { layout: 'duo', bands: 0, pinned: 0, doubleGap: 0, gapDeg: 82, minMoves: 2, maxMoves: 5, title: 'First Twist' };
  }
  if (levelNum === 2) {
    return { layout: 'tri-chain', bands: 0, pinned: 0, doubleGap: 0, gapDeg: 80, minMoves: 3, maxMoves: 8, title: 'Chain Reaction' };
  }
  if (levelNum === 3) {
    return { layout: 'triangle', bands: 0, pinned: 0, doubleGap: 0, gapDeg: 78, minMoves: 4, maxMoves: 10, title: 'Tri-Lock' };
  }
  if (levelNum === 4) {
    // Signature Stretchy-Band Partner Rings introduced early!
    return { layout: 'triangle', bands: 1, bandDir: 1, pinned: 0, doubleGap: 0, gapDeg: 80, minMoves: 3, maxMoves: 10, title: 'Elastic Bond' };
  }
  if (levelNum === 5) {
    return { layout: 'diamond', bands: 1, bandDir: -1, pinned: 0, doubleGap: 0, gapDeg: 78, minMoves: 4, maxMoves: 12, title: 'Counter Twist' };
  }
  if (levelNum <= 8) {
    const layouts = ['diamond', 'clover4', 'hub4'];
    return {
      layout: layouts[(levelNum - 6) % layouts.length],
      bands: 1,
      pinned: 0,
      doubleGap: 0,
      gapDeg: 78,
      minMoves: 4,
      maxMoves: 14,
      title: ['Twin Loop', 'Clover Snap', 'Center Hub'][(levelNum - 6) % 3],
    };
  }
  if (levelNum <= 14) {
    const layouts = ['clover4', 'hub4', 'pentagon', 'diamond'];
    return {
      layout: layouts[(levelNum - 9) % layouts.length],
      bands: levelNum % 2 === 0 ? 1 : 2,
      pinned: levelNum >= 10 ? 1 : 0,
      doubleGap: levelNum >= 13 ? 1 : 0,
      gapDeg: 76,
      minMoves: 5,
      maxMoves: 16,
      title: 'Tangled Knot',
    };
  }
  // Level 15+: full variety (pentagon, hub5, hex, clover4, diamond) with bands, pins, double-gaps
  const layouts = ['pentagon', 'hub5', 'hex', 'clover4', 'diamond', 'hub4'];
  const layout = layouts[(levelNum * 5 + 3) % layouts.length];
  const isLarge = layout === 'pentagon' || layout === 'hub5' || layout === 'hex';
  return {
    layout,
    bands: isLarge ? (levelNum % 3 === 0 ? 2 : 1) : 1,
    pinned: levelNum % 3 === 1 ? 1 : 0,
    doubleGap: isLarge ? 1 : (levelNum % 4 === 0 ? 1 : 0),
    gapDeg: isLarge ? 78 : 74,
    minMoves: 5,
    maxMoves: 20,
    title: 'Master Loop',
  };
}

/**
 * Generate a 100% mathematically verified solvable level for a given level number or daily seed.
 */
export function generateLevel(levelNum, opts = {}) {
  const isDaily = !!opts.dailyKey;
  const baseSeed = isDaily
    ? hashString('hooptwist-daily-' + opts.dailyKey)
    : hashString('hooptwist-campaign-v1-' + levelNum);

  const spec = isDaily
    ? {
        layout: ['diamond', 'clover4', 'hub4', 'pentagon', 'hub5'][baseSeed % 5],
        bands: 1 + (baseSeed % 2),
        pinned: (baseSeed >> 3) % 2,
        doubleGap: (baseSeed >> 5) % 2,
        gapDeg: 78,
        minMoves: 5,
        maxMoves: 18,
        title: 'Daily Twist',
      }
    : getLevelSpec(levelNum);

  // Try deterministic sub-seeds until we find a verified solvable, non-trivial puzzle
  for (let attempt = 0; attempt < 220; attempt++) {
    const rng = createRng(baseSeed + attempt * 7919);
    const rawCircles = makeLayout(spec.layout, rng);
    const n = rawCircles.length;

    // Shuffle palette indices deterministically (Level 1 uses iconic high-contrast Coral + Cyan)
    const palIdx = HOOP_PALETTES.map((_, i) => i);
    if (!isDaily && levelNum === 1) {
      // Coral (#FF4F7B) + Cyan (#19D3FF) pop sharply off each other and the deep indigo pedestal
      palIdx[0] = 0;
      palIdx[1] = 1;
    } else {
      for (let i = palIdx.length - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1));
        [palIdx[i], palIdx[j]] = [palIdx[j], palIdx[i]];
      }
    }

    const gapHalf = ((spec.gapDeg * Math.PI) / 180) / 2;
    const rings = rawCircles.map((c, idx) => {
      const gaps = [0];
      return {
        id: idx,
        x: c.x,
        y: c.y,
        r: c.r,
        gapHalf,
        gaps,
        palette: HOOP_PALETTES[palIdx[idx % palIdx.length]],
        pinned: false,
        startStep: Math.floor(rng() * STEPS),
      };
    });

    // Optional double-gap ring(s)
    if (spec.doubleGap > 0) {
      for (let d = 0; d < Math.min(spec.doubleGap, n); d++) {
        const idx = Math.floor(rng() * n);
        if (rings[idx].gaps.length === 1) {
          rings[idx].gaps.push(Math.PI); // opposite second gap
        }
      }
    }

    // Build linked elastic partner bands (non-overlapping pairs of ring IDs)
    const bands = [];
    const usedInBand = new Set();
    const desiredBands = Math.min(spec.bands, Math.floor(n / 2));
    for (let b = 0; b < desiredBands; b++) {
      const avail = rings.map((_, i) => i).filter((i) => !usedInBand.has(i));
      if (avail.length < 2) break;
      const a = avail.splice(Math.floor(rng() * avail.length), 1)[0];
      const bIdx = avail.splice(Math.floor(rng() * avail.length), 1)[0];
      usedInBand.add(a);
      usedInBand.add(bIdx);
      const dir = spec.bandDir !== undefined ? spec.bandDir : (rng() < 0.55 ? 1 : -1);
      bands.push({ a, b: bIdx, dir });
    }

    // Optional pinned ring (never pinned if in a band, so rules stay crystal clear)
    if (spec.pinned > 0) {
      const pinCandidates = rings.map((_, i) => i).filter((i) => !usedInBand.has(i));
      if (pinCandidates.length > 0) {
        const pId = pinCandidates[Math.floor(rng() * pinCandidates.length)];
        rings[pId].pinned = true;
      }
    }

    const crossings = computeCrossings(rings);
    if (crossings.length === 0) continue;

    // Ensure NO ring starts already free!
    const fullMask = (1 << n) - 1;
    const startSteps = rings.map((r) => r.startStep);
    if (findFreeRings(rings, crossings, fullMask, startSteps).length > 0) {
      continue;
    }

    const level = {
      levelNum,
      isDaily,
      dailyKey: opts.dailyKey || null,
      title: spec.title,
      layout: spec.layout,
      rings,
      bands,
      crossings,
    };

    const sol = solvePuzzle(level, fullMask, startSteps, { maxStates: 16000 });
    if (sol.solvable && sol.moves.length >= spec.minMoves && sol.moves.length <= spec.maxMoves) {
      level.parMoves = sol.moves.length;
      level.solutionSample = sol.moves;
      return level;
    }
  }

  // Fallback guaranteed solvable layout (should never be reached, but keeps total safety)
  const fallbackRings = [
    { id: 0, x: -0.34, y: 0, r: 0.44, gapHalf: 0.72, gaps: [0], palette: HOOP_PALETTES[0], pinned: false, startStep: 6 },
    { id: 1, x:  0.34, y: 0, r: 0.44, gapHalf: 0.72, gaps: [0], palette: HOOP_PALETTES[1], pinned: false, startStep: 0 },
  ];
  const crossings = computeCrossings(fallbackRings);
  const fb = { levelNum, isDaily, dailyKey: opts.dailyKey || null, title: 'Classic Twist', layout: 'duo', rings: fallbackRings, bands: [], crossings };
  const sol = solvePuzzle(fb);
  fb.parMoves = sol.moves.length;
  fb.solutionSample = sol.moves;
  return fb;
}

export function getTodayKey(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}
