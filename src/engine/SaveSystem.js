import { ECONOMY, ACHIEVEMENTS, getUpgradeCost } from '../data/economy.js';
import { ITEM_BY_ID, STARTER_ITEMS, ITEMS } from '../data/items.js';

const STORAGE_KEY = 'sosed_ya_neigboar_save_v2';

function todayKey(offsetDays = 0) {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return d.toISOString().slice(0, 10);
}

export class SaveSystem {
  constructor() {
    this.cloud = null;
    this._saveTimer = null;
    this._cloudDirty = false;
    this._savingCloud = false;
    this.listeners = new Set();
    this.data = this._defaults();
    this.loadLocal();
    this.syncDerived();
  }

  _defaults() {
    const stats = {};
    for (const a of ACHIEVEMENTS) stats[a.stat] = 0;
    const upgrades = {};
    for (const it of ITEMS) upgrades[it.id] = 1;
    return {
      version: 2,
      coins: ECONOMY.startingCoins,
      highestUnlocked: 1,
      stars: {},
      unlockedItems: [...STARTER_ITEMS],
      upgrades,
      recipes: [],
      achievementsClaimed: [],
      stats,
      daily: { lastDay: '', streak: 0 },
      settings: { sound: true, quality: 'auto' },
      langSaved: null,
      tutorialSeen: false,
      updatedAt: Date.now()
    };
  }

  _mergeLoaded(raw) {
    const base = this._defaults();
    if (!raw || typeof raw !== 'object') return base;
    const out = { ...base, ...raw };
    out.coins = Number.isFinite(raw.coins) ? Math.max(0, Math.round(raw.coins)) : base.coins;
    out.highestUnlocked = Math.max(1, Math.min(20, Math.round(raw.highestUnlocked || 1)));
    out.stars = (raw.stars && typeof raw.stars === 'object') ? { ...raw.stars } : {};
    out.unlockedItems = Array.from(new Set([...STARTER_ITEMS, ...(Array.isArray(raw.unlockedItems) ? raw.unlockedItems.filter((id) => ITEM_BY_ID[id]) : [])]));
    out.upgrades = { ...base.upgrades, ...(raw.upgrades || {}) };
    for (const k of Object.keys(out.upgrades)) out.upgrades[k] = Math.max(1, Math.min(5, Number(out.upgrades[k]) || 1));
    out.recipes = Array.isArray(raw.recipes) ? Array.from(new Set(raw.recipes)) : [];
    out.achievementsClaimed = Array.isArray(raw.achievementsClaimed) ? Array.from(new Set(raw.achievementsClaimed)) : [];
    out.stats = { ...base.stats, ...(raw.stats && typeof raw.stats === 'object' ? raw.stats : {}) };
    for (const k of Object.keys(base.stats)) out.stats[k] = Math.max(0, Number(out.stats[k]) || 0);
    out.daily = { ...base.daily, ...(raw.daily || {}) };
    out.settings = { ...base.settings, ...(raw.settings || {}) };
    return out;
  }

  loadLocal() {
    try {
      const ls = globalThis.localStorage;
      if (!ls) return;
      const txt = ls.getItem(STORAGE_KEY);
      if (txt) this.data = this._mergeLoaded(JSON.parse(txt));
    } catch (_) { /* повреждённый или недоступный localStorage — работаем на дефолтах */ }
  }

  saveLocal() {
    this.data.updatedAt = Date.now();
    try {
      const ls = globalThis.localStorage;
      if (ls) ls.setItem(STORAGE_KEY, JSON.stringify(this.data));
    } catch (_) { /* ignore quota / private mode */ }
    for (const fn of this.listeners) {
      try { fn(this.data); } catch (_) { /* listener safe */ }
    }
  }

  subscribe(fn) { this.listeners.add(fn); return () => this.listeners.delete(fn); }

  persist() {
    this.saveLocal();
    this.scheduleCloud();
  }

  // ---- Cloud via Yandex player ----
  attachCloud(playerAdapter) {
    this.cloud = playerAdapter;
    if (!this.cloud) return Promise.resolve();
    return Promise.resolve()
      .then(() => this.cloud.getData())
      .then((cloudData) => {
        if (cloudData && typeof cloudData === 'object' && (cloudData.data || cloudData.coins || cloudData.version)) {
          const incoming = this._mergeLoaded(cloudData.data || cloudData);
          this.data = SaveSystem.mergeTwo(this.data, incoming);
          this.saveLocal();
        }
        this.persist();
        return true;
      })
      .catch(() => false);
  }

