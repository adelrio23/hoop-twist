// ---------------------------------------------------------------------------
// Hoop Twist — Commercial 3D Candy-Gloss Canvas Renderer & Tactile Game Engine
// ---------------------------------------------------------------------------

import {
  STEPS,
  STEP_RAD,
  TAU,
  HOOP_PALETTES,
  BAND_COLORS,
  generateLevel,
  applyStepMove,
  cascadeUnlink,
  solvePuzzle,
  getTodayKey,
  normAngle,
  isAngleInGap,
} from './puzzle.js';
import { SFX } from './audio.js';
import { Ads } from './ads.js';
import {
  IAP_CATALOG,
  ECONOMY_COSTS,
  ECONOMY_PAYOUTS,
  HOOP_THEMES,
  Store,
  getEconomyState,
  subscribeEconomy,
  addCoins,
  consumeHint,
  consumeSnapFree,
  isOwned,
  getDisplayPrice,
  getActiveTheme,
  isThemeUnlocked,
  purchaseTheme,
  equipTheme,
  computeLevelWinCoins,
} from './iap.js';

// ---------------- Persistent Campaign & Daily Progress ---------------------
const PROG_KEY = 'hooptwist_progress_v1';

function loadProgress() {
  const defaults = {
    level: 1,
    dailyStreak: 0,
    lastDailyDate: null,
    lastDailyParDate: null,
    clearedLevels: {},
    bestCombos: {},
    tutorialSeen: false,
    firstMoveTipSeen: false,
  };
  try {
    const raw = localStorage.getItem(PROG_KEY);
    if (!raw) return { ...defaults, clearedLevels: {}, bestCombos: {} };
    const parsed = JSON.parse(raw);
    return {
      ...defaults,
      firstMoveTipSeen: !!parsed.tutorialSeen,
      ...parsed,
      clearedLevels: parsed.clearedLevels && typeof parsed.clearedLevels === 'object' ? { ...parsed.clearedLevels } : {},
      bestCombos: parsed.bestCombos && typeof parsed.bestCombos === 'object' ? { ...parsed.bestCombos } : {},
    };
  } catch {
    return { ...defaults, clearedLevels: {}, bestCombos: {} };
  }
}

let progress = loadProgress();
function saveProgress() {
  try { localStorage.setItem(PROG_KEY, JSON.stringify(progress)); } catch {}
}

// ---------------- DOM References -------------------------------------------
const canvas = document.getElementById('game-canvas');
const ctx = canvas.getContext('2d');

const homeScreen = document.getElementById('home-screen');
const gameHud = document.getElementById('game-hud');
const winModal = document.getElementById('win-modal');
const shopModal = document.getElementById('shop-modal');
const helpModal = document.getElementById('help-modal');
const appToast = document.getElementById('app-toast');

const homeCoinCount = document.getElementById('home-coin-count');
const hudCoinCount = document.getElementById('hud-coin-count');
const btnPlayLabel = document.getElementById('btn-play-label');
const homeDailySub = document.getElementById('home-daily-sub');

const hudModeTag = document.getElementById('hud-mode-tag');
const hudLevelTitle = document.getElementById('hud-level-title');
const hudMoves = document.getElementById('hud-moves');
const hudPar = document.getElementById('hud-par');
const hudRingsLeft = document.getElementById('hud-rings-left');
const hudTipBar = document.getElementById('hud-tip-bar');
const hudTipDot = document.getElementById('hud-tip-dot');
const hudTipText = document.getElementById('hud-tip-text');
const comboToast = document.getElementById('combo-toast');
const comboToastVal = document.getElementById('combo-toast-val');

const btnUndo = document.getElementById('btn-undo');
const btnReset = document.getElementById('btn-reset');
const btnHint = document.getElementById('btn-hint');
const btnSnapFree = document.getElementById('btn-snapfree');
const hintBadge = document.getElementById('hint-badge');
const snapBadge = document.getElementById('snap-badge');

const winSubtitle = document.getElementById('win-subtitle');
const winTitle = document.getElementById('win-title');
const winMovesEl = document.getElementById('win-moves');
const winComboEl = document.getElementById('win-combo');
const winCoinsEl = document.getElementById('win-coins');
const btnNextLevel = document.getElementById('btn-next-level');
const btnDoubleCoins = document.getElementById('btn-double-coins');
const btnDoubleLabel = document.getElementById('btn-double-label');

const shopBalCoins = document.getElementById('shop-bal-coins');
const shopBalHints = document.getElementById('shop-bal-hints');
const shopBalSnaps = document.getElementById('shop-bal-snaps');
const shopList = document.getElementById('shop-list');
const shopStatus = document.getElementById('shop-status');
const tabShopPacks = document.getElementById('tab-shop-packs');
const tabShopSkins = document.getElementById('tab-shop-skins');
let activeShopTab = 'packs';

// ---------------- Game Runtime State ---------------------------------------
let viewMode = 'home'; // 'home' | 'play'
let currentLevel = null;
let isDailyMode = false;
let activeMask = 0;
let steps = [];
let visualAngles = []; // smooth interpolated radians per ring
let history = [];
let movesCount = 0;
let comboCount = 0;
let maxCombo = 1;
let lastUnlinkAt = 0;
let hintMove = null;
let coachMove = null;
let winModalTimer = null;
let lastWinCoins = 0;
let doubleClaimed = false;

// Drag interaction state
let dragState = null; // { pointerId, ringId, startPointerAngle, prevPointerAngle, accumRad, movedSteps, bandPartner, bandDir }
let bandStretchEnergy = 0;
let shakeAmount = 0;

// Visual effects
const particles = [];
const flyingRings = [];
const snapBursts = [];
const ambientMotes = Array.from({ length: 28 }, (_, i) => ({
  x: (i * 0.371) % 1,
  y: (i * 0.618) % 1,
  r: 1.5 + (i % 4) * 1.4,
  speed: 0.008 + (i % 5) * 0.004,
  phase: i * 1.3,
  hue: i % 3 === 0 ? '#6CEBFF' : i % 3 === 1 ? '#FFB84D' : '#C38BFF',
}));

// Canvas layout metrics
let W = 440;
let H = 956;
let DPR = 2;
let boardCX = 220;
let boardCY = 478;
let boardScale = 200;

function resize() {
  DPR = Math.min(window.devicePixelRatio || 1, 3);
  W = window.innerWidth;
  H = window.innerHeight;
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

  boardCX = W * 0.5;
  if (viewMode === 'home') {
    boardCY = H * 0.52;
    boardScale = Math.min(W * 0.39, H * 0.22, 235);
  } else {
    // Center nicely between top HUD and bottom dock
    const topSpace = Math.max(135, H * 0.16);
    const botSpace = Math.max(125, H * 0.15);
    const availH = H - topSpace - botSpace;
    boardCY = topSpace + availH * 0.5;
    boardScale = Math.min(W * 0.43, availH * 0.43, 300);
  }
}

window.addEventListener('resize', resize);

// ---------------- Toast Helper ---------------------------------------------
let toastTimer = null;
function showToast(msg, duration = 2200) {
  appToast.textContent = msg;
  appToast.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => appToast.classList.add('hidden'), duration);
}

let comboTimer = null;
function showComboBadge(c) {
  if (c < 2) return;
  comboToastVal.textContent = c >= 4 ? `x${c} SUPER COMBO!` : `x${c} COMBO!`;
  comboToast.classList.remove('hidden');
  comboToast.style.animation = 'none';
  void comboToast.offsetWidth;
  comboToast.style.animation = '';
  clearTimeout(comboTimer);
  comboTimer = setTimeout(() => comboToast.classList.add('hidden'), 1400);
}

function getRingPalette(ring, idx = 0) {
  const theme = getActiveTheme();
  const baseIdx = HOOP_PALETTES.indexOf(ring.palette);
  const palIdx = baseIdx >= 0 ? baseIdx : idx;
  return theme.palettes[palIdx % theme.palettes.length];
}

// ---------------- Economy & UI Sync ----------------------------------------
function updateEconomyUI(eco = getEconomyState()) {
  homeCoinCount.textContent = String(eco.coins);
  hudCoinCount.textContent = String(eco.coins);
  shopBalCoins.textContent = String(eco.coins);
  shopBalHints.textContent = String(eco.hints);
  shopBalSnaps.textContent = String(eco.snapFree);

  if (eco.hints > 0) {
    hintBadge.textContent = String(eco.hints);
    hintBadge.classList.remove('badge-ad');
    btnHint.setAttribute('aria-label', 'Hint');
  } else if (eco.coins >= ECONOMY_COSTS.hintCoins) {
    hintBadge.textContent = String(ECONOMY_COSTS.hintCoins);
    hintBadge.classList.remove('badge-ad');
    btnHint.setAttribute('aria-label', `Hint (${ECONOMY_COSTS.hintCoins} Coins)`);
  } else {
    hintBadge.textContent = 'AD';
    hintBadge.classList.add('badge-ad');
    btnHint.setAttribute('aria-label', 'Free Hint (Watch Ad)');
  }
  snapBadge.textContent = eco.snapFree > 0 ? String(eco.snapFree) : String(ECONOMY_COSTS.snapFreeCoins);

  Ads.setAdsRemoved(eco.adsRemoved);
  renderShopItems();
}

