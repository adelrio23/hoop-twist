// ---------------------------------------------------------------------------
// Hoop Twist — StoreKit 2 Native IAP Bridge, §14 Economy State & Hoop Themes
// ---------------------------------------------------------------------------

export const BUNDLE_ID = 'com.riverdevelopment.hooptwist';

export const ECONOMY_COSTS = {
  hintCoins: 80,
  snapFreeCoins: 100,
};

export const ECONOMY_PAYOUTS = {
  campaignWinBase: 5,
  dailyWinBase: 10,
  parBonus: 2,
  comboStep: 1,
  comboCap: 2,
  shopRewardedCoins: 35,
};

export const HOOP_THEMES = [
  {
    id: 'emerald_atelier',
    name: 'Emerald Atelier',
    subtitle: 'Default velvet & brass',
    price: 0,
    exclusive: false,
    swatches: ['#FF4D6D', '#FFC845', '#2BD9FF'],
    specAlpha: 0.68,
    backdrop: {
      center: '#144536',
      mid: '#0C2E24',
      edge: '#061A15',
      bloom1: 'rgba(232, 196, 106, 0.16)',
      bloom2: 'rgba(64, 214, 170, 0.13)',
      motes: ['#F7E2A0', '#E8C46A', '#7FFFD4'],
    },
    pedestal: {
      center: '#123B2F',
      mid: '#09221B',
      edge: '#04120E',
      rim1: 'rgba(247, 226, 160, 0.64)',
      rim2: 'rgba(201, 154, 59, 0.34)',
      rim3: 'rgba(232, 196, 106, 0.52)',
      groove: 'rgba(232, 196, 106, 0.10)',
    },
    palettes: [
      { name: 'ruby',      base: '#FF4D6D', hi: '#FFC4D0', mid: '#D9234B', dark: '#6E0820', glow: 'rgba(255,77,109,0.58)' },
      { name: 'sapphire',  base: '#2BD9FF', hi: '#C7F6FF', mid: '#00A3D1', dark: '#044C66', glow: 'rgba(43,217,255,0.58)' },
      { name: 'champagne', base: '#FFC845', hi: '#FFF5C2', mid: '#DE960B', dark: '#6E4200', glow: 'rgba(255,200,69,0.60)' },
      { name: 'amethyst',  base: '#C07CFF', hi: '#EEDBFF', mid: '#8C3EE8', dark: '#3F1275', glow: 'rgba(192,124,255,0.56)' },
      { name: 'tangerine', base: '#FF7D3B', hi: '#FFD6BF', mid: '#D94D0E', dark: '#6E2000', glow: 'rgba(255,125,59,0.56)' },
      { name: 'rose',      base: '#FF70B8', hi: '#FFD4EA', mid: '#D43589', dark: '#690D3F', glow: 'rgba(255,112,184,0.56)' },
      { name: 'jade',      base: '#5CF2B8', hi: '#D4FFED', mid: '#1EC284', dark: '#08593A', glow: 'rgba(92,242,184,0.56)' },
    ],
  },
  {
    id: 'royal_garnet',
    name: 'Royal Garnet',
    subtitle: 'Mahogany & gilded brass',
    price: 400,
    exclusive: false,
    swatches: ['#FF9E3D', '#FF4D6D', '#3CD6BC'],
    specAlpha: 0.70,
    backdrop: {
      center: '#4A2132',
      mid: '#26101A',
      edge: '#11060B',
      bloom1: 'rgba(255, 178, 86, 0.18)',
      bloom2: 'rgba(255, 77, 109, 0.14)',
      motes: ['#FFD17A', '#FF8BA7', '#7FFFD4'],
    },
    pedestal: {
      center: '#361724',
      mid: '#1F0C15',
      edge: '#0E0509',
      rim1: 'rgba(255, 214, 138, 0.60)',
      rim2: 'rgba(180, 95, 58, 0.30)',
      rim3: 'rgba(255, 138, 101, 0.44)',
      groove: 'rgba(255, 206, 145, 0.09)',
    },
    palettes: [
      { name: 'amber',    base: '#FF9E3D', hi: '#FFE2B3', mid: '#D96D12', dark: '#6E3100', glow: 'rgba(255,158,61,0.58)' },
      { name: 'teal',     base: '#3CD6BC', hi: '#C2FFF2', mid: '#12A88F', dark: '#045245', glow: 'rgba(60,214,188,0.55)' },
      { name: 'crimson',  base: '#FF4D6D', hi: '#FFC2CE', mid: '#D11F45', dark: '#6B071E', glow: 'rgba(255,77,109,0.55)' },
      { name: 'sunburst', base: '#FFD147', hi: '#FFF6BF', mid: '#D99B00', dark: '#6E4B00', glow: 'rgba(255,209,71,0.55)' },
      { name: 'rose',     base: '#F071B8', hi: '#FFD1EB', mid: '#C23E89', dark: '#611440', glow: 'rgba(240,113,184,0.55)' },
      { name: 'copper',   base: '#E87A54', hi: '#FFD5C4', mid: '#BA4C27', dark: '#5E200B', glow: 'rgba(232,122,84,0.55)' },
      { name: 'cobalt',   base: '#5E9BFF', hi: '#C9E0FF', mid: '#2D6BD9', dark: '#11306E', glow: 'rgba(94,155,255,0.55)' },
    ],
  },
  {
    id: 'midnight_cobalt',
    name: 'Midnight Cobalt',
    subtitle: 'Sapphire & brushed silver',
    price: 900,
    exclusive: false,
    swatches: ['#3CE4F5', '#FFD166', '#FF6B9D'],
    specAlpha: 0.72,
    backdrop: {
      center: '#133154',
      mid: '#091A30',
      edge: '#040B17',
      bloom1: 'rgba(130, 224, 255, 0.16)',
      bloom2: 'rgba(255, 209, 102, 0.14)',
      motes: ['#B8F3FF', '#FFE48F', '#D9E8FF'],
    },
    pedestal: {
      center: '#102947',
      mid: '#081629',
      edge: '#030A14',
      rim1: 'rgba(198, 226, 255, 0.56)',
      rim2: 'rgba(72, 134, 198, 0.30)',
      rim3: 'rgba(255, 220, 128, 0.40)',
      groove: 'rgba(180, 220, 255, 0.09)',
    },
    palettes: [
      { name: 'lagoon',  base: '#3CE4F5', hi: '#CCF9FF', mid: '#12AEC2', dark: '#05515E', glow: 'rgba(60,228,245,0.58)' },
      { name: 'citrine', base: '#FFD166', hi: '#FFF5CC', mid: '#D99E26', dark: '#6E4C08', glow: 'rgba(255,209,102,0.58)' },
      { name: 'blossom', base: '#FF6B9D', hi: '#FFD1E1', mid: '#D63870', dark: '#6B1032', glow: 'rgba(255,107,157,0.56)' },
      { name: 'jade',    base: '#2EF0A6', hi: '#C7FFE8', mid: '#0EB878', dark: '#045737', glow: 'rgba(46,240,166,0.56)' },
      { name: 'silver',  base: '#D6E6FF', hi: '#FFFFFF', mid: '#8CA6CC', dark: '#3A4B66', glow: 'rgba(214,230,255,0.56)' },
      { name: 'coral',   base: '#FF8A5B', hi: '#FFD8C7', mid: '#D95829', dark: '#6E260C', glow: 'rgba(255,138,91,0.56)' },
      { name: 'orchid',  base: '#B87DFF', hi: '#EBD9FF', mid: '#8446D6', dark: '#3E1770', glow: 'rgba(184,125,255,0.56)' },
    ],
  },
  {
    id: 'cyber_chrome',
    name: 'Cyber Chrome',
    subtitle: 'Carbon slate & high-volt',
    price: 1800,
    exclusive: false,
    swatches: ['#00F5FF', '#FF2AE6', '#C8FF2E'],
    specAlpha: 0.78,
    backdrop: {
      center: '#172536',
      mid: '#0B131E',
      edge: '#04080E',
      bloom1: 'rgba(0, 245, 255, 0.16)',
      bloom2: 'rgba(255, 42, 230, 0.15)',
      motes: ['#00F5FF', '#FF66F0', '#D4FF4D'],
    },
    pedestal: {
      center: '#14202E',
      mid: '#0A111A',
      edge: '#04070D',
      rim1: 'rgba(0, 245, 255, 0.62)',
      rim2: 'rgba(104, 138, 178, 0.30)',
      rim3: 'rgba(255, 42, 230, 0.50)',
      groove: 'rgba(0, 245, 255, 0.10)',
    },
    palettes: [
      { name: 'neonpink', base: '#FF2AE6', hi: '#FFC4FA', mid: '#C40EB2', dark: '#5E0457', glow: 'rgba(255,42,230,0.62)' },
      { name: 'voltcyan', base: '#00F5FF', hi: '#C9FDFF', mid: '#00B2C9', dark: '#005261', glow: 'rgba(0,245,255,0.62)' },
      { name: 'acidlime', base: '#C8FF2E', hi: '#F1FFBA', mid: '#91C900', dark: '#456100', glow: 'rgba(200,255,46,0.58)' },
      { name: 'laserred', base: '#FF3D68', hi: '#FFC4D2', mid: '#CC1440', dark: '#66051E', glow: 'rgba(255,61,104,0.58)' },
      { name: 'hyperorg', base: '#FF881F', hi: '#FFD9B8', mid: '#D45B00', dark: '#692A00', glow: 'rgba(255,136,31,0.58)' },
      { name: 'iceblue',  base: '#47A8FF', hi: '#CCE6FF', mid: '#1B75CC', dark: '#093866', glow: 'rgba(71,168,255,0.58)' },
      { name: 'uvviolet', base: '#9B75FF', hi: '#E2D6FF', mid: '#6A3CE0', dark: '#2E1075', glow: 'rgba(155,117,255,0.60)' },
    ],
  },
  {
    id: 'obsidian_luxe',
    name: 'Obsidian Luxe',
    subtitle: '24K gold & diamond cut',
    price: 3000,
    exclusive: false,
    swatches: ['#FFD56B', '#E6EEFF', '#FF4B73'],
    specAlpha: 0.78,
    backdrop: {
      center: '#29221A',
      mid: '#14100D',
      edge: '#070605',
      bloom1: 'rgba(255, 213, 107, 0.17)',
      bloom2: 'rgba(230, 238, 255, 0.11)',
      motes: ['#FFE299', '#F5F0E6', '#FF99B4'],
    },
    pedestal: {
      center: '#1F1A14',
      mid: '#110E0B',
      edge: '#060504',
      rim1: 'rgba(255, 216, 118, 0.72)',
      rim2: 'rgba(158, 124, 62, 0.36)',
      rim3: 'rgba(245, 236, 214, 0.46)',
      groove: 'rgba(255, 216, 118, 0.10)',
    },
    palettes: [
      { name: 'gold24k',  base: '#FFD56B', hi: '#FFF7D6', mid: '#D49A1F', dark: '#694704', glow: 'rgba(255,213,107,0.64)' },
      { name: 'platinum', base: '#D6E4FF', hi: '#FFFFFF', mid: '#92A8CC', dark: '#3D4B66', glow: 'rgba(214,228,255,0.60)' },
      { name: 'ruby',     base: '#FF4B73', hi: '#FFC4D2', mid: '#C91C45', dark: '#63081F', glow: 'rgba(255,75,115,0.58)' },
      { name: 'sapphire', base: '#4C9EFF', hi: '#C9E2FF', mid: '#1F6BD4', dark: '#0B3066', glow: 'rgba(76,158,255,0.58)' },
      { name: 'emerald',  base: '#38E8A8', hi: '#C7FFE9', mid: '#14B07A', dark: '#065237', glow: 'rgba(56,232,168,0.58)' },
      { name: 'rosegold', base: '#FFA194', hi: '#FFE0DB', mid: '#D46B5E', dark: '#692C25', glow: 'rgba(255,161,148,0.58)' },
      { name: 'amethyst', base: '#C280FF', hi: '#EED9FF', mid: '#8C44D4', dark: '#411869', glow: 'rgba(194,128,255,0.58)' },
    ],
  },
  {
    id: 'aurora_prism',
    name: 'Aurora Prism',
    subtitle: 'Starter Pack exclusive',
    price: null,
    exclusive: true,
    unlockedBy: BUNDLE_ID + '.starter_pack',
    swatches: ['#58F7FF', '#6EFFB8', '#FFE066'],
    specAlpha: 0.80,
    backdrop: {
      center: '#133E4A',
      mid: '#09222C',
      edge: '#041017',
      bloom1: 'rgba(110, 255, 184, 0.18)',
      bloom2: 'rgba(88, 247, 255, 0.16)',
      motes: ['#6EFFB8', '#8AF7FF', '#FFE699'],
    },
    pedestal: {
      center: '#113540',
      mid: '#081D26',
      edge: '#030D14',
      rim1: 'rgba(110, 255, 184, 0.64)',
      rim2: 'rgba(88, 247, 255, 0.36)',
      rim3: 'rgba(255, 224, 102, 0.52)',
      groove: 'rgba(138, 247, 255, 0.10)',
    },
    palettes: [
      { name: 'auroracyan',  base: '#58F7FF', hi: '#D9FEFF', mid: '#1AB8D4', dark: '#085366', glow: 'rgba(88,247,255,0.62)' },
      { name: 'borealmint',  base: '#6EFFB8', hi: '#D9FFEC', mid: '#24C77B', dark: '#0A5E37', glow: 'rgba(110,255,184,0.62)' },
      { name: 'solarice',    base: '#FFE066', hi: '#FFF8D1', mid: '#D9AD26', dark: '#6B5208', glow: 'rgba(255,224,102,0.60)' },
      { name: 'starpink',    base: '#FF6BD6', hi: '#FFD4F3', mid: '#D432A8', dark: '#691051', glow: 'rgba(255,107,214,0.60)' },
      { name: 'glacier',     base: '#6EB5FF', hi: '#D6EAFF', mid: '#327DD4', dark: '#113A69', glow: 'rgba(110,181,255,0.58)' },
      { name: 'nebula',      base: '#FF8570', hi: '#FFD9D1', mid: '#D44F3B', dark: '#691F14', glow: 'rgba(255,133,112,0.58)' },
      { name: 'prismviolet', base: '#B47BFF', hi: '#ECDBFF', mid: '#7E42DB', dark: '#39156E', glow: 'rgba(180,123,255,0.62)' },
    ],
  },
];

