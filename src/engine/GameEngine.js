import * as THREE from 'three';
import { ZONES, PHYSICS, ROOM_CLEAR_HEIGHT } from '../config.js';
import { LEVEL_BY_ID } from '../data/levels.js';
import { ITEM_BY_ID, ITEMS } from '../data/items.js';
import { CharacterFactory } from '../characters/CharacterFactory.js';
import { CharacterAnimator, createCatModel, createChickenModel, createPigeonModel, AnimalActor } from '../characters/CharacterAnimator.js';
import { RagdollController } from '../characters/RagdollController.js';
import { HouseBuilder } from '../world/HouseBuilder.js';
import { PropFactory } from '../world/PropFactory.js';
import { optimizeTree, disposeOwnedGeometries } from '../graphics/GeometryBatch.js';
import { ChainReactionManager } from './ChainReactionManager.js';
import { SaveSystem } from './SaveSystem.js';
import { VFX } from './VFX.js';
import { AudioSynth } from './AudioSynth.js';
import { installGameplay } from './GameEngineRuntime.js';
import { t, levelName, goalMetricLabel, isRussian } from '../data/i18n.js';

const ALL_ZONES = ['room0', 'room1', 'room2', 'room3', 'room4', 'room5', 'yard', 'roof'];

// Очки ХАОСА за основные игровые события (плюс крупные бонусы за рецепты из COMBO_RECIPES).
const EVENT_SCORES = {
  speaker_on: 50,
  sound_wave: 45,
  wardrobe_shake: 80,
  bucket_fall: 90,
  paint_hit: 170,
  paint_on_face: 90,
  paint_burst: 80,
  prop_hit_neighbor: 85,
  puddle_splash: 60,
  paint_fall: 90,
  mouse_run: 45,
  cat_notice_mouse: 90,
  cat_lands_sofa: 120,
  cat_jumps_wardrobe: 160,
  pillow_jump: 90,
  banana_slip: 120,
  trampoline_bounce: 95,
  neighbor_knockdown: 140,
  knockdown: 140,
  chicken_peck: 45,
  neighbor_panic_run: 100,
  furniture_hit: 60,
  fitball_hit: 70,
  dumbbell_hit: 80,
  punchbag_swing: 95,
  magnet_on: 40,
  magnet_pull_metal: 85,
  drill_stolen: 220,
  metal_crash: 90,
  fan_on: 40,
  glasses_fly: 70,
  slavik_chases_glasses: 130,
  vacuum_start: 45,
  vacuum_swallow: 65,
  vacuum_burp: 120,
  catapult_fire: 70,
  projectile_flight: 40,
  confetti_fire: 75,
  confetti_blast: 95,
  party_prop_hit: 50,
  pigeons_launch: 65,
  pigeon_steal: 130,
  item_dropped_from_sky: 80,
  neighbor_hit: 90,
  gravity_on: 45,
  gravity_float: 90,
  gravity_slam: 130,
  ufo_on: 55,
  ufo_tractor: 120,
  ufo_drop: 110,
  blackhole_open: 90,
  blackhole_suck: 45,
  blackhole_pop: 180,
  switch_flip: 60,
  electric_spark: 95,
  overload_pop: 150,
  drum_hit: 60,
  cymbal_ring: 75,
  car_alarm: 170,
  neighbor_startle: 70,
  champagne_crash: 240,
  elite_surprise: 150,
  duck_squeak: 45,
  duck_shockwave: 60
};

const SANDBOX_PROPS = [
  { kind: 'wrench', zone: 'room1', offset: [-1.4, 0.08, 0.5] },
  { kind: 'book', zone: 'room1', offset: [0.9, 0.1, 0.4] },
  { kind: 'mug', zone: 'room1', offset: [1.2, 0.14, 0.8] },
  { kind: 'paint_bucket_static', zone: 'room1', offset: [2.1, 0.22, 0.6] },
  { kind: 'fitball', zone: 'room3', offset: [-1.1, 0.46, 0.4] },
  { kind: 'fitball', zone: 'room3', offset: [1.2, 0.46, 0.5] },
  { kind: 'dumbbell', zone: 'room3', offset: [-0.6, 0.14, 0.9] },
  { kind: 'dumbbell', zone: 'room3', offset: [1.7, 0.14, 0.8] },
  { kind: 'barbell', zone: 'room3', offset: [0.4, 0.16, 1.15] },
  { kind: 'pillow', zone: 'room3', offset: [-1.8, 0.18, 0.6] },
  { kind: 'pizza', zone: 'room2', offset: [-0.7, 0.08, 0.55] },
  { kind: 'pizza', zone: 'room2', offset: [-0.45, 0.18, 0.72] },
  { kind: 'bottle', zone: 'room2', offset: [-1.2, 0.26, 0.45] },
  { kind: 'bottle', zone: 'room2', offset: [-1.4, 0.26, 0.75] },
  { kind: 'bottle', zone: 'room2', offset: [0.2, 0.26, 0.9] },
  { kind: 'box', zone: 'room2', offset: [2.5, 0.26, 0.9] },
  { kind: 'box', zone: 'room2', offset: [3.05, 0.26, 0.9] },
  { kind: 'box', zone: 'room2', offset: [2.78, 0.78, 0.9] },
  { kind: 'book', zone: 'room2', offset: [-2.5, 0.12, 0.2] },
  { kind: 'paper', zone: 'room2', offset: [-2.1, 0.12, 0.4] },
  { kind: 'paper', zone: 'room2', offset: [-1.7, 0.12, 0.6] },
  { kind: 'drum', zone: 'room4', offset: [-1.45, 0.3, -0.15] },
  { kind: 'drum', zone: 'room4', offset: [0.05, 0.3, -0.2] },
  { kind: 'drum', zone: 'room4', offset: [-0.7, 0.25, 0.2] },
  { kind: 'cymbal', zone: 'room4', offset: [-1.85, 1.15, -0.45], metal: true },
  { kind: 'cymbal', zone: 'room4', offset: [0.45, 1.2, -0.45], metal: true },
  { kind: 'box', zone: 'room0', offset: [0.6, 0.26, 0.7] },
  { kind: 'mug', zone: 'room0', offset: [-0.2, 0.12, 0.8] },
  { kind: 'paper', zone: 'room0', offset: [-0.8, 0.1, 0.9] },
  { kind: 'sock', zone: 'room0', offset: [1.2, 0.12, 0.7] },
  { kind: 'yarn', zone: 'room0', offset: [0.2, 0.2, 1.0] },
  { kind: 'yarn', zone: 'room1', offset: [-0.4, 0.2, 0.8] },
  { kind: 'yarn', zone: 'room1', offset: [0.5, 0.2, 1.0] },
  { kind: 'mug', zone: 'room5', offset: [-0.2, 0.14, 0.8] },
  { kind: 'box', zone: 'room5', offset: [2.6, 0.26, 0.9] },
  { kind: 'pillow', zone: 'room5', offset: [-1.8, 0.45, -0.9] }
];
// 12 бутылок шампанского для песочницы (room5) — чтобы Барон в песочнице тоже любовался ими!
for (const [dy, dz] of [[0.18, -0.55], [0.40, -0.37], [0.62, -0.19]]) {
  for (const dx of [1.5, 1.82, 2.14, 2.46]) SANDBOX_PROPS.push({ kind: 'champagne', zone: 'room5', offset: [dx, dy, dz], champagnePyramid: true });
}
// Песочница на крыше и во дворе — чашки/банки на крыше и коробки во дворе:
for (const dx of [-2.7, -1.35, 0, 1.35, 2.7]) {
  SANDBOX_PROPS.push({ kind: 'mug', zone: 'roof', offset: [dx, 0.2, -0.85] });
  SANDBOX_PROPS.push({ kind: 'can', zone: 'roof', offset: [dx + 0.4, 0.2, 0.65] });
}
for (let i = 0; i < 5; i++) SANDBOX_PROPS.push({ kind: 'box', zone: 'yard', offset: [-4.5 + i * 0.8, 0.26, -0.9] });
SANDBOX_PROPS.push({ kind: 'toolbox', zone: 'yard', offset: [1.4, 0.2, 0.6], metal: true });
SANDBOX_PROPS.push({ kind: 'wrench', zone: 'yard', offset: [0.5, 0.08, 1.4], metal: true });
SANDBOX_PROPS.push({ kind: 'dumbbell', zone: 'yard', offset: [2.4, 0.14, 1.2], metal: true });