subscribeEconomy(updateEconomyUI);

function updateSoundIcons() {
  const m = SFX.isMuted();
  document.querySelectorAll('.svg-sound-on').forEach((el) => el.classList.toggle('hidden', m));
  document.querySelectorAll('.svg-sound-off').forEach((el) => el.classList.toggle('hidden', !m));
}

function canResumeCampaign() {
  return !!(currentLevel && !isDailyMode && activeMask !== 0 && movesCount > 0 && currentLevel.levelNum === progress.level);
}

function updateHomeUI() {
  btnPlayLabel.textContent = canResumeCampaign()
    ? `RESUME LEVEL ${progress.level}`
    : `PLAY LEVEL ${progress.level}`;
  const today = getTodayKey();
  const doneToday = progress.lastDailyDate === today;
  homeDailySub.textContent = doneToday
    ? `Cleared! Streak: ${progress.dailyStreak}`
    : `Streak: ${progress.dailyStreak}`;
}

function updateHudUI() {
  if (!currentLevel) return;
  hudModeTag.classList.toggle('hidden', !isDailyMode);
  hudLevelTitle.textContent = isDailyMode
    ? `DAILY ${currentLevel.dailyKey.slice(5)}`
    : `LEVEL ${currentLevel.levelNum}`;
  hudMoves.textContent = `Moves: ${movesCount}`;
  hudPar.textContent = `Par: ${currentLevel.parMoves}`;

  let left = 0;
  for (let i = 0; i < currentLevel.rings.length; i++) {
    if (activeMask & (1 << i)) left++;
  }
  hudRingsLeft.textContent = left === 1 ? '1 Hoop' : `${left} Hoops`;
  btnUndo.disabled = history.length === 0;

  // §9 Once-Ever Floating Move-1 Cue (never in flex flow, zero board shift, dismissed on Move 1 forever)
  const showFirstTip = !!(
    coachMove &&
    !progress.firstMoveTipSeen &&
    !isDailyMode &&
    currentLevel.levelNum === 1 &&
    movesCount === 0
  );
  hudTipBar.classList.toggle('hidden', !showFirstTip);
  hudTipBar.classList.toggle('coach-pulse', showFirstTip);
  if (showFirstTip) {
    hudTipDot.style.background = '#F7E2A0';
    hudTipDot.style.boxShadow = '0 0 10px #F7E2A0';
    hudTipText.textContent = 'Twist glowing hoop to unlink';
  }
}

// ---------------- Level Loading & State Transitions ------------------------
function cancelDrag() {
  if (dragState) {
    try { canvas.releasePointerCapture(dragState.pointerId); } catch {}
    dragState = null;
  }
}

function refreshCoachMove() {
  coachMove = null;
  if (!currentLevel || isDailyMode || currentLevel.levelNum !== 1 || progress.firstMoveTipSeen) return;
  if (activeMask === 0 || movesCount > 0) return;
  const sol = solvePuzzle(currentLevel, activeMask, steps, { maxStates: 6000 });
  if (sol.solvable && sol.moves.length > 0) {
    coachMove = sol.moves[0];
  }
}

function showHome() {
  clearTimeout(winModalTimer);
  winModalTimer = null;
  clearTimeout(comboTimer);
  comboToast.classList.add('hidden');
  cancelDrag();
  viewMode = 'home';
  closeHintShortfall(false);
  winModal.classList.add('hidden');
  shopModal.classList.add('hidden');
  helpModal.classList.add('hidden');
  homeScreen.classList.add('active');
  gameHud.classList.remove('active');
  updateHomeUI();
  resize();
}

function resumeLevel() {
  if (!currentLevel) return startLevel(progress.level, null);
  clearTimeout(winModalTimer);
  winModalTimer = null;
  cancelDrag();
  viewMode = 'play';
  winModal.classList.add('hidden');
  shopModal.classList.add('hidden');
  helpModal.classList.add('hidden');
  homeScreen.classList.remove('active');
  gameHud.classList.add('active');
  visualAngles = steps.map((s) => s * STEP_RAD);
  resize();
  updateHudUI();
}

function startLevel(levelNum, dailyKey = null) {
  clearTimeout(winModalTimer);
  winModalTimer = null;
  clearTimeout(comboTimer);
  comboToast.classList.add('hidden');
  cancelDrag();
  viewMode = 'play';
  isDailyMode = !!dailyKey;
  currentLevel = generateLevel(levelNum, dailyKey ? { dailyKey } : {});
  const n = currentLevel.rings.length;
  activeMask = (1 << n) - 1;
  steps = currentLevel.rings.map((r) => r.startStep);
  visualAngles = steps.map((s) => s * STEP_RAD);
  history = [];
  movesCount = 0;
  comboCount = 0;
  maxCombo = 1;
  lastUnlinkAt = 0;
  hintMove = null;
  hintShortfallDeclinedThisRun = false;
  closeHintShortfall(false);
  flyingRings.length = 0;
  snapBursts.length = 0;

  refreshCoachMove();

  winModal.classList.add('hidden');
  shopModal.classList.add('hidden');
  helpModal.classList.add('hidden');
  homeScreen.classList.remove('active');
  gameHud.classList.add('active');
  resize();
  updateHudUI();
}

// ---------------- Particle & Unlink Effects --------------------------------
function spawnRingParticles(rx, ry, radius, palette, count = 26) {
  for (let i = 0; i < count; i++) {
    const a = (i / count) * TAU + Math.random() * 0.25;
    const spd = 75 + Math.random() * 190;
    particles.push({
      x: rx + Math.cos(a) * radius,
      y: ry + Math.sin(a) * radius,
      vx: Math.cos(a) * spd,
      vy: Math.sin(a) * spd - 35,
      size: 3.5 + Math.random() * 5.5,
      color: i % 3 === 0 ? '#FFFFFF' : i % 2 === 0 ? palette.hi : palette.base,
      life: 0.55 + Math.random() * 0.45,
      maxLife: 1.0,
    });
  }
}

function spawnBandSnap(ax, ay, bx, by, dir) {
  const col = dir === 1 ? BAND_COLORS.sync.core : BAND_COLORS.counter.core;
  for (let i = 0; i <= 14; i++) {
    const t = i / 14;
    const px = ax + (bx - ax) * t;
    const py = ay + (by - ay) * t;
    const a = Math.random() * TAU;
    const spd = 50 + Math.random() * 130;
    particles.push({
      x: px,
      y: py,
      vx: Math.cos(a) * spd,
      vy: Math.sin(a) * spd,
      size: 3 + Math.random() * 4,
      color: i % 2 === 0 ? '#FFFFFF' : col,
      life: 0.45 + Math.random() * 0.3,
      maxLife: 0.75,
    });
  }
  snapBursts.push({ ax, ay, bx, by, color: col, life: 0.38, maxLife: 0.38 });
  SFX.bandSnap();
}

function triggerUnlinkWaves(prevMask, waves) {
  if (waves.length === 0) return;
  const now = performance.now();
  if (now - lastUnlinkAt > 2600) comboCount = 0;

  let delay = 0;
  for (const wave of waves) {
    for (const id of wave) {
      comboCount++;
      if (comboCount > maxCombo) maxCombo = comboCount;
      lastUnlinkAt = now;

      const ring = currentLevel.rings[id];
      const rx = boardCX + ring.x * boardScale;
      const ry = boardCY + ring.y * boardScale;
      const rr = ring.r * boardScale;

      // Check if any active band snapped due to this ring freeing
      for (const b of currentLevel.bands) {
        const other = b.a === id ? b.b : b.b === id ? b.a : -1;
        if (other !== -1 && (prevMask & (1 << other))) {
          const r2 = currentLevel.rings[other];
          spawnBandSnap(rx, ry, boardCX + r2.x * boardScale, boardCY + r2.y * boardScale, b.dir);
        }
      }

      // Launch flying ring animation
      const outAngle = Math.atan2(ring.y, ring.x) || (-Math.PI / 2);
      flyingRings.push({
        ring,
        angle: visualAngles[id],
        x: rx,
        y: ry,
        vx: Math.cos(outAngle) * 320,
        vy: Math.sin(outAngle) * 320 - 160,
        scale: 1,
        alpha: 1,
        spin: (Math.random() < 0.5 ? 1 : -1) * 3.8,
        delay,
      });

      spawnRingParticles(rx, ry, rr, ring.palette, 28);
      SFX.unlink(comboCount);
      shakeAmount = Math.min(11, 4.5 + comboCount * 1.6);
      delay += 0.04;
    }
  }

  if (comboCount >= 2) {
    showComboBadge(comboCount);
  }
}