export const IAP_CATALOG = [
  {
    id: BUNDLE_ID + '.starter_pack',
    name: 'Starter Pack',
    subtitle: 'Remove Ads + Aurora Prism Theme + 500 Coins',
    type: 'non_consumable',
    badge: 'BEST VALUE',
    fallbackPrice: '$2.99',
    grant: { adsRemoved: true, unlockTheme: 'aurora_prism', coins: 500, starterPack: true },
  },
  {
    id: BUNDLE_ID + '.remove_ads',
    name: 'Remove Ads',
    subtitle: 'No interstitial ads forever',
    type: 'non_consumable',
    badge: 'NO ADS',
    fallbackPrice: '$3.99',
    grant: { adsRemoved: true },
  },
  {
    id: BUNDLE_ID + '.coins_small',
    name: 'Coin Pouch',
    subtitle: '350 Gold Coins',
    type: 'consumable',
    badge: null,
    fallbackPrice: '$0.99',
    grant: { coins: 350 },
  },
  {
    id: BUNDLE_ID + '.coins_medium',
    name: 'Coin Chest',
    subtitle: '1,300 Gold Coins',
    type: 'consumable',
    badge: 'POPULAR',
    fallbackPrice: '$2.99',
    grant: { coins: 1300 },
  },
  {
    id: BUNDLE_ID + '.coins_large',
    name: 'Mega Vault',
    subtitle: '3,800 Gold Coins',
    type: 'consumable',
    badge: 'BEST COINS',
    fallbackPrice: '$6.99',
    grant: { coins: 3800 },
  },
];