const SANDBOX_NEIGHBORS = [
  { type: 'zhora', zone: 'room0', offset: [1.8, 0, 0.35], behavior: 'stomp', rotY: -0.5 },
  { type: 'vitya', zone: 'room1', offset: [-2.55, 0, -1.12], behavior: 'drill', rotY: -1.28 },
  { type: 'slavik', zone: 'room2', offset: [-0.45, 0, 0.35], behavior: 'dance', rotY: 0.2 },
  { type: 'zhora', zone: 'room3', offset: [-0.55, 0, 0.2], behavior: 'stomp', rotY: 0.15 },
  { type: 'musician', zone: 'room4', offset: [-0.7, 0.18, -1.35], behavior: 'drum', rotY: 0 },
  { type: 'singer', zone: 'room5', offset: [0, 0.28, -0.85], behavior: 'sing', rotY: 0 },
  { type: 'vitya', zone: 'yard', offset: [-2.2, 0, 0.1], behavior: 'patrol', rotY: 1.2 },
  { type: 'zhora', zone: 'yard', offset: [3.2, 0, -0.4], behavior: 'patrol', rotY: -1.1 },
  { type: 'zhora', zone: 'roof', offset: [-2.3, 0, 0.5], behavior: 'jump_loop', rotY: 0.4 },
  { type: 'vitya', zone: 'roof', offset: [2.5, 0, 0.5], behavior: 'patrol', rotY: -0.5 }
];

function disposeObjectTree(root) {
  if (!root) return;
  disposeOwnedGeometries(root);
  root.traverse((o) => {
    if (o.isMesh && o.geometry && (o.geometry.userData?.ownedGeometry)) {
      try { o.geometry.dispose(); } catch (_) {}
    }
    if (o.material && o.material.userData?.ownedMaterial) {
      try { o.material.dispose(); } catch (_) {}
    }
  });
}

export class GameEngine {
  constructor({ scene, camera, canvas, M, RAPIER, audio = null, bridge = null, hooks = {} }) {
    this.scene = scene;
    this.camera = camera;
    this.canvas = canvas;
    this.M = M;
    this.RAPIER = RAPIER;
    this.hooks = hooks;
    this.bridge = bridge || {
      isAvailable: false,
      setGameplayActive() {}, loadingReady() {},
      showFullscreen() { return false; }, showRewarded() { return false; },
      canShowFullscreen() { return false; }
    };
    this.audio = audio || new AudioSynth(true);
    this.save = new SaveSystem();

    this.physWorld = new RAPIER.World({ x: 0, y: PHYSICS.gravity, z: 0 });
    this.physWorld.timestep = PHYSICS.fixedDt;
    this.house = new HouseBuilder(M, RAPIER, this.physWorld);
    this.scene.add(this.house.root);

    this.charFactory = new CharacterFactory(M);
    this.animator = new CharacterAnimator();
    this.ragdolls = new RagdollController(RAPIER, this.physWorld);
    this.propFactory = new PropFactory(M);
    this.vfx = new VFX(this.scene, M);

    this.zoneContainers = {};
    for (const key of ALL_ZONES) {
      const g = new THREE.Group();
      g.name = `Entities_${key}`;
      this.zoneContainers[key] = g;
      this.scene.add(g);
    }

    this.chain = new ChainReactionManager({
      onRecipeComplete: (r) => this._handleRecipeComplete(r)
    });

    this.camera.position.set(0, 9, 24);
    this.camLook = new THREE.Vector3(0, 5.4, 0);
    this.camGoalPos = new THREE.Vector3(0, 9, 24);
    this.camGoalLook = new THREE.Vector3(0, 5.4, 0);

    this.mode = 'menu';
    this.isSandbox = false;
    this.level = null;
    this.phase = 'menu';
    this.paused = false;
    this.globalTime = 0;
    this.time = 0;
    this.physAcc = 0;
    this.hudTimer = 0;
    this.timers = [];
    this._nextId = 1;
    this.placement = null; // подключается снаружи (PlacementManager)

    this._resetEntityLists();
    this.showMenuBackdrop();
  }

  // ======================================= ОБСЛУЖИВАНИЕ И ОЧИСТКА =======================================
  _resetEntityLists() {
    this.props = [];
    this.tools = [];
    this.neighbors = [];
    this.cats = [];
    this.chickens = [];
    this.pigeons = [];
    this.projectiles = [];
    this.paintPuddles = [];
    this.extraDrillProps = [];
    this.levelShelves = [];
    this.timers = [];
    this.score = 0;
    this.metricsObj = {};
    this.loadoutUsed = {};
    this.champagneCrashFlag = false;
    this.wardrobeBucket = null;
    this.wardrobeShakeTimer = 0;
    this.wardrobeBucketDropped = false;
    this.wardrobeBucketPosVel = null;
    this.eliteStylesSet = new Set();
    this.levelWon = false;
    this.winCelebration = 0;
    this.drillSparkTimer = 0;
    this.lastSwitchEventAt = -99;
    this.lampSwitchCount = 0;
  }

  clearLevelEntities() {
    if (this.placement) this.placement.cancel();
    try { this.ragdolls.stopAll(); } catch (_) {}

    for (const p of this.props) {
      if (p.group.parent) p.group.parent.remove(p.group);
      disposeObjectTree(p.group);
      if (p.body) { try { this.physWorld.removeRigidBody(p.body); } catch (_) {} }
    }
    for (const t of this.tools) {
      if (t.group.parent) t.group.parent.remove(t.group);
      disposeObjectTree(t.group);
      if (t.body) { try { this.physWorld.removeRigidBody(t.body); } catch (_) {} }
    }
    for (const n of this.neighbors) {
      if (n.rig.group.parent) n.rig.group.parent.remove(n.rig.group);
      disposeObjectTree(n.rig.group);
    }
    for (const c of this.cats) {
      const g = c.actor.group;
      if (g.parent) g.parent.remove(g);
      disposeObjectTree(g);
    }
    for (const c of this.chickens) {
      if (c.group.parent) c.group.parent.remove(c.group);
      disposeObjectTree(c.group);
    }
    for (const p of this.pigeons) {
      if (p.group.parent) p.group.parent.remove(p.group);
      disposeObjectTree(p.group);
    }
    for (const pr of this.projectiles) {
      if (pr.group.parent) pr.group.parent.remove(pr.group);
      disposeObjectTree(pr.group);
      if (pr.body) { try { this.physWorld.removeRigidBody(pr.body); } catch (_) {} }
    }
    for (const p of this.paintPuddles) {
      if (p.mesh.parent) p.mesh.parent.remove(p.mesh);
      if (p.mesh.geometry) { try { p.mesh.geometry.dispose(); } catch (_) {} }
    }
    for (const sh of this.levelShelves) {
      try { sh.dispose(); } catch (_) {}
    }
    if (this.playerRig) {
      if (this.playerRig.group.parent) this.playerRig.group.parent.remove(this.playerRig.group);
      disposeObjectTree(this.playerRig.group);
      this.playerRig = null;
    }
    if (this.menuCats) this.menuCats = [];

    this.audio.setDrillActive(false);
    this.vfx.clear();
    for (const key of ALL_ZONES) {
      const c = this.zoneContainers[key];
      while (c.children.length) c.remove(c.children[0]);
    }
    this._resetEntityLists();

    // Сброс уровневых визуальных флагов дома
    this.house.setL9TileMode(false);
    this.house.setEliteDecor(false);
    this.house.setStuntRingsEnabled(false);
    this.house.setSmartSocketsEnabled(false);
    this.house.setPlacementTargetVisible(false);
    this.house.setRoofBenchesEnabled(false);
    this.house.alarmRinging = false;
    if (this.house.wardrobeGroup && this.house.wardrobeGroup.userData.doors) {
      for (const d of this.house.wardrobeGroup.userData.doors) d.rotation.y = d.userData.closedRotY || 0;
    }
  }