function handleWin() {
  SFX.win();
  doubleClaimed = false;

  // Spawn celebratory confetti across canvas
  for (let i = 0; i < 65; i++) {
    const pal = HOOP_PALETTES[i % HOOP_PALETTES.length];
    particles.push({
      x: boardCX + (Math.random() - 0.5) * W * 0.65,
      y: boardCY - 80 + (Math.random() - 0.5) * 120,
      vx: (Math.random() - 0.5) * 260,
      vy: -140 - Math.random() * 220,
      size: 4 + Math.random() * 6,
      color: pal.base,
      life: 1.1 + Math.random() * 0.7,
      maxLife: 1.8,
    });
  }

  const today = getTodayKey();
  const beatPar = movesCount <= currentLevel.parMoves + 1;
  const payout = computeLevelWinCoins({
    isDailyMode,
    levelNum: currentLevel.levelNum,
    todayKey: today,
    beatPar,
    maxCombo,
    progress,
  });
  lastWinCoins = payout.coins;
  if (lastWinCoins > 0) addCoins(lastWinCoins);

  if (isDailyMode) {
    if (progress.lastDailyDate !== today) {
      progress.dailyStreak++;
      progress.lastDailyDate = today;
    }
    if (payout.parEarnedNow) {
      progress.lastDailyParDate = today;
    }
    saveProgress();
    winSubtitle.textContent = payout.isReplay
      ? `DAILY ${currentLevel.dailyKey} · REPLAY CLEAR`
      : `DAILY PUZZLE ${currentLevel.dailyKey}`;
    winTitle.textContent = payout.isReplay ? 'REPLAY CLEARED!' : 'DAILY CLEARED!';
    btnNextLevel.textContent = 'PLAY CAMPAIGN';
  } else {
    if (!progress.clearedLevels) progress.clearedLevels = {};
    progress.clearedLevels[currentLevel.levelNum] = { parEarned: payout.parEarnedNow };
    if (currentLevel.levelNum === 1 && !progress.tutorialSeen) {
      progress.tutorialSeen = true;
    }
    if (currentLevel.levelNum >= progress.level) {
      progress.level = currentLevel.levelNum + 1;
    }
    saveProgress();
    winSubtitle.textContent = payout.isReplay
      ? `LEVEL ${currentLevel.levelNum} · REPLAY CLEAR`
      : `LEVEL ${currentLevel.levelNum} CLEARED`;
    winTitle.textContent = payout.isReplay
      ? 'REPLAY CLEARED!'
      : (maxCombo >= 3 ? 'MASTER TWIST!' : 'UNTANGLED!');
    btnNextLevel.textContent = `NEXT LEVEL (${currentLevel.levelNum + 1})`;
  }

  winMovesEl.textContent = String(movesCount);
  winComboEl.textContent = `x${maxCombo}`;
  winCoinsEl.textContent = `+${lastWinCoins}`;
  if (lastWinCoins > 0) {
    btnDoubleLabel.textContent = `WATCH AD TO DOUBLE (+${lastWinCoins} COINS)`;
    btnDoubleCoins.dataset.bonusCoins = String(lastWinCoins);
    btnDoubleCoins.classList.remove('hidden');
  } else {
    btnDoubleLabel.textContent = 'WATCH AD TO DOUBLE';
    btnDoubleCoins.dataset.bonusCoins = '0';
    btnDoubleCoins.classList.add('hidden');
  }

  clearTimeout(winModalTimer);
  winModalTimer = setTimeout(() => {
    if (viewMode === 'play' && activeMask === 0) {
      winModal.classList.remove('hidden');
    }
  }, 460);
}

// ---------------- Core Move Execution --------------------------------------
function commitStep(ringId, delta, recordUndo = true) {
  if (!currentLevel || activeMask === 0) return false;
  const ring = currentLevel.rings[ringId];
  if (!ring || !(activeMask & (1 << ringId))) return false;
  if (ring.pinned) {
    SFX.locked();
    shakeAmount = 4;
    showToast('Pinned hoop cannot rotate directly', 1400);
    return false;
  }

  const prevMask = activeMask;
  const prevSteps = steps.slice();
  const nextSteps = applyStepMove(currentLevel, activeMask, steps, ringId, delta);
  if (!nextSteps) return false;

  if (recordUndo) {
    history.push({ mask: prevMask, steps: prevSteps, moves: movesCount });
    if (history.length > 40) history.shift();
  }

  steps = nextSteps;
  movesCount++;
  hintMove = null;
  if (!progress.firstMoveTipSeen) {
    progress.firstMoveTipSeen = true;
    progress.tutorialSeen = true;
    saveProgress();
  }

  // Check if ring has an active band partner for SFX/stretch energy
  const hasActiveBand = currentLevel.bands.some(
    (b) => (b.a === ringId && (activeMask & (1 << b.b))) || (b.b === ringId && (activeMask & (1 << b.a)))
  );
  if (hasActiveBand) bandStretchEnergy = 1.0;
  SFX.click(steps[ringId], hasActiveBand);

  const casc = cascadeUnlink(currentLevel, activeMask, steps);
  activeMask = casc.nextMask;
  if (casc.waves.length > 0) {
    triggerUnlinkWaves(prevMask, casc.waves);
  }

  refreshCoachMove();
  updateHudUI();
  if (activeMask === 0) {
    coachMove = null;
    handleWin();
  }
  return true;
}

// ---------------- Pointer / Touch Controls ---------------------------------
function hitTestRing(px, py) {
  if (!currentLevel || viewMode !== 'play') return -1;
  let bestId = -1;
  let bestDist = Infinity;
  const hitBand = Math.max(26, boardScale * 0.14);

  for (let i = currentLevel.rings.length - 1; i >= 0; i--) {
    if (!(activeMask & (1 << i))) continue;
    const r = currentLevel.rings[i];
    const cx = boardCX + r.x * boardScale;
    const cy = boardCY + r.y * boardScale;
    const rad = r.r * boardScale;
    const d = Math.hypot(px - cx, py - cy);
    const rimDist = Math.abs(d - rad);
    if (rimDist <= hitBand && rimDist < bestDist) {
      bestDist = rimDist;
      bestId = i;
    }
  }
  return bestId;
}

canvas.addEventListener('pointerdown', (e) => {
  if (viewMode !== 'play' || !winModal.classList.contains('hidden') || !shopModal.classList.contains('hidden') || !helpModal.classList.contains('hidden') || isHintShortfallOpen()) return;
  const rect = canvas.getBoundingClientRect();
  const px = e.clientX - rect.left;
  const py = e.clientY - rect.top;
  const id = hitTestRing(px, py);
  if (id === -1) return;

  const ring = currentLevel.rings[id];
  if (ring.pinned) {
    SFX.locked();
    shakeAmount = 4;
    showToast('Pinned hoop is locked — untangle neighbors to free it', 1600);
    return;
  }

  const cx = boardCX + ring.x * boardScale;
  const cy = boardCY + ring.y * boardScale;
  const ang = Math.atan2(py - cy, px - cx);

  let partner = -1;
  let dir = 1;
  for (const b of currentLevel.bands) {
    if (b.a === id && (activeMask & (1 << b.b))) { partner = b.b; dir = b.dir; break; }
    if (b.b === id && (activeMask & (1 << b.a))) { partner = b.a; dir = b.dir; break; }
  }

  canvas.setPointerCapture(e.pointerId);
  dragState = {
    pointerId: e.pointerId,
    ringId: id,
    prevAngle: ang,
    accumRad: 0,
    movedSteps: 0,
    partner,
    dir,
  };
});

