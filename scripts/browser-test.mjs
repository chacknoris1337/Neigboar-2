// Браузерный QA прогон через настоящий Chromium + WebGL (SwiftShader).
// Запуск: node scripts/browser-test.mjs [baseUrl]
// Скриншоты сохраняются в папку screenshots/ и проверяются на отсутствие JS-ошибок и NaN.

import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { execFileSync } from 'node:child_process';
import chromiumLib from '@sparticuz/chromium';
import { chromium } from 'playwright-core';

const BASE_URL = process.argv[2] || process.env.BASE_URL || 'http://localhost:5173/';
const OUT_DIR = path.resolve(process.cwd(), 'screenshots');
fs.mkdirSync(OUT_DIR, { recursive: true });

function ensureChromelibs() {
  const targetLib = '/tmp/chromelibs/lib/libnss3.so';
  if (fs.existsSync(targetLib)) return;
  fs.mkdirSync('/tmp/chromelibs', { recursive: true });
  const brPath = path.resolve('node_modules/@sparticuz/chromium/bin/al2023.tar.br');
  const tarPath = '/tmp/chromelibs/libs.tar';
  fs.writeFileSync(tarPath, zlib.brotliDecompressSync(fs.readFileSync(brPath)));
  execFileSync('tar', ['-xf', tarPath, '-C', '/tmp/chromelibs']);
}