  setBridgeGameplay(on) {
    try { this.bridge.setGameplayActive(on); } catch (_) {}
  }

  // Меню-карусель домика на фоне главного меню
  showMenuBackdrop() {
    this.clearLevelEntities();
    this.setBridgeGameplay(false);
    this.mode = 'menu';
    this.phase = 'menu';
    this.level = null;
    this.isSandbox = false;
    this.paused = false;
    this.menuNeighborList = [];
    // Уютная кукольная сценка главного меню — две соседние квартиры 1-го этажа (комната игрока + комната Вити).
    // Draw calls держатся около ~110–130, камера видит и спящего кота на кровати, и сверлящего Витю!
    this.activeZone = 'room1';
    this.house.setVisibleZone('room0');
    this.house.roomGroups.room1.visible = true;
    this.house.yardGroup.visible = false;
    this.house.roofGroup.visible = false;
    this.house.facadeGroup.visible = false;
    for (const k of ALL_ZONES) this.zoneContainers[k].visible = (k === 'room0' || k === 'room1');

    const defs = [
      { type: 'vitya', zone: 'room1', offset: [-2.55, 0, -1.12], behavior: 'drill', rotY: -1.28 },
      { type: 'player', zone: 'room0', offset: [-1.25, 0, 0.25], behavior: 'sleep', rotY: 0.4 }
    ];
    for (const d of defs) {
      const Z = ZONES[d.zone];
      const pos = new THREE.Vector3(Z.centerX + d.offset[0], Z.floorY + d.offset[1], Z.centerZ + d.offset[2]);
      const rig = this.charFactory.create(d.type, { position: pos, rotY: d.rotY, behavior: d.behavior });
      this.zoneContainers[d.zone].add(rig.group);
      rig.update(0.01, 0);
      this.neighbors.push({ rig, type: d.type, zoneKey: d.zone, homePos: pos.clone(), baseBehavior: d.behavior, isAmbient: true, lastShockTime: -99, shockedUntil: -99, panicUntil: 0, panicDir: new THREE.Vector3(), scareCooldown: 0, paintCooldown: 0, impulseOffsets: new THREE.Vector3() });
    }
    // Спящий котик на подушке в меню
    const Z0 = ZONES.room0;
    const catPos = new THREE.Vector3(this.house.bedInfo.pillowX, this.house.bedInfo.pillowY, this.house.bedInfo.pillowZ);
    const catModel = createCatModel(0, this.M);
    const actor = new AnimalActor('cat', catModel, { position: catPos, sleeping: true, bounds: { minX: Z0.minX + 0.5, maxX: Z0.maxX - 0.5, minY: Z0.floorY, maxY: Z0.floorY + 3, minZ: Z0.minZ + 0.5, maxZ: Z0.maxZ - 0.5 } });
    actor.setBehavior('sleep');
    this.zoneContainers.room0.add(actor.group);
    this.cats.push({ actor, zoneKey: 'room0', homePos: catPos.clone(), isMenu: true, timer: 1, pounceCooldown: 0, chain: null });

    this._setMenuCamera(true);
  }

  _setMenuCamera(snap = false) {
    const aspect = this.camera.aspect || 1.6;
    const fov = aspect < 1 ? 56 : 44;
    this.camera.fov = fov;
    this.camera.updateProjectionMatrix();
    const tanV = Math.tan(THREE.MathUtils.degToRad(fov * 0.5));
    // Две комнаты по центру x = 0: суммарная ширина от -8 до +8 м -> halfW = 8.5
    const halfW = aspect < 1 ? 5.2 : 8.7;
    const dist = Math.max(halfW / (tanV * aspect), 2.8 / tanV);
    const sway = Math.sin(this.globalTime * 0.35) * 0.55;
    this.camGoalPos.set(sway + (aspect < 1 ? 2.6 : 0), 3.3, dist + 1.2);
    this.camGoalLook.set(aspect < 1 ? 2.6 : 0, 1.75, -0.3);
    if (snap) {
      this.camera.position.copy(this.camGoalPos);
      this.camLook.copy(this.camGoalLook);
      this.camera.lookAt(this.camLook);
      this.camera.updateMatrixWorld();
    }
  }

  // ======================================= СТАРТ УРОВНЕЙ И ПЕСОЧНИЦЫ =======================================
  startLevel(levelIdOrObject, opts = {}) {
    this.clearLevelEntities();
    this.level = typeof levelIdOrObject === 'number' ? LEVEL_BY_ID[levelIdOrObject] : levelIdOrObject;
    if (!this.level) throw new Error(`Level not found: ${levelIdOrObject}`);
    this.mode = 'level';
    this.isSandbox = false;
    this.paused = false;
    this.time = 0;
    this.globalTime = 0;
    this.physAcc = 0;
    this.selectableZones = [...(this.level.zones || [this.level.focusZone || 'room1'])];
    this.allowedZones = Array.from(new Set([...this.selectableZones, ...(this.level.allowedExtraZones || [])]));

    for (const k of Object.keys(this.level.goal.metrics || {})) this.metricsObj[k] = 0;
    this.chain.reset(0);
    this.metricsObj.chaos = 0;

    // Настройки дома под уровень
    this.house.setL9TileMode(!!this.level.floorTile);
    this.house.setEliteDecor(this.level.themeOverride === 'elite' || this.level.id === 20);
    this.house.setStuntRingsEnabled(!!this.level.stuntRings);
    if (this.level.smartSockets) {
      this._positionSmartSockets(this.level.smartSockets);
      this.house.setSmartSocketsEnabled(true);
    }
    const hasRoofFood = this.level.props.some((p) => p.zone === 'roof' && (p.kind === 'mug' || p.kind === 'can'));
    this.house.setRoofBenchesEnabled(hasRoofFood);

    this._spawnNeighbors(this.level.neighbors || []);
    this._spawnGuests(this.level.guests || []);
    this._spawnCats();
    this._spawnLevelProps(this.level.props || []);

    // Шкаф с ведром в комнате Вити (присутствует во всех уровнях, где доступна room1)
    if (this.allowedZones.includes('room1') && this.house.wardrobeBucketWorld) {
      this.wardrobeBucket = this._createPropInstance('paint_bucket_static', 'room1', this.house.wardrobeBucketWorld.clone(), { metal: true, isWardrobeBucket: true, tags: ['paint', 'paint_container', 'metal', 'bucket'], dynamic: true, bottomOffsetY: null });
      this.wardrobeBucket.initialPos.copy(this.house.wardrobeBucketWorld);
    }

    // На L19 музыкант тоже имеет физические барабаны и тарелки (в данных L19 их не хватает — добавляем комплект!)
    if (this.level.id === 19 && this.selectableZones.includes('room4')) {
      const extraDrums = [
        { kind: 'drum', zone: 'room4', offset: [-1.45, 0.3, -0.15] },
        { kind: 'drum', zone: 'room4', offset: [0.05, 0.3, -0.2] },
        { kind: 'drum', zone: 'room4', offset: [-0.7, 0.25, 0.2] },
        { kind: 'cymbal', zone: 'room4', offset: [-1.85, 1.15, -0.45], metal: true },
        { kind: 'cymbal', zone: 'room4', offset: [0.45, 1.2, -0.45], metal: true }
      ];
      for (const dp of extraDrums) this._spawnPropFromData(dp);
    }

    // Соседи-артисты L16 — добавим в метрики очистку
    this._syncEntityVisibility();

    const doIntro = this.level.id === 1 && opts.intro === true;
    if (doIntro) {
      this.phase = 'intro';
      this.introTimer = 0;
      this.introStepFlags = {};
      this.setActiveZone('room0', true);
      this.house.alarmRinging = false;
      // Игрок спит в своей комнате возле кровати в дурманящую утреннюю тишину... до 7:00!
      const Z0 = ZONES.room0;
      const pPos = new THREE.Vector3(Z0.centerX - 1.25, Z0.floorY, Z0.centerZ + 0.35);
      const rig = this.charFactory.create('player', { position: pPos, rotY: 0.3, behavior: 'idle' });
      rig.setSleepMask(true);
      rig.setState('sleep', 999);
      rig.smoothYaw = true;
      this.zoneContainers.room0.add(rig.group);
      this.playerRig = rig;
      this.setBridgeGameplay(false);
      this.hooks.onLevelLoaded?.(this.level);
      this.hooks.onPhaseChange?.('intro');
      this.hooks.onToolbarRefresh?.();
      this._emitHUD();
    } else {
      this.enterPlacePhase(true);
    }
  }

