// ---------------------------------------------------------------------------
// Hoop Twist — StoreKit 2 Native IAP Bridge + Economy State & Web Preview Fallback
// ---------------------------------------------------------------------------

export const BUNDLE_ID = 'com.riverdevelopment.hooptwist';

export const IAP_CATALOG = [
  {
    id: `${BUNDLE_ID}.starter_pack`,
    name: 'Starter Pack',
    subtitle: '600 Coins + 5 Hints + 3 Snap-Free',
    type: 'non_consumable',
    badge: 'BEST VALUE',
    fallbackPrice: '$2.99',
    grant: { coins: 600, hints: 5, snapFree: 3, starterPack: true },
  },
  {
    id: `${BUNDLE_ID}.remove_ads`,
    name: 'Remove Ads',
    subtitle: 'No interstitial ads forever (opt-in rewards stay)',
    type: 'non_consumable',
    badge: 'NO ADS',
    fallbackPrice: '$3.99',
    grant: { adsRemoved: true },
  },
  {
    id: `${BUNDLE_ID}.coins_small`,
    name: 'Coin Pouch',
    subtitle: '250 Gold Coins',
    type: 'consumable',
    badge: null,
    fallbackPrice: '$0.99',
    grant: { coins: 250 },
  },
  {
    id: `${BUNDLE_ID}.coins_medium`,
    name: 'Coin Chest',
    subtitle: '900 Gold Coins + 2 Hints',
    type: 'consumable',
    badge: 'POPULAR',
    fallbackPrice: '$2.99',
    grant: { coins: 900, hints: 2 },
  },
  {
    id: `${BUNDLE_ID}.coins_large`,
    name: 'Mega Vault',
    subtitle: '2,500 Coins + 6 Hints + 4 Snap-Free',
    type: 'consumable',
    badge: '+40% BONUS',
    fallbackPrice: '$6.99',
    grant: { coins: 2500, hints: 6, snapFree: 4 },
  },
];

export const ECONOMY_COSTS = {
  hintCoins: 60,
  snapFreeCoins: 100,
};

const STORAGE_KEY = 'hooptwist_economy_v1';

const DEFAULT_STATE = {
  coins: 150,
  hints: 2,
  snapFree: 1,
  adsRemoved: false,
  starterPackPurchased: false,
  purchasedNonConsumables: [],
};

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_STATE };
    const parsed = JSON.parse(raw);
    return {
      ...DEFAULT_STATE,
      ...parsed,
      purchasedNonConsumables: Array.isArray(parsed.purchasedNonConsumables)
        ? parsed.purchasedNonConsumables
        : [],
    };
  } catch {
    return { ...DEFAULT_STATE };
  }
}

let state = loadState();
const listeners = new Set();
const localizedPrices = new Map();

function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {}
  listeners.forEach((fn) => fn(getEconomyState()));
}

function nativeStoreKit() {
  try {
    const c = window?.Capacitor;
    if (c && c.isNativePlatform && c.isNativePlatform() && c.Plugins && c.Plugins.StoreKit) {
      return c.Plugins.StoreKit;
    }
  } catch {}
  return null;
}

export function getEconomyState() {
  return {
    ...state,
    purchasedNonConsumables: [...state.purchasedNonConsumables],
  };
}

