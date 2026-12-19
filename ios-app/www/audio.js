// ---------------------------------------------------------------------------
// Hoop Twist — Procedural WebAudio SFX & Capacitor Haptics
// ---------------------------------------------------------------------------

let ctx = null;
let muted = false;
let adMuted = false;

try {
  muted = localStorage.getItem('hooptwist_muted') === '1';
} catch {}

function ensureCtx() {
  if (muted || adMuted) return null;
  if (!ctx && typeof window !== 'undefined') {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) ctx = new AC();
  }
  if (ctx && ctx.state === 'suspended') {
    ctx.resume().catch(() => {});
  }
  return ctx;
}

function hapticPlugin() {
  try {
    return window?.Capacitor?.Plugins?.Haptics || null;
  } catch {
    return null;
  }
}

export const Haptics = {
  selection() {
    const h = hapticPlugin();
    if (h?.selectionChanged) h.selectionChanged().catch(() => {});
  },
  impact(style = 'MEDIUM') {
    const h = hapticPlugin();
    if (h?.impact) h.impact({ style }).catch(() => {});
  },
  notify(type = 'SUCCESS') {
    const h = hapticPlugin();
    if (h?.notification) h.notification({ type }).catch(() => {});
  },
};

function playTone(freq, dur, { type = 'sine', gain = 0.14, freqEnd = null, delay = 0, attack = 0.008 } = {}) {
  const c = ensureCtx();
  if (!c) return;
  const now = c.currentTime + delay;
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  if (freqEnd !== null) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + dur);
  }
  g.gain.setValueAtTime(0.0001, now);
  g.gain.linearRampToValueAtTime(gain, now + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
  osc.connect(g);
  g.connect(c.destination);
  osc.start(now);
  osc.stop(now + dur + 0.02);
}

export const SFX = {
  isMuted() { return muted; },
  setMuted(v) {
    muted = !!v;
    try { localStorage.setItem('hooptwist_muted', muted ? '1' : '0'); } catch {}
  },
  setAdMuted(v) { adMuted = !!v; },

  // Tactile detent ratchet click when hoop snaps 30 deg
  click(step = 0, hasBand = false) {
    const base = 420 + (step % 6) * 24;
    playTone(base, 0.055, { type: 'triangle', gain: 0.11, freqEnd: base * 1.18 });
    playTone(base * 2.1, 0.03, { type: 'sine', gain: 0.045 });
    if (hasBand) {
      // Subtle elastic band twang
      playTone(195, 0.11, { type: 'sawtooth', gain: 0.04, freqEnd: 270 });
    }
    Haptics.selection();
  },

  // Pinned ring bump
  locked() {
    playTone(150, 0.09, { type: 'square', gain: 0.07, freqEnd: 95 });
    Haptics.impact('LIGHT');
  },

  // Satisfying candy-glass snap-pop when a ring unlinks!
  unlink(combo = 1) {
    const scale = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66];
    const root = scale[Math.min(combo - 1, scale.length - 1)];
    playTone(root * 0.75, 0.09, { type: 'sine', gain: 0.16, freqEnd: root * 1.4 });
    playTone(root, 0.22, { type: 'triangle', gain: 0.15, delay: 0.03 });
    playTone(root * 1.5, 0.26, { type: 'sine', gain: 0.10, delay: 0.06 });
    Haptics.impact(combo >= 2 ? 'HEAVY' : 'MEDIUM');
  },

  // Stretchy band snap-dissolve
  bandSnap() {
    playTone(340, 0.14, { type: 'sawtooth', gain: 0.07, freqEnd: 780 });
    playTone(880, 0.16, { type: 'sine', gain: 0.08, delay: 0.04, freqEnd: 1320 });
  },

  // Golden Snap-Free booster
  booster() {
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      playTone(f, 0.22, { type: 'triangle', gain: 0.13, delay: i * 0.045 });
    });
    Haptics.notify('SUCCESS');
  },

  // Hint chime
  hint() {
    playTone(659.25, 0.14, { type: 'sine', gain: 0.12 });
    playTone(987.77, 0.22, { type: 'sine', gain: 0.12, delay: 0.07 });
    Haptics.selection();
  },

  // Coin clink / purchase success
  coin() {
    playTone(1046.5, 0.10, { type: 'sine', gain: 0.12 });
    playTone(1396.9, 0.18, { type: 'triangle', gain: 0.12, delay: 0.06 });
    Haptics.impact('LIGHT');
  },

  // Level clear celebration arpeggio
  win() {
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    notes.forEach((f, i) => {
      playTone(f, 0.34, { type: 'triangle', gain: 0.14, delay: i * 0.075 });
      playTone(f * 2, 0.24, { type: 'sine', gain: 0.05, delay: i * 0.075 + 0.02 });
    });
    Haptics.notify('SUCCESS');
  },

  // UI button tap
  tap() {
    playTone(540, 0.045, { type: 'sine', gain: 0.08, freqEnd: 620 });
    Haptics.selection();
  },
};