  enterPlacePhase(snapCam = false) {
    this.phase = 'place';
    this.house.alarmRinging = false;
    if (this.playerRig) {
      // Игрок уже проснулся — пока прячем, чтобы кадр Вити был чистым
      this.playerRig.group.visible = false;
    }
    const firstZone = this.level.focusZone || this.selectableZones[0] || 'room1';
    this.setActiveZone(firstZone, true);
    if (this.level.placementTarget) this.house.setPlacementTargetVisible(true, this.level.placementTarget);
    this.house.setVisibleZone(this.activeZone);
    this.setBridgeGameplay(false);
    this.hooks.onPhaseChange?.('place');
    this.hooks.onLevelLoaded?.(this.level);
    this.hooks.onToolbarRefresh?.();
    this._emitHUD();
  }

  // «ПОЕХАЛИ!» — запускает физику и работу инструментов (игрок может докладывать остальные предметы!).
  startPlay() {
    if (this.mode !== 'level') return;
    if (this.phase !== 'place') return;
    this.phase = 'play';
    if (this.placement && this.placement.dragging) this.placement.dragging = false;
    this.house.setPlacementTargetVisible(false);
    this.house.alarmRinging = false;

    // Включаем физические тела всех пропсов и динамических инструментов
    for (const p of this.props) {
      if (p.body && !p.isFixedProp) { try { p.body.setEnabled(true); p.body.wakeUp?.(); } catch (_) {} }
    }
    for (const t of this.tools) {
      if (t.body && !t.isFixedBody) { try { t.body.setEnabled(true); t.body.wakeUp?.(); } catch (_) {} }
      t.armedAt = this.time;
    }

    this.setBridgeGameplay(true);
    this.audio.play('win', 0.5); // короткий звонок старта
    this.hooks.onPhaseChange?.('play');
    this.hooks.onToolbarRefresh?.();
    this._emitHUD();

    // Стартовые события для подготовленных инструментов, чтобы цепочки запускались живо
    this.schedule(0.2, () => {
      for (const tl of this.tools) {
        if (tl.itemId === 'fan') this.emitEvent('fan_on', tl.group.position, tl);
      }
    });
  }

  restartLevel(opts = {}) {
    if (!this.level) return;
    const id = this.isSandbox ? 0 : this.level.id;
    this.clearLevelEntities();
    if (this.isSandbox) this.startSandbox(this.activeZone && ALL_ZONES.includes(this.activeZone) ? this.activeZone : 'room1');
    else this.startLevel(id, { intro: opts.intro === true });
  }

  startSandbox(zoneKey = 'room1') {
    this.clearLevelEntities();
    this.mode = 'level';
    this.isSandbox = true;
    this.paused = false;
    this.time = 0;
    this.level = {
      id: 0,
      isSandbox: true,
      name: t('sandbox'),
      goalTitle: t('sandbox'),
      zones: [...ALL_ZONES],
      focusZone: ALL_ZONES.includes(zoneKey) ? zoneKey : 'room1',
      loadout: {},
      goal: { metrics: {}, hint: t('allToolsFree') },
      starScore: [1, 2, 3]
    };
    this.selectableZones = [...ALL_ZONES];
    this.allowedZones = [...ALL_ZONES];
    this.house.setRoofBenchesEnabled(true); // подставки для чашек на крыше — всегда красивы в песочнице

    this._spawnNeighbors(SANDBOX_NEIGHBORS);
    this._spawnCats({ zone: 'room0', offset: [1.2, 0.03, 0.9], palette: 0, sleeping: false });
    // В песочнице пусть кот гуляет в своей зоне room0 (где тоже есть Витя? Нет, Витя в room1 — в room0 сосед Жора)
    this._spawnCats({ zone: 'room1', offset: [2.1, 0.03, 0.85], palette: 1, sleeping: false });
    this._spawnCats({ zone: 'room5', offset: [-2.2, 0.03, 0.9], palette: 2, sleeping: false });
    // Исправим лишнюю копию — _spawnCats с массивом? Метод _spawnCats принимает необязательные доп. списки, ниже мы его вызываем строго по правилам.
    this._spawnLevelProps(SANDBOX_PROPS);
    // Ведро на зелёном шкафу Вити — классика подъезда
    this.wardrobeBucket = this._createPropInstance('paint_bucket_static', 'room1', this.house.wardrobeBucketWorld.clone(), { metal: true, isWardrobeBucket: true, tags: ['paint', 'paint_container', 'metal', 'bucket'], dynamic: true });
    this.wardrobeBucket.initialPos.copy(this.house.wardrobeBucketWorld);

    this.phase = 'play';
    this.setActiveZone(this.level.focusZone, true);
    this.house.setVisibleZone(this.activeZone);
    for (const p of this.props) if (p.body && !p.isFixedProp) { try { p.body.setEnabled(true); } catch (_) {} }
    this._syncEntityVisibility();
    this.setBridgeGameplay(true);
    this.hooks.onPhaseChange?.('play');
    this.hooks.onLevelLoaded?.(this.level);
    this.hooks.onToolbarRefresh?.();
    this._emitHUD();
  }

  // ======================================= СОЗДАНИЕ ПЕРСОНАЖЕЙ И ПРОПСОВ =======================================
  _worldBoundsOf(zoneKey) {
    const Z = ZONES[zoneKey];
    return { minX: Z.minX, maxX: Z.maxX, minZ: Z.minZ, maxZ: Z.maxZ };
  }

  _animalBounds(zoneKey) {
    const Z = ZONES[zoneKey];
    return { minX: Z.minX + 0.35, maxX: Z.maxX - 0.35, minY: Z.floorY, maxY: Z.floorY + ROOM_CLEAR_HEIGHT - 0.3, minZ: Z.minZ + 0.35, maxZ: Z.maxZ - 0.25 };
  }

