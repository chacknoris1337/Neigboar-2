import { LEVELS } from '../data/levels.js';
import { ITEMS, ITEM_BY_ID, COMBO_RECIPES } from '../data/items.js';
import { ECONOMY, ACHIEVEMENTS } from '../data/economy.js';
import { ZONES } from '../config.js';
import { icon } from './icons.js';
import { t, setLanguage, isRussian, levelName } from '../data/i18n.js';

const ITEM_SHORT_EN = {
  duck: 'Duck', mouse: 'Mouse', banana: 'Peel', paint: 'Paint', speaker: 'Bass', trampoline: 'Bounce',
  vacuum: 'Vacuum', fan: 'Fan', chicken_box: 'Hens', catapult: 'Catapult', confetti: 'Confetti',
  pigeons: 'Pigeons', magnet: 'Magnet', gravity_gun: 'Gravity', ufo: 'UFO', black_hole: 'Hole'
};
const ITEM_NAME_EN = {
  duck: 'Rubber Duck', mouse: 'Wind-up Mouse', banana: 'Banana Peel', paint: 'Paint Bucket', speaker: 'Mega Speaker',
  trampoline: 'Trampoline', vacuum: 'Robot Vacuum', fan: 'Big Fan', chicken_box: 'Hens in a Box',
  catapult: 'Toy Catapult', confetti: 'Confetti Cannon', pigeons: 'Pigeon Squad', magnet: 'Super Magnet',
  gravity_gun: 'Gravity Gun', ufo: 'Alien UFO', black_hole: 'Pocket Black Hole'
};
const ITEM_DESC_EN = {
  duck: 'Squeaks loudly on impact and wakes up lazy cats.',
  mouse: 'Wind-up mouse that drives any cat crazy.',
  banana: 'Slips neighbors right onto their backs.',
  paint: 'Bucket of sticky green paint. Splash the neighbors!',
  speaker: 'Bass so heavy it shakes wardrobes down.',
  trampoline: 'Bounces props, hens and neighbors sky high.',
  vacuum: 'Robot vacuum that eats small junk and sneezes it out.',
  fan: 'Strong wind that blows away books and newspapers.',
  chicken_box: 'Five energetic hens in a cardboard box.',
  catapult: 'Launches small junk precisely at your neighbors.',
  confetti: 'Surprise balls and a cloud of party confetti.',
  pigeons: 'Street thieves who steal things and drop them from above.',
  magnet: 'Pulls metal tools, weights and even the yellow drill.',
  gravity_gun: 'Lifts things and neighbors up, then slams them down.',
  ufo: 'Alien tractor beam lifts a neighbor and drops them back.',
  black_hole: 'Swallows everything nearby and spits it back out.'
};

const TAB_LABELS = {
  room0: ['Ты', 'Player'],
  room1: ['Витя', 'Vitya'],
  room2: ['Славик', 'Slavik'],
  room3: ['Жора', 'Zhora'],
  room4: ['Борис', 'Drums'],
  room5: ['Зина', 'Karaoke'],
  yard: ['Двор', 'Yard'],
  roof: ['Крыша', 'Roof']
};

const HINTS_EN = {
  1: 'Drag the huge speaker into Vitya’s flat on the green circle and press LET’S GO! Bass shakes the wardrobe, bucket falls.',
  2: 'Scatter banana peels along Zhora’s stomping path. A trampoline adds a high jump, soft sofa cushions his fall.',
  3: 'Put hen boxes near the dance floor. Click a box to open it instantly and bounce the hens on a trampoline!',
  4: 'Three cars with touchy alarms are parked here. Hit them with catapults, magnet-pulled metal or blasted junk.',
  5: 'Speakers and rubber ducks make lots of noise, and dropping the mic knocks Zina off her voice. Reach 100 noise!',
  6: 'Place the toy mouse in front of the green sofa. The cat chases it, jumps on the sofa, then onto the wardrobe!',
  7: 'Use your own buckets, the catapult and the neighbor’s bucket on the wardrobe to paint Vitya green twice!',
  8: 'Put appliances on the glowing turquoise SMART SOCKET pads. Then click the wall switches to overload them!',
  9: 'Vitya walks back and forth on shiny tile. Put bananas along his route — one peel works again after a short pause.',
  10: 'Throw projectiles from the catapult or confetti at physical drums and cymbals. Loud speaker bass shakes them too!',
  11: 'Place the birdhouse on the roof. Pigeons will steal small things one by one and drop them on the sunbathing neighbors!',
  12: 'Place fans on the left and rotate them with «Rotate» (or R). Loose books and papers will fly right into the neighbors.',
  13: 'Build a 5-link combo and pour paint on Vitya. Start the box domino with a catapult or a magnet!',
  14: 'Place robot vacuums on the wide front walkway. They collect junk themselves — click a vacuum to make it sneeze it all out!',
  15: 'Five golden rings above the roof. A ring counts when a neighbor OR any physical item flies through it!',
  16: 'Shock BOTH Slavik and Zina! Switch between their flats with the room buttons in the top bar.',
  17: 'Mice and ducks attract all three furry rascals. Every cat jump, moved item and tossed pillow adds cat mayhem.',
  18: 'Scare, shock, trip or paint Vitya, Zhora and Slavik within the 8-second window! Set traps in advance in all three flats.',
  19: 'Rare gadgets are free on this level! Drop them in different flats, switch the camera and don’t let the combo cool down.',
  20: 'Embarrass Baron Zlatobrov in three ways: crash his champagne pyramid, splash him with green paint and launch him into flight!'
};

const ACH_EN = {
  first_prank: ['Finally Some Silence!', 'Complete the first level and stop the drill.'],
  green_thumb: ['Green Thumb', 'Paint the neighbors green 5 times.'],
  combo5: ['Five in a Row', 'Build a 5-hit combo.'],
  combo10: ['Block Legend', 'Build a 10-hit combo.'],
  cat_chain: ['Cat and Wardrobe Shock', 'Run the full cat chain from mouse to falling wardrobe bucket.'],
  poultry: ['Chicken Uprising', 'Release 20 hens from boxes.'],
  springy: ['Bouncy Mood', 'Bounce neighbors or items on a trampoline 15 times.'],
  no_drill: ['Drill in the Scrapyard', 'Snatch or knock the drill out of neighbor’s hands 4 times.'],
  collector: ['Prank Collector', 'Unlock 10 different tools.'],
  mechanic: ['Tinkerer Genius', 'Buy 8 tool upgrade levels.'],
  stars30: ['Constellation of Chaos', 'Collect 30 stars on levels.'],
  perfect10: ['Perfectionist', 'Finish 10 levels with 3 stars.'],
  blackhole: ['Universe Sucker', 'Suck 25 items into black holes.'],
  alien: ['Man from a Big Planet', 'Lift neighbors with the UFO beam 5 times.'],
  recipes: ['Combo Chef', 'Discover 12 different combo recipes.'],
  all20: ['House Under Control', 'Complete all 20 levels.']
};

function shortZoneName(key) {
  const pair = TAB_LABELS[key];
  if (!pair) return ZONES[key]?.shortName || key;
  return isRussian() ? pair[0] : pair[1];
}

function fmtNum(n) {
  const v = Math.round(n || 0);
  return v >= 1000 ? String(v).replace(/\B(?=(\d{3})+(?!\d))/g, ' ') : String(v);
}

function todayStr(offset = 0) {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return d.toISOString().slice(0, 10);
}

export class UIManager {
  constructor({ game, bridge, itemThumbs, logos, onQualityChange }) {
    this.game = game;
    this.bridge = bridge;
    this.itemThumbs = itemThumbs || {};
    this.logos = logos || {};
    this.onQualityChange = onQualityChange || (() => {});

    this.root = document.getElementById('ui');
    this.root.innerHTML = '';
    this.screen = 'loading';
    this.currentModal = null; // строковый ключ или функция-рендерер
    this._renderModalFn = null;
    this._pausedByModal = false;
    this.lastLevelPlayed = Math.min(game.save.data.highestUnlocked || 1, 20);
    this._lastMetricsSig = '';
    this._lastActionSig = '';
    this._lastCombo = 0;
    this.lastWinResult = null;
    this.cardDrag = null;
    this.canvasDown = null;

    this._buildStaticDOM();
    this._bindEvents();
    this._applySoundIcon();
    this._refreshCoins();
  }

