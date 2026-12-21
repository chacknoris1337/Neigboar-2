import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import RAPIER from '@dimforge/rapier3d-compat';
import './ui/style.css';

import { TextureGenerator } from './graphics/TextureGenerator.js';
import { MaterialFactory } from './graphics/MaterialFactory.js';
import { ModelFactory } from './graphics/ModelFactory.js';
import { GameEngine } from './engine/GameEngine.js';
import { PlacementManager } from './engine/PlacementManager.js';
import { AudioSynth } from './engine/AudioSynth.js';
import { YandexBridge } from './engine/YandexSDK.js';
import { bakeThumbnailsAndLogo } from './ui/Thumbnails.js';
import { UIManager } from './ui/UIManager.js';
import { setLanguage, hasExplicitLanguage, isRussian } from './data/i18n.js';
import { LEVEL_BY_ID } from './data/levels.js';

async function nextPaint() {
  return new Promise((r) => requestAnimationFrame(() => r()));
}

function writeBootScreen(progress, label) {
  const el = document.getElementById('ui');
  if (!el) return;
  el.innerHTML = `
    <div style="position:fixed;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;background:radial-gradient(circle at 50% 30%, #3e6fa8 0%, #172338 80%);font:900 28px system-ui,sans-serif;color:#ffd166;z-index:100;text-align:center;padding:16px;">
      <div style="text-shadow:0 4px 0 #101826;margin-bottom:22px;font-size:clamp(24px,6vw,48px)">${isRussian() ? 'СОСЕД, ТЫ ОФИГЕЛ?!' : 'HEY, NEIGHBOR?!'}</div>
      <div style="width:min(320px,76vw);height:24px;border:3px solid #293247;border-radius:14px;background:#24314d;overflow:hidden;box-shadow:0 4px 0 #101826">
        <div style="height:100%;width:${progress}%;background:linear-gradient(90deg,#ffd166,#38d9b8);transition:width .25s"></div>
      </div>
      <div style="color:#dfeaff;font-size:15px;margin-top:14px">${label}</div>
    </div>
  `;
}