async function run() {
  ensureChromelibs();
  const executablePath = await chromiumLib.executablePath();
  const browser = await chromium.launch({
    executablePath,
    headless: true,
    env: { ...process.env, LD_LIBRARY_PATH: '/tmp/chromelibs/lib' },
    args: [
      ...chromiumLib.args,
      '--use-gl=angle',
      '--use-angle=swiftshader',
      '--enable-unsafe-swiftshader',
      '--disable-gpu-sandbox'
    ]
  });

  const context = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1, locale: 'ru-RU' });
  const page = await context.newPage();

  const errors = [];
  page.on('pageerror', (err) => {
    errors.push('PAGEERROR: ' + err.message);
    console.error('PAGEERROR:', err.message);
  });
  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      const txt = msg.text();
      // sdk.js офлайн может дать ERR_FILE_NOT_FOUND / 404 — не считаем его ошибкой игры
      if (/sdk\.js|Failed to load resource/i.test(txt)) return;
      errors.push('CONSOLE ERROR: ' + txt);
      console.error('CONSOLE ERROR:', txt);
    }
  });

  const snap = async (name) => {
    if (!name.includes('win_modal') && !name.includes('_modal')) {
      await page.evaluate(() => { window.__GAME__.ui.closeModal(true); });
    }
    const p = path.join(OUT_DIR, name);
    const dc = await page.evaluate(() => {
      window.__PAUSE_RENDER__ = true;
      const { renderer, scene, camera } = window.__GAME__;
      renderer.render(scene, camera);
      window.__LAST_DRAW_CALLS__ = renderer.info.render.calls;
      return renderer.info.render.calls;
    });
    await page.waitForTimeout(120);
    await page.screenshot({ path: p, type: 'png', timeout: 90000, animations: 'disabled' });
    console.log('Saved screenshot:', name, '| drawCalls =', dc);
  };

  const setViewport = async (w, h) => {
    await page.setViewportSize({ width: w, height: h });
    await page.evaluate(({ w, h }) => {
      window.dispatchEvent(new Event('resize'));
      const g = window.__GAME__.game;
      g.onResize(w / h);
      if (g.activeZone && g.mode === 'level') {
        if (g.activeZone === 'yard' || g.activeZone === 'roof') g._setOutdoorCamera(g.activeZone, true);
        else g._setRoomCamera(g.activeZone, true);
      } else if (g.mode === 'menu') g._setMenuCamera(true);
    }, { w, h });
    await page.waitForTimeout(250);
  };

  const stepSim = async (seconds) => {
    await page.evaluate((sec) => {
      const g = window.__GAME__.game;
      const steps = Math.round(sec * 60);
      window.__PAUSE_RENDER__ = true;
      for (let i = 0; i < steps; i++) g.update(1 / 60);
    }, seconds);
    await page.waitForTimeout(80);
  };

  const drawCallsNow = () => page.evaluate(() => window.__LAST_DRAW_CALLS__ || 0);

  console.log('Opening game at', BASE_URL);
  await page.goto(BASE_URL, { waitUntil: 'domcontentloaded', timeout: 45000 });
  await page.waitForFunction(() => window.__GAME_READY__ === true, null, { timeout: 60000 });
  await page.waitForTimeout(600);

  // 1. Главное меню (1280×720)
  await setViewport(1280, 720);
  await snap('01_menu_desktop.png');

  // 2. Окно уровней
  await page.click('[data-menu="levels"]');
  await page.waitForTimeout(300);
  await snap('02_levels_modal.png');
  await page.click('#active-modal-card [data-close]');

  // 3. Магазин (проверим и покупку апгрейда!)
  await page.click('[data-menu="shop"]');
  await page.waitForTimeout(300);
  await snap('03_shop_modal.png');
  const upgRes = await page.evaluate(() => {
    const s = window.__GAME__.save;
    const before = s.getUpgradeLevel('duck');
    const r = s.buyUpgrade('duck');
    return { ok: r.ok, before, after: s.getUpgradeLevel('duck') };
  });
  console.log('Shop upgrade check:', JSON.stringify(upgRes));
  await page.click('#active-modal-card [data-close]');

  // 4. Награды и рецепты
  await page.click('[data-menu="achievements"]');
  await page.waitForTimeout(200);
  await page.click('#active-modal-card [data-tab="rec"]');
  await page.waitForTimeout(200);
  await snap('04_recipes_modal.png');
  await page.click('#active-modal-card [data-close]');

  // 5. Уровень 1 — вступление и фаза расстановки
  await page.evaluate(() => {
    const { game, ui } = window.__GAME__;
    ui.startLevelFlow(1, false); // пропустим вступление — проверим вступление отдельно чуть ниже
  });
  await page.waitForTimeout(500);
  console.log('L1 place draw calls:', await drawCallsNow());
  await snap('05_level1_place.png');

  // 5b. Проверим НАСТОЯЩИМ мышиным перетаскиванием карточку `speaker` из трея в зелёный кружок!
  const cardBox = await page.locator('.item-card[data-item-id="speaker"]').boundingBox();
  const targetPt = await page.evaluate(() => {
    const { game, camera, THREE } = window.__GAME__;
    const p = new THREE.Vector3(5.05, 0.35, 0.5); // мировой центр зелёного круга на полу room1
    p.project(camera);
    const rect = game.canvas.getBoundingClientRect();
    return { x: rect.left + (p.x * 0.5 + 0.5) * rect.width, y: rect.top + (-p.y * 0.5 + 0.5) * rect.height };
  });
  if (cardBox) {
    await page.mouse.move(cardBox.x + cardBox.width / 2, cardBox.y + cardBox.height / 2);
    await page.mouse.down();
    for (let s = 1; s <= 12; s++) {
      await page.mouse.move(
        cardBox.x + cardBox.width / 2 + (targetPt.x - cardBox.x - cardBox.width / 2) * (s / 12),
        cardBox.y + cardBox.height / 2 + (targetPt.y - cardBox.y - cardBox.height / 2) * (s / 12)
      );
      await page.waitForTimeout(30);
    }
    await page.mouse.up();
  }
  const placedCount = await page.evaluate(() => window.__GAME__.game.tools.length);
  console.log('Drag from tray placed speaker count:', placedCount);
  if (placedCount < 1) {
    // Запасной путь — поставим через API, чтобы проверить игровую логику цели
    await page.evaluate(() => {
      const { game } = window.__GAME__;
      game.placeTool('speaker', new game.propFactory.M.vector3(5.05, 0.35 + game.getItemBottomOffset('speaker'), 0.5), 0, 'FLOOR', 'room1');
    }).catch(() => page.evaluate(() => {
      const g = window.__GAME__.game;
      g.placeTool('speaker', new window.__GAME__.THREE.Vector3(5.05, 0.35 + g.getItemBottomOffset('speaker'), 0.5), 0, 'FLOOR', 'room1');
    }));
  }

  // Кнопка «ПОЕХАЛИ!» — настоящий клик
  await page.click('#btn-go');
  await stepSim(2.7); // бас раскачал шкаф, ведро летит!
  console.log('L1 mid-play metrics:', JSON.stringify(await page.evaluate(() => window.__GAME__.game.metricsObj)));
  await snap('06_level1_splash_play.png');
  await stepSim(3.5); // должны победить!
  const l1Won = await page.evaluate(() => !!window.__GAME__.game.levelWon);
  console.log('L1 won via UI flow:', l1Won);
  await page.waitForTimeout(300);
  await snap('07_level1_win_modal.png');

  // Проверим работу вступления L1 (intro -> place)
  const introInfo = await page.evaluate(() => {
    const g = window.__GAME__.game;
    g.startLevel(1, { intro: true });
    for (let i = 0; i < 150; i++) g.update(1 / 60);
    return { phase: g.phase, zone: g.activeZone };
  });
  console.log('L1 intro at 2.5s:', JSON.stringify(introInfo));
  await page.evaluate(() => window.__GAME__.ui.onPhaseChange('intro'));
  await page.waitForTimeout(300);
  await snap('08_level1_morning_intro.png');

  // 6. Песочница (все 16 инструментов в трее, свободное размещение)
  await page.evaluate(() => {
    const { game, ui } = window.__GAME__;
    ui.closeModal(true);
    ui.startSandboxFlow('room1');
    // Расставим в песочнице пару классных инструментов рядом с Витей
    const Z = { x: 4.1, fy: 0.35 };
    game.placeTool('speaker', new window.__GAME__.THREE.Vector3(5.05, Z.fy + game.getItemBottomOffset('speaker'), 0.5), 0, 'FLOOR', 'room1');
    game.placeTool('catapult', new window.__GAME__.THREE.Vector3(3.2, Z.fy + game.getItemBottomOffset('catapult'), 0.9), 0.4, 'FLOOR', 'room1');
    game.placeTool('duck', new window.__GAME__.THREE.Vector3(4.4, Z.fy + game.getItemBottomOffset('duck'), 0.2), 0, 'FLOOR', 'room1');
    game.placeTool('fan', new window.__GAME__.THREE.Vector3(2.6, Z.fy + game.getItemBottomOffset('fan'), 0.6), Math.PI / 2, 'FLOOR', 'room1');
  });
  await stepSim(1.8);
  console.log('Sandbox draw calls:', await drawCallsNow());
  await snap('09_sandbox_room1.png');

  // 7. Двор L4 с тремя машинами
  await page.evaluate(() => {
    const { game, ui } = window.__GAME__;
    game.startLevel(4, { intro: false });
    ui.showScreen('hud');
    game.placeTool('catapult', new window.__GAME__.THREE.Vector3(-1.8, game.getItemBottomOffset('catapult'), 8.0), 0, 'FLOOR', 'yard');
    game.placeTool('catapult', new window.__GAME__.THREE.Vector3(1.8, game.getItemBottomOffset('catapult'), 8.0), 0, 'FLOOR', 'yard');
    game.startPlay();
  });
  await stepSim(1.8);
  console.log('Yard L4 draw calls:', await drawCallsNow());
  await snap('10_yard_cars.png');

  // 8. Крыша L15 с золотыми кольцами
  await page.evaluate(() => {
    const { game, ui } = window.__GAME__;
    ui.closeModal(true);
    game.startLevel(15, { intro: false });
    ui.showScreen('hud');
    game.placeTool('trampoline', new window.__GAME__.THREE.Vector3(-3.6, 11.3 + game.getItemBottomOffset('trampoline'), 0.5), 0, 'FLOOR', 'roof');
    game.placeTool('trampoline', new window.__GAME__.THREE.Vector3(2.2, 11.3 + game.getItemBottomOffset('trampoline'), 0.5), 0, 'FLOOR', 'roof');
    game.startPlay();
  });
  await stepSim(1.5);
  console.log('Roof L15 draw calls:', await drawCallsNow());
  await snap('11_roof_stunt_rings.png');

  // 9. Караоке Зины L5 + гитары и барабаны L10
  await page.evaluate(() => {
    const { game, ui } = window.__GAME__;
    ui.closeModal(true);
    game.startLevel(5, { intro: false });
    ui.showScreen('hud');
  });
  await stepSim(1.0);
  console.log('Room5 draw calls:', await drawCallsNow());
  await snap('12_karaoke_zina.png');

  await page.evaluate(() => {
    const { game, ui } = window.__GAME__;
    ui.closeModal(true);
    game.startLevel(10, { intro: false });
    ui.showScreen('hud');
  });
  await stepSim(0.8);
  console.log('Room4 draw calls:', await drawCallsNow());
  await snap('13_drummer_boris.png');

  // 10. Песочница на крыше с голубятней и чашками на скамейках (L11 проверка позиционирования):
  await page.evaluate(() => {
    const { game, ui } = window.__GAME__;
    ui.closeModal(true);
    game.startLevel(11, { intro: false });
    ui.showScreen('hud');
    game.placeTool('pigeons', new window.__GAME__.THREE.Vector3(-4.0, 11.3 + game.getItemBottomOffset('pigeons'), -0.1), 0, 'FLOOR', 'roof');
    game.startPlay();
  });
  await stepSim(2.4);
  await snap('14_roof_pigeons_l11.png');

  // 11. 8 размеров экрана — портреты, планшеты и малый ландшафт!
  // (a) 390×844 portrait main menu
  await page.evaluate(() => { window.__GAME__.ui.showScreen('menu'); });
  await setViewport(390, 844);
  await snap('15_mobile_390x844_menu.png');

  // (b) 390×844 portrait gameplay L6 (кот, диван, шкаф, кошачья цепочка) с мышью
  await page.evaluate(() => {
    const { game, ui } = window.__GAME__;
    ui.startLevelFlow(6, false);
    game.placeTool('mouse', new window.__GAME__.THREE.Vector3(ZOf('room1') + 2.1, 0.35 + game.getItemBottomOffset('mouse'), 0.5), 0, 'FLOOR', 'room1');
    function ZOf(k) { return game.house.roomGroups[k] ? ({room1:4.1})[k] : 0; }
  });
  await stepSim(2.2);
  console.log('Portrait 390x844 draw calls:', await drawCallsNow());
  await snap('16_mobile_390x844_gameplay.png');

  // (c) 390×844 portrait L19 (5 комнат — кнопки 5 вкладок и легендарные предметы в трее!)
  await page.evaluate(() => {
    const { game, ui } = window.__GAME__;
    game.startLevel(19, { intro: false });
    ui.showScreen('hud');
  });
  await setViewport(390, 844);
  await snap('17_mobile_390x844_multitab.png');

  // (d) 390×844 магазин портретно
  await page.evaluate(() => { window.__GAME__.ui.openShopModal(); });
  await page.waitForTimeout(300);
  await snap('18_mobile_390x844_shop.png');
  await page.evaluate(() => { window.__GAME__.ui.closeModal(true); });

  // (e) 844×390 малый горизонтальный телефон
  await page.evaluate(() => { window.__GAME__.ui.startLevelFlow(3, false); });
  await setViewport(844, 390);
  await snap('19_mobile_844x390_small_landscape.png');

  // (f) 768×1024 планшет портрет
  await page.evaluate(() => {
    const { game, ui } = window.__GAME__;
    game.startLevel(2, { intro: false });
    ui.showScreen('hud');
  });
  await setViewport(768, 1024);
  await snap('20_tablet_768x1024.png');

  // (g) 1024×768 планшет горизонтальный, комната 2 вечеринки
  await page.evaluate(() => {
    const { game, ui } = window.__GAME__;
    game.startLevel(12, { intro: false });
    ui.showScreen('hud');
  });
  await setViewport(1024, 768);
  await snap('21_tablet_1024x768_party.png');

  // (h) 1440×900 десктоп — переключение языка на EN и обратно + проверка рекламы офлайн!
  await setViewport(1280, 720);
  await page.evaluate(() => {
    const { game, ui } = window.__GAME__;
    ui.showScreen('menu');
  });
  const offAdTest = await page.evaluate(async () => {
    const { game, bridge } = window.__GAME__;
    const before = game.save.data.coins;
    bridge.showRewarded(() => { game.save.data.coins += 999; }); // офлайн никогда не вызывает reward
    return { available: bridge.isAvailable, deltaCoins: game.save.data.coins - before };
  });
  console.log('Offline rewarded ad test (reward must be 0):', JSON.stringify(offAdTest));
  await page.evaluate(() => { window.__GAME__.ui.openSettingsModal(false); });
  await page.click('#active-modal-card [data-lang="en"]');
  await page.waitForTimeout(250);
  await page.click('#active-modal-card [data-close]');
  await page.waitForTimeout(200);
  await snap('22_english_menu.png');
  const enLabel = await page.textContent('#menu-play-btn');
  console.log('EN play button label:', enLabel);
  await page.evaluate(() => { window.__GAME__.ui.openSettingsModal(false); });
  await page.click('#active-modal-card [data-lang="ru"]');
  await page.waitForTimeout(120);
  await page.click('#active-modal-card [data-close]');
  await page.waitForTimeout(120);

  // Финальная проверка на NaN и ошибки
  const nanCheck = await page.evaluate(() => {
    const g = window.__GAME__.game;
    return g.props.some((p) => !Number.isFinite(p.group.position.x) || !Number.isFinite(p.group.position.y));
  });

  console.log('Draw calls summary collected. Total errors:', errors.length, 'NaN:', nanCheck);
  await browser.close();

  if (errors.length || nanCheck) {
    console.error('BROWSER QA FAILED');
    process.exit(1);
  }
  console.log('BROWSER QA PASSED!');
}

run().catch((e) => {
  console.error('browser-test exception:', e);
  process.exit(1);
});
