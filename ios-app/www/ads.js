// ---------------------------------------------------------------------------
// Hoop Twist Ads module — Capacitor 9 Google AdMob (@capacitor-community/admob ^9.1.0)
//  * Native iOS: real Google AdMob via window.Capacitor.Plugins.AdMob.
//    HTML placeholder cards are NEVER shown on native iOS; if an ad isn't ready it skips.
//  * Remove Ads IAP permanently disables interstitials while keeping opt-in rewarded ads.
//  * §16 Interstitial Cadence:
//    - 120s cooldown between interstitials
//    - First-session / new-player grace: >= 3 runs AND >= 3 min (180s) total playtime
//    - Later sessions warm-up: 75s (60–90s sweet spot) before first interstitial
//    - Max 3 interstitials per session, at most 1 per 3 completed wins/runs
//    - 120s post-rewarded cooldown after watching any rewarded ad
//  * Browser / Playwright preview: lightweight placeholder card for local QA.
// ---------------------------------------------------------------------------

export const TEST_AD_UNITS = {
  interstitial: 'ca-app-pub-3940256099942544/4411468910',
  rewarded: 'ca-app-pub-3940256099942544/1712485313',
  isTesting: true,
};

export const LIVE_AD_UNITS = {
  interstitial: 'ca-app-pub-8642308061772821/1863300758',
  rewarded: 'ca-app-pub-8642308061772821/6927925177',
  isTesting: false,
};

const USE_LIVE_ADS = true;

export const ADMOB_IOS = {
  ...(USE_LIVE_ADS ? LIVE_AD_UNITS : TEST_AD_UNITS),
  maxAdContentRating: 'ParentalGuidance',
};

const CONFIG = {
  interstitialEveryNLevels: 3,
  minSecondsBetweenInterstitials: 120,
  interstitialCooldownMs: 120_000,
  firstSessionGraceRuns: 3,
  firstSessionGraceMs: 180_000,
  laterSessionWarmupMs: 75_000,
  maxInterstitialsPerSession: 3,
  postRewardedCooldownMs: 120_000,
  interstitialSkipAfterSec: 1.5,
  rewardedDurationSec: 1.5,
  nativeLoadTimeoutMs: 15000,
  nativeShowTimeoutMs: 180000,
};

const ADS_META_KEY = 'hooptwist_ads_meta_v1';

let clockFn = () => Date.now();
const getNowMs = () => clockFn();

function loadAdsMeta() {
  try {
    if (typeof localStorage === 'undefined') {
      return { sessionCount: 0, totalCompletedRuns: 0, priorPlayMs: 0 };
    }
    const raw = localStorage.getItem(ADS_META_KEY);
    if (!raw) return { sessionCount: 0, totalCompletedRuns: 0, priorPlayMs: 0 };
    const parsed = JSON.parse(raw);
    return {
      sessionCount: Math.max(0, Number(parsed.sessionCount) || 0),
      totalCompletedRuns: Math.max(0, Number(parsed.totalCompletedRuns) || 0),
      priorPlayMs: Math.max(0, Number(parsed.priorPlayMs) || 0),
    };
  } catch {
    return { sessionCount: 0, totalCompletedRuns: 0, priorPlayMs: 0 };
  }
}

function saveAdsMeta(meta) {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(ADS_META_KEY, JSON.stringify(meta));
    }
  } catch {}
}

const persistedMeta = loadAdsMeta();
let sessionCount = persistedMeta.sessionCount + 1;
let totalCompletedRuns = persistedMeta.totalCompletedRuns;
let priorPlayMs = persistedMeta.priorPlayMs;
let sessionStartedAtMs = getNowMs();

saveAdsMeta({ sessionCount, totalCompletedRuns, priorPlayMs });

let completedLevels = 0;
let runsSinceInterstitial = 0;
let sessionInterstitialsShown = 0;
let lastInterstitialAtMs = -1e12;
let lastRewardedAtMs = -1e12;
let busy = false;
let adsRemoved = false;
const busyListeners = [];
const readyListeners = [];
const setBusy = (b) => { busy = b; busyListeners.forEach((fn) => fn(b)); };

function persistPlayProgress(nowMs = getNowMs()) {
  const elapsed = Math.max(0, nowMs - sessionStartedAtMs);
  saveAdsMeta({
    sessionCount,
    totalCompletedRuns,
    priorPlayMs: priorPlayMs + elapsed,
  });
}

if (typeof window !== 'undefined' && window.addEventListener) {
  window.addEventListener('pagehide', () => persistPlayProgress());
  window.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') persistPlayProgress();
  });
}

const cap = () => (typeof window !== 'undefined' ? window.Capacitor : undefined);
const isNative = () => {
  try {
    const c = cap();
    return !!(c && c.isNativePlatform && c.isNativePlatform());
  } catch {
    return false;
  }
};
const admob = () => {
  const c = cap();
  return c && c.Plugins && c.Plugins.AdMob;
};

