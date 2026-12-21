import { ECONOMY } from '../data/economy.js';
import { t, setLanguage, hasExplicitLanguage } from '../data/i18n.js';

function timeoutPromise(ms, value = null) {
  return new Promise((resolve) => {
    const id = setTimeout(() => resolve(value), ms);
    if (id && id.unref) id.unref();
  });
}

export class YandexBridge {
  constructor() {
    this.ysdk = null;
    this.player = null;
    this.isAvailable = false;
    this.initialized = false;
    this.loadingReadySent = false;
    this.gameplayActive = false;
    this.lastFullscreenAt = -99999;
    this.onPauseRequest = null; // (pausedByAd: boolean, reason: string) => void
    this.onResumeRequest = null;
    this.onToast = null;
    this._bindWindowPause();
  }

  _bindWindowPause() {
    if (typeof window === 'undefined') return;
    window.addEventListener('game_api_pause', () => {
      if (this.onPauseRequest) this.onPauseRequest(true, 'sdk_pause');
    });
    window.addEventListener('game_api_resume', () => {
      if (this.onResumeRequest) this.onResumeRequest('sdk_resume');
    });
  }

  async init(timeoutMs = 2800) {
    if (this.initialized) return this.isAvailable;
    this.initialized = true;
    if (typeof window === 'undefined' || typeof document === 'undefined') return false;

    try {
      // Загружаем относительный путь sdk.js — работает на Яндекс.Играх (sdk.js отдаётся платформой), а офлайн спокойно падает по таймауту.
      const loaded = await Promise.race([
        new Promise((resolve) => {
          const s = document.createElement('script');
          s.src = 'sdk.js';
          s.async = true;
          let done = false;
          const finish = (ok) => { if (!done) { done = true; resolve(ok); } };
          s.onload = () => finish(typeof window.YaGames !== 'undefined');
          s.onerror = () => finish(false);
          (document.head || document.body || document.documentElement).appendChild(s);
        }),
        timeoutPromise(timeoutMs, false)
      ]);

      if ((loaded || window.YaGames) && window.YaGames && typeof window.YaGames.init === 'function') {
        const ysdk = await Promise.race([
          window.YaGames.init().catch(() => null),
          timeoutPromise(2500, null)
        ]);
        if (ysdk) {
          this.ysdk = ysdk;
          this.isAvailable = true;
          try {
            const lang = ysdk?.environment?.i18n?.lang;
            if (!hasExplicitLanguage() && lang) setLanguage(lang, false);
          } catch (_) { /* ignore */ }
          try {
            if (typeof ysdk.getPlayer === 'function') {
              const pl = await Promise.race([ysdk.getPlayer({ scopes: false }).catch(() => null), timeoutPromise(2500, null)]);
              if (pl) this.player = pl;
            }
          } catch (_) { this.player = null; }
          // Пауза при системных диалогах выбора аккаунта Яндекса (если API поддерживает)
          try {
            if (typeof ysdk.on === 'function') {
              ysdk.on('ACCOUNT_SELECTION_DIALOG_OPENED', () => this.onPauseRequest && this.onPauseRequest(true, 'account_dialog'));
              ysdk.on('ACCOUNT_SELECTION_DIALOG_CLOSED', () => this.onResumeRequest && this.onResumeRequest('account_dialog'));
            }
          } catch (_) { /* optional events */ }
        }
      }
    } catch (_) {
      this.isAvailable = false;
      this.ysdk = null;
    }
    return this.isAvailable;
  }

  getPlayerAdapter() {
    if (!this.player) return null;
    const pl = this.player;
    return {
      getData: () => Promise.resolve(pl.getData ? pl.getData() : {}).catch(() => ({})),
      setData: (obj, flush = true) => Promise.resolve(pl.setData ? pl.setData(obj, flush) : undefined).catch(() => {})
    };
  }

  loadingReady() {
    if (!this.ysdk || this.loadingReadySent) return;
    this.loadingReadySent = true;
    try { this.ysdk.features?.LoadingAPI?.ready?.(); } catch (_) { /* ignore */ }
  }

  setGameplayActive(active) {
    const target = !!active;
    if (this.gameplayActive === target) return;
    this.gameplayActive = target;
    if (!this.ysdk) return;
    try {
      if (target) this.ysdk.features?.GameplayAPI?.start?.();
      else this.ysdk.features?.GameplayAPI?.stop?.();
    } catch (_) { /* offline/mock */ }
  }

  canShowFullscreen(nowSec = Date.now() / 1000) {
    return this.isAvailable && (nowSec - this.lastFullscreenAt >= ECONOMY.interstitialCooldownSec);
  }

  // Вызывается ТОЛЬКО по клику пользователя между уровнями/в паузе (не во время цепочки!).
  showFullscreen() {
    if (!this.canShowFullscreen()) return false;
    this.lastFullscreenAt = Date.now() / 1000;
    try {
      this.ysdk.adv.showFullscreenAdv({
        callbacks: {
          onOpen: () => {
            this.setGameplayActive(false);
            if (this.onPauseRequest) this.onPauseRequest(true, 'ad_fullscreen');
          },
          onClose: () => {
            if (this.onResumeRequest) this.onResumeRequest('ad_fullscreen');
          },
          onError: () => {
            if (this.onResumeRequest) this.onResumeRequest('ad_error');
          }
        }
      });
      return true;
    } catch (_) {
      if (this.onResumeRequest) this.onResumeRequest('ad_throw');
      return false;
    }
  }

  // Награда ТОЛЬКО в onRewarded! Без SDK — честный тост и никакой награды.
  showRewarded(onRewarded) {
    if (!this.isAvailable || !this.ysdk?.adv?.showRewardedVideo) {
      if (this.onToast) this.onToast(t('adUnavailable'));
      return false;
    }
    let rewardedCalled = false;
    let finished = false;
    const safeFinish = (viaReward) => {
      if (finished) return;
      finished = true;
      if (viaReward && !rewardedCalled) {
        rewardedCalled = true;
        try { onRewarded(); } catch (_) { /* caller */ }
      }
    };
    try {
      this.ysdk.adv.showRewardedVideo({
        callbacks: {
          onOpen: () => {
            this.setGameplayActive(false);
            if (this.onPauseRequest) this.onPauseRequest(true, 'ad_rewarded');
          },
          onRewarded: () => {
            safeFinish(true);
          },
          onClose: () => {
            if (this.onResumeRequest) this.onResumeRequest('ad_rewarded_close');
          },
          onError: () => {
            if (this.onResumeRequest) this.onResumeRequest('ad_rewarded_err');
          }
        }
      });
      return true;
    } catch (_) {
      if (this.onResumeRequest) this.onResumeRequest('ad_rewarded_throw');
      return false;
    }
  }
}