async function bootstrap() {
  // Сохранённый явный выбор языка игрока
  try {
    if (hasExplicitLanguage()) {
      const saved = localStorage.getItem('sosed_lang');
      if (saved === 'ru' || saved === 'en') setLanguage(saved, true);
    }
  } catch (_) { /* приватный режим */ }

  writeBootScreen(8, isRussian() ? 'Запускаем движок мультяшного хаоса…' : 'Starting the chaos engine…');
  await nextPaint();

  const canvas = document.getElementById('game-canvas');
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: false,
    powerPreference: 'high-performance'
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth || 1280, window.innerHeight || 720, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.shadowMap.enabled = false; // мягкие контактные тени в моделях — без лишних draw calls!

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x6ec4ff);
  const camera = new THREE.PerspectiveCamera(44, (window.innerWidth || 1280) / (window.innerHeight || 720), 0.15, 220);

  const pmrem = new THREE.PMREMGenerator(renderer);
  const envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
  scene.environment = envRT.texture;
  if ('environmentIntensity' in scene) scene.environmentIntensity = 0.32;
  pmrem.dispose();

  scene.add(new THREE.HemisphereLight(0xfff8ec, 0x6f82a6, 1.6));
  scene.add(new THREE.AmbientLight(0xffffff, 0.35));
  const keyLight = new THREE.DirectionalLight(0xfff1d8, 1.9);
  keyLight.position.set(4, 14, 28);
  keyLight.target.position.set(0, 5, 0);
  scene.add(keyLight);
  scene.add(keyLight.target);
  const fillLight = new THREE.DirectionalLight(0xb8e4ff, 0.8);
  fillLight.position.set(-10, 10, 20);
  fillLight.target.position.set(0, 4, 0);
  scene.add(fillLight);
  scene.add(fillLight.target);

  writeBootScreen(24, isRussian() ? 'Просыпается физика (Rapier)…' : 'Waking up physics (Rapier)…');
  await nextPaint();
  await RAPIER.init();

  writeBootScreen(45, isRussian() ? 'Строим три этажа, двор и крышу…' : 'Building three floors, yard and roof…');
  await nextPaint();

  const textures = new TextureGenerator(renderer);
  const materials = new MaterialFactory(textures);
  const M = new ModelFactory(materials, textures);
  const audio = new AudioSynth(true);
  const bridge = new YandexBridge();

  let ui = null;
  const hooks = {
    onLevelLoaded: (l) => ui?.onLevelLoaded(l),
    onPhaseChange: (p) => ui?.onPhaseChange(p),
    onZoneChange: (z) => ui?.onZoneChange(z),
    onHUDUpdate: (s) => ui?.onHUDUpdate(s),
    onToolbarRefresh: () => ui?.onToolbarRefresh(),
    onSelectionChange: (id) => ui?.onSelectionChange(id),
    onToast: (txt, ms) => ui?.showToast(txt, '', ms || 2800),
    onRecipe: (r, _score, isNew, name) => {
      ui?.showToast(`${isRussian() ? 'РЕЦЕПТ' : 'RECIPE'}: ${name} (+${r.points})${isNew ? (isRussian() ? ' — новый!' : ' — new!') : ''}`, 'recipe', 3200);
    },
    onWin: (res, lvl) => ui?.showWin(res, lvl)
  };

  const game = new GameEngine({ scene, camera, canvas, M, RAPIER, audio, bridge, hooks });
  game.placement = new PlacementManager(game);
  game.setExternalPause(false);
  game.audio.setEnabled(game.save.data.settings.sound !== false);

  // Применяем выбранное качество (pixelRatio) и размер окна
  const applyQuality = (q) => {
    const dpr = window.devicePixelRatio || 1;
    let pr = Math.min(dpr, 2);
    if (q === 'low') pr = 1;
    else if (q === 'medium') pr = Math.min(dpr, 1.5);
    else if (q === 'auto') pr = Math.min(dpr, window.innerWidth < 600 ? 2 : 1.75);
    renderer.setPixelRatio(pr);
    renderer.setSize(window.innerWidth || 1280, window.innerHeight || 720, false);
    game.onResize((window.innerWidth || 1280) / (window.innerHeight || 720));
  };
  applyQuality(game.save.data.settings.quality || 'auto');

  writeBootScreen(72, isRussian() ? 'Печём 3D-логотип и иконки инструментов…' : 'Baking 3D logo and tool icons…');
  await nextPaint();
  const baked = bakeThumbnailsAndLogo(game.propFactory, M, materials);

  writeBootScreen(92, isRussian() ? 'Будим соседей (и кота Рыжика)…' : 'Waking the neighbors (and Ryzhik the cat)…');
  await nextPaint();

  ui = new UIManager({
    game,
    bridge,
    itemThumbs: baked.itemThumbs,
    logos: { logoRU: baked.logoRU, logoEN: baked.logoEN },
    onQualityChange: applyQuality
  });

  // Подключаем колбэки моста Яндекса на паузу физики и тосты
  bridge.onPauseRequest = () => game.setExternalPause(true);
  bridge.onResumeRequest = () => { if (!document.hidden && !ui._pausedByModal) game.setExternalPause(false); };
  bridge.onToast = (txt) => ui.showToast(txt, '', 4200);

  // Первое нажатие где угодно включает Web Audio (требование браузеров и Яндекс Игр)
  const unlockAudio = () => { audio.unlock(); };
  window.addEventListener('pointerdown', unlockAudio, { passive: true });
  window.addEventListener('keydown', unlockAudio, { passive: true });

  // Параллельная инициализация Яндекс SDK — игра уже работает, не ждёт сеть!
  bridge.init(2500).then(async (ok) => {
    if (ok) {
      if (hasExplicitLanguage()) {
        try {
          const lang = bridge.ysdk?.environment?.i18n?.lang;
          void lang;
        } catch (_) {}
      } else {
        // Язык уже выставлен в bridge.init через environment; синхронизируем меню
        ui.applyLanguage();
      }
      try { await game.save.attachCloud(bridge.getPlayerAdapter()); } catch (_) {}
      ui._refreshCoins();
      if (ui.screen === 'menu') game.showMenuBackdrop();
    }
  });

  window.addEventListener('resize', () => {
    const w = window.innerWidth || 1280, h = window.innerHeight || 720;
    renderer.setSize(w, h, false);
    game.onResize(w / h);
  });

  // Основной цикл
  let lastTime = performance.now();
  let drawCalls = 0;
  const frame = (now) => {
    const dt = Math.min(0.1, Math.max(0, (now - lastTime) / 1000));
    lastTime = now;
    if (!window.__PAUSE_RENDER__) {
      game.update(dt);
      renderer.render(scene, camera);
      drawCalls = renderer.info.render.calls;
    }
    window.__LAST_DRAW_CALLS__ = drawCalls;
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);

  // Публичный отладочный мост для браузерного QA и проверки FPS/draw calls
  window.__GAME__ = { game, ui, renderer, scene, camera, save: game.save, bridge, THREE, M };

  const params = new URLSearchParams(location.search);
  const lvlParam = Number(params.get('level') || 0);
  if (lvlParam >= 1 && lvlParam <= 20 && LEVEL_BY_ID[lvlParam]) {
    game.startLevel(lvlParam, { intro: lvlParam === 1 && params.get('intro') === '1' });
    ui.showScreen('hud');
    bridge.loadingReady();
  } else if (params.get('sandbox') === '1') {
    ui.startSandboxFlow(params.get('zone') || 'room1');
    bridge.loadingReady();
  } else {
    ui.showScreen('menu');
  }
  window.__GAME_READY__ = true;
}

bootstrap().catch((err) => {
  console.error('BOOT FAILURE:', err);
  const el = document.getElementById('ui');
  if (el) {
    el.innerHTML = `<div style="position:fixed;inset:0;display:flex;align-items:center;justify-content:center;background:#172338;color:#ff8b94;font:800 18px system-ui,sans-serif;z-index:200;padding:24px;text-align:center">Не удалось запустить игру: ${String(err && err.message ? err.message : err)}<br>Обнови страницу в браузере с поддержкой WebGL.</div>`;
  }
});