const withTimeout = (p, ms, label) => new Promise((resolve, reject) => {
  const t = setTimeout(() => reject(new Error(label + ' timed out')), ms);
  Promise.resolve(p).then((v) => { clearTimeout(t); resolve(v); }, (e) => { clearTimeout(t); reject(e); });
});

const native = {
  initialized: false,
  interstitialReady: false,
  rewardedReady: false,
  loadingInterstitial: null,
  loadingRewarded: null,

  setRewardedReady(v) {
    if (this.rewardedReady === v) return;
    this.rewardedReady = v;
    readyListeners.forEach((fn) => fn(v));
  },

  async init() {
    if (this.initialized) return;
    const A = admob();
    if (!A) return;
    try {
      const consent = await A.requestConsentInfo().catch(() => null);
      if (consent && consent.isConsentFormAvailable && consent.status === 'REQUIRED') {
        await A.showConsentForm().catch(() => {});
      }
    } catch {}
    try {
      await A.requestTrackingAuthorization();
    } catch {}
    await A.initialize({
      initializeForTesting: ADMOB_IOS.isTesting,
      maxAdContentRating: ADMOB_IOS.maxAdContentRating,
    });
    this.initialized = true;
    this.preloadInterstitial();
    this.preloadRewarded();
  },

  preloadInterstitial() {
    if (!this.initialized || adsRemoved || this.interstitialReady || this.loadingInterstitial) return;
    const A = admob();
    if (!A) return;
    this.loadingInterstitial = withTimeout(
      A.prepareInterstitial({ adId: ADMOB_IOS.interstitial, isTesting: ADMOB_IOS.isTesting }),
      CONFIG.nativeLoadTimeoutMs,
      'prepareInterstitial'
    ).then(() => {
      this.interstitialReady = true;
    }).catch(() => {
      this.interstitialReady = false;
    }).finally(() => {
      this.loadingInterstitial = null;
    });
  },

  preloadRewarded() {
    if (!this.initialized || this.rewardedReady || this.loadingRewarded) return;
    const A = admob();
    if (!A) return;
    this.loadingRewarded = withTimeout(
      A.prepareRewardVideoAd({ adId: ADMOB_IOS.rewarded, isTesting: ADMOB_IOS.isTesting }),
      CONFIG.nativeLoadTimeoutMs,
      'prepareRewardVideoAd'
    ).then(() => {
      this.setRewardedReady(true);
    }).catch(() => {
      this.setRewardedReady(false);
    }).finally(() => {
      this.loadingRewarded = null;
    });
  },

  async showInterstitial() {
    if (adsRemoved || !this.initialized || !this.interstitialReady) {
      this.preloadInterstitial();
      return false;
    }
    const A = admob();
    if (!A) return false;
    this.interstitialReady = false;
    try {
      await withTimeout(A.showInterstitial(), CONFIG.nativeShowTimeoutMs, 'showInterstitial');
      return true;
    } finally {
      this.preloadInterstitial();
    }
  },

  async showRewarded() {
    if (!this.initialized || !this.rewardedReady) {
      this.preloadRewarded();
      return false;
    }
    const A = admob();
    if (!A) return false;
    this.setRewardedReady(false);
    try {
      const res = await withTimeout(A.showRewardVideoAd(), CONFIG.nativeShowTimeoutMs, 'showRewardVideoAd');
      return !!(res && (res.amount > 0 || res.type));
    } finally {
      this.preloadRewarded();
    }
  },
};

function showBrowserPreviewAd(title, durationSec) {
  return new Promise((resolve) => {
    const overlay = document.createElement('div');
    overlay.className = 'ad-preview-overlay';
    overlay.innerHTML = `
      <div class="ad-preview-card">
        <div class="ad-preview-tag">AD PREVIEW (DEV)</div>
        <div class="ad-preview-title">${title}</div>
        <div class="ad-preview-sub">Native iOS uses live Google AdMob SDK</div>
        <button class="btn-primary ad-preview-btn" disabled>Wait...</button>
      </div>
    `;
    document.body.appendChild(overlay);
    const btn = overlay.querySelector('button');
    let left = Math.ceil(durationSec);
    btn.textContent = `Continue in ${left}s`;
    const timer = setInterval(() => {
      left--;
      if (left <= 0) {
        clearInterval(timer);
        btn.disabled = false;
        btn.textContent = 'Collect & Continue';
      } else {
        btn.textContent = `Continue in ${left}s`;
      }
    }, 500);
    btn.addEventListener('click', () => {
      clearInterval(timer);
      overlay.remove();
      resolve(true);
    });
  });
}