export function subscribeEconomy(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function addCoins(amount) {
  if (amount <= 0) return;
  state.coins += Math.floor(amount);
  saveState();
}

export function spendCoins(amount) {
  if (state.coins < amount) return false;
  state.coins -= amount;
  saveState();
  return true;
}

export function addBoosters({ hints = 0, snapFree = 0 } = {}) {
  state.hints += hints;
  state.snapFree += snapFree;
  saveState();
}

export function consumeHint() {
  if (state.hints > 0) {
    state.hints--;
    saveState();
    return { ok: true, usedStock: true };
  }
  if (state.coins >= ECONOMY_COSTS.hintCoins) {
    state.coins -= ECONOMY_COSTS.hintCoins;
    saveState();
    return { ok: true, usedStock: false, spent: ECONOMY_COSTS.hintCoins };
  }
  return { ok: false, needed: ECONOMY_COSTS.hintCoins };
}

export function consumeSnapFree() {
  if (state.snapFree > 0) {
    state.snapFree--;
    saveState();
    return { ok: true, usedStock: true };
  }
  if (state.coins >= ECONOMY_COSTS.snapFreeCoins) {
    state.coins -= ECONOMY_COSTS.snapFreeCoins;
    saveState();
    return { ok: true, usedStock: false, spent: ECONOMY_COSTS.snapFreeCoins };
  }
  return { ok: false, needed: ECONOMY_COSTS.snapFreeCoins };
}

function applyProductGrant(productId, isRestore = false) {
  const item = IAP_CATALOG.find((p) => p.id === productId);
  if (!item) return false;

  if (item.type === 'non_consumable') {
    const alreadyOwned = state.purchasedNonConsumables.includes(productId);
    if (!alreadyOwned) {
      state.purchasedNonConsumables.push(productId);
    }
    if (item.grant.adsRemoved) state.adsRemoved = true;
    if (item.grant.starterPack) state.starterPackPurchased = true;
    // Only grant bundled consumables once (not repeatedly on restore)
    if (!alreadyOwned && !isRestore) {
      if (item.grant.coins) state.coins += item.grant.coins;
      if (item.grant.hints) state.hints += item.grant.hints;
      if (item.grant.snapFree) state.snapFree += item.grant.snapFree;
    }
    saveState();
    return true;
  }

  // Consumable purchase
  if (!isRestore) {
    if (item.grant.coins) state.coins += item.grant.coins;
    if (item.grant.hints) state.hints += item.grant.hints;
    if (item.grant.snapFree) state.snapFree += item.grant.snapFree;
    saveState();
    return true;
  }
  return false;
}

export function isOwned(productId) {
  return state.purchasedNonConsumables.includes(productId);
}

export function getDisplayPrice(productId) {
  if (localizedPrices.has(productId)) return localizedPrices.get(productId);
  const item = IAP_CATALOG.find((p) => p.id === productId);
  return item ? item.fallbackPrice : '$0.99';
}

export const Store = {
  catalog: IAP_CATALOG,
  get isNative() { return !!nativeStoreKit(); },

  async init() {
    const sk = nativeStoreKit();
    if (!sk) return;
    try {
      // Listen for StoreKit 2 Transaction.updates (Ask-to-Buy, interrupted purchases)
      if (sk.addListener) {
        sk.addListener('transactionUpdate', (data) => {
          if (data && data.productId) {
            applyProductGrant(data.productId, false);
          }
        });
      }
      // Fetch localized product metadata from App Store
      const ids = IAP_CATALOG.map((p) => p.id);
      const res = await sk.getProducts({ productIds: ids });
      if (res && Array.isArray(res.products)) {
        for (const p of res.products) {
          if (p.id && p.displayPrice) localizedPrices.set(p.id, p.displayPrice);
        }
      }
      // Reconcile current non-consumable entitlements on cold launch
      const ent = await sk.getEntitlements();
      if (ent && Array.isArray(ent.productIds)) {
        for (const pid of ent.productIds) {
          applyProductGrant(pid, true);
        }
      }
    } catch (e) {
      console.warn('[iap] init warning', e);
    }
  },

  async purchase(productId) {
    const item = IAP_CATALOG.find((p) => p.id === productId);
    if (!item) return { status: 'error', message: 'Unknown product' };
    if (item.type === 'non_consumable' && isOwned(productId)) {
      return { status: 'already_owned', productId };
    }

    const sk = nativeStoreKit();
    if (sk) {
      try {
        const res = await sk.purchase({ productId });
        if (res && res.status === 'purchased') {
          applyProductGrant(productId, false);
          return { status: 'purchased', productId };
        }
        return res || { status: 'cancelled' };
      } catch (e) {
        return { status: 'error', message: e?.message || 'Purchase failed' };
      }
    }

    // Browser / Playwright QA fallback mock purchase
    applyProductGrant(productId, false);
    return { status: 'purchased', productId, mock: true };
  },

  async restorePurchases() {
    const sk = nativeStoreKit();
    if (sk) {
      try {
        const res = await sk.restorePurchases();
        const ids = (res && Array.isArray(res.productIds)) ? res.productIds : [];
        for (const pid of ids) {
          applyProductGrant(pid, true);
        }
        return { status: 'restored', productIds: ids };
      } catch (e) {
        return { status: 'error', message: e?.message || 'Restore failed' };
      }
    }

    // Browser preview mock restore: reconciles any owned non-consumables cleanly
    saveState();
    return {
      status: 'restored',
      productIds: [...state.purchasedNonConsumables],
      mock: true,
    };
  },
};