const STORAGE_KEY = 'hooptwist_economy_v2';

export const DEFAULT_ECONOMY_STATE = {
  coins: 15,
  hints: 1,
  snapFree: 0,
  adsRemoved: false,
  starterPackPurchased: false,
  purchasedNonConsumables: [],
  unlockedThemes: ['emerald_atelier'],
  equippedTheme: 'emerald_atelier',
};

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return {
        ...DEFAULT_ECONOMY_STATE,
        purchasedNonConsumables: [],
        unlockedThemes: ['emerald_atelier'],
      };
    }
    const parsed = JSON.parse(raw);
    const unlocked = Array.isArray(parsed.unlockedThemes)
      ? Array.from(new Set(['emerald_atelier', ...parsed.unlockedThemes]))
      : ['emerald_atelier'];
    const equipped = unlocked.includes(parsed.equippedTheme) ? parsed.equippedTheme : 'emerald_atelier';
    return {
      ...DEFAULT_ECONOMY_STATE,
      ...parsed,
      purchasedNonConsumables: Array.isArray(parsed.purchasedNonConsumables)
        ? parsed.purchasedNonConsumables
        : [],
      unlockedThemes: unlocked,
      equippedTheme: equipped,
    };
  } catch {
    return {
      ...DEFAULT_ECONOMY_STATE,
      purchasedNonConsumables: [],
      unlockedThemes: ['emerald_atelier'],
    };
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
    unlockedThemes: [...state.unlockedThemes],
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

export function getActiveTheme() {
  return HOOP_THEMES.find((t) => t.id === state.equippedTheme) || HOOP_THEMES[0];
}

export function isThemeUnlocked(themeId) {
  return state.unlockedThemes.includes(themeId);
}

export function equipTheme(themeId) {
  if (!state.unlockedThemes.includes(themeId)) return false;
  state.equippedTheme = themeId;
  saveState();
  return true;
}

export function purchaseTheme(themeId) {
  const theme = HOOP_THEMES.find((t) => t.id === themeId);
  if (!theme) return { ok: false, reason: 'unknown' };
  if (state.unlockedThemes.includes(themeId)) {
    state.equippedTheme = themeId;
    saveState();
    return { ok: true, alreadyUnlocked: true };
  }
  if (theme.exclusive || theme.price === null) {
    return { ok: false, reason: 'exclusive' };
  }
  if (state.coins < theme.price) {
    return { ok: false, reason: 'insufficient_coins', needed: theme.price };
  }
  state.coins -= theme.price;
  state.unlockedThemes.push(themeId);
  state.equippedTheme = themeId;
  saveState();
  return { ok: true, spent: theme.price };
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
    if (item.grant.unlockTheme && !state.unlockedThemes.includes(item.grant.unlockTheme)) {
      state.unlockedThemes.push(item.grant.unlockTheme);
      if (!isRestore) {
        state.equippedTheme = item.grant.unlockTheme;
      }
    }
    if (!alreadyOwned && !isRestore) {
      if (item.grant.coins) state.coins += item.grant.coins;
      if (item.grant.hints) state.hints += item.grant.hints;
      if (item.grant.snapFree) state.snapFree += item.grant.snapFree;
    }
    saveState();
    return true;
  }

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
      if (sk.addListener) {
        sk.addListener('transactionUpdate', (data) => {
          if (data && data.productId) {
            applyProductGrant(data.productId, false);
          }
        });
      }
      const ids = IAP_CATALOG.map((p) => p.id);
      const res = await sk.getProducts({ productIds: ids });
      if (res && Array.isArray(res.products)) {
        for (const p of res.products) {
          if (p.id && p.displayPrice) localizedPrices.set(p.id, p.displayPrice);
        }
      }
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

    for (const pid of state.purchasedNonConsumables) {
      applyProductGrant(pid, true);
    }
    saveState();
    return {
      status: 'restored',
      productIds: [...state.purchasedNonConsumables],
      mock: true,
    };
  },
};

