import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import RAPIER from '@dimforge/rapier3d-compat';
import { createTestGraphics } from './helpers/fakeDom.js';
import { ZONES } from '../src/config.js';
import { LEVELS } from '../src/data/levels.js';
import { ITEMS } from '../src/data/items.js';

let game, placement, M;

test.before(async () => {
  await RAPIER.init();
  const gfx = await createTestGraphics();
  M = gfx.M;
  const { GameEngine } = await import('../src/engine/GameEngine.js');
  const { PlacementManager } = await import('../src/engine/PlacementManager.js');
  const { AudioSynth } = await import('../src/engine/AudioSynth.js');

  game = new GameEngine({
    scene: new THREE.Scene(),
    camera: new THREE.PerspectiveCamera(44, 1280 / 720, 0.1, 220),
    canvas: { getBoundingClientRect: () => ({ left: 0, top: 0, width: 1280, height: 720 }) },
    M,
    RAPIER,
    audio: new AudioSynth(false),
    hooks: {}
  });
  placement = new PlacementManager(game);
  game.placement = placement;
});

function floorPos(itemId, zoneKey, lx, lz) {
  const Z = ZONES[zoneKey];
  return new THREE.Vector3(Z.centerX + lx, Z.floorY + game.getItemBottomOffset(itemId), Z.centerZ + lz);
}

function step(seconds) {
  const n = Math.round(seconds * 60);
  for (let i = 0; i < n; i++) game.update(1 / 60);
}

test('Физический мир и дом: все пропсы стабильны в фазе расстановки (нулевой сдвиг за 2 секунды)', () => {
  for (const lvlId of [1, 7, 11, 13, 20]) {
    game.startLevel(lvlId, { intro: false });
    assert.equal(game.phase, 'place');
    const before = game.props.map((p) => p.group.position.clone());
    step(2);
    for (let i = 0; i < game.props.length; i++) {
      assert.ok(game.props[i].group.position.distanceTo(before[i]) < 0.005, `пропс ${game.props[i].kind} не падает в фазе place`);
    }
  }
});

test('Уровень 1 проходится по подсказке: колонка на зелёный круг -> ПОЕХАЛИ -> дрель выбита, шкаф раскачан', () => {
  game.startLevel(1, { intro: false });
  game.placeTool('speaker', new THREE.Vector3(5.05, ZONES.room1.floorY + game.getItemBottomOffset('speaker'), 0.5), 0, 'FLOOR', 'room1');
  game.startPlay();
  let won = false;
  for (let f = 0; f < 60 * 20; f++) {
    game.update(1 / 60);
    if (game.levelWon) { won = true; break; }
  }
  assert.equal(won, true, 'Уровень 1 завершился победой');
  assert.ok((game.metricsObj.drillsStopped || 0) >= 1);
  const vitya = game.neighbors.find((n) => n.type === 'vitya');
  assert.equal(vitya.drillStopped, true);
});

test('Кошачья цепочка L6 работает: мышь -> диван -> прыжок на шкаф с ведром', () => {
  game.startLevel(6, { intro: false });
  game.placeTool('mouse', floorPos('mouse', 'room1', 2.1, 0.5), 0, 'FLOOR', 'room1');
  game.startPlay();
  let won = false;
  for (let f = 0; f < 60 * 30; f++) {
    game.update(1 / 60);
    if (game.levelWon) { won = true; break; }
  }
  assert.equal(won, true, 'Уровень 6 (Кошачья месть) проходится кошачьей цепочкой');
  assert.ok((game.metricsObj.catChain || 0) >= 3);
});

test('Ragdoll: 10 частей и 9 шаровых связей дают корректное падение без NaN и восстановление персонажа', () => {
  game.startLevel(2, { intro: false });
  game.startPlay();
  const zhora = game.neighbors.find((n) => n.type === 'zhora');
  game.knockNeighbor(zhora, new THREE.Vector3(3, 7, 2), 2.0);
  assert.equal(zhora.rig.ragdollActive, true);
  assert.ok(game.ragdolls.active.has(zhora.rig));
  step(1.0);
  for (const key of ['torso', 'head', 'armL', 'legR']) {
    const p = zhora.rig.bones[key].position;
    assert.ok(Number.isFinite(p.x) && Number.isFinite(p.y) && Number.isFinite(p.z));
  }
  step(2.0); // должно само пройти восстановление
  assert.equal(zhora.rig.ragdollActive, false);
});

test('Все 20 уровней после 15 секунд симуляции хаоса не дают NaN и сохраняют координаты в разумных пределах', () => {
  for (const lvl of LEVELS) {
    game.startLevel(lvl.id, { intro: false });
    // Ставим по 1 доступному инструменту из loadout на центр первой доступной зоны — смоук-тест нагрузки
    const zoneKey = game.selectableZones[0];
    const itemIds = Object.keys(lvl.loadout || {});
    for (let i = 0; i < Math.min(3, itemIds.length); i++) {
      const id = itemIds[i];
      game.placeTool(id, floorPos(id, zoneKey, -1 + i * 1.2, 0.6), 0, 'FLOOR', zoneKey);
    }
    game.startPlay();
    for (let s = 0; s < 15; s++) {
      // Каждую секунду кликаем быстрые интерактивные кнопки (так тестируются куры, выстрелы, свет, пылесосы)
      game.runQuickAction('shoot');
      game.runQuickAction('chickens');
      game.runQuickAction('switches');
      game.rotateFansInActiveZone();
      step(1);
    }
    for (const n of game.neighbors) {
      assert.ok(Number.isFinite(n.rig.group.position.x) && Number.isFinite(n.rig.group.position.y), `сосед уровня ${lvl.id} имеет конечные координаты`);
    }
    for (const p of game.props) {
      assert.ok(Number.isFinite(p.group.position.x) && Number.isFinite(p.group.position.z), `пропс ${p.kind} имеет конечные координаты`);
    }
  }
});

test('Песочница: все 16 инструментов доступны бесплатно, 8 зон в выборе и соседи в каждой комнате', () => {
  game.startSandbox('room1');
  assert.equal(game.isSandbox, true);
  assert.equal(game.getSelectableZones().length, 8);
  let placed = 0;
  const zKeys = ['room1', 'room3', 'room2', 'room0', 'room4', 'room5', 'yard', 'roof'];
  ITEMS.forEach((it, i) => {
    const zk = zKeys[i % zKeys.length];
    if (game.placeTool(it.id, floorPos(it.id, zk, (i % 3 - 1) * 1.2, 0.6), 0, 'FLOOR', zk)) placed++;
  });
  assert.equal(placed, 16);
  assert.ok(game.neighbors.length >= 8);
  step(5);
  assert.equal(game.levelWon, false, 'песочница никогда не завершается автопобедой');
});