canvas.addEventListener('pointermove', (e) => {
  if (!dragState || e.pointerId !== dragState.pointerId) return;
  if (!(activeMask & (1 << dragState.ringId))) {
    dragState = null;
    return;
  }
  const rect = canvas.getBoundingClientRect();
  const px = e.clientX - rect.left;
  const py = e.clientY - rect.top;
  const ring = currentLevel.rings[dragState.ringId];
  const cx = boardCX + ring.x * boardScale;
  const cy = boardCY + ring.y * boardScale;
  const ang = Math.atan2(py - cy, px - cx);

  let dAng = ang - dragState.prevAngle;
  while (dAng > Math.PI) dAng -= TAU;
  while (dAng < -Math.PI) dAng += TAU;
  dragState.prevAngle = ang;
  dragState.accumRad += dAng;

  // Live continuous visual twist while dragging
  visualAngles[dragState.ringId] += dAng;
  if (dragState.partner !== -1 && (activeMask & (1 << dragState.partner))) {
    visualAngles[dragState.partner] += dAng * dragState.dir;
    bandStretchEnergy = Math.min(1.3, bandStretchEnergy + Math.abs(dAng) * 1.4);
  }

  // Trigger discrete 30-deg detent steps when threshold crossed
  while (dragState.accumRad >= STEP_RAD * 0.85) {
    dragState.accumRad -= STEP_RAD;
    dragState.movedSteps++;
    commitStep(dragState.ringId, 1, true);
    if (!(activeMask & (1 << dragState.ringId))) { dragState = null; return; }
  }
  while (dragState.accumRad <= -STEP_RAD * 0.85) {
    dragState.accumRad += STEP_RAD;
    dragState.movedSteps++;
    commitStep(dragState.ringId, -1, true);
    if (!(activeMask & (1 << dragState.ringId))) { dragState = null; return; }
  }
});

function endDrag(e) {
  if (!dragState || e.pointerId !== dragState.pointerId) return;
  const ds = dragState;
  dragState = null;
  // Quick tap rotates +1 step clockwise
  if (ds.movedSteps === 0 && Math.abs(ds.accumRad) < STEP_RAD * 0.45) {
    commitStep(ds.ringId, 1, true);
  }
}
canvas.addEventListener('pointerup', endDrag);
canvas.addEventListener('pointercancel', endDrag);
window.addEventListener('blur', cancelDrag);
document.addEventListener('visibilitychange', () => { if (document.hidden) cancelDrag(); });

// ---------------- Shop UI & StoreKit 2 Wiring ------------------------------
function showShopStatus(msg) {
  shopStatus.textContent = msg;
  shopStatus.classList.remove('hidden');
}

function setShopTab(tab) {
  activeShopTab = tab === 'skins' ? 'skins' : 'packs';
  if (tabShopPacks && tabShopSkins) {
    const isPacks = activeShopTab === 'packs';
    tabShopPacks.classList.toggle('active', isPacks);
    tabShopPacks.setAttribute('aria-selected', String(isPacks));
    tabShopSkins.classList.toggle('active', !isPacks);
    tabShopSkins.setAttribute('aria-selected', String(!isPacks));
  }
  renderShopItems();
}

function buildThemeSwatchSvg(theme) {
  const [c1, c2, c3] = theme.swatches;
  return (
    '<svg viewBox="0 0 96 46" aria-hidden="true">' +
      '<circle cx="28" cy="24" r="14" fill="none" stroke="' + c1 + '" stroke-width="5" stroke-dasharray="68 20" stroke-linecap="round"/>' +
      '<circle cx="48" cy="22" r="14" fill="none" stroke="' + c2 + '" stroke-width="5" stroke-dasharray="68 20" stroke-linecap="round"/>' +
      '<circle cx="68" cy="24" r="14" fill="none" stroke="' + c3 + '" stroke-width="5" stroke-dasharray="68 20" stroke-linecap="round"/>' +
    '</svg>'
  );
}

function renderShopItems() {
  if (!shopList) return;
  shopList.innerHTML = '';
  const eco = getEconomyState();

  if (activeShopTab === 'skins') {
    const grid = document.createElement('div');
    grid.className = 'atelier-grid';

    for (const theme of HOOP_THEMES) {
      const unlocked = isThemeUnlocked(theme.id);
      const equipped = eco.equippedTheme === theme.id;
      const card = document.createElement('div');
      card.className = 'atelier-card' + (equipped ? ' active-skin' : '');
      card.dataset.themeId = theme.id;

      let btnClass = 'shop-buy-btn full';
      let btnLabel = '';
      let disabled = false;

      if (equipped) {
        btnClass += ' equipped';
        btnLabel = 'EQUIPPED';
        disabled = true;
      } else if (unlocked) {
        btnClass += ' equip-btn';
        btnLabel = 'EQUIP';
      } else if (theme.exclusive) {
        btnClass += ' locked-btn';
        btnLabel = 'STARTER PACK';
      } else {
        btnLabel = theme.price.toLocaleString() + ' COINS';
      }

      card.innerHTML =
        '<div class="atelier-swatch-box" style="background: radial-gradient(circle at 35% 30%, ' + theme.backdrop.center + ', ' + theme.backdrop.edge + ')">' +
          buildThemeSwatchSvg(theme) +
        '</div>' +
        '<div>' +
          '<div class="atelier-name">' + theme.name + '</div>' +
          '<div class="atelier-sub">' + theme.subtitle + '</div>' +
        '</div>' +
        '<button class="' + btnClass + '" data-theme-action="' + theme.id + '"' + (disabled ? ' disabled' : '') + '>' + btnLabel + '</button>';

      const btn = card.querySelector('button');
      if (!disabled) {
        btn.addEventListener('click', () => {
          SFX.tap();
          if (unlocked) {
            equipTheme(theme.id);
            showShopStatus('Equipped ' + theme.name + '!');
            renderShopItems();
            return;
          }
          if (theme.exclusive) {
            showShopStatus('Unlock Aurora Prism with Starter Pack!');
            setShopTab('packs');
            return;
          }
          const res = purchaseTheme(theme.id);
          if (res.ok) {
            SFX.coin();
            showShopStatus('Unlocked & equipped ' + theme.name + '!');
          } else if (res.reason === 'insufficient_coins') {
            showShopStatus('Need ' + theme.price.toLocaleString() + ' coins for ' + theme.name + '.');
          }
          renderShopItems();
        });
      }
      grid.appendChild(card);
    }

    shopList.appendChild(grid);
    return;
  }

  // TAB 1: COINS & PACKS (Velvet & Brass Vault)
  const starter = IAP_CATALOG.find((p) => p.id.endsWith('.starter_pack'));
  if (starter) {
    const owned = isOwned(starter.id);
    const price = getDisplayPrice(starter.id);
    const hero = document.createElement('div');
    hero.className = 'vault-hero-card';
    hero.innerHTML =
      '<span class="vault-crest-tag">' + starter.badge + '</span>' +
      '<div>' +
        '<div class="vault-hero-name">' + starter.name + '</div>' +
        '<div class="vault-hero-sub">' + starter.subtitle + '</div>' +
      '</div>' +
      '<button class="shop-buy-btn ' + (owned ? 'owned' : '') + '" data-product-id="' + starter.id + '" ' + (owned ? 'disabled' : '') + '>' +
        (owned ? 'OWNED' : price) +
      '</button>';
    const btn = hero.querySelector('button');
    if (!owned) {
      btn.addEventListener('click', () => handleIapPurchase(starter, btn));
    }
    shopList.appendChild(hero);
  }

  // Opt-in Rewarded Ad Strip (+35 Free Coins)
  const rewCard = document.createElement('div');
  rewCard.className = 'reward-strip';
  rewCard.innerHTML =
    '<div>' +
      '<div class="reward-strip-title">+' + ECONOMY_PAYOUTS.shopRewardedCoins + ' Free Gold Coins</div>' +
      '<div class="reward-strip-sub">Watch 1 short opt-in reward video</div>' +
    '</div>' +
    '<button class="shop-buy-btn free-btn" data-action="reward-coins">WATCH</button>';
  rewCard.querySelector('button').addEventListener('click', async () => {
    SFX.tap();
    const ok = await Ads.showRewarded('shop-coins');
    if (ok) {
      addCoins(ECONOMY_PAYOUTS.shopRewardedCoins);
      SFX.coin();
      showShopStatus('Earned +' + ECONOMY_PAYOUTS.shopRewardedCoins + ' Gold Coins!');
    }
  });
  shopList.appendChild(rewCard);

  // 2-Column Brass-Framed Grid for remaining IAPs (Remove Ads + 3 Coin Packs)
  const grid = document.createElement('div');
  grid.className = 'vault-grid';
  for (const item of IAP_CATALOG) {
    if (item.id.endsWith('.starter_pack')) continue;
    const owned = item.type === 'non_consumable' && isOwned(item.id);
    const price = getDisplayPrice(item.id);
    const tile = document.createElement('div');
    tile.className = 'vault-tile';
    tile.innerHTML =
      (item.badge ? '<span class="vault-tile-badge">' + item.badge + '</span>' : '') +
      '<div>' +
        '<div class="vault-tile-name">' + item.name + '</div>' +
        '<div class="vault-tile-sub">' + item.subtitle + '</div>' +
      '</div>' +
      '<button class="shop-buy-btn full ' + (owned ? 'owned' : '') + '" data-product-id="' + item.id + '" ' + (owned ? 'disabled' : '') + '>' +
        (owned ? 'OWNED' : price) +
      '</button>';
    const btn = tile.querySelector('button');
    if (!owned) {
      btn.addEventListener('click', () => handleIapPurchase(item, btn));
    }
    grid.appendChild(tile);
  }
  shopList.appendChild(grid);
}