  _spawnNeighbors(defs) {
    for (const nd of defs) {
      const Z = ZONES[nd.zone];
      const pos = new THREE.Vector3(Z.centerX + nd.offset[0], Z.floorY + nd.offset[1], Z.centerZ + nd.offset[2]);
      // Если дрель смотрит в общую стену (`drill`), но позиция слегка далеко — слегка подожмём к стене, не меняя угол
      if (nd.behavior === 'drill' && Z.key === 'room1') {
        pos.x = Math.max(pos.x, Z.minX + 1.18);
      }
      const rig = this.charFactory.create(nd.type, { position: pos, rotY: nd.rotY || 0, behavior: nd.behavior || 'idle' });
      rig.baseBehavior = nd.behavior || rig.baseBehavior;
      rig.group.rotation.y = nd.rotY || 0;
      rig.yaw = nd.rotY || 0;
      rig.targetYaw = rig.yaw;
      this.zoneContainers[nd.zone].add(rig.group);
      rig.group.updateMatrixWorld(true);
      const wb = this._worldBoundsOf(nd.zone);
      const n = {
        rig, type: nd.type, zoneKey: nd.zone,
        homePos: pos.clone(),
        baseBehavior: nd.behavior || 'idle',
        rotY: nd.rotY || 0,
        zoneBounds: wb,
        floorY: pos.y,
        isAmbient: false,
        patrolMinX: Math.max(wb.minX + 0.75, pos.x - 2.7),
        patrolMaxX: Math.min(wb.maxX - 0.75, pos.x + 2.7),
        patrolDir: (Math.random() > 0.5 ? 1 : -1),
        patrolPause: Math.random() * 1.2,
        walking: false,
        drillStopped: false,
        lastShockTime: -99,
        shockedUntil: -99,
        panicUntil: 0,
        panicDir: new THREE.Vector3(1, 0, 0),
        lastPaintMetricAt: -99,
        lastPaintFxAt: -99,
        lastScareScoreAt: -99,
        lastKnockAt: -99,
        invulnUntil: 0,
        lastSlipAt: -99,
        lastRagdollEndAt: -99,
        levitate: null,
        chaseProp: null,
        chaseUntil: 0,
        jumpPhase: Math.random() * 6,
        externalFloatY: 0,
        wasOnStage: (nd.behavior === 'sing' || nd.behavior === 'drum'),
        poseOffsetY: 0
      };
      // Следим за корректным поведением после окончания рагдолла: вернём флаг восстановления
      this.neighbors.push(n);
    }
  }

  _spawnGuests(guests) {
    let gi = 0;
    for (const g of guests) {
      const zoneKey = g.zone || this.selectableZones[0];
      const Z = ZONES[zoneKey];
      if (!Z) continue;
      const type = gi % 2 === 0 ? 'guest1' : 'guest2';
      gi++;
      const pos = new THREE.Vector3(Z.centerX + (g.dx || 0), Z.floorY, Z.centerZ + (g.dz || 0));
      const rig = this.charFactory.create(type, { position: pos, rotY: Math.atan2(-(g.dx || 0), -(g.dz || 0.1)), behavior: 'dance' });
      rig.baseBehavior = 'dance';
      this.zoneContainers[zoneKey].add(rig.group);
      rig.group.updateMatrixWorld(true);
      this.neighbors.push({
        rig, type, zoneKey, homePos: pos.clone(), baseBehavior: 'dance', rotY: rig.yaw,
        zoneBounds: this._worldBoundsOf(zoneKey), floorY: pos.y,
        isGuest: true,
        patrolMinX: pos.x - 0.8, patrolMaxX: pos.x + 0.8, patrolDir: 1, patrolPause: 1, walking: false,
        drillStopped: true, lastShockTime: -99, shockedUntil: -99, panicUntil: 0, panicDir: new THREE.Vector3(1, 0, 0),
        lastPaintMetricAt: -99, lastPaintFxAt: -99, lastScareScoreAt: -99, lastKnockAt: -99, invulnUntil: 0, lastSlipAt: -99, lastRagdollEndAt: -99,
        levitate: null, chaseProp: null, chaseUntil: 0, jumpPhase: Math.random() * 6, externalFloatY: 0, wasOnStage: false
      });
    }
  }

  _spawnCats(singleExtra = null) {
    const catDefs = [];
    if (singleExtra) catDefs.push(singleExtra);
    else {
      if (this.level && this.level.cat) catDefs.push(this.level.cat);
      if (this.level && Array.isArray(this.level.extraCats)) for (const c of this.level.extraCats) catDefs.push({ ...c, sleeping: false, palette: c.palette || 0 });
    }
    for (let i = 0; i < catDefs.length; i++) {
      const cd = catDefs[i];
      const Z = ZONES[cd.zone || 'room1'];
      if (!Z) continue;
      let pos;
      if (cd.onPillow && Z.key === 'room0') {
        pos = new THREE.Vector3(this.house.bedInfo.pillowX, this.house.bedInfo.pillowY, this.house.bedInfo.pillowZ);
      } else {
        pos = new THREE.Vector3(Z.centerX + (cd.offset?.[0] || 0), Z.floorY + (cd.offset?.[1] || 0.02), Z.centerZ + (cd.offset?.[2] || 0));
        if (Z.type === 'room') pos.y = Z.floorY + 0.01;
      }
      const paletteIndex = cd.palette || 0;
      const model = createCatModel(paletteIndex, this.M);
      const sleeping = !!cd.sleeping || !!cd.onPillow;
      const actor = new AnimalActor('cat', model, {
        position: pos,
        sleeping,
        zone: Z,
        bounds: { minX: Z.minX + 0.45, maxX: Z.maxX - 0.45, minY: Z.floorY, maxY: Z.floorY + 3.1, minZ: Z.minZ + 0.4, maxZ: Z.maxZ - 0.35 }
      });
      actor.setBehavior(sleeping ? 'sleep' : 'idle');
      actor.bounds.minY = Z.floorY; // для кота minY — пол комнаты
      this.zoneContainers[cd.zone].add(actor.group);
      actor.group.position.copy(pos);
      this.cats.push({
        actor, zoneKey: cd.zone, homePos: pos.clone(), paletteIndex,
        sleepingInitially: sleeping, timer: Math.random() * 1.5, pounceCooldown: 0, chain: null, chainDone: false, hopCount: 0
      });
    }
  }

  _spawnLevelProps(list) {
    const forbiddenByZone = {};
    for (const pd of list) this._spawnPropFromData(pd, forbiddenByZone);
  }

  _spawnPropFromData(pd, forbiddenByZone = null) {
    const Z = ZONES[pd.zone];
    if (!Z) return null;
    this._propDims = this._propDims || new Map();
    if (!this._propDims.has(pd.kind)) {
      const sample = this.propFactory.createProp(pd.kind, { variant: 0 });
      this._propDims.set(pd.kind, sample.collider);
      disposeObjectTree(sample.group);
    }
    const collider = this._propDims.get(pd.kind);
    const hy = collider.type === 'cylinder' ? collider.hh : (collider.type === 'ball' ? collider.r : collider.hy);
    const rad = collider.type === 'cylinder' ? collider.r : (collider.type === 'ball' ? collider.r : Math.max(collider.hx, collider.hz));
    let wx = Z.centerX + pd.offset[0];
    let wy = Z.floorY + pd.offset[1];
    let wz = Z.centerZ + pd.offset[2];

    let pos = new THREE.Vector3(wx, wy, wz);
    if (pd.shelfSpot) {
      // Полка под ведром: верх на `worldCenterY - hh`, ширина полки подобрана, чтобы влезать рядом с шкафом
      const shelfW = wx - Z.minX < 0.5 ? 0.44 : 0.44;
      const topY = wy - hy;
      // Если точка полки внутри боковой грани шкафа или другой мебели — сдвинем ближе к центру свободного промежутка, сохранив высоту!
      let sx = wx;
      if (this.house.overlapsFurniture(pd.zone, sx, topY - 0.02, wz, 0.21, 0.03)) {
        for (const ox of [-0.25, -0.4, 0.3, -0.6, 0.4]) {
          if (!this.house.overlapsFurniture(pd.zone, wx + ox, topY - 0.02, wz, 0.21, 0.03) && wx + ox >= Z.minX + 0.3) { sx = wx + ox; break; }
        }
      }
      const shelf = this.house.createDynamicShelf(pd.zone, sx, topY, wz, Math.max(0.32, shelfW), 0.44, 0xd89b5f);
      this.levelShelves.push(shelf);
      pos.set(sx, wy, wz); // центр ведра стоит точно на полке (`topY + hh`)
    } else if (pd.champagnePyramid) {
      // Бутылки шампанского стоят на мраморных ступенях — позиция из данных уже точная
    } else if (!pd.onSofa) {
      if (pd.offset[1] < 1.0) wy = Math.max(wy, Z.floorY + hy + 0.012);
      pos.y = wy;
      const forbidden = forbiddenByZone ? (forbiddenByZone[pd.zone] ||= []) : [];
      if (this.house.overlapsFurniture(pd.zone, pos.x, pos.y, pos.z, rad, hy)) {
        pos = this.house.findFreeSpot(pd.zone, pos, rad, hy, forbidden);
      }
      forbidden.push({ x: pos.x, y: pos.y, z: pos.z, rad, hy });
    }

    const tags = [];
    if (pd.kind === 'paint_bucket_static' || pd.kind === 'paint_can') tags.push('paint', 'paint_container');
    const extraTags = { cat_bait: pd.kind === 'yarn' };
    void extraTags;

    return this._createPropInstance(pd.kind, pd.zone, pos, {
      metal: !!pd.metal || undefined,
      rotationY: pd.rotationY || 0,
      tags,
      hyOverride: hy,
      radOverride: rad,
      onSofa: !!pd.onSofa,
      champagnePyramid: !!pd.champagnePyramid
    });
  }