export const Ads = {
  config: CONFIG,
  admobIds: ADMOB_IOS,
  get native() { return isNative(); },
  get busy() { return busy; },
  setAdsRemoved(v) { adsRemoved = !!v; },
  isAdsRemoved() { return adsRemoved; },

  setClock(fn) {
    clockFn = typeof fn === 'function' ? fn : () => Date.now();
  },

  resetSessionForTest({
    sessionCount: sc = 1,
    totalCompletedRuns: tcr = 0,
    priorPlayMs: ppm = 0,
    nowMs = getNowMs(),
    adsRemoved: removed = false,
  } = {}) {
    sessionCount = sc;
    totalCompletedRuns = tcr;
    priorPlayMs = ppm;
    sessionStartedAtMs = nowMs;
    completedLevels = 0;
    runsSinceInterstitial = 0;
    sessionInterstitialsShown = 0;
    lastInterstitialAtMs = -1e12;
    lastRewardedAtMs = -1e12;
    adsRemoved = !!removed;
    saveAdsMeta({ sessionCount, totalCompletedRuns, priorPlayMs });
  },

  getCadenceState(nowMs = getNowMs()) {
    const sessionElapsedMs = Math.max(0, nowMs - sessionStartedAtMs);
    return {
      sessionCount,
      completedLevels,
      totalCompletedRuns,
      runsSinceInterstitial,
      sessionInterstitialsShown,
      sessionElapsedMs,
      totalPlayMs: priorPlayMs + sessionElapsedMs,
      lastInterstitialAtMs,
      lastRewardedAtMs,
      adsRemoved,
    };
  },

  async init() {
    if (isNative()) {
      try { await native.init(); } catch (e) { console.warn('[ads] init failed', e); }
    }
  },

  onBusyChange(fn) { busyListeners.push(fn); },
  onRewardedReadyChange(fn) { readyListeners.push(fn); },

  onLevelComplete(levelNum = 99, nowMs = getNowMs()) {
    completedLevels++;
    totalCompletedRuns++;
    runsSinceInterstitial++;
    persistPlayProgress(nowMs);

    if (adsRemoved) return false;
    if (sessionInterstitialsShown >= CONFIG.maxInterstitialsPerSession) return false;
    if (levelNum <= 3) return false; // Levels 1-3 always ad-free

    const sessionElapsedMs = Math.max(0, nowMs - sessionStartedAtMs);
    const totalPlayMs = priorPlayMs + sessionElapsedMs;

    // §16 First-session / new-player grace: >= 3 runs AND >= 3 min total playtime
    if (totalCompletedRuns < CONFIG.firstSessionGraceRuns) return false;
    if (totalPlayMs < CONFIG.firstSessionGraceMs) return false;

    // §16 Later-session warm-up: 60-90s (75s) before first interstitial of session
    if (sessionCount > 1 && sessionElapsedMs < CONFIG.laterSessionWarmupMs) return false;

    // §16 Frequency: at most 1 per 3 completed wins/runs AND >= 120s cooldown
    if (runsSinceInterstitial < CONFIG.interstitialEveryNLevels) return false;
    if (nowMs - lastInterstitialAtMs < CONFIG.interstitialCooldownMs) return false;

    // §16 Post-rewarded cooldown: >= 120s after watching a rewarded ad
    if (nowMs - lastRewardedAtMs < CONFIG.postRewardedCooldownMs) return false;

    return true;
  },

  recordInterstitialShown(nowMs = getNowMs()) {
    lastInterstitialAtMs = nowMs;
    sessionInterstitialsShown++;
    runsSinceInterstitial = 0;
  },

  async showInterstitial() {
    if (busy || adsRemoved) return false;
    setBusy(true);
    let shown = false;
    try {
      if (isNative()) shown = await native.showInterstitial();
      else shown = await showBrowserPreviewAd('Interstitial Break', CONFIG.interstitialSkipAfterSec);
    } catch (e) {
      console.warn('[ads] interstitial error', e);
    } finally {
      if (shown) this.recordInterstitialShown(getNowMs());
      setBusy(false);
    }
    return shown;
  },

  isRewardedReady() { return isNative() ? native.rewardedReady : true; },

  async showRewarded(placement = 'reward') {
    if (busy) return false;
    setBusy(true);
    try {
      const ok = isNative()
        ? await native.showRewarded()
        : await showBrowserPreviewAd(`Rewarded Bonus (${placement})`, CONFIG.rewardedDurationSec);
      if (ok) this.noteRewardWatched(getNowMs());
      return ok;
    } catch (e) {
      console.warn('[ads] rewarded error', e);
      return false;
    } finally {
      setBusy(false);
    }
  },

  noteRewardWatched(nowMs = getNowMs()) {
    lastRewardedAtMs = nowMs;
  },
};