  static mergeTwo(a, b) {
    const merged = { ...a };
    merged.coins = Math.max(a.coins || 0, b.coins || 0);
    merged.highestUnlocked = Math.max(a.highestUnlocked || 1, b.highestUnlocked || 1);
    merged.stars = { ...a.stars };
    for (const [k, v] of Object.entries(b.stars || {})) merged.stars[k] = Math.max(merged.stars[k] || 0, v || 0);
    merged.unlockedItems = Array.from(new Set([...(a.unlockedItems || []), ...(b.unlockedItems || [])]));
    merged.recipes = Array.from(new Set([...(a.recipes || []), ...(b.recipes || [])]));
    merged.achievementsClaimed = Array.from(new Set([...(a.achievementsClaimed || []), ...(b.achievementsClaimed || [])]));
    merged.upgrades = { ...a.upgrades };
    for (const [k, v] of Object.entries(b.upgrades || {})) merged.upgrades[k] = Math.max(merged.upgrades[k] || 1, v || 1);
    merged.stats = { ...a.stats };
    for (const [k, v] of Object.entries(b.stats || {})) merged.stats[k] = Math.max(merged.stats[k] || 0, v || 0);
    merged.settings = { ...(a.settings || {}), ...((b.updatedAt || 0) > (a.updatedAt || 0) ? (b.settings || {}) : {}) };
    merged.daily = ((b.daily?.lastDay || '') > (a.daily?.lastDay || '')) ? { ...b.daily } : { ...a.daily };
    merged.updatedAt = Math.max(a.updatedAt || 0, b.updatedAt || 0);
    SaveSystem.applyDerived(merged);
    return merged;
  }

  scheduleCloud() {
    if (!this.cloud) return;
    this._cloudDirty = true;
    if (this._saveTimer) clearTimeout(this._saveTimer);
    this._saveTimer = setTimeout(() => this.flushCloud(), 3000);
  }

  async flushCloud() {
    if (this._cloudDirty) { /* выгружаем */ }
    if (!this.cloud || !this._cloudDirty) return;
    if (this._savingCloud) return;
    this._savingCloud = true;
    try {
      const payload = JSON.parse(JSON.stringify(this.data));
      if (JSON.stringify(payload).length < 190000) {
        await this.cloud.setData(payload, true);
        this._cloudDirty = false;
      }
    } catch (_) { /* сеть/плеер недоступен — локальный сейв цел */ }
    this._savingCloud = false;
  }

  // ---- Данные и производные ----
  syncDerived() { SaveSystem.applyDerived(this.data); }

  static applyDerived(d) {
    let total = 0, perfect = 0, completed = 0;
    for (const v of Object.values(d.stars || {})) {
      const s = Math.max(0, Math.min(3, Number(v) || 0));
      total += s;
      if (s === 3) perfect += 1;
      if (s > 0) completed += 1;
    }
    d.stats.totalStars = Math.max(d.stats.totalStars || 0, total);
    d.stats.perfectLevels = Math.max(d.stats.perfectLevels || 0, perfect);
    d.stats.levelsCompleted = Math.max(d.stats.levelsCompleted || 0, completed);
    d.stats.recipesDiscovered = Math.max(d.stats.recipesDiscovered || 0, (d.recipes || []).length);
    d.stats.itemsUnlocked = Math.max(d.stats.itemsUnlocked || 0, (d.unlockedItems || []).length);
  }

  addCoins(n) {
    this.data.coins = Math.max(0, Math.round(this.data.coins + n));
    this.persist();
  }

  spendCoins(n) {
    if (this.data.coins < n) return false;
    this.data.coins -= n;
    this.persist();
    return true;
  }

  getStars(levelId) { return this.data.stars[levelId] || 0; }

  computeStars(level, score) {
    const th = level.starScore || [300, 700, 1200];
    let s = 0;
    for (const t of th) if (score >= t) s++;
    return Math.max(1, Math.min(3, s));
  }