  _createPropInstance(kind, zoneKey, pos, opts = {}) {
    const b = this.propFactory.createProp(kind, { variant: Math.floor(Math.random() * 4) });
    b.group.position.copy(pos);
    b.group.rotation.y = opts.rotationY || 0;
    this.zoneContainers[zoneKey].add(b.group);
    b.group.updateMatrixWorld(true);

    let desc = RAPIER_ColliderDesc(this.RAPIER, b.collider);
    if (kind === 'cymbal') {
      // Тарелка — тонкая над стойкой
      desc = this.RAPIER.ColliderDesc.cylinder(0.06, 0.35);
    }
    desc.setMass(b.mass).setRestitution(kind === 'fitball' ? 0.82 : (b.restitution ?? 0.25)).setFriction(0.55);

    const Z = ZONES[zoneKey];
    const startDisabled = this.phase === 'place';
    const rbDesc = this.RAPIER.RigidBodyDesc.dynamic()
      .setTranslation(pos.x, pos.y, pos.z)
      .setRotation({ x: 0, y: Math.sin((opts.rotationY || 0) / 2), z: 0, w: Math.cos((opts.rotationY || 0) / 2) })
      .setLinearDamping(kind === 'champagne' ? 0.15 : 0.22)
      .setAngularDamping(kind === 'champagne' ? 1.6 : 0.5)
      .setCcdEnabled(b.mass < 12);
    const rb = this.physWorld.createRigidBody(rbDesc);
    const col = this.physWorld.createCollider(desc, rb);

    const extraCols = [];
    if (kind === 'cymbal') {
      // Стойка тарелки до пола (от origin тарелки dy≈1.15–1.2 вниз до пола)
      const pole = this.RAPIER.ColliderDesc.cuboid(0.035, 0.5, 0.035).setTranslation(0, -0.62, 0).setMass(0.2).setFriction(0.5);
      const base = this.RAPIER.ColliderDesc.cylinder(0.04, 0.19).setTranslation(0, -1.08, 0).setMass(0.5).setFriction(0.7);
      extraCols.push(this.physWorld.createCollider(pole, rb));
      extraCols.push(this.physWorld.createCollider(base, rb));
    }
    if (startDisabled) { try { rb.setEnabled(false); } catch (_) {} }
    void Z; void rb;

    const tags = Array.from(new Set([...(b.tags || []), ...(opts.tags || [])]));
    const p = {
      id: this._nextId++, kind, isProp: true, zoneKey,
      group: b.group, body: rb, collider: col, extraCols,
      tags, metal: opts.metal !== undefined ? opts.metal : b.metal,
      hy: opts.hyOverride || hyOf(b.collider),
      rad: opts.radOverride || radOf(b.collider),
      isPaintContainer: kind === 'paint_bucket_static' || kind === 'paint_can' || tags.includes('paint'),
      champagnePyramid: !!opts.champagnePyramid || kind === 'champagne',
      isWardrobeBucket: !!opts.isWardrobeBucket,
      initialPos: pos.clone(),
      initialQuat: b.group.quaternion.clone(),
      prevSpeed: 0, lastImpactAt: -99, lastBounceAt: -99,
      hitNeighborAt: -99, blownFrom: null, windCooldown: 0,
      swallowed: false, hiddenByBird: false, hiddenBirdTime: 0,
      movedFromStart: 0, tiltEmitted: false, gravityFloat: 0
    };
    b.group.userData.propRef = p;
    this.props.push(p);
    return p;
  }

  _positionSmartSockets(list) {
    if (!list || !this.house.smartSocketPads) return;
    for (let i = 0; i < this.house.smartSocketPads.length; i++) {
      const p = this.house.smartSocketPads[i];
      const src = list[i];
      if (src) {
        const Z = ZONES[src.zone];
        p.zoneKey = src.zone;
        p.x = src.x;
        p.z = src.z;
        p.y = Z.floorY;
        p.radius = src.radius || 0.78;
        p.group.position.set(src.x, Z.floorY + 0.012, src.z);
        p.surface.position.set(src.x, Z.floorY + 0.04, src.z);
        p.surface.userData.zoneKey = src.zone;
      }
    }
  }

  // ======================================= РАЗМЕЩЕНИЕ ИНСТРУМЕНТОВ =======================================
  acceptsPlacement() {
    return this.mode === 'level' && !this.paused && !this.levelWon && (this.phase === 'place' || this.phase === 'play');
  }

  bonusOwnedExtra(itemId) {
    if (this.isSandbox || !this.level || !this.save.isItemOwned(itemId)) return 0;
    if (this.level.loadout && this.level.loadout[itemId] !== undefined) return 0;
    return 1; // открытый в магазине предмет приносит +1 штуку даже вне стандартного набора уровня
  }

  getItemBottomOffset(itemId) {
    this._itemBottoms = this._itemBottoms || new Map();
    if (!this._itemBottoms.has(itemId)) {
      const built = this.propFactory.createItem(itemId);
      this._itemBottoms.set(itemId, built.bottomOffset);
      disposeObjectTree(built.group);
    }
    return this._itemBottoms.get(itemId);
  }

  upgradeLevel(itemId) { return this.save.getUpgradeLevel(itemId); }
  upgradeFactor(itemId) { return 1 + 0.18 * (this.upgradeLevel(itemId) - 1); }