async function handleIapPurchase(item, btn) {
  SFX.tap();
  btn.disabled = true;
  btn.textContent = '...';
  const res = await Store.purchase(item.id);
  if (res.status === 'purchased') {
    SFX.coin();
    showShopStatus('Purchased ' + item.name + '!');
  } else if (res.status === 'already_owned') {
    showShopStatus(item.name + ' is already owned.');
  } else if (res.status === 'cancelled') {
    showShopStatus('Purchase cancelled.');
  } else {
    showShopStatus(res.message || 'Could not complete purchase.');
  }
  renderShopItems();
}

function openShop() {
  SFX.tap();
  cancelDrag();
  shopStatus.classList.add('hidden');
  renderShopItems();
  shopModal.classList.remove('hidden');
}

function closeShop() {
  SFX.tap();
  shopModal.classList.add('hidden');
  // Guard terminal state (Dec 19 Lesson): never strand player on cleared board with no UI
  if (viewMode === 'play' && activeMask === 0 && winModal.classList.contains('hidden')) {
    winModal.classList.remove('hidden');
  }
}

function openHelp() {
  SFX.tap();
  cancelDrag();
  helpModal.classList.remove('hidden');
}

function closeHelp() {
  SFX.tap();
  helpModal.classList.add('hidden');
  if (viewMode === 'play' && activeMask === 0 && winModal.classList.contains('hidden')) {
    winModal.classList.remove('hidden');
  }
}


// ---------------- §15 Zero Mid-Run Upsell: player-controlled Hint shortfall sheet ----
const hintShortfallModal = document.getElementById('hint-shortfall-modal');
const hintShortfallBalance = document.getElementById('hint-shortfall-balance');
const hintShortfallMsg = document.getElementById('hint-shortfall-msg');
const btnHintWatchAd = document.getElementById('btn-hint-watch-ad');
const btnHintBuyCoins = document.getElementById('btn-hint-buy-coins');
const btnHintShortfallClose = document.getElementById('btn-hint-shortfall-close');
let hintShortfallDeclinedThisRun = false;
let hintShortfallAdBusy = false;

function isHintShortfallOpen() {
  return !!hintShortfallModal && !hintShortfallModal.classList.contains('hidden');
}

function softNo(btn) {
  SFX.locked();
  btn.classList.remove('badge-wiggle');
  void btn.offsetWidth;
  btn.classList.add('badge-wiggle');
  setTimeout(() => btn.classList.remove('badge-wiggle'), 520);
}

function openHintShortfall() {
  if (hintShortfallAdBusy) return;
  SFX.tap();
  cancelDrag();
  const eco = getEconomyState();
  hintShortfallBalance.textContent = 'Need ' + ECONOMY_COSTS.hintCoins + ' coins (you have ' + eco.coins + ')';
  btnHintBuyCoins.textContent = 'BUY HINT · ' + ECONOMY_COSTS.hintCoins + ' COINS';
  btnHintBuyCoins.disabled = eco.coins < ECONOMY_COSTS.hintCoins;
  hintShortfallMsg.classList.add('hidden');
  hintShortfallMsg.textContent = '';
  btnHintWatchAd.disabled = false;
  clearTimeout(toastTimer);
  appToast.classList.add('hidden');
  hintShortfallModal.classList.remove('hidden');
}

function closeHintShortfall(declined = true) {
  if (!hintShortfallModal) return;
  if (declined && isHintShortfallOpen()) hintShortfallDeclinedThisRun = true;
  hintShortfallModal.classList.add('hidden');
}

function revealHint(prefix) {
  const sol = solvePuzzle(currentLevel, activeMask, steps, { maxStates: 25000 });
  if (sol.solvable && sol.moves.length > 0) {
    hintMove = sol.moves[0];
    SFX.hint();
    showToast(prefix + 'Twist hoop ' + (sol.moves[0].delta > 0 ? 'clockwise' : 'counter-clockwise'), 2200);
  }
}

btnHintWatchAd.addEventListener('click', async () => {
  if (hintShortfallAdBusy || !currentLevel) return;
  hintShortfallAdBusy = true;
  btnHintWatchAd.disabled = true;
  SFX.tap();
  // Hide the sheet while the ad presents so it never covers the ad; restored below if the ad fails.
  hintShortfallModal.classList.add('hidden');
  let rewarded = false;
  try {
    rewarded = window.__HOOP_QA_REWARDED_FAIL__ ? false : await Ads.showRewarded('free-hint');
  } catch {
    rewarded = false;
  }
  hintShortfallAdBusy = false;
  btnHintWatchAd.disabled = false;
  if (!rewarded) {
    // Ad failed/unavailable: stay on the sheet with a clean inline note. NEVER jump to the Shop.
    hintShortfallModal.classList.remove('hidden');
    hintShortfallMsg.textContent = 'Ad not ready right now';
    hintShortfallMsg.classList.remove('hidden');
    return;
  }
  closeHintShortfall(false);
  revealHint('Free Hint! ');
});

btnHintBuyCoins.addEventListener('click', () => {
  const spent = consumeHint();
  if (!spent.ok) {
    btnHintBuyCoins.disabled = true;
    hintShortfallBalance.textContent = 'Need ' + ECONOMY_COSTS.hintCoins + ' coins (you have ' + getEconomyState().coins + ')';
    return;
  }
  closeHintShortfall(false);
  revealHint('');
});

btnHintShortfallClose.addEventListener('click', () => {
  SFX.tap();
  closeHintShortfall(true);
});

hintShortfallModal.addEventListener('click', (e) => {
  if (e.target === hintShortfallModal) closeHintShortfall(true);
});

// ---------------- Button Wiring --------------------------------------------
document.getElementById('btn-play').addEventListener('click', () => {
  SFX.tap();
  if (canResumeCampaign()) {
    resumeLevel();
  } else {
    startLevel(progress.level, null);
  }
});

document.getElementById('home-help-btn').addEventListener('click', openHelp);
document.getElementById('btn-home-rules')?.addEventListener('click', openHelp);
tabShopPacks?.addEventListener('click', () => { SFX.tap(); setShopTab('packs'); });
tabShopSkins?.addEventListener('click', () => { SFX.tap(); setShopTab('skins'); });
document.getElementById('hud-help-btn').addEventListener('click', openHelp);
document.getElementById('btn-help-close').addEventListener('click', closeHelp);
document.getElementById('btn-help-close-x').addEventListener('click', closeHelp);

document.getElementById('btn-daily').addEventListener('click', () => {
  SFX.tap();
  startLevel(1, getTodayKey());
});

document.getElementById('btn-home-shop').addEventListener('click', openShop);
document.getElementById('home-coins-btn').addEventListener('click', openShop);
document.getElementById('hud-coins-btn').addEventListener('click', openShop);
document.getElementById('btn-hud-shop').addEventListener('click', openShop);
document.getElementById('btn-shop-close').addEventListener('click', closeShop);

document.getElementById('btn-restore-purchases').addEventListener('click', async () => {
  SFX.tap();
  const res = await Store.restorePurchases();
  if (res.status === 'restored') {
    const count = res.productIds ? res.productIds.length : 0;
    showShopStatus(count > 0 ? `Restored ${count} entitlement(s)!` : 'Purchases checked — nothing new to restore.');
    SFX.coin();
  } else {
    showShopStatus(res.message || 'Restore failed. Try again.');
  }
  renderShopItems();
});

document.getElementById('btn-home').addEventListener('click', () => {
  SFX.tap();
  showHome();
});

function toggleSound() {
  SFX.setMuted(!SFX.isMuted());
  updateSoundIcons();
  if (!SFX.isMuted()) SFX.tap();
}
document.getElementById('home-sound-btn').addEventListener('click', toggleSound);
document.getElementById('hud-sound-btn').addEventListener('click', toggleSound);

btnUndo.addEventListener('click', () => {
  if (history.length === 0) return;
  SFX.tap();
  const prev = history.pop();
  activeMask = prev.mask;
  steps = prev.steps;
  movesCount = prev.moves;
  hintMove = null;
  updateHudUI();
});

btnReset.addEventListener('click', () => {
  if (!currentLevel) return;
  SFX.tap();
  startLevel(currentLevel.levelNum, isDailyMode ? currentLevel.dailyKey : null);
});