export function computeLevelWinCoins({
  isDailyMode = false,
  levelNum = 1,
  todayKey = '',
  beatPar = false,
  maxCombo = 1,
  progress = {},
} = {}) {
  if (isDailyMode) {
    const alreadyCleared = !!todayKey && progress.lastDailyDate === todayKey;
    const prevParEarned = !!todayKey && progress.lastDailyParDate === todayKey;
    if (alreadyCleared) {
      const parDelta = beatPar && !prevParEarned ? ECONOMY_PAYOUTS.parBonus : 0;
      return {
        coins: parDelta,
        baseCoins: 0,
        parBonus: parDelta,
        comboBonus: 0,
        isReplay: true,
        parEarnedNow: prevParEarned || beatPar,
      };
    }
    const baseCoins = ECONOMY_PAYOUTS.dailyWinBase;
    const parBonus = beatPar ? ECONOMY_PAYOUTS.parBonus : 0;
    const comboBonus = Math.min(
      ECONOMY_PAYOUTS.comboCap,
      Math.max(0, (maxCombo - 1) * ECONOMY_PAYOUTS.comboStep)
    );
    return {
      coins: baseCoins + parBonus + comboBonus,
      baseCoins,
      parBonus,
      comboBonus,
      isReplay: false,
      parEarnedNow: beatPar,
    };
  }

  const clearedLevels = progress.clearedLevels || {};
  const existing = clearedLevels[levelNum];
  const alreadyCleared =
    !!existing || (typeof progress.level === 'number' && levelNum < progress.level);
  const prevParEarned = !!(existing && existing.parEarned);

  if (alreadyCleared) {
    const parDelta = beatPar && !prevParEarned ? ECONOMY_PAYOUTS.parBonus : 0;
    return {
      coins: parDelta,
      baseCoins: 0,
      parBonus: parDelta,
      comboBonus: 0,
      isReplay: true,
      parEarnedNow: prevParEarned || beatPar,
    };
  }

  const baseCoins = ECONOMY_PAYOUTS.campaignWinBase;
  const parBonus = beatPar ? ECONOMY_PAYOUTS.parBonus : 0;
  const comboBonus = Math.min(
    ECONOMY_PAYOUTS.comboCap,
    Math.max(0, (maxCombo - 1) * ECONOMY_PAYOUTS.comboStep)
  );
  return {
    coins: baseCoins + parBonus + comboBonus,
    baseCoins,
    parBonus,
    comboBonus,
    isReplay: false,
    parEarnedNow: beatPar,
  };
}