  placeTool(itemId, pos, yaw = 0, surfaceType = 'FLOOR', zoneKey = this.activeZone) {
    if (!this.acceptsPlacement()) return null;
    const spec = ITEM_BY_ID[itemId];
    if (!spec) return null;
    if (!this.allowedZones.includes(zoneKey)) zoneKey = this.activeZone;
    const Z = ZONES[zoneKey];

    const built = this.propFactory.createItem(itemId);
    const group = built.group;
    group.position.copy(pos);
    group.rotation.set(0, yaw, 0);
    group.userData.bottomOffset = built.bottomOffset;

    const isFixedBody = spec.anchored || itemId === 'banana';
    const isKinematic = !!spec.kinematicMotion || !!spec.hover; // vacuum, ufo

    const R = this.RAPIER;
    let rbDesc;
    if (isFixedBody) rbDesc = R.RigidBodyDesc.fixed();
    else if (isKinematic) rbDesc = R.RigidBodyDesc.kinematicPositionBased();
    else {
      rbDesc = R.RigidBodyDesc.dynamic()
        .setLinearDamping(itemId === 'mouse' ? 1.2 : 0.18)
        .setAngularDamping(itemId === 'duck' ? 0.4 : 0.6)
        .setCcdEnabled(itemId === 'duck' || itemId === 'paint');
    }
    rbDesc.setTranslation(pos.x, pos.y, pos.z);
    if (!isFixedBody) rbDesc.setRotation({ x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) });
    else {
      // Фиксированные тела тоже поворачиваем по yaw, чтобы вентилятор дул туда, куда развёрнут, и катапульта смотрела туда же!
      rbDesc.setRotation({ x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) });
    }
    const rb = this.physWorld.createRigidBody(rbDesc);

    const c = built.collider;
    let cd;
    if (itemId === 'trampoline') {
      // Мат батута на уровне origin инструмента (ножки вниз до -0.22)
      cd = R.ColliderDesc.cylinder(0.1, 0.86).setTranslation(0, -0.1, 0);
    } else if (itemId === 'fan') {
      cd = R.ColliderDesc.cuboid(c.hx || 0.42, c.hy || 0.72, c.hz || 0.34);
    } else if (c.type === 'ball') {
      cd = R.ColliderDesc.ball(c.r || spec.radius || 0.3);
    } else if (c.type === 'cylinder') {
      cd = R.ColliderDesc.cylinder(c.hh || 0.2, c.r || 0.3);
    } else {
      const h = c.hx !== undefined ? [c.hx, c.hy, c.hz] : (spec.half || [0.3, 0.3, 0.3]);
      cd = R.ColliderDesc.cuboid(h[0], h[1], h[2]);
    }
    cd.setMass(spec.mass || 5)
      .setRestitution(itemId === 'trampoline' ? 1.1 : (spec.restitution ?? 0.3))
      .setFriction(spec.friction ?? 0.6);
    const col = this.physWorld.createCollider(cd, rb);

    if (this.phase === 'place' && !isFixedBody && !isKinematic) {
      try { rb.setEnabled(false); } catch (_) {}
    }

    const tool = {
      id: this._nextId++, itemId, isTool: true, spec, group, refs: built.refs || {},
      bottomOffset: built.bottomOffset,
      body: rb, collider: col,
      isFixedBody, kinematic: isKinematic,
      zoneKey, surfaceType, yaw, placedTime: this.time,
      anchorPos: pos.clone(),
      timer: Math.random() * 0.5, pulseTimer: 0.2, autoTimer: 1.3,
      soundCount: 0, onPulseSent: false, shakeLevel: 0,
      magnetTimer: 0, magnetDrillDone: false,
      open: false, cooldown: 0, onCooldown: false,
      storedProps: [], capacity: 12, full: false, burpTimer: 0,
      mode: itemId === 'black_hole' ? 'idle' : (itemId === 'gravity_gun' ? 'idle' : 'on'),
      phaseTime: 0, captured: [],
      targetNeighbor: null, liftedNeighbors: new Map(),
      hoverBaseY: Z.floorY + 2.35,
      off: false,
      lastCatBoostAt: -99
    };
    group.userData.toolRef = tool;
    this.zoneContainers[zoneKey].add(group);
    this.tools.push(tool);
    this.loadoutUsed[itemId] = (this.loadoutUsed[itemId] || 0) + 1;

    // Лёгкая искра пыли при размещении
    if (this.activeZone === zoneKey) this.vfx.burst(new THREE.Vector3(pos.x, pos.y - built.bottomOffset + 0.08, pos.z), { count: 8, colors: [0xfff1d6, 0x38d9b8], speed: 1.8, up: 1.4, size: 0.6, life: 0.6 });
    this.audio.play('pop', 0.45);

    if (itemId === 'speaker') this.emitEvent('speaker_on', pos, tool);
    if (itemId === 'fan') this.emitEvent('fan_on', pos, tool);
    if (itemId === 'vacuum') this.emitEvent('vacuum_start', pos, tool);
    if (itemId === 'ufo') { tool.mode = 'idle'; tool.autoTimer = 0.9; }
    if (itemId === 'mouse') this.emitEvent('mouse_run', pos, tool);

    this.hooks.onToolbarRefresh?.();
    this._emitHUD();
    return tool;
  }

  removeLastPlaced() {
    // Убираем последний поставленный инструмент и возвращаем его в запас уровня
    const last = this.tools[this.tools.length - 1];
    if (!last) return false;
    this._removeTool(last, true);
    this.loadoutUsed[last.itemId] = Math.max(0, (this.loadoutUsed[last.itemId] || 1) - 1);
    if (this.placement && this.placement.activeItem === last.itemId) this.placement.updateFromPointer(this.placement.client.x, this.placement.client.y, this.placement.pointerType);
    this.hooks.onToolbarRefresh?.();
    this._emitHUD();
    return true;
  }

  _removeTool(t, removeBody = true) {
    const idx = this.tools.indexOf(t);
    if (idx >= 0) this.tools.splice(idx, 1);
    if (t.group.parent) t.group.parent.remove(t.group);
    disposeObjectTree(t.group);
    if (removeBody && t.body) { try { this.physWorld.removeRigidBody(t.body); } catch (_) {} }
  }

  // Вращение вентиляторов («Повернуть» или клавиша R) — в кабинете текущей комнаты.
  rotateFansInActiveZone() {
    if (this.placement && this.placement.activeItem === 'fan') {
      this.placement.rotatePreview();
      return true;
    }
    let count = 0;
    for (const t of this.tools) {
      if (t.itemId !== 'fan' || t.zoneKey !== this.activeZone) continue;
      t.yaw += Math.PI / 4;
      this._orientToolY(t, t.yaw);
      t.group.position.y += 0.001; // вернём на anchorPos ниже
      t.group.position.copy(t.anchorPos);
      t.group.position.y = t.anchorPos.y;
      count++;
      this.vfx.ring(t.anchorPos.clone(), 0x38d9b8, 1.4, 0.35);
    }
    if (count > 0) {
      this.audio.play('whoosh', 0.8);
      return true;
    }
    // Если вентиляторов в этой комнате ещё нет — выбираем вентилятор для быстрой постановки!
    if (this.placement && this.level && (this.level.loadout?.fan || this.isSandbox) && this.acceptsPlacement()) {
      this.placement.beginSelect('fan', 'mouse');
      if (this.placement.targetYaw === undefined) this.placement.setYaw(Math.PI / 2);
      return false;
    }
    return false;
  }

  _orientToolY(t, yaw) {
    t.yaw = yaw;
    t.group.rotation.set(0, yaw, 0);
    if (t.body && t.isFixedBody) {
      const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
      try { t.body.setRotation({ x: q.x, y: q.y, z: q.z, w: q.w }, true); } catch (_) {}
    }
  }

  // ======================================= КОМБО, РЕЦЕПТЫ, СЧЁТ И ЦЕЛИ =======================================
  emitEvent(event, pos = null, meta = null) {
    const res = this.chain.emit(event, this.time, meta);
    const points = EVENT_SCORES[event] || 0;
    if (points) this.score += points;
    this.metricsObj.chaos = this.score;
    const pk = Math.max(this.chain.chainPeak || 0, this.chain.chainLen || 0);
    if (pk > (this.metricsObj.comboPeak || 0)) this.metricsObj.comboPeak = pk;
    const maxComb = Math.max(res.chainLen, this.chain.chainPeak);
    if (maxComb > 0) this.save.setMaxStat('maxCombo', maxComb);

    // Синхронизация простых метрик с событиями:
    if (event === 'banana_slip' && this.level && !this.isSandbox) this.metricsObj.slips = (this.metricsObj.slips || 0) + 1;
    return res;
  }

  _handleRecipeComplete(recipe) {
    this.score += recipe.points || 500;
    this.metricsObj.chaos = this.score;
    const isNew = this.save.discoverRecipe(recipe.id);
    const name = this.chain.nameOf(recipe, isRussian() ? 'ru' : 'en');
    this.hooks.onRecipe?.(recipe, this.score, isNew, name);
    const center = this._currentViewCenter();
    this.vfx.burst(center.clone().add(new THREE.Vector3(0, 2.2, 0)), { count: 55, speed: 6, up: 6, size: 1.3, life: 1.9 });
    this.vfx.text(center.clone().add(new THREE.Vector3(0, 2.5, 1)), `${isRussian() ? 'РЕЦЕПТ' : 'RECIPE'} +${recipe.points}`, '#ffd166', 1.15);
    this.audio.play('win', 0.8);
  }

  _currentViewCenter() {
    const Z = ZONES[this.activeZone] || ZONES.room1;
    return new THREE.Vector3(Z.centerX, Z.floorY + 1.2, Z.centerZ);
  }

  getGoalProgress() {
    if (!this.level || this.isSandbox) return [];
    const metrics = this.level.goal.metrics || {};
    return Object.entries(metrics).map(([k, target]) => {
      const current = k === 'chaos' ? this.score : (this.metricsObj[k] || 0);
      return { key: k, label: goalMetricLabel(k), current: Math.min(current, target), rawCurrent: current, target, done: current >= target };
    });
  }

  areGoalsMet() {
    if (!this.level || this.isSandbox) return false;
    for (const [k, target] of Object.entries(this.level.goal.metrics || {})) {
      const val = k === 'chaos' ? this.score : (this.metricsObj[k] || 0);
      if (val < target) return false;
    }
    return true;
  }

  _finishWin() {
    if (this.levelWon) return;
    this.levelWon = true;
    this.audio.play('win', 1.2);
    this.audio.setDrillActive(false);
    this.setBridgeGameplay(false);
    this.vfx.burst(this._currentViewCenter().add(new THREE.Vector3(0, 2.5, 0)), { count: 130, speed: 8, up: 8, size: 1.5, life: 2.6 });

    const scoreInt = Math.round(this.score);
    const res = this.save.recordLevelWin(this.level, scoreInt);
    const result = { ...res, score: scoreInt, levelId: this.level.id };
    this.hooks.onWin?.(result, this.level);
    this.hooks.onToolbarRefresh?.();
  }

  // ======================================= КАМЕРА И ВИДИМОСТЬ КОМНАТ =======================================
  roomGroupUpdateMatrix(zoneKey) {
    const Z = ZONES[zoneKey];
    if (!Z) return;
    if (zoneKey === 'yard') this.house.yardGroup.updateMatrixWorld(true);
    else if (zoneKey === 'roof') this.house.roofGroup.updateMatrixWorld(true);
    else this.house.roomGroups[zoneKey]?.updateMatrixWorld(true);
    this.zoneContainers[zoneKey]?.updateMatrixWorld(true);
  }

  setActiveZone(zoneKey, instantCamera = false) {
    if (!ZONES[zoneKey]) return;
    this.activeZone = zoneKey;
    this.house.setVisibleZone(zoneKey);
    for (const k of ALL_ZONES) {
      if (this.zoneContainers[k]) this.zoneContainers[k].visible = k === zoneKey || (this.mode === 'menu');
    }
    if (zoneKey === 'yard' || zoneKey === 'roof') this._setOutdoorCamera(zoneKey, instantCamera);
    else this._setRoomCamera(zoneKey, instantCamera);
    if (this.mode === 'level') this.hooks.onZoneChange?.(zoneKey);
  }

  _syncEntityVisibility() {
    const zoneKey = this.activeZone;
    for (const k of ALL_ZONES) this.zoneContainers[k].visible = (this.mode === 'menu') || k === zoneKey;
  }

  _setRoomCamera(zoneKey, snap = false) {
    const Z = ZONES[zoneKey];
    const aspect = this.camera.aspect || 1.6;
    const portrait = aspect < 0.95;
    const fov = portrait ? 56 : 42;
    if (this.camera.fov !== fov) { this.camera.fov = fov; this.camera.updateProjectionMatrix(); }
    const tanV = Math.tan(THREE.MathUtils.degToRad(fov * 0.5));
    const halfW = 4.55;
    const needW = halfW / (tanV * aspect);
    const needH = 2.75 / tanV;
    const dist = Math.max(needW, needH, 6.8);
    this.camGoalPos.set(Z.centerX + (portrait ? 0 : 0.45), Z.floorY + (portrait ? 4.2 : 3.15), Z.centerZ + dist * 0.95);
    this.camGoalLook.set(Z.centerX, Z.floorY + (portrait ? 1.05 : 1.32), Z.centerZ - 0.12);
    if (snap) {
      this.camera.position.copy(this.camGoalPos);
      this.camLook.copy(this.camGoalLook);
      this.camera.lookAt(this.camLook);
      this.camera.updateMatrixWorld();
    }
  }

  _setOutdoorCamera(zoneKey, snap = false) {
    const Z = ZONES[zoneKey];
    const aspect = this.camera.aspect || 1.6;
    const portrait = aspect < 0.95;
    const fov = portrait ? 55 : 44;
    if (this.camera.fov !== fov) { this.camera.fov = fov; this.camera.updateProjectionMatrix(); }
    const tanV = Math.tan(THREE.MathUtils.degToRad(fov * 0.5));
    const halfW = zoneKey === 'yard' ? 10.4 : 8.7;
    const halfH = zoneKey === 'yard' ? 4.6 : 4.4;
    const dist = Math.max(halfW / (tanV * aspect), halfH / tanV, 11);
    this.camGoalPos.set(Z.centerX, Z.floorY + (portrait ? (zoneKey === 'yard' ? 10.5 : 7.5) : (zoneKey === 'yard' ? 8.2 : 6.4)), Z.centerZ + dist);
    this.camGoalLook.set(Z.centerX, Z.floorY + (zoneKey === 'yard' ? 1.35 : 2.2), Z.centerZ - (zoneKey === 'yard' ? 0.3 : 0.1));
    if (snap) {
      this.camera.position.copy(this.camGoalPos);
      this.camLook.copy(this.camLook);
      this.camLook.copy(this.camGoalLook);
      this.camera.lookAt(this.camLook);
      this.camera.updateMatrixWorld();
    }
  }

  onResize(aspect) {
    if (this.camera.aspect !== aspect) {
      this.camera.aspect = aspect;
      this.camera.updateProjectionMatrix();
    }
    if (this.mode === 'menu') this._setMenuCamera(false);
    else if (this.activeZone === 'yard' || this.activeZone === 'roof') this._setOutdoorCamera(this.activeZone, false);
    else if (this.activeZone) this._setRoomCamera(this.activeZone, false);
  }

  onPlacementSelectionChange(itemId) {
    this.hooks.onSelectionChange?.(itemId);
  }

  getSelectableZones() {
    if (this.isSandbox) return ALL_ZONES;
    if (!this.level) return [];
    return this.selectableZones || [];
  }

  schedule(delay, fn) {
    this.timers.push({ at: this.time + delay, fn });
  }

  _updateTimers() {
    if (!this.timers.length) return;
    const due = [];
    const keep = [];
    for (const t of this.timers) {
      if (t.at <= this.time) due.push(t); else keep.push(t);
    }
    this.timers = keep;
    for (const t of due) {
      try { t.fn(); } catch (err) { console.error('Timer error', err); }
    }
  }
}

installGameplay(GameEngine);

// -------------------------------- Быстрые вспомогательные функции для Rapier ColliderDesc --------------------------------
function RAPIER_ColliderDesc(R, c) {
  if (c.type === 'ball') return R.ColliderDesc.ball(c.r);
  if (c.type === 'cylinder') return R.ColliderDesc.cylinder(c.hh, c.r);
  return R.ColliderDesc.cuboid(c.hx, c.hy, c.hz);
}
function hyOf(c) {
  if (c.type === 'ball') return c.r;
  if (c.type === 'cylinder') return c.hh;
  return c.hy;
}
function radOf(c) {
  if (c.type === 'ball') return c.r;
  if (c.type === 'cylinder') return c.r;
  return Math.max(c.hx, c.hz);
}