btnHint.addEventListener('click', async () => {
  if (!currentLevel || activeMask === 0) return;
  if (hintMove && (activeMask & (1 << hintMove.ringId))) {
    SFX.hint();
    showToast(`Twist highlighted hoop ${hintMove.delta > 0 ? 'clockwise' : 'counter-clockwise'}`, 2000);
    return;
  }
  const spent = consumeHint();
  if (!spent.ok) {
    // §15: never auto-fire a rewarded ad and never jump to the Shop from a booster tap.
    // First empty tap this run opens a player-controlled shortfall sheet; after the player
    // closes it, later taps in the same run only wiggle the badge (no nagging).
    if (hintShortfallDeclinedThisRun) {
      softNo(btnHint);
      return;
    }
    openHintShortfall();
    return;
  }
  const sol = solvePuzzle(currentLevel, activeMask, steps, { maxStates: 25000 });
  if (sol.solvable && sol.moves.length > 0) {
    hintMove = sol.moves[0];
    SFX.hint();
    showToast(`Twist highlighted hoop ${hintMove.delta > 0 ? 'clockwise' : 'counter-clockwise'}`, 2200);
  }
});

btnSnapFree.addEventListener('click', () => {
  if (!currentLevel || activeMask === 0) return;
  const spent = consumeSnapFree();
  if (!spent.ok) {
    // §15: unaffordable Snap Free never opens the Shop or any modal — quiet wiggle + toast only.
    softNo(btnSnapFree);
    showToast(`Need ${ECONOMY_COSTS.snapFreeCoins} coins for Snap Free (you have ${getEconomyState().coins})`, 1800);
    return;
  }
  // Instantly unlink the first active ring (preferring a tangled/pinned one!)
  let target = -1;
  for (let i = 0; i < currentLevel.rings.length; i++) {
    if ((activeMask & (1 << i)) && currentLevel.rings[i].pinned) { target = i; break; }
  }
  if (target === -1) {
    for (let i = 0; i < currentLevel.rings.length; i++) {
      if (activeMask & (1 << i)) { target = i; break; }
    }
  }
  if (target === -1) return;

  const prevMask = activeMask;
  activeMask &= ~(1 << target);
  SFX.booster();
  triggerUnlinkWaves(prevMask, [[target]]);
  const casc = cascadeUnlink(currentLevel, activeMask, steps);
  if (casc.waves.length > 0) {
    const midMask = activeMask;
    activeMask = casc.nextMask;
    triggerUnlinkWaves(midMask, casc.waves);
  }
  hintMove = null;
  updateHudUI();
  if (activeMask === 0) handleWin();
});

btnNextLevel.addEventListener('click', async () => {
  SFX.tap();
  winModal.classList.add('hidden');
  if (Ads.onLevelComplete(currentLevel ? currentLevel.levelNum : 99)) {
    await Ads.showInterstitial();
  }
  if (isDailyMode) {
    startLevel(progress.level, null);
  } else {
    startLevel(currentLevel.levelNum + 1, null);
  }
});

btnDoubleCoins.addEventListener('click', async () => {
  if (doubleClaimed || lastWinCoins <= 0) return;
  SFX.tap();
  const ok = await Ads.showRewarded('double-win-coins');
  if (ok) {
    doubleClaimed = true;
    addCoins(lastWinCoins);
    SFX.coin();
    winCoinsEl.textContent = `+${lastWinCoins * 2}`;
    btnDoubleCoins.classList.add('hidden');
    showToast(`Doubled reward! +${lastWinCoins} bonus coins`, 2000);
  }
});

// Mute audio while ads are open
Ads.onBusyChange((b) => SFX.setAdMuted(b));