  recordLevelWin(level, score) {
    const earnedStars = this.computeStars(level, score);
    const prevStars = this.getStars(level.id);
    const firstClear = prevStars === 0;
    let coins = firstClear ? (level.coins || 120) + ECONOMY.firstClearBonus : ECONOMY.replayCoins;
    coins += Math.max(0, earnedStars - prevStars) * ECONOMY.starBonus;
    this.data.stars[level.id] = Math.max(prevStars, earnedStars);
    this.data.highestUnlocked = Math.max(this.data.highestUnlocked, Math.min(20, level.id + 1));
    this.data.coins += coins;
    this.persist();
    return { coinsEarned: coins, stars: earnedStars, prevStars, firstClear };
  }

  isItemOwned(itemId) { return this.data.unlockedItems.includes(itemId); }

  buyItem(itemId) {
    const it = ITEM_BY_ID[itemId];
    if (!it) return { ok: false, reason: 'unknown' };
    if (this.isItemOwned(itemId)) return { ok: false, reason: 'owned' };
    if (!this.spendCoins(it.price || 500)) return { ok: false, reason: 'coins' };
    this.data.unlockedItems.push(itemId);
    this.persist();
    return { ok: true };
  }

  unlockItemFree(itemId) {
    if (!ITEM_BY_ID[itemId] || this.isItemOwned(itemId)) return false;
    this.data.unlockedItems.push(itemId);
    this.persist();
    return true;
  }

  getUpgradeLevel(itemId) { return this.data.upgrades[itemId] || 1; }
  getUpgradeCost(itemId) {
    const lvl = this.getUpgradeLevel(itemId);
    return getUpgradeCost(ITEM_BY_ID[itemId], lvl);
  }

  buyUpgrade(itemId) {
    const it = ITEM_BY_ID[itemId];
    if (!it || !this.isItemOwned(itemId)) return { ok: false, reason: 'locked' };
    const lvl = this.getUpgradeLevel(itemId);
    if (lvl >= 5) return { ok: false, reason: 'max' };
    const cost = getUpgradeCost(it, lvl);
    if (!this.spendCoins(cost)) return { ok: false, reason: 'coins' };
    this.data.upgrades[itemId] = lvl + 1;
    this.addStat('upgradeLevelsBought', 1);
    this.persist();
    return { ok: true, level: lvl + 1, cost };
  }

  addStat(key, delta = 1) {
    this.data.stats[key] = (this.data.stats[key] || 0) + delta;
    SaveSystem.applyDerived(this.data);
    this.persist();
    return this.data.stats[key];
  }

  setMaxStat(key, value) {
    if ((this.data.stats[key] || 0) < value) {
      this.data.stats[key] = value;
      this.persist();
    }
    return this.data.stats[key];
  }

  discoverRecipe(recipeId) {
    if (!this.data.recipes.includes(recipeId)) {
      this.data.recipes.push(recipeId);
      this.data.stats.recipesDiscovered = this.data.recipes.length;
      this.persist();
      return true;
    }
    return false;
  }

  achievementState(a) {
    const value = this.data.stats[a.stat] || 0;
    const claimed = this.data.achievementsClaimed.includes(a.id);
    const ready = !claimed && value >= a.target;
    return { value, claimed, ready };
  }

  claimAchievement(id) {
    const a = ACHIEVEMENTS.find((x) => x.id === id);
    if (!a) return { ok: false };
    const st = this.achievementState(a);
    if (!st.ready) return { ok: false };
    this.data.achievementsClaimed.push(id);
    this.data.coins += a.reward;
    this.persist();
    return { ok: true, reward: a.reward };
  }

  canClaimDaily() { return this.data.daily.lastDay !== todayKey(0); }

  claimDaily() {
    if (!this.canClaimDaily()) return { ok: false, reason: 'already' };
    const yesterday = todayKey(-1);
    const prevDay = this.data.daily.lastDay;
    const nextStreak = prevDay === yesterday ? ((this.data.daily.streak || 0) % ECONOMY.dailyRewards.length) + 1 : 1;
    const reward = ECONOMY.dailyRewards[nextStreak - 1] || ECONOMY.dailyRewards[0];
    this.data.daily.lastDay = todayKey(0);
    this.data.daily.streak = nextStreak;
    this.data.coins += reward;
    this.persist();
    return { ok: true, reward, streak: nextStreak };
  }
}