  _buildStaticDOM() {
    this.root.innerHTML = `
      <div id="loader-screen" class="screen screen-loading">
        <div class="loader-box">
          <div class="loader-logo-fallback">${isRussian() ? 'СОСЕД, ТЫ ОФИГЕЛ?!' : 'HEY, NEIGHBOR?!'}</div>
          <div class="loader-bar"><div id="loader-fill"></div></div>
          <p id="loader-text">${isRussian() ? 'Соседи просыпаются…' : 'Neighbors are waking up…'}</p>
        </div>
      </div>

      <div id="menu-screen" class="menu-screen screen hidden"></div>

      <div id="hud" class="hud hidden">
        <div class="hud-top">
          <div class="hud-left">
            <button class="btn-icon btn-dark" id="btn-pause" title="${t('pause')}" aria-label="${t('pause')}">${icon('pause')}</button>
            <button class="btn-icon" id="btn-restart" title="${t('restart')}" aria-label="${t('restart')}">${icon('restart')}</button>
            <div class="level-chip" id="level-chip"><span id="level-chip-title"></span><span class="sub" id="level-chip-sub"></span></div>
          </div>
          <div class="goal-panel" id="goal-panel">
            <div class="goal-kicker" id="goal-kicker"></div>
            <div class="goal-metrics" id="goal-metrics"></div>
            <div class="hud-bottom-stats">
              <span id="hud-chaos-label"></span>
              <span id="combo-chip">${t('combo')} ×1</span>
            </div>
            <div class="window-timer hidden" id="window-timer"><div id="window-timer-fill" style="width:100%"></div></div>
          </div>
          <div class="hud-right">
            <div class="pill-badge" id="hud-coins-pill">${icon('coin')}<span id="hud-coins">0</span></div>
            <button class="btn-icon" id="btn-sound-hud" title="${t('sound')}">${icon('soundOn')}</button>
            <button class="btn-icon btn-yellow" id="btn-hint" title="${t('hint')}">${icon('hint')}</button>
          </div>
        </div>
        <div id="room-tabs" class="hidden"></div>
        <div id="intro-overlay" class="intro-overlay hidden">
          <p id="intro-text"></p>
          <button class="btn-dark" id="btn-skip-intro">${icon('skip')}<span>${t('skip')}</span></button>
        </div>
        <div id="bottom-hud">
          <div id="hint-strip" class="hidden"></div>
          <div id="action-row">
            <div id="quick-actions" style="display:flex; gap:8px; flex-wrap:wrap; justify-content:center;"></div>
            <button id="btn-go" class="btn-green">${icon('play')}<span id="btn-go-label">${t('letsGo')}</span></button>
          </div>
          <div id="item-tray"></div>
        </div>
      </div>

      <div id="drag-badge" class="hidden"><img alt=""></div>
      <div id="toast-root"></div>
      <div id="modal-root"></div>
    `;

    this.el = {
      loader: document.getElementById('loader-screen'),
      loaderFill: document.getElementById('loader-fill'),
      menu: document.getElementById('menu-screen'),
      hud: document.getElementById('hud'),
      goalKicker: document.getElementById('goal-kicker'),
      goalMetrics: document.getElementById('goal-metrics'),
      comboChip: document.getElementById('combo-chip'),
      hudChaosLabel: document.getElementById('hud-chaos-label'),
      hudCoins: document.getElementById('hud-coins'),
      windowTimer: document.getElementById('window-timer'),
      windowTimerFill: document.getElementById('window-timer-fill'),
      roomTabs: document.getElementById('room-tabs'),
      hintStrip: document.getElementById('hint-strip'),
      introOverlay: document.getElementById('intro-overlay'),
      introText: document.getElementById('intro-text'),
      bottomHud: document.getElementById('bottom-hud'),
      itemTray: document.getElementById('item-tray'),
      quickActions: document.getElementById('quick-actions'),
      btnGo: document.getElementById('btn-go'),
      btnGoLabel: document.getElementById('btn-go-label'),
      btnPause: document.getElementById('btn-pause'),
      btnRestart: document.getElementById('btn-restart'),
      btnSoundHud: document.getElementById('btn-sound-hud'),
      btnHint: document.getElementById('btn-hint'),
      levelChipTitle: document.getElementById('level-chip-title'),
      levelChipSub: document.getElementById('level-chip-sub'),
      dragBadge: document.getElementById('drag-badge'),
      toastRoot: document.getElementById('toast-root'),
      modalRoot: document.getElementById('modal-root')
    };

    // Главное меню разметка (с иконками вместо эмодзи!)
    this._buildMenuDOM();

    // Привязка кнопок HUD:
    this.el.btnPause.addEventListener('click', () => { this.game.audio.unlock(); this.openPauseModal(); });
    this.el.btnRestart.addEventListener('click', () => { this.game.audio.unlock(); this.closeModal(); this.restartCurrentLevel(); });
    this.el.btnHint.addEventListener('click', () => { this.game.audio.unlock(); this.openHintModal(); });
    this.el.btnSoundHud.addEventListener('click', () => this.toggleSound());
    this.el.btnGo.addEventListener('click', (e) => {
      e.preventDefault(); e.stopPropagation();
      this.game.audio.unlock();
      if (this.game.phase === 'place') this.game.startPlay();
    });
    document.getElementById('btn-skip-intro').addEventListener('click', () => this.game.skipIntro());
  }