// ---------------- 3D Candy-Gloss Canvas Rendering --------------------------
function drawBackdrop(t) {
  const theme = getActiveTheme();
  const bd = theme.backdrop;

  // Deep velvet studio radial gradient (default: Forest Emerald & Brushed Brass)
  const bg = ctx.createRadialGradient(W * 0.5, H * 0.34, 20, W * 0.5, H * 0.5, Math.max(W, H) * 0.85);
  bg.addColorStop(0, bd.center);
  bg.addColorStop(0.48, bd.mid);
  bg.addColorStop(1, bd.edge);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Warm upper-left key bloom & cool lower-right rim light
  const bloom1 = ctx.createRadialGradient(W * 0.18, H * 0.18, 10, W * 0.18, H * 0.18, W * 0.65);
  bloom1.addColorStop(0, bd.bloom1);
  bloom1.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = bloom1;
  ctx.fillRect(0, 0, W, H);

  const bloom2 = ctx.createRadialGradient(W * 0.84, H * 0.78, 10, W * 0.84, H * 0.78, W * 0.65);
  bloom2.addColorStop(0, bd.bloom2);
  bloom2.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = bloom2;
  ctx.fillRect(0, 0, W, H);

  // Subtle floating luminous dust motes
  for (let i = 0; i < ambientMotes.length; i++) {
    const m = ambientMotes[i];
    const mx = ((m.x + Math.sin(t * 0.3 + m.phase) * 0.03) * W + W) % W;
    const my = (((m.y - t * m.speed) % 1) + 1) % 1 * H;
    const alpha = 0.15 + 0.13 * Math.sin(t * 1.4 + m.phase);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = bd.motes[i % bd.motes.length];
    ctx.beginPath();
    ctx.arc(mx, my, m.r, 0, TAU);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawStudioPedestal(cx, cy, rad) {
  const ped = getActiveTheme().pedestal;
  ctx.save();
  // Outer ambient floor shadow
  const sh = ctx.createRadialGradient(cx, cy + 16, rad * 0.55, cx, cy + 16, rad * 1.18);
  sh.addColorStop(0, 'rgba(0, 0, 0, 0.60)');
  sh.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = sh;
  ctx.beginPath();
  ctx.arc(cx, cy + 16, rad * 1.18, 0, TAU);
  ctx.fill();

  // Sculpted velvet disc pedestal (razor-sharp figure-ground contrast for glossy hoops)
  const disc = ctx.createRadialGradient(cx - rad * 0.22, cy - rad * 0.28, rad * 0.08, cx, cy, rad);
  disc.addColorStop(0, ped.center);
  disc.addColorStop(0.62, ped.mid);
  disc.addColorStop(1, ped.edge);
  ctx.fillStyle = disc;
  ctx.beginPath();
  ctx.arc(cx, cy, rad, 0, TAU);
  ctx.fill();

  // Brushed brass luminous bezel rim
  const rim = ctx.createLinearGradient(cx - rad, cy - rad, cx + rad, cy + rad);
  rim.addColorStop(0, ped.rim1);
  rim.addColorStop(0.5, ped.rim2);
  rim.addColorStop(1, ped.rim3);
  ctx.strokeStyle = rim;
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.arc(cx, cy, rad - 1.6, 0, TAU);
  ctx.stroke();

  // Subtle engraved concentric dial grooves
  ctx.strokeStyle = ped.groove;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(cx, cy, rad * 0.78, 0, TAU);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, rad * 0.45, 0, TAU);
  ctx.stroke();
  ctx.restore();
}

function drawPegSocket(x, y, r, pinned, palette) {
  ctx.save();
  // Recessed dark well
  ctx.fillStyle = '#09061C';
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fill();

  // Metallic collar
  const g = ctx.createLinearGradient(x - r, y - r, x + r, y + r);
  g.addColorStop(0, pinned ? '#DCE4F5' : palette.hi);
  g.addColorStop(1, pinned ? '#475375' : palette.dark);
  ctx.strokeStyle = g;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(x, y, r - 1.2, 0, TAU);
  ctx.stroke();

  if (pinned) {
    // Hex bolt lock icon
    ctx.fillStyle = '#C9D6F0';
    ctx.beginPath();
    for (let k = 0; k < 6; k++) {
      const a = (k * TAU) / 6;
      const px = x + Math.cos(a) * (r * 0.52);
      const py = y + Math.sin(a) * (r * 0.52);
      if (k === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#2B3552';
    ctx.beginPath();
    ctx.arc(x, y, r * 0.22, 0, TAU);
    ctx.fill();
  } else {
    // Glowing candy jewel center cap
    const jg = ctx.createRadialGradient(x - r * 0.25, y - r * 0.25, 1, x, y, r * 0.62);
    jg.addColorStop(0, '#FFFFFF');
    jg.addColorStop(0.45, palette.base);
    jg.addColorStop(1, palette.dark);
    ctx.fillStyle = jg;
    ctx.beginPath();
    ctx.arc(x, y, r * 0.55, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

/**
 * Draw a single glossy 3D metallic-candy C-shaped (or double-gap) hoop.
 */
function drawGlossyHoop(cx, cy, radius, thickness, angle, gaps, gapHalf, palette, opts = {}) {
  const { alpha = 1, scale = 1, isDragged = false, isHint = false } = opts;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);

  // Build solid arc segments between gaps
  const sortedGaps = gaps.map((g) => normAngle(g + angle)).sort((a, b) => a - b);
  const segments = [];
  for (let i = 0; i < sortedGaps.length; i++) {
    const gCur = sortedGaps[i];
    const gNext = sortedGaps[(i + 1) % sortedGaps.length];
    const start = gCur + gapHalf;
    let end = gNext - gapHalf;
    if (i === sortedGaps.length - 1) end += TAU;
    if (end > start + 0.05) {
      segments.push([start, end]);
    }
  }

  ctx.lineCap = 'round';

  // 1. Soft drop shadow
  ctx.save();
  ctx.translate(0, 7);
  ctx.strokeStyle = 'rgba(4, 2, 16, 0.56)';
  ctx.lineWidth = thickness + 3;
  for (const [s, e] of segments) {
    ctx.beginPath();
    ctx.arc(0, 0, radius, s, e);
    ctx.stroke();
  }
  ctx.restore();

  // 2. Subtle outer glow when dragged or hinted
  if (isDragged || isHint) {
    ctx.save();
    ctx.shadowColor = isHint ? '#3CF4FF' : palette.base;
    ctx.shadowBlur = isHint ? 26 : 18;
    ctx.strokeStyle = isHint ? 'rgba(60, 244, 255, 0.55)' : palette.glow;
    ctx.lineWidth = thickness + 4;
    for (const [s, e] of segments) {
      ctx.beginPath();
      ctx.arc(0, 0, radius, s, e);
      ctx.stroke();
    }
    ctx.restore();
  }

  // 3. Deep beveled base rim
  ctx.strokeStyle = palette.dark;
  ctx.lineWidth = thickness + 2;
  for (const [s, e] of segments) {
    ctx.beginPath();
    ctx.arc(0, 0, radius, s, e);
    ctx.stroke();
  }

  // 4. Main glossy candy-metallic body gradient
  const grad = ctx.createLinearGradient(-radius, -radius, radius, radius);
  grad.addColorStop(0, palette.hi);
  grad.addColorStop(0.28, palette.base);
  grad.addColorStop(0.75, palette.mid);
  grad.addColorStop(1, palette.dark);
  ctx.strokeStyle = grad;
  ctx.lineWidth = thickness - 2;
  for (const [s, e] of segments) {
    ctx.beginPath();
    ctx.arc(0, 0, radius, s, e);
    ctx.stroke();
  }

  // 5. Crisp upper-left specular glass tube highlight (theme-aware sheen)
  const specAlpha = getActiveTheme().specAlpha || 0.65;
  ctx.strokeStyle = `rgba(255, 255, 255, ${specAlpha})`;
  ctx.lineWidth = Math.max(2.4, thickness * 0.22);
  for (const [s, e] of segments) {
    ctx.beginPath();
    ctx.arc(-thickness * 0.1, -thickness * 0.12, radius, s + 0.05, e - 0.05);
    ctx.stroke();
  }

  // 6. Rounded metallic chrome end-caps at gap boundaries (makes openings pop!)
  for (const [s, e] of segments) {
    for (const a of [s, e]) {
      const ex = Math.cos(a) * radius;
      const ey = Math.sin(a) * radius;
      const cg = ctx.createRadialGradient(ex - 2, ey - 2, 1, ex, ey, thickness * 0.5);
      cg.addColorStop(0, '#FFFFFF');
      cg.addColorStop(0.5, palette.hi);
      cg.addColorStop(1, palette.dark);
      ctx.fillStyle = cg;
      ctx.beginPath();
      ctx.arc(ex, ey, thickness * 0.36, 0, TAU);
      ctx.fill();
    }
  }

  ctx.restore();
}

/**
 * Draw glowing stretchy elastic partner band between two active rings!
 */
function drawStretchyBand(ax, ay, bx, by, dir, t) {
  const style = dir === 1 ? BAND_COLORS.sync : BAND_COLORS.counter;
  const dx = bx - ax;
  const dy = by - ay;
  const dist = Math.hypot(dx, dy) || 1;
  const nx = -dy / dist;
  const ny = dx / dist;
  const offset = 10 + Math.sin(t * 5) * 1.2 + bandStretchEnergy * 3.5;
  const wobble = Math.sin(t * 14) * bandStretchEnergy * 5;

  ctx.save();
  ctx.lineCap = 'round';
  ctx.shadowColor = style.core;
  ctx.shadowBlur = 14 + bandStretchEnergy * 10;

  if (dir === 1) {
    // Parallel twin elastic sync straps
    for (const sign of [-1, 1]) {
      const p1x = ax + nx * offset * sign;
      const p1y = ay + ny * offset * sign;
      const p2x = bx + nx * offset * sign;
      const p2y = by + ny * offset * sign;
      const mx = (p1x + p2x) * 0.5 + nx * wobble * sign;
      const my = (p1y + p2y) * 0.5 + ny * wobble * sign;

      ctx.strokeStyle = style.core;
      ctx.lineWidth = 4.2;
      ctx.beginPath();
      ctx.moveTo(p1x, p1y);
      ctx.quadraticCurveTo(mx, my, p2x, p2y);
      ctx.stroke();

      ctx.strokeStyle = style.stroke;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(p1x, p1y);
      ctx.quadraticCurveTo(mx, my, p2x, p2y);
      ctx.stroke();
    }
  } else {
    // Crossed figure-8 reverse elastic band
    for (const sign of [-1, 1]) {
      const p1x = ax + nx * offset * sign;
      const p1y = ay + ny * offset * sign;
      const p2x = bx - nx * offset * sign;
      const p2y = by - ny * offset * sign;
      const mx = (p1x + p2x) * 0.5 + nx * wobble;
      const my = (p1y + p2y) * 0.5 + ny * wobble;

      ctx.strokeStyle = style.core;
      ctx.lineWidth = 4.2;
      ctx.beginPath();
      ctx.moveTo(p1x, p1y);
      ctx.quadraticCurveTo(mx, my, p2x, p2y);
      ctx.stroke();

      ctx.strokeStyle = style.stroke;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(p1x, p1y);
      ctx.quadraticCurveTo(mx, my, p2x, p2y);
      ctx.stroke();
    }
  }

  // Glowing collar rings around both linked hubs
  for (const [hx, hy] of [[ax, ay], [bx, by]]) {
    ctx.strokeStyle = style.core;
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.arc(hx, hy, 15, 0, TAU);
    ctx.stroke();
  }

  ctx.restore();
}

function drawBlockedCrossingSpark(x, y, t) {
  const pulse = 0.72 + 0.28 * Math.sin(t * 6.5);
  ctx.save();
  ctx.globalAlpha = 0.88 * pulse;
  ctx.shadowColor = '#FFB84D';
  ctx.shadowBlur = 10;
  ctx.fillStyle = '#FFE8A3';
  ctx.beginPath();
  ctx.arc(x, y, 4.2, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 168, 52, 0.95)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(x, y, 7.2 + pulse * 1.6, 0, TAU);
  ctx.stroke();
  ctx.restore();
}

function drawHintArc(cx, cy, radius, delta, t) {
  const pulse = 0.72 + 0.28 * Math.sin(t * 7);
  const start = -Math.PI * 0.55;
  const sweep = delta > 0 ? Math.PI * 0.48 : -Math.PI * 0.48;
  const end = start + sweep;

  ctx.save();
  ctx.globalAlpha = pulse;
  ctx.strokeStyle = '#4AF5FF';
  ctx.lineWidth = 4.5;
  ctx.lineCap = 'round';
  ctx.shadowColor = '#3CF4FF';
  ctx.shadowBlur = 14;
  ctx.beginPath();
  ctx.arc(cx, cy, radius + 16, start, end, delta < 0);
  ctx.stroke();

  // Arrowhead at end of arc
  const ax = cx + Math.cos(end) * (radius + 16);
  const ay = cy + Math.sin(end) * (radius + 16);
  const tangent = end + (delta > 0 ? Math.PI / 2 : -Math.PI / 2);
  ctx.fillStyle = '#B8FBFF';
  ctx.beginPath();
  ctx.moveTo(ax + Math.cos(tangent) * 10, ay + Math.sin(tangent) * 10);
  ctx.lineTo(ax + Math.cos(tangent + 2.4) * 9, ay + Math.sin(tangent + 2.4) * 9);
  ctx.lineTo(ax + Math.cos(tangent - 2.4) * 9, ay + Math.sin(tangent - 2.4) * 9);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawHomeShowcase(t) {
  const pedR = boardScale * 1.12;
  drawStudioPedestal(boardCX, boardCY, pedR);

  const thick = Math.max(15, boardScale * 0.115);
  const r = boardScale * 0.44;
  const themePals = getActiveTheme().palettes;
  const pts = [
    { x: boardCX, y: boardCY - boardScale * 0.34, pal: themePals[1], a: t * 0.55 },
    { x: boardCX - boardScale * 0.34, y: boardCY + boardScale * 0.24, pal: themePals[0], a: -t * 0.55 + 1.1 },
    { x: boardCX + boardScale * 0.34, y: boardCY + boardScale * 0.24, pal: themePals[2], a: t * 0.55 + 2.3 },
  ];

  // Showcase stretchy band connecting top cyan hoop & bottom-right gold hoop
  drawStretchyBand(pts[0].x, pts[0].y, pts[2].x, pts[2].y, 1, t);

  for (const p of pts) {
    drawPegSocket(p.x, p.y, 13, false, p.pal);
    drawGlossyHoop(p.x, p.y, r, thick, p.a, [0], 0.68, p.pal);
  }
}

// ---------------- Main Animation Loop --------------------------------------
let lastFrame = performance.now();

function tick(now) {
  const dt = Math.min(0.05, (now - lastFrame) / 1000);
  lastFrame = now;
  const t = now / 1000;

  // Smooth spring interpolation toward discrete step angles when not actively dragging
  if (viewMode === 'play' && currentLevel) {
    for (let i = 0; i < currentLevel.rings.length; i++) {
      const isDraggedRing = dragState && (dragState.ringId === i || dragState.partner === i);
      if (!isDraggedRing) {
        const target = steps[i] * STEP_RAD;
        let diff = target - visualAngles[i];
        while (diff > Math.PI) diff -= TAU;
        while (diff < -Math.PI) diff += TAU;
        visualAngles[i] += diff * Math.min(1, dt * 16);
      }
    }
  }

  bandStretchEnergy = Math.max(0, bandStretchEnergy - dt * 2.8);
  shakeAmount = Math.max(0, shakeAmount - dt * 28);

  drawBackdrop(t);

  ctx.save();
  if (shakeAmount > 0.2) {
    ctx.translate((Math.random() - 0.5) * shakeAmount, (Math.random() - 0.5) * shakeAmount);
  }

  if (viewMode === 'home') {
    drawHomeShowcase(t);
  } else if (currentLevel) {
    const pedR = boardScale * 1.06;
    drawStudioPedestal(boardCX, boardCY, pedR);

    const thick = Math.max(15, Math.min(24, boardScale * 0.088));

    // Draw active stretchy partner bands under hoops so hubs & rings sit cleanly above
    for (const b of currentLevel.bands) {
      if ((activeMask & (1 << b.a)) && (activeMask & (1 << b.b))) {
        const ra = currentLevel.rings[b.a];
        const rb = currentLevel.rings[b.b];
        drawStretchyBand(
          boardCX + ra.x * boardScale,
          boardCY + ra.y * boardScale,
          boardCX + rb.x * boardScale,
          boardCY + rb.y * boardScale,
          b.dir,
          t
        );
      }
    }

    // Draw band snap flashes
    for (let i = snapBursts.length - 1; i >= 0; i--) {
      const sb = snapBursts[i];
      sb.life -= dt;
      if (sb.life <= 0) { snapBursts.splice(i, 1); continue; }
      ctx.save();
      ctx.globalAlpha = sb.life / sb.maxLife;
      ctx.strokeStyle = '#FFFFFF';
      ctx.shadowColor = sb.color;
      ctx.shadowBlur = 22;
      ctx.lineWidth = 6 * (sb.life / sb.maxLife);
      ctx.beginPath();
      ctx.moveTo(sb.ax, sb.ay);
      ctx.lineTo(sb.bx, sb.by);
      ctx.stroke();
      ctx.restore();
    }

    // Draw peg sockets for all rings (faded slightly once ring pops free)
    for (let i = 0; i < currentLevel.rings.length; i++) {
      const r = currentLevel.rings[i];
      const active = !!(activeMask & (1 << i));
      ctx.save();
      ctx.globalAlpha = active ? 1 : 0.25;
      drawPegSocket(boardCX + r.x * boardScale, boardCY + r.y * boardScale, 13, r.pinned, getRingPalette(r, i));
      ctx.restore();
    }

    const activeGuide = hintMove || coachMove;

    // Draw active 3D glossy hoops
    for (let i = 0; i < currentLevel.rings.length; i++) {
      if (!(activeMask & (1 << i))) continue;
      const r = currentLevel.rings[i];
      const rx = boardCX + r.x * boardScale;
      const ry = boardCY + r.y * boardScale;
      const rr = r.r * boardScale;
      const isDragged = dragState && (dragState.ringId === i || dragState.partner === i);
      const isGuided = activeGuide && activeGuide.ringId === i;
      drawGlossyHoop(rx, ry, rr, thick, visualAngles[i], r.gaps, r.gapHalf, getRingPalette(r, i), {
        isDragged,
        isHint: isGuided,
      });
      if (isGuided) {
        drawHintArc(rx, ry, rr, activeGuide.delta, t);
      }
    }

    // Draw subtle glowing lock-sparks at currently blocked crossings (instant gap-alignment clarity!)
    for (let c = 0; c < currentLevel.crossings.length; c++) {
      const cr = currentLevel.crossings[c];
      if (!(activeMask & (1 << cr.i)) || !(activeMask & (1 << cr.j))) continue;
      const r1 = currentLevel.rings[cr.i];
      const r2 = currentLevel.rings[cr.j];
      for (let k = 0; k < 2; k++) {
        const pt = cr.pts[k];
        if (!isAngleInGap(r1, steps[cr.i], pt.ang1) && !isAngleInGap(r2, steps[cr.j], pt.ang2)) {
          drawBlockedCrossingSpark(boardCX + pt.x * boardScale, boardCY + pt.y * boardScale, t);
        }
      }
    }

    // Draw flying freed hoops
    for (let i = flyingRings.length - 1; i >= 0; i--) {
      const fr = flyingRings[i];
      if (fr.delay > 0) { fr.delay -= dt; continue; }
      fr.x += fr.vx * dt;
      fr.y += fr.vy * dt;
      fr.vy += 460 * dt;
      fr.angle += fr.spin * dt;
      fr.scale += dt * 0.45;
      fr.alpha -= dt * 1.45;
      if (fr.alpha <= 0) { flyingRings.splice(i, 1); continue; }
      drawGlossyHoop(
        fr.x,
        fr.y,
        fr.ring.r * boardScale,
        thick,
        fr.angle,
        fr.ring.gaps,
        fr.ring.gapHalf,
        getRingPalette(fr.ring, 0),
        { alpha: fr.alpha, scale: fr.scale }
      );
    }
  }

  // Draw juicy particles
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.life -= dt;
    if (p.life <= 0) { particles.splice(i, 1); continue; }
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 320 * dt;
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size * (p.life / p.maxLife), 0, TAU);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.restore();

  requestAnimationFrame(tick);
}

// ---------------- QA / Automated Inspection Hook ---------------------------
window.__HOOP_TWIST__ = {
  showHome,
  startLevel,
  resumeLevel,
  openShop,
  closeShop,
  setShopTab,
  purchaseTheme,
  equipTheme,
  openHelp,
  closeHelp,
  commitStep,
  getRingScreenPos(id) {
    if (!currentLevel || !currentLevel.rings[id]) return null;
    const r = currentLevel.rings[id];
    const cx = boardCX + r.x * boardScale;
    const cy = boardCY + r.y * boardScale;
    const rad = r.r * boardScale;
    return { cx, cy, rad, tapX: cx, tapY: cy - rad };
  },
  getSolutionMoves() {
    if (!currentLevel || activeMask === 0) return [];
    const sol = solvePuzzle(currentLevel, activeMask, steps, { maxStates: 25000 });
    return sol.solvable ? sol.moves : [];
  },
  Ads,
  triggerWinPreview({ levelNum = null, moves = null, combo = 3 } = {}) {
    if (levelNum !== null) startLevel(levelNum, null);
    else if (!currentLevel) startLevel(4, null);
    maxCombo = combo;
    movesCount = moves !== null ? moves : currentLevel.parMoves;
    activeMask = 0;
    handleWin();
  },
  setMidTwist(energy = 1.15) {
    bandStretchEnergy = energy;
    if (currentLevel && currentLevel.bands.length > 0) {
      const b = currentLevel.bands[0];
      visualAngles[b.a] += 0.35;
      visualAngles[b.b] += 0.35 * b.dir;
    }
  },
  getState() {
    return {
      viewMode,
      levelNum: currentLevel?.levelNum || null,
      isDailyMode,
      activeMask,
      movesCount,
      economy: getEconomyState(),
      progress: { ...progress },
      coachActive: !!coachMove,
      hintActive: !!hintMove,
      hintShortfallDeclinedThisRun,
      canResume: canResumeCampaign(),
      steps: steps.slice(),
    };
  },
};

// ---------------- Boot -----------------------------------------------------
async function boot() {
  updateSoundIcons();
  updateEconomyUI();
  updateHomeUI();
  resize();
  requestAnimationFrame(tick);

  // Initialize native StoreKit 2 + AdMob cleanly
  await Store.init();
  updateEconomyUI();
  await Ads.init();
}

boot();
