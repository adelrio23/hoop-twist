// ---------------------------------------------------------------------------
// Hoop Twist Ads module — Capacitor 9 Google AdMob (@capacitor-community/admob ^9.1.0)
//  * Native iOS: real Google AdMob via window.Capacitor.Plugins.AdMob.
//    HTML placeholder cards are NEVER shown on native iOS; if an ad isn't ready it skips.
//  * Remove Ads IAP permanently disables interstitials while keeping opt-in rewarded ads.
//  * Browser / Playwright preview: lightweight placeholder card for local QA.
// ---------------------------------------------------------------------------

export const TEST_AD_UNITS = {
  interstitial: 'ca-app-pub-3940256099942544/4411468910',
  rewarded: 'ca-app-pub-3940256099942544/1712485313',
  isTesting: true,
};

export const LIVE_AD_UNITS = {
  // TODO: Replace with live Hoop Twist iOS AdMob ad unit IDs before App Store release
  interstitial: 'ca-app-pub-XXXXXXXXXXXXXXXX/YYYYYYYYYY',
  rewarded: 'ca-app-pub-XXXXXXXXXXXXXXXX/ZZZZZZZZZZ',
  isTesting: false,
};

const USE_LIVE_ADS = false;

export const ADMOB_IOS = {
  ...(USE_LIVE_ADS ? LIVE_AD_UNITS : TEST_AD_UNITS),
  maxAdContentRating: 'ParentalGuidance',
};

const CONFIG = {
  interstitialEveryNLevels: 3,
  minSecondsBetweenInterstitials: 45,
  interstitialSkipAfterSec: 1.5,
  rewardedDurationSec: 1.5,
  nativeLoadTimeoutMs: 15000,
  nativeShowTimeoutMs: 180000,
};

let completedLevels = 0;
let lastInterstitialAt = -1e9;
let busy = false;
let adsRemoved = false;
const busyListeners = [];
const readyListeners = [];
const setBusy = (b) => { busy = b; busyListeners.forEach((fn) => fn(b)); };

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
      return;
    }
    const A = admob();
    if (!A) return;
    this.interstitialReady = false;
    try {
      await withTimeout(A.showInterstitial(), CONFIG.nativeShowTimeoutMs, 'showInterstitial');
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

  async init() {
    if (isNative()) {
      try { await native.init(); } catch (e) { console.warn('[ads] init failed', e); }
    }
  },

  onBusyChange(fn) { busyListeners.push(fn); },
  onRewardedReadyChange(fn) { readyListeners.push(fn); },

  onLevelComplete(levelNum = 99) {
    if (adsRemoved) return false;
    completedLevels++;
    if (levelNum <= 3) return false; // Early levels always ad-free
    const now = performance.now() / 1000;
    return (
      completedLevels % CONFIG.interstitialEveryNLevels === 0 &&
      now - lastInterstitialAt >= CONFIG.minSecondsBetweenInterstitials
    );
  },

  async showInterstitial() {
    if (busy || adsRemoved) return;
    setBusy(true);
    try {
      if (isNative()) await native.showInterstitial();
      else await showBrowserPreviewAd('Interstitial Break', CONFIG.interstitialSkipAfterSec);
    } catch (e) {
      console.warn('[ads] interstitial error', e);
    } finally {
      lastInterstitialAt = performance.now() / 1000;
      setBusy(false);
    }
  },

  isRewardedReady() { return isNative() ? native.rewardedReady : true; },

  async showRewarded(placement = 'reward') {
    if (busy) return false;
    setBusy(true);
    try {
      const ok = isNative()
        ? await native.showRewarded()
        : await showBrowserPreviewAd(`Rewarded Bonus (${placement})`, CONFIG.rewardedDurationSec);
      if (ok) this.noteRewardWatched();
      return ok;
    } catch (e) {
      console.warn('[ads] rewarded error', e);
      return false;
    } finally {
      setBusy(false);
    }
  },

  noteRewardWatched() {
    lastInterstitialAt = performance.now() / 1000;
  },
};