  _buildMenuDOM() {
    const s = this.game.save;
    this.el.menu.innerHTML = `
      <div class="menu-topbar">
        <div class="pill-badge" style="font-size:13px">${icon('trophy')}<span id="menu-stars-total">0</span>/60</div>
        <div class="spacer"></div>
        <div class="pill-badge">${icon('coin')}<span id="menu-coins">0</span></div>
        <button class="btn-icon" id="menu-sound-btn">${icon(s.data.settings.sound !== false ? 'soundOn' : 'soundOff')}</button>
      </div>
      <div class="menu-center">
        <div class="menu-left-group" style="display:flex; flex-direction:column; align-items:center; gap:10px;">
          <img id="menu-logo-img" class="menu-logo" src="${isRussian() ? (this.logos.logoRU || '') : (this.logos.logoEN || this.logos.logoRU || '')}" alt="${t('menuTitle')}">
          <p class="menu-tagline">${t('tagline')}</p>
          <div class="menu-cta-wrap">
            <button class="btn-big btn-green" id="menu-play-btn">${icon('play')}<span>${t('play')}</span></button>
          </div>
        </div>
        <div class="menu-grid">
          <button class="menu-tile btn-blue" data-menu="levels">${icon('levels')}<span>${t('levels')}</span></button>
          <button class="menu-tile btn-yellow" data-menu="sandbox">${icon('sandbox')}<span>${t('sandbox')}</span></button>
          <button class="menu-tile btn-orange" data-menu="shop">${icon('shop')}<span>${t('shop')}</span></button>
          <button class="menu-tile btn-purple" data-menu="achievements">${icon('trophy')}<span>${t('achievements')}</span></button>
          <button class="menu-tile btn-green" data-menu="daily">${icon('gift')}<span>${t('daily')}</span>${s.canClaimDaily() ? '<span class="dot-notify"></span>' : ''}</button>
          <button class="menu-tile" data-menu="settings">${icon('settings')}<span>${t('settings')}</span></button>
        </div>
      </div>
    `;
    document.getElementById('menu-play-btn').addEventListener('click', () => {
      this.game.audio.unlock();
      this.game.audio.play('click');
      // Продолжаем первый непройденный открытый уровень (или последний открытый):
      let targetId = 1;
      for (const l of LEVELS) {
        if (l.id <= s.data.highestUnlocked && s.getStars(l.id) === 0) { targetId = l.id; break; }
        targetId = Math.min(20, s.data.highestUnlocked);
      }
      if (targetId < 1) targetId = 1;
      this.startLevelFlow(targetId, targetId === 1 && !s.tutorialSeen);
    });
    this.el.menu.querySelectorAll('[data-menu]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.game.audio.unlock();
        this.game.audio.play('click');
        const act = btn.dataset.menu;
        if (act === 'levels') this.openLevelsModal();
        else if (act === 'sandbox') this.startSandboxFlow('room1');
        else if (act === 'shop') this.openShopModal();
        else if (act === 'achievements') this.openAchievementsModal('ach');
        else if (act === 'daily') this.openDailyModal();
        else if (act === 'settings') this.openSettingsModal(false);
      });
    });
    document.getElementById('menu-sound-btn').addEventListener('click', () => this.toggleSound());
    this._refreshCoins();
  }

  // Запуск уровня из меню или между уровнями — единая точка, где можно показать interstitial с кулдауном Яндекса.
  startLevelFlow(levelId, intro = false) {
    this.closeModal(true);
    this._lastMetricsSig = '';
    this._lastActionSig = '';
    if (levelId > 1 || levelId === 1) this.bridge.showFullscreen?.(); // внутри bridge проверяются isAvailable и кулдаун 150 с
    this.game.startLevel(levelId, { intro: intro });
    this.lastLevelPlayed = levelId;
    this.showScreen('hud');
  }

  startSandboxFlow(zoneKey = 'room1') {
    this.closeModal(true);
    this._lastMetricsSig = '';
    this._lastActionSig = '';
    this.game.startSandbox(zoneKey);
    this.showScreen('hud');
  }

  restartCurrentLevel() {
    if (!this.game.level) return;
    this.closeModal(true);
    this._lastMetricsSig = '';
    this._lastActionSig = '';
    this.game.restartLevel({ intro: false });
    this.showScreen('hud');
  }

  showScreen(name) {
    if (this.el.toastRoot) this.el.toastRoot.innerHTML = '';
    this.screen = name;
    this.el.loader.classList.toggle('hidden', name !== 'loading');
    this.el.menu.classList.toggle('hidden', name !== 'menu');
    this.el.hud.classList.toggle('hidden', name !== 'hud');
    if (name === 'hud') {
      this.game._emitHUDForce?.();
      this._updateHintStrip();
    }
    if (name === 'menu') {
      this._buildMenuDOM();
      if (this.game.mode !== 'menu') this.game.showMenuBackdrop();
      this.bridge.loadingReady?.();
    }
    this._refreshCoins();
  }

  // ======================================= ПРИВЯЗКА СОБЫТИЙ ВВОДА =======================================
  _bindEvents() {
    const g = this.game;
    const pm = g.placement;

    // Карточки трея: нажатие выбирает, перетаскивание переносит в комнату!
    this.el.itemTray.addEventListener('pointerdown', (e) => {
      const card = e.target.closest('.item-card');
      if (!card || card.classList.contains('dim')) return;
      if (e.button !== undefined && e.button !== 0 && e.pointerType === 'mouse') return;
      e.preventDefault();
      e.stopPropagation();
      g.audio.unlock();
      const itemId = card.dataset.itemId;
      this.cardDrag = { itemId, pointerId: e.pointerId, startX: e.clientX, startY: e.clientY, active: false, pointerType: e.pointerType || 'mouse' };
      pm.beginSelect(itemId, e.pointerType || 'mouse');
      this._refreshTraySelection();
    });

    window.addEventListener('pointermove', (e) => {
      if (this.cardDrag && e.pointerId === this.cardDrag.pointerId) {
        const d = Math.hypot(e.clientX - this.cardDrag.startX, e.clientY - this.cardDrag.startY);
        if (!this.cardDrag.active && d > 11) {
          this.cardDrag.active = true;
          pm.dragging = true;
        }
        if (this.cardDrag.active) {
          pm.updateFromPointer(e.clientX, e.clientY, e.pointerType || this.cardDrag.pointerType);
          // Значок карточки над пальцем виден только пока 3D-превью не над полем (чтобы не дублировать картинку)
          const overTray = e.clientY > window.innerHeight - (window.innerHeight > window.innerWidth ? 175 : 115);
          this.el.dragBadge.classList.toggle('hidden', !overTray);
          this.el.dragBadge.style.left = `${e.clientX}px`;
          this.el.dragBadge.style.top = `${e.clientY - 48}px`;
        }
      }
    }, { passive: true });

    const endCardDrag = (e, cancelled = false) => {
      if (!this.cardDrag || (e.pointerId !== undefined && e.pointerId !== this.cardDrag.pointerId)) return;
      const cd = this.cardDrag;
      this.cardDrag = null;
      this.el.dragBadge.classList.add('hidden');
      pm.dragging = false;
      if (cd.active && !cancelled) {
        // Если отпустили над нижней панелью — просто завершаем перетаскивание, не ставя ловушку на карточки
        const hit = document.elementFromPoint(e.clientX, e.clientY);
        const overTray = hit && (hit.closest('#item-tray') || hit.closest('#action-row'));
        if (!overTray) {
          pm.updateFromPointer(e.clientX, e.clientY, e.pointerType || cd.pointerType);
          if (pm.valid) pm.placeCurrent();
          else pm.cancel();
        }
        this.suppressCanvasUntil = performance.now() + 320;
      }
      this._refreshTraySelection();
    };
    window.addEventListener('pointerup', (e) => endCardDrag(e, false));
    window.addEventListener('pointercancel', (e) => endCardDrag(e, true));

    // Прямые нажатия по 3D-сцене (поставить выбранный инструмент тапом или нажать выключатель/предмет/соседа) и свайпы между комнатами
    const canvas = this.game.canvas;
    canvas.style.touchAction = 'none';
    canvas.addEventListener('pointerdown', (e) => {
      if (this.screen !== 'hud' || this.currentModal) return;
      g.audio.unlock();
      this.canvasDown = { x: e.clientX, y: e.clientY, id: e.pointerId, t: performance.now(), type: e.pointerType || 'touch' };
      if (pm && pm.activeItem && e.pointerType === 'touch') {
        pm.updateFromPointer(e.clientX, e.clientY, 'touch');
      }
    });
    canvas.addEventListener('pointermove', (e) => {
      if (!pm || !pm.activeItem || this.screen !== 'hud' || this.currentModal) return;
      // На мыши (без зажатой кнопки или с зажатой) призрак следует за курсором, чтобы сразу видеть место размещения!
      if (e.pointerType === 'mouse') pm.updateFromPointer(e.clientX, e.clientY, 'mouse');
    });
    canvas.addEventListener('contextmenu', (e) => { e.preventDefault(); if (pm) pm.cancel(); this._refreshTraySelection(); });
    canvas.addEventListener('pointerup', (e) => {
      const cd = this.canvasDown;
      this.canvasDown = null;
      if (!cd || cd.id !== e.pointerId || this.screen !== 'hud' || this.currentModal) return;
      if (performance.now() < (this.suppressCanvasUntil || 0)) return;
      const dx = e.clientX - cd.x, dy = e.clientY - cd.y;
      const dist = Math.hypot(dx, dy);

      // Свайп влево/вправо переключает комнаты на мульти-комнатных уровнях и в песочнице!
      const zonesList = g.getSelectableZones();
      if (zonesList.length > 1 && Math.abs(dx) > 70 && Math.abs(dx) > Math.abs(dy) * 1.6) {
        const idx = Math.max(0, zonesList.indexOf(g.activeZone));
        const nextIdx = dx < 0 ? Math.min(zonesList.length - 1, idx + 1) : Math.max(0, idx - 1);
        if (nextIdx !== idx) {
          g.setActiveZone(zonesList[nextIdx]);
          g.audio.play('click', 0.6);
        }
        return;
      }

      if (dist > 18) return; // это было перетаскивание, а не тап

      if (pm && pm.activeItem && g.acceptsPlacement() && pm.availableCount(pm.activeItem) > 0) {
        // Тап точно в точку пальца/мыши без смещения над пальцем
        pm.updateFromPointer(e.clientX, e.clientY, 'mouse');
        if (pm.valid) {
          pm.placeCurrent();
          this._refreshTraySelection();
          return;
        }
      }
      g.handleSceneClick(e.clientX, e.clientY);
    });

    window.addEventListener('keydown', (e) => {
      if (e.repeat && e.code !== 'KeyR') return;
      if (e.code === 'Escape') {
        e.preventDefault();
        if (this.currentModal) {
          if (this._isPauseModal) this.closePauseModal(); else this.closeModal();
        } else if (g.placement?.activeItem) {
          g.placement.cancel(); this._refreshTraySelection();
        } else if (this.screen === 'hud') {
          this.openPauseModal();
        }
        return;
      }
      if (this.currentModal || this.screen !== 'hud') return;
      if (e.code === 'Space') {
        e.preventDefault();
        g.handleKey('Space');
      } else if (e.code === 'KeyR' || e.code === 'KeyF') {
        g.handleKey('KeyR');
      } else if (e.code === 'ArrowRight' || e.code === 'ArrowLeft') {
        const zl = g.getSelectableZones();
        if (zl.length > 1) {
          const idx = Math.max(0, zl.indexOf(g.activeZone));
          const ni = e.code === 'ArrowRight' ? Math.min(zl.length - 1, idx + 1) : Math.max(0, idx - 1);
          g.setActiveZone(zl[ni]);
        }
      }
    });

    document.addEventListener('visibilitychange', () => {
      g.setExternalPause(!!document.hidden);
    });

    window.addEventListener('resize', () => {
      const w = window.innerWidth || 1280, h = window.innerHeight || 720;
      this.game.onResize(w / h);
      this.renderRoomTabs();
    });
  }

  // ======================================= УТИЛИТЫ ИНТЕРФЕЙСА =======================================
  toggleSound() {
    const on = !this.game.audio.enabled;
    this.game.audio.setEnabled(on);
    this.game.save.data.settings.sound = on;
    this.game.save.persist();
    this._applySoundIcon();
    this.game.audio.unlock();
    if (on) this.game.audio.play('coin', 0.5);
  }

  _applySoundIcon() {
    const on = this.game.audio.enabled;
    this.el.btnSoundHud.innerHTML = icon(on ? 'soundOn' : 'soundOff');
    const msb = document.getElementById('menu-sound-btn');
    if (msb) msb.innerHTML = icon(on ? 'soundOn' : 'soundOff');
  }

  _refreshCoins() {
    const c = fmtNum(this.game.save.data.coins);
    if (this.el.hudCoins) this.el.hudCoins.textContent = c;
    const mc = document.getElementById('menu-coins');
    if (mc) mc.textContent = c;
    const st = document.getElementById('menu-stars-total');
    if (st) st.textContent = String(this.game.save.data.stats.totalStars || 0);
  }

  showToast(text, kind = '', duration = 3200) {
    const el = document.createElement('div');
    el.className = `toast ${kind || ''}`;
    el.textContent = text;
    this.el.toastRoot.appendChild(el);
    while (this.el.toastRoot.children.length > 4) {
      const first = this.el.toastRoot.firstElementChild;
      first?.remove();
    }
    setTimeout(() => {
      el.style.opacity = '0';
      el.style.transition = 'opacity .3s ease';
      setTimeout(() => el.remove(), 320);
    }, duration);
  }

  // ======================================= МОДАЛЬНЫЕ ОКНА =======================================
  openModal(renderFn, opts = {}) {
    if (this.currentModal && this._pausedByModal && !opts.keepPause) this.closePauseModal(true);
    this._renderModalFn = renderFn;
    this._isPauseModal = !!opts.pause;
    const scrollPrev = opts.keepScroll ? (this._lastModalScroll || 0) : 0;
    this.el.modalRoot.innerHTML = `
      <div class="modal-backdrop">
        <div class="modal-card ${opts.narrow ? 'narrow' : ''} ${opts.winClass ? 'win-box' : ''}" id="active-modal-card"></div>
      </div>
    `;
    const card = document.getElementById('active-modal-card');
    card.scrollTop = scrollPrev;
    renderFn(card);
    card.scrollTop = scrollPrev;
    this.currentModal = renderFn;
    if (opts.backdropCloses !== false && !opts.pause) {
      const bd = this.el.modalRoot.querySelector('.modal-backdrop');
      bd.addEventListener('pointerdown', (e) => {
        if (e.target === bd) this.closeModal();
      });
    }
  }

  refreshModal() {
    if (!this._renderModalFn) return;
    const card = document.getElementById('active-modal-card');
    this._lastModalScroll = card ? card.scrollTop : 0;
    this.openModal(this._renderModalFn, {
      narrow: this._lastModalOpts?.narrow,
      pause: this._isPauseModal,
      keepPause: true,
      keepScroll: true,
      winClass: this._lastModalOpts?.winClass
    });
  }

  closeModal(fromGame = false) {
    if (this._isPauseModal && !fromGame) { this.closePauseModal(); return; }
    this.el.modalRoot.innerHTML = '';
    this.currentModal = null;
    this._renderModalFn = null;
    this._isPauseModal = false;
  }

  // -------- Пауза --------
  openPauseModal() {
    if (this.screen !== 'hud') return;
    this._pausedByModal = true;
    this._isPauseModal = true;
    this.game.paused = true;
    this.game.audio.setPaused(true);
    this.game.audio.setDrillActive(false);
    this.game.setBridgeGameplay(false);
    this.openModal((card) => {
      card.innerHTML = `
        <div class="modal-head">
          <h2 class="modal-title">${icon('pause')} ${t('pause')}</h2>
          <button class="modal-close" data-close>${icon('close')}</button>
        </div>
        <div class="pause-btns">
          <button class="btn-green" data-p="resume">${icon('play')}${t('resume')}</button>
          <button class="btn-yellow" data-p="restart">${icon('restart')}${t('restart')}</button>
          <div class="setting-row" style="justify-content:space-between">
            <span>${t('sound')}</span>
            <div class="seg">
              <button data-s="on" class="${this.game.audio.enabled ? 'active' : ''}">${t('on')}</button>
              <button data-s="off" class="${!this.game.audio.enabled ? 'active' : ''}">${t('off')}</button>
            </div>
          </div>
          <button class="btn-blue" data-p="menu">${icon('home')}${t('menu')}</button>
        </div>
      `;
      card.querySelector('[data-close]').addEventListener('click', () => this.closePauseModal());
      card.querySelector('[data-p="resume"]').addEventListener('click', () => this.closePauseModal());
      card.querySelector('[data-p="restart"]').addEventListener('click', () => {
        this.game.paused = false; this.game.audio.setPaused(false);
        this.closeModal(true);
        this._pausedByModal = false;
        this.restartCurrentLevel();
      });
      card.querySelector('[data-p="menu"]').addEventListener('click', () => {
        this.game.paused = false; this.game.audio.setPaused(false);
        this.closeModal(true);
        this._pausedByModal = false;
        this.showScreen('menu');
      });
      card.querySelector('[data-s="on"]').addEventListener('click', () => { if (!this.game.audio.enabled) this.toggleSound(); this._refreshPauseSoundBtns(card); });
      card.querySelector('[data-s="off"]').addEventListener('click', () => { if (this.game.audio.enabled) this.toggleSound(); this._refreshPauseSoundBtns(card); });
    }, { narrow: true, pause: true });
  }

  _refreshPauseSoundBtns(card) {
    const b1 = card.querySelector('[data-s="on"]'), b2 = card.querySelector('[data-s="off"]');
    if (!b1) return;
    b1.classList.toggle('active', this.game.audio.enabled);
    b2.classList.toggle('active', !this.game.audio.enabled);
  }

  closePauseModal(keepOpen = false) {
    if (!keepOpen) {
      this.el.modalRoot.innerHTML = '';
      this.currentModal = null;
      this._renderModalFn = null;
    }
    this.game.paused = false;
    this.game.setExternalPause(false);
    this.game.audio.setPaused(false);
    this._isPauseModal = false;
    this._pausedByModal = false;
  }

  openHintModal() {
    const lvl = this.game.level;
    if (!lvl || lvl.isSandbox) { this.showToast(t('allToolsFree'), '', 4500); return; }
    const hint = isRussian() ? (lvl.goal.hint || lvl.goalTitle) : (HINTS_EN[lvl.id] || lvl.name);
    this.openModal((card) => {
      card.innerHTML = `
        <div class="modal-head">
          <h2 class="modal-title">${icon('hint')} ${t('hint')}</h2>
          <button class="modal-close" data-c>${icon('close')}</button>
        </div>
        <p style="font-size:17px; font-weight:800; line-height:1.4; margin:0 0 14px">${hint}</p>
        <div class="pause-btns"><button class="btn-green" data-ok>${icon('check')}OK</button></div>
      `;
      card.querySelector('[data-c]').addEventListener('click', () => this.closeModal());
      card.querySelector('[data-ok]').addEventListener('click', () => this.closeModal());
    }, { narrow: true });
  }

  // -------- Выбор уровня (20 уровней) --------
  openLevelsModal() {
    this._renderModalFn = (card) => {
      card.innerHTML = `
        <div class="modal-head">
          <h2 class="modal-title">${icon('levels')} ${t('levels')}</h2>
          <button class="modal-close" data-close>${icon('close')}</button>
        </div>
        <div class="modal-sub">${isRussian() ? `Звёзд собрано: ${this.game.save.data.stats.totalStars || 0} из 60` : `Stars collected: ${this.game.save.data.stats.totalStars || 0} of 60`}</div>
        <div class="levels-grid">
          ${LEVELS.map((l) => {
            const locked = l.id > (this.game.save.data.highestUnlocked || 1);
            const st = this.game.save.getStars(l.id);
            const starsHtml = [1, 2, 3].map((i) => icon(i <= st ? 'star' : 'starEmpty')).join('');
            return `
              <button class="level-card ${locked ? 'locked' : ''}" data-lvl="${l.id}" ${locked ? 'data-locked="1"' : ''}>
                <div class="lv-num"><span>${l.id}</span><span>${locked ? icon('lock') : ''}</span></div>
                <div class="lv-name">${levelName(l)}</div>
                <div class="lv-stars">${starsHtml}</div>
              </button>
            `;
          }).join('')}
        </div>
      `;
      card.querySelector('[data-close]').addEventListener('click', () => this.closeModal());
      card.querySelectorAll('[data-lvl]').forEach((b) => {
        b.addEventListener('click', () => {
          const id = Number(b.dataset.lvl);
          if (b.dataset.locked) {
            this.showToast(isRussian() ? 'Сначала пройди предыдущий уровень!' : 'Finish the previous level first!', '', 2200);
            this.game.audio.play('knock', 0.5);
            return;
          }
          this.game.audio.play('click');
          this.startLevelFlow(id, id === 1 && !this.game.save.data.tutorialSeen);
        });
      });
    };
    this._openRenderOpts({ narrow: false });
  }

  // -------- Магазин (16 инструментов, покупка редких 4 + апгрейды 1–5) --------
  openShopModal() {
    this._renderModalFn = (card) => {
      const s = this.game.save;
      card.innerHTML = `
        <div class="modal-head">
          <h2 class="modal-title">${icon('shop')} ${t('shop')}</h2>
          <button class="modal-close" data-close>${icon('close')}</button>
        </div>
        <div class="shop-top">
          <div class="pill-badge">${icon('coin')}<span>${fmtNum(s.data.coins)}</span> ${t('coins')}</div>
          <button class="btn-blue" data-adcoins style="font-size:13px;padding:8px 12px">${icon('video')}<span>${t('bonus')} +200</span></button>
        </div>
        <div class="shop-grid">
          ${ITEMS.map((it) => {
            const owned = s.isItemOwned(it.id);
            const lvl = s.getUpgradeLevel(it.id);
            const cost = lvl < 5 ? s.getUpgradeCost(it.id) : 0;
            const name = isRussian() ? it.name : ITEM_NAME_EN[it.id];
            const desc = isRussian() ? it.description : ITEM_DESC_EN[it.id];
            const pips = [1, 2, 3, 4, 5].map((i) => `<span class="pip ${i <= lvl ? 'on' : ''}"></span>`).join('');
            return `
              <div class="shop-item">
                <div class="shop-item-top">
                  <div class="shop-thumb"><img src="${this.itemThumbs[it.id] || ''}" alt=""></div>
                  <div>
                    <div class="shop-item-name">${name}</div>
                    <div class="shop-item-tag">${owned ? t('bought') : `${it.price} ${t('coins')}`}</div>
                  </div>
                </div>
                <div class="pips" title="${t('upgrade')}">${pips}<span style="font-size:11px;font-weight:900;margin-left:4px">${lvl}/5</span></div>
                <div class="shop-btns">
                  ${owned
                    ? (lvl < 5
                      ? `<button class="btn-yellow" data-upg="${it.id}" title="${t('upgrade')}"><span>${t('upgrade')}</span><span>${cost}</span>${icon('coin')}</button>`
                      : `<button disabled>${icon('check')}${t('maxLevel')}</button>`)
                    : `<button class="btn-green" data-buy="${it.id}"><span>${t('buy')}</span><span>${it.price}</span>${icon('coin')}</button>`}
                </div>
                <div class="shop-item-tag" style="min-height:30px">${desc}</div>
              </div>
            `;
          }).join('')}
        </div>
      `;
      card.querySelector('[data-close]').addEventListener('click', () => this.closeModal());
      card.querySelector('[data-adcoins]')?.addEventListener('click', () => {
        this.bridge.showRewarded(() => {
          this.game.save.addCoins(200);
          this.game.audio.play('coin');
          this.showToast('+200 ' + t('coins'), 'recipe');
          this.refreshModal();
          this._refreshCoins();
        });
      });
      card.querySelectorAll('[data-buy]').forEach((b) => {
        b.addEventListener('click', () => {
          const id = b.dataset.buy;
          const r = s.buyItem(id);
          if (r.ok) {
            this.game.audio.play('win', 0.7);
            this.showToast((isRussian() ? ITEM_BY_ID[id].shortName : ITEM_SHORT_EN[id]) + ' — ' + t('bought') + '!', 'recipe');
            this.refreshModal();
            this._refreshCoins();
          } else {
            this.showToast(isRussian() ? 'Не хватает монет!' : 'Not enough coins!', '', 2400);
            this.game.audio.play('knock', 0.5);
          }
        });
      });
      card.querySelectorAll('[data-upg]').forEach((b) => {
        b.addEventListener('click', () => {
          const id = b.dataset.upg;
          const r = s.buyUpgrade(id);
          if (r.ok) {
            this.game.audio.play('coin');
            this.refreshModal();
            this._refreshCoins();
          } else {
            this.showToast(isRussian() ? 'Не хватает монет!' : 'Not enough coins!', '', 2200);
          }
        });
      });
    };
    this._openRenderOpts({ narrow: false });
  }

  _openRenderOpts(opts = {}) {
    this._lastModalOpts = opts || {};
    const fn = this._renderModalFn;
    this.openModal(fn, opts || {});
  }

  // -------- Награды и книга рецептов --------
  openAchievementsModal(tab = 'ach') {
    this._achTab = tab;
    this._renderModalFn = (card) => {
      const s = this.game.save;
      const found = s.data.recipes.length;
      let bodyHtml = '';
      if (this._achTab === 'ach') {
        bodyHtml = `<div class="ach-grid">${ACHIEVEMENTS.map((a) => {
          const st = s.achievementState(a);
          const name = isRussian() ? a.name : (ACH_EN[a.id]?.[0] || a.name);
          const desc = isRussian() ? a.description : (ACH_EN[a.id]?.[1] || a.description);
          const pct = Math.min(100, Math.round((st.value / a.target) * 100));
          return `
            <div class="ach-card">
              <div class="ach-head">${icon(st.claimed ? 'check' : (st.ready ? 'gift' : 'trophy'))}<span>${name}</span></div>
              <div class="ach-desc">${desc}</div>
              <div class="bar-outer"><div class="bar-inner" style="width:${pct}%"></div></div>
              <div class="ach-foot">
                <span>${Math.min(st.value, a.target)} / ${a.target}</span>
                ${st.claimed
                  ? `<button disabled>${icon('check')}${t('claimed')}</button>`
                  : (st.ready ? `<button class="btn-green" data-claim="${a.id}">${icon('gift')}${t('claim')} (+${a.reward})</button>` : `<span style="display:flex;align-items:center;gap:4px">${icon('coin')}+${a.reward}</span>`)}
              </div>
            </div>
          `;
        }).join('')}</div>`;
      } else {
        bodyHtml = `<div class="recipe-grid">${COMBO_RECIPES.map((r) => {
          const isFound = s.data.recipes.includes(r.id);
          const nm = this.game.chain.nameOf(r, isRussian() ? 'ru' : 'en');
          const ht = this.game.chain.hintOf(r, isRussian() ? 'ru' : 'en');
          return `
            <div class="recipe-card ${isFound ? 'found' : ''}">
              <div class="recipe-card-top">
                <span>${nm}</span>
                <span class="pill-badge" style="font-size:12px;padding:2px 8px">+${r.points}</span>
              </div>
              <div class="ach-desc">${ht}</div>
              <div style="margin-top:8px; font-size:12px; font-weight:900; display:flex; align-items:center; gap:5px">
                ${isFound ? `${icon('check')} ${isRussian() ? 'Найден!' : 'Discovered!'}` : `${icon('lock')} ${isRussian() ? 'Пока не открыт' : 'Not yet discovered'}`}
              </div>
            </div>
          `;
        }).join('')}</div>`;
      }
      card.innerHTML = `
        <div class="modal-head">
          <h2 class="modal-title">${icon('trophy')} ${t('achievements')}</h2>
          <button class="modal-close" data-close>${icon('close')}</button>
        </div>
        <div class="tab-row">
          <button data-tab="ach" class="${this._achTab === 'ach' ? 'active' : ''}">${t('achievements')} (16)</button>
          <button data-tab="rec" class="${this._achTab === 'rec' ? 'active' : ''}">${t('recipesBook')} (${found}/24)</button>
        </div>
        ${bodyHtml}
      `;
      card.querySelector('[data-close]').addEventListener('click', () => this.closeModal());
      card.querySelector('[data-tab="ach"]').addEventListener('click', () => { this._achTab = 'ach'; this.refreshModal(); });
      card.querySelector('[data-tab="rec"]').addEventListener('click', () => { this._achTab = 'rec'; this.refreshModal(); });
      card.querySelectorAll('[data-claim]').forEach((b) => {
        b.addEventListener('click', () => {
          const r = s.claimAchievement(b.dataset.claim);
          if (r.ok) {
            this.game.audio.play('coin');
            this.refreshModal();
            this._refreshCoins();
          }
        });
      });
    };
    this._openRenderOpts({ narrow: false });
  }

  // -------- Ежедневные награды --------
  openDailyModal() {
    this._renderModalFn = (card) => {
      const s = this.game.save;
      const can = s.canClaimDaily();
      const d = s.data.daily;
      const nextStreak = !can ? (d.streak || 1) : (d.lastDay === todayStr(-1) ? ((d.streak || 0) % ECONOMY.dailyRewards.length) + 1 : 1);
      card.innerHTML = `
        <div class="modal-head">
          <h2 class="modal-title">${icon('gift')} ${t('daily')}</h2>
          <button class="modal-close" data-close>${icon('close')}</button>
        </div>
        <div class="daily-grid">
          ${ECONOMY.dailyRewards.map((amount, idx) => {
            const day = idx + 1;
            const isToday = day === nextStreak;
            const past = !isToday && ((day - nextStreak + 7) % 7 > 0) && can === false;
            return `
              <div class="daily-card ${isToday ? 'today' : (past ? 'past' : '')}">
                <span style="font-size:12px">${isRussian() ? 'День' : 'Day'} ${day}</span>
                ${icon('coin')}
                <span>+${amount}</span>
              </div>
            `;
          }).join('')}
        </div>
        <div class="pause-btns">
          ${can
            ? `<button class="btn-green btn-big" id="daily-claim-btn">${icon('gift')}${t('claim')} (+${ECONOMY.dailyRewards[nextStreak - 1]})</button>`
            : `<button disabled>${icon('clock')}${t('comeBack')}</button>`}
        </div>
      `;
      card.querySelector('[data-close]').addEventListener('click', () => this.closeModal());
      card.querySelector('#daily-claim-btn')?.addEventListener('click', () => {
        const r = s.claimDaily();
        if (r.ok) {
          this.game.audio.play('win', 0.7);
          this.showToast(`+${r.reward} ${t('coins')}`, 'recipe');
          this.refreshModal();
          this._buildMenuDOM();
        }
      });
    };
    this._openRenderOpts({ narrow: true });
  }

  // -------- Настройки (язык RU/EN, звук, качество) --------
  openSettingsModal(inGame = false) {
    this._renderModalFn = (card) => {
      const q = this.game.save.data.settings.quality || 'auto';
      card.innerHTML = `
        <div class="modal-head">
          <h2 class="modal-title">${icon('settings')} ${t('settings')}</h2>
          <button class="modal-close" data-close>${icon('close')}</button>
        </div>
        <div class="settings-rows">
          <div class="setting-row">
            <span>${isRussian() ? 'Язык' : 'Language'}</span>
            <div class="seg">
              <button data-lang="ru" class="${isRussian() ? 'active' : ''}">РУС</button>
              <button data-lang="en" class="${!isRussian() ? 'active' : ''}">EN</button>
            </div>
          </div>
          <div class="setting-row">
            <span>${t('sound')}</span>
            <div class="seg">
              <button data-snd="1" class="${this.game.audio.enabled ? 'active' : ''}">${t('on')}</button>
              <button data-snd="0" class="${!this.game.audio.enabled ? 'active' : ''}">${t('off')}</button>
            </div>
          </div>
          <div class="setting-row">
            <span>${isRussian() ? 'Качество' : 'Quality'}</span>
            <div class="seg">
              ${['auto', 'low', 'medium', 'high'].map((qq) => `<button data-q="${qq}" class="${q === qq ? 'active' : ''}">${t('quality' + qq.charAt(0).toUpperCase() + qq.slice(1))}</button>`).join('')}
            </div>
          </div>
        </div>
      `;
      card.querySelector('[data-close]').addEventListener('click', () => this.closeModal());
      card.querySelectorAll('[data-lang]').forEach((b) => {
        b.addEventListener('click', () => {
          setLanguage(b.dataset.lang, true);
          this.applyLanguage();
          this.refreshModal();
        });
      });
      card.querySelector('[data-snd="1"]').addEventListener('click', () => { if (!this.game.audio.enabled) this.toggleSound(); this.refreshModal(); });
      card.querySelector('[data-snd="0"]').addEventListener('click', () => { if (this.game.audio.enabled) this.toggleSound(); this.refreshModal(); });
      card.querySelectorAll('[data-q]').forEach((b) => {
        b.addEventListener('click', () => {
          const val = b.dataset.q;
          this.game.save.data.settings.quality = val;
          this.game.save.persist();
          this.onQualityChange(val);
          this.refreshModal();
        });
      });
    };
    void inGame;
    this._openRenderOpts({ narrow: true });
  }

  applyLanguage() {
    // Перерисовываем главное меню, лого и статичные кнопки HUD без перезагрузки страницы!
    this._buildMenuDOM();
    document.getElementById('btn-skip-intro').innerHTML = `${icon('skip')}<span>${t('skip')}</span>`;
    this.el.btnGoLabel.textContent = t('letsGo');
    this._lastActionSig = '';
    this._lastMetricsSig = '';
    this.renderRoomTabs();
  }

  // -------- Победа --------
  showWin(result, level) {
    if (this.el.toastRoot) this.el.toastRoot.innerHTML = '';
    this.game.setBridgeGameplay(false);
    this.game.audio.setDrillActive(false);
    const self = this;
    this._renderModalFn = (card) => {
      const starsHtml = [1, 2, 3].map((i) => icon(i <= result.stars ? 'star' : 'starEmpty')).join('');
      card.innerHTML = `
        <div class="win-box">
          <h2 class="modal-title" style="font-size:clamp(28px,6vw,44px); color:#e0483b; margin-bottom:2px">${t('win')}</h2>
          <div style="font-weight:800; color:#59657f">${levelName(level)}</div>
          <div class="win-stars">${starsHtml}</div>
          <div class="win-stats-row">
            <div class="win-stat">${icon('zap')}<span id="win-score-num">${fmtNum(result.score)}</span></div>
            <div class="win-stat win-coin-stat">${icon('coin')}<span id="win-coins-num">+${fmtNum(result.coinsEarned)}</span></div>
          </div>
          <div class="win-btns">
            <button class="btn-big btn-green" id="win-next-btn">${icon('next')}<span>${level.id < 20 ? t('next') : t('levels')}</span></button>
            <div class="win-btns-sub">
              <button class="btn-yellow" id="win-double-btn">${icon('video')}<span>${t('doubleCoins')}</span></button>
              <button class="btn-orange" id="win-replay-btn">${icon('restart')}<span>${t('replay')}</span></button>
              <button class="btn-dark" id="win-menu-btn">${icon('home')}<span>${t('menu')}</span></button>
            </div>
          </div>
        </div>
      `;
      card.querySelector('#win-next-btn').addEventListener('click', () => {
        self.game.audio.unlock();
        if (level.id < 20) self.startLevelFlow(level.id + 1, false);
        else {
          self.closeModal(true);
          self.showScreen('menu');
          self.openLevelsModal();
        }
      });
      card.querySelector('#win-replay-btn').addEventListener('click', () => {
        self.game.audio.unlock();
        self.closeModal(true);
        self.restartCurrentLevel();
      });
      card.querySelector('#win-menu-btn').addEventListener('click', () => {
        self.closeModal(true);
        self.showScreen('menu');
      });
      card.querySelector('#win-double-btn').addEventListener('click', () => {
        // Награда ТОЛЬКО в onRewarded (внутри bridge), никогда по закрытию!
        self.bridge.showRewarded(() => {
          self.game.save.addCoins(result.coinsEarned);
          self.game.audio.play('win', 0.6);
          const cn = document.getElementById('win-coins-num');
          if (cn) cn.textContent = `+${fmtNum(result.coinsEarned * 2)}`;
          const btn = document.getElementById('win-double-btn');
          if (btn) btn.disabled = true;
          self._refreshCoins();
        });
      });
    };
    this._openRenderOpts({ narrow: true, winClass: true });
  }

  // ======================================= HUD ИГРЫ =======================================
  onLevelLoaded(level) {
    if (this.currentModal && !this._isPauseModal) this.closeModal(true);
    this.el.levelChipTitle.textContent = level.id === 0 ? t('sandbox') : `${t('level')} ${level.id}`;
    this.el.levelChipSub.textContent = level.isSandbox ? level.goal.hint : levelName(level);
    this.renderRoomTabs();
    this.renderTray();
    this._lastMetricsSig = '';
    this._lastActionSig = '';
    this.updateIntroOverlay(this.game.phase);
    this.game._emitHUDForce?.();
  }

  renderRoomTabs() {
    const g = this.game;
    const zonesList = g.getSelectableZones ? g.getSelectableZones() : [];
    // Если уровень однокомнатный и не песочница — панель комнат прячем для чистоты кадра!
    const show = this.screen === 'hud' && zonesList.length > 1 && g.phase !== 'intro';
    this.el.roomTabs.classList.toggle('hidden', !show);
    if (!show) return;
    this.el.roomTabs.innerHTML = zonesList.map((zk) => {
      const active = zk === g.activeZone;
      return `<button class="room-tab ${active ? 'active' : ''}" data-zone="${zk}">${shortZoneName(zk)}</button>`;
    }).join('');
    this.el.roomTabs.querySelectorAll('[data-zone]').forEach((b) => {
      b.addEventListener('click', (e) => {
        e.stopPropagation();
        this.game.setActiveZone(b.dataset.zone);
        this.game.audio.play('click', 0.5);
      });
    });
  }

  onZoneChange(zoneKey) {
    void zoneKey;
    this.renderRoomTabs();
    this._refreshTraySelection();
  }

  onPhaseChange(phase) {
    this.updateIntroOverlay(phase);
    this.renderRoomTabs();
    this._lastActionSig = '';
    this._lastMetricsSig = '';
    // Убираем выбранный предмет в руке при старте (`ПОЕХАЛИ!`), чтобы сосед вспоминал себя без призрака перед глазами? Оставляем возможность достраивать!
  }

  updateIntroOverlay(phase) {
    const intro = phase === 'intro';
    this.el.introOverlay.classList.toggle('hidden', !intro);
    if (intro) {
      this.el.introText.textContent = isRussian() ? 'Воскресенье. 07:00. Дядя Витя уже сверлит стену…' : 'Sunday. 07:00 AM. Uncle Vitya is already drilling…';
      this.el.bottomHud.classList.add('hidden');
      this.el.goalMetrics.innerHTML = `<span class="metric-pill">${isRussian() ? '07:00 УТРА' : '07:00 AM'}</span>`;
      this.el.goalKicker.textContent = '';
    } else {
      this.el.bottomHud.classList.remove('hidden');
    }
  }

  renderTray() {
    const g = this.game;
    const ids = g.isSandbox ? ITEMS.map((it) => it.id) : Object.keys(g.level?.loadout || {});
    this.el.itemTray.innerHTML = ids.map((id) => {
      const item = ITEM_BY_ID[id];
      if (!item) return '';
      const shortName = isRussian() ? item.shortName : (ITEM_SHORT_EN[id] || item.shortName);
      return `
        <button type="button" class="item-card" data-item-id="${id}" title="${isRussian() ? item.name : (ITEM_NAME_EN[id] || item.name)}">
          <div class="thumb-wrap"><img class="card-thumb" src="${this.itemThumbs[id] || ''}" alt="${shortName}" draggable="false"></div>
          <div class="card-name">${shortName}</div>
          <div class="card-count">×0</div>
        </button>
      `;
    }).join('');
    this._lastTrayIds = ids.join(',');
    this._refreshTraySelection();
  }

  _refreshTraySelection() {
    const g = this.game;
    const pm = g.placement;
    const sel = pm ? pm.activeItem : null;
    const guided = g.level?.guidedItem;
    const counts = {};
    this.el.itemTray.querySelectorAll('.item-card').forEach((card) => {
      const id = card.dataset.itemId;
      const left = pm ? pm.availableCount(id) : 0;
      counts[id] = left;
      card.classList.toggle('selected', sel === id);
      card.classList.toggle('dim', left <= 0 && sel !== id);
      card.classList.toggle('guided', g.phase === 'place' && guided === id && sel !== id && left > 0);
      const cb = card.querySelector('.card-count');
      if (cb) {
        const txt = g.isSandbox ? '∞' : `×${left}`;
        if (cb.textContent !== txt) cb.textContent = txt;
      }
    });
  }

  onSelectionChange(itemId) {
    void itemId;
    this._refreshTraySelection();
    this._updateHintStrip();
  }

  onToolbarRefresh() {
    this._refreshTraySelection();
    this._lastActionSig = '';
  }

  _updateHintStrip() {
    const g = this.game;
    if (!g.level || g.phase === 'intro') { this.el.hintStrip.classList.add('hidden'); return; }
    let txt = '';
    if (g.isSandbox) txt = t('allToolsFree');
    else {
      const pm = g.placement;
      const l = g.level;
      if (pm && pm.activeItem) txt = t('placeTapHint');
      else if (l.goal.metrics?.chickensReleased) txt = t('tapChickenHint');
      else if (l.goal.metrics?.windHits) txt = t('tapRotateHint');
      else if (l.goal.metrics?.vacuumItems) txt = t('tapVacHint');
      else if (l.goal.metrics?.switches || l.goal.metrics?.electricHits) txt = l.goal.hint ? (isRussian() ? 'Техника — на бирюзовые площадки, потом жми выключатели!' : 'Put gear on turquoise pads, then flip the switches!') : t('placeTapHint');
      else txt = '';
    }
    if (!g.isSandbox && txt === '') {
      // Показываем короткую подсказку цели уровня — и в фазе расстановки, и во время игры (если ловушку не тащим)
      const h = isRussian() ? (g.level.goal.hint || '') : (HINTS_EN[g.level.id] || '');
      txt = h.length > 122 ? h.slice(0, 120) + '…' : h;
    }
    if (!txt) txt = t('placeTapHint');
    this.el.hintStrip.textContent = txt;
    this.el.hintStrip.classList.toggle('hidden', !txt || this.game.level?.phase === 'intro');
  }

  onHUDUpdate(hud) {
    if (this.game.mode !== 'level') return;
    this.el.hudCoins.textContent = fmtNum(this.game.save.data.coins);

    const hbs = this.el.goalMetrics.parentElement.querySelector('.hud-bottom-stats');
    if (this.game.phase === 'intro') {
      if (hbs) hbs.style.display = 'none';
      this.updateIntroOverlay('intro');
      return;
    }
    if (hbs) hbs.style.display = '';
    this.el.bottomHud.classList.remove('hidden');
    this.el.btnGo.classList.toggle('hidden', hud.phase !== 'place');
    this.el.btnGoLabel.textContent = t('letsGo');

    this.el.goalKicker.textContent = hud.isSandbox ? t('sandbox') : (hud.phase === 'place' ? t('placePhase') : (this.game.level?.goalTitle && isRussian() ? this.game.level.goalTitle : (hud.isSandbox ? t('sandbox') : t('goal'))));

    // Цели / метрики
    let sig = JSON.stringify(hud.metrics.map((m) => [m.key, m.current, m.done]));
    if (hud.isSandbox) sig = 'sandbox_' + Math.round(hud.score / 10);
    if (sig !== this._lastMetricsSig) {
      this._lastMetricsSig = sig;
      if (hud.isSandbox) {
        this.el.goalMetrics.innerHTML = `<span class="metric-pill sandbox-pill">${t('chaos')}: <b>${fmtNum(hud.score)}</b></span>`;
      } else {
        this.el.goalMetrics.innerHTML = hud.metrics.map((m) => `<span class="metric-pill ${m.done ? 'done' : ''}">${m.label} <b>${m.current}/${m.target}</b></span>`).join('');
      }
    }
    this.el.hudChaosLabel.textContent = `${t('chaos')}: ${fmtNum(hud.score)}`;

    // Комбо
    const comb = hud.combo || 1;
    this.el.comboChip.textContent = `${t('combo')} ×${Math.max(1, comb)}`;
    this.el.comboChip.classList.toggle('hot', comb >= 4);
    this.el.comboChip.style.display = hud.isSandbox || this.game.phase !== 'intro' ? '' : 'none';
    if (comb !== this._lastCombo) {
      this._lastCombo = comb;
      this.el.comboChip.classList.add('bump');
      clearTimeout(this._comboBumpT);
      this._comboBumpT = setTimeout(() => this.el.comboChip.classList.remove('bump'), 140);
    }

    // Таймер окна на L18
    if (this.game.level?.goal.metrics?.recentShocked3 && hud.windowLeft > 0) {
      this.el.windowTimer.classList.remove('hidden');
      const pct = Math.max(0, Math.min(100, (hud.windowLeft / ((this.game.level.windowSec || 8) + 1.5)) * 100));
      this.el.windowTimerFill.style.width = `${pct}%`;
    } else {
      this.el.windowTimer.classList.add('hidden');
    }

    // Быстрые кнопки (сигнатура, чтобы НЕ пересобирать кнопки во время тача!)
    const qa = this.game.getQuickActions();
    const showRotate = (this.game.level?.loadout?.fan || this.game.tools.some((t) => t.itemId === 'fan' && t.zoneKey === this.game.activeZone)) ? 1 : 0;
    const canClear = this.game.tools.length > 0 && this.game.acceptsPlacement() ? 1 : 0;
    const asig = `${hud.phase}_${this.game.activeZone}_${JSON.stringify(qa.map(q => q.id))}_${showRotate}_${canClear}_${this.game.isSandbox}_${isRussian()}`;
    if (asig !== this._lastActionSig) {
      this._lastActionSig = asig;
      let html = '';
      for (const q of qa) {
        html += `<button class="btn-action btn-blue" data-qa="${q.id}">${icon(q.icon)}<span>${q.label}</span></button>`;
      }
      if (showRotate) html += `<button class="btn-action btn-yellow" id="btn-rotate-tool">${icon('rotate')}<span>${t('rotate')}</span></button>`;
      if (canClear) html += `<button class="btn-action" id="btn-clear-last">${icon('trash')}<span>${t('clear')}</span></button>`;
      if (hud.isSandbox) html += `<button class="btn-action btn-red" id="btn-reset-sb">${icon('restart')}<span>${t('resetChaos')}</span></button>`;
      this.el.quickActions.innerHTML = html;
      this.el.quickActions.querySelectorAll('[data-qa]').forEach((b) => {
        b.addEventListener('click', (e) => {
          e.stopPropagation();
          this.game.runQuickAction(b.dataset.qa);
          this._refreshTraySelection();
        });
      });
      this.el.quickActions.querySelector('#btn-rotate-tool')?.addEventListener('click', (e) => {
        e.stopPropagation();
        this.game.rotateFansInActiveZone();
      });
      this.el.quickActions.querySelector('#btn-clear-last')?.addEventListener('click', (e) => {
        e.stopPropagation();
        this.game.removeLastPlaced();
      });
      this.el.quickActions.querySelector('#btn-reset-sb')?.addEventListener('click', (e) => {
        e.stopPropagation();
        const zk = this.game.activeZone || 'room1';
        this.game.startSandbox(zk);
      });
    }

    // Синхроним счётчики карточек и подсказку
    const guided = this.game.level?.guidedItem;
    this.el.itemTray.querySelectorAll('.item-card').forEach((card) => {
      const id = card.dataset.itemId;
      const left = this.game.placement ? this.game.placement.availableCount(id) : 0;
      const sel = this.game.placement?.activeItem === id;
      card.classList.toggle('dim', left <= 0 && !sel);
      card.classList.toggle('guided', this.game.phase === 'place' && guided === id && !sel && left > 0);
      const cb = card.querySelector('.card-count');
      const txt = this.game.isSandbox ? '∞' : `×${left}`;
      if (cb && cb.textContent !== txt) cb.textContent = txt;
    });
    this._updateHintStrip();

    // Вкладки комнат ставим ровно под нижней кромкой блока целей — никаких наложений ни в портрете, ни в ландшафте!
    const goalPanel = document.getElementById('goal-panel');
    if (goalPanel && !this.el.roomTabs.classList.contains('hidden')) {
      const b = goalPanel.getBoundingClientRect().bottom;
      const topPx = Math.round(b + 6) + 'px';
      if (this.el.roomTabs.style.top !== topPx) this.el.roomTabs.style.top = topPx;
    }
  }
}

function _trayIdsHelper() { return LEVELS.length; }
void _trayIdsHelper;
