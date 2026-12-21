import * as THREE from 'three';
import { ZONES, PHYSICS, ROOM_CLEAR_HEIGHT } from '../config.js';
import { ITEM_BY_ID } from '../data/items.js';
import { createCatModel, createChickenModel, createPigeonModel, AnimalActor } from '../characters/CharacterAnimator.js';
import { t, isRussian } from '../data/i18n.js';
import { optimizeTree } from '../graphics/GeometryBatch.js';

const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _q1 = new THREE.Quaternion();
const _upAxis = new THREE.Vector3(0, 1, 0);

function distXZ(ax, az, bx, bz) { return Math.hypot(ax - bx, az - bz); }
function hyOfCollider(c) { return c.type === 'ball' ? c.r : (c.type === 'cylinder' ? c.hh : c.hy); }
function radOfCollider(c) { return c.type === 'ball' ? c.r : (c.type === 'cylinder' ? c.r : Math.max(c.hx, c.hz)); }

const ITEM_POWER_TAGS_SMALL = ['sock', 'yarn', 'mug', 'paper', 'book', 'pillow', 'can', 'paint_can', 'wrench', 'bottle', 'pizza', 'hammer', 'phone'];

export function installGameplay(GameEngine) {
  Object.assign(GameEngine.prototype, {

    // =========================================================================
    // ГЛАВНЫЙ ЦИКЛ
    // =========================================================================
    update(rawDt) {
      const dt = Math.min(Math.max(0, rawDt || 0), 0.05);
      if (dt <= 0) return;
      this.globalTime += dt;

      if (this.externalPaused !== undefined || this.paused !== undefined) {
        // Ничего не делаем — проверяем ниже блок паузы
      }
      const fullyPaused = !!(this.paused || this.externalPaused);
      if (this.mode === 'menu') {
        if (!fullyPaused) {
          this._updateMenu(dt);
          this.vfx.update(dt);
        }
        this._updateCamera(dt);
        return;
      }

      if (!fullyPaused) {
        if (this.phase !== 'intro') this.time += dt;
        this.chain.tick(this.time);
        this._updateTimers();

        if (this.phase === 'intro') this._updateIntro(dt);

        const physicsRunning = this.phase === 'play' || this.isSandbox;
        if (physicsRunning) {
          this._stepPhysics(dt);
        }

        this._updateNeighbors(dt);
        this._updateCats(dt);
        this._updateBirds(dt);

        if (physicsRunning) {
          this._updateTools(dt);
          this._processAllProjectiles(dt);
          this._checkPropWorldImpacts(dt);
        }
        this._syncVisualBodies();

        this.house.update(dt, this.globalTime);
        this._animateWardrobe(dt);
        this._updateLevelSpecials(dt);
        this._syncEntityVisibility();

        this.vfx.update(dt);

        // Индикатор и звук работающей дрели в текущей комнате
        let anyDrillVisible = false;
        for (const n of this.neighbors) {
          if (n.zoneKey !== this.activeZone || !n.rig.drillingActive || n.rig.ragdollActive || n.drillStopped) continue;
          anyDrillVisible = true;
          if (this.time % 0.5 < dt) {
            // Лёгкий вес дыма/стружек на буреточке — копим аккумулятор
          }
          this.drillSparkTimer -= dt;
          if (this.drillSparkTimer <= 0) {
            this.drillSparkTimer = 0.13;
            const bt = n.rig.bones.bitTip;
            const p = bt ? bt.getWorldPosition(_v1) : _v1.set(n.rig.group.position.x, n.rig.group.position.y + 1.1, n.rig.group.position.z);
            this.vfx.burst(p, { count: 3, colors: [0xd9c39c, 0xf2e3c6, 0xa9b6c7], speed: 2.4, up: 1.8, size: 0.65, gravity: 7, life: 0.6 });
          }
        }
        this.audio.setDrillActive(anyDrillVisible && this.audio.enabled && !this.paused);
      }

      this._updateCamera(dt);

      this.hudTimer += dt;
      if (this.hudTimer >= 0.1) {
        this.hudTimer = 0;
        this._emitHUD();
      }
    },

    _updateCamera(dt) {
      const k = 1 - Math.exp(-6 * Math.max(0.001, dt));
      this.camera.position.lerp(this.camGoalPos, k);
      this.camLook.lerp(this.camGoalLook, k);
      this.camera.lookAt(this.camLook);
      this.camera.updateMatrixWorld();
    },

    setExternalPause(on) {
      this.externalPaused = !!on;
      this.audio.setPaused(!!(this.paused || this.externalPaused));
    },

    _updateMenu(dt) {
      this.house.update(dt, this.globalTime);
      for (const n of this.neighbors) {
        if (n.rig && n.rig.drillingActive) {
          n.rig.update(dt, this.globalTime, {});
          if (n.zoneKey === 'room1' && Math.random() < dt * 6) {
            const p = n.rig.bones.bitTip.getWorldPosition(new THREE.Vector3());
            this.vfx.burst(p, { count: 2, colors: [0xd9c39c, 0xf2e3c6], speed: 2, up: 1.5, size: 0.6, life: 0.6 });
          }
        } else if (n.rig) {
          n.rig.update(dt, this.globalTime, {});
        }
      }
      for (const c of this.cats) if (c.isMenu) c.actor.update(dt, {});
      if (Math.floor(this.globalTime / 5) !== Math.floor((this.globalTime - dt) / 5)) {
        // Каждые 5 секунд — маленький фейерверк/утки где-нибудь на фоне меню? Спокойная атмосфера.
      }
      this._setMenuCamera(false);
    },

    _updateIntro(dt) {
      this.introTimer += dt;
      const T = this.introTimer;
      const flags = this.introStepFlags || (this.introStepFlags = {});
      if (T > 0.7 && !flags.alarm) {
        flags.alarm = true;
        this.house.alarmRinging = true;
        this.audio.play('clockAlarm' in this.audio ? 'clockAlarm' : 'siren', 0.45);
        if (this.alarmSoundInterval == null) {
          // Несколько коротких трелей будильника через очередь таймеров игры
          for (let i = 0; i < 4; i++) this.schedule(i * 0.22, () => { if (this.phase === 'intro') this.audio.play('zap', 0.35); });
        }
        this.vfx.text(this.house.alarmClock.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0, 0.6, 0)), 'БЗЗЗ! 07:00', '#ff6262', 0.85);
      }
      if (T > 1.5 && !flags.catWake) {
        flags.catWake = true;
        for (const c of this.cats) if (c.zoneKey === 'room0') c.actor.emotelessMeow = true;
        const cat = this.cats.find((c) => c.zoneKey === 'room0');
        if (cat) this.vfx.text(cat.actor.group.position.clone().add(new THREE.Vector3(0, 0.7, 0)), 'МЯУ?', '#ffcf4d', 0.8);
      }
      if (T > 2.1 && !flags.playerUp) {
        flags.playerUp = true;
        this.house.alarmRinging = false;
        if (this.playerRig) {
          this.playerRig.setSleepMask(false);
          this.playerRig.setState('normal', 0);
          this.playerRig.state = 'normal';
          this.playerRig.setBehavior('idle');
          this.playerRig.emote('ANGRY', 5);
          this.vfx.text(this.playerRig.group.position.clone().add(new THREE.Vector3(0, 2.2, 0)), isRussian() ? 'КТО СВЕРЛИТ В 7 УТРА?!' : 'WHO DRILLS AT 7 AM?!', '#ff7b6b', 0.95);
          this.audio.play('squeak', 0.8);
        }
      }
      if (T > 3.4 && !flags.toRoom1) {
        flags.toRoom1 = true;
        this.setActiveZone('room1', false);
        this.hooks.onZoneChange?.('room1');
      }
      if (T >= 4.6 && !flags.done) {
        flags.done = true;
        this.skipIntro();
      }
    },

    skipIntro() {
      if (this.phase !== 'intro') return;
      this.house.alarmRinging = false;
      if (this.playerRig) this.playerRig.group.visible = false;
      this.enterPlacePhase(false);
    },

    _emitHUD() {
      const metrics = this.getGoalProgress();
      let windowLeft = 0;
      if (this.level && this.level.goal.metrics?.recentShocked3) {
        const win = (this.level.windowSec || 8) + 1.5;
        const recent = this.neighbors.filter((n) => ['vitya', 'zhora', 'slavik'].includes(n.type) && this.time - n.lastShockTime <= win).map((n) => this.time - n.lastShockTime);
        if (recent.length) windowLeft = Math.max(0, win - Math.max(...recent));
      }
      this.hooks.onHUDUpdate?.({
        mode: this.mode,
        phase: this.phase,
        isSandbox: this.isSandbox,
        levelId: this.level ? this.level.id : null,
        score: Math.round(this.score),
        combo: this.chain.chainLen,
        comboPeak: Math.max(this.metricsObj.comboPeak || 0, this.chain.chainPeak || 0),
        metrics,
        windowLeft,
        activeZone: this.activeZone,
        neighborsCount: this.neighbors.length,
        itemsPlaced: this.tools.length,
        propsCount: this.props.filter((p) => !p.swallowed).length
      });
    },

    _emitHUDForce() { this._emitHUD(); },

    // =========================================================================
    // ФИЗИКА И СИНХРОНИЗАЦИЯ МЕШЕЙ
    // =========================================================================
    _stepPhysics(dt) {
      this.physAcc += Math.min(dt, 0.08);
      let steps = 0;
      const fixed = PHYSICS.fixedDt || 1 / 60;
      while (this.physAcc >= fixed && steps < (PHYSICS.maxSubSteps || 4)) {
        this.physWorld.timestep = fixed;
        this.physWorld.step();
        this.physAcc -= fixed;
        steps++;
      }
      if (steps === PHYSICS.maxSubSteps) this.physAcc = 0;
      this.ragdolls.update(dt);
    },

    _syncVisualBodies() {
      for (const p of this.props) {
        if (!p.body || p.swallowed || p.hiddenByBird) continue;
        if (!p.body.isEnabled()) continue;
        if (p.swallowed) continue;
        // Для статичных наших инструментов позиции пропсов берём из тела всегда, когда тело включено
        const tr = p.body.translation();
        const rot = p.body.rotation();
        p.group.position.set(tr.x, tr.y, tr.z);
        p.group.quaternion.set(rot.x, rot.y, rot.z, rot.w);

        // Страховка от выпадения за пределы дома
        const Z = ZONES[p.zoneKey];
        if (Z && tr.y < Z.floorY - 7) {
          p.body.setTranslation({ x: Z.centerX, y: Z.floorY + 2, z: Z.centerZ + 0.5 }, true);
          p.body.setLinvel({ x: 0, y: 0, z: 0 }, true);
        }
      }
      for (const tl of this.tools) {
        if (!tl.body || tl.kinematic || tl.isFixedBody) continue;
        if (!tl.body.isEnabled()) continue;
        const tr = tl.body.translation();
        const rot = tl.body.rotation();
        tl.group.position.set(tr.x, tr.y, tr.z);
        tl.group.quaternion.set(rot.x, rot.y, rot.z, rot.w);
        const Z = ZONES[tl.zoneKey];
        if (Z && tr.y < Z.floorY - 7) {
          tl.body.setTranslation({ x: Z.centerX, y: Z.floorY + 2, z: Z.centerZ }, true);
          tl.body.setLinvel({ x: 0, y: 0, z: 0 }, true);
        }
      }
      for (const pr of this.projectiles) {
        if (pr.dead || !pr.body) continue;
        const tr = pr.body.translation();
        const rot = pr.body.rotation();
        pr.group.position.set(tr.x, tr.y, tr.z);
        pr.group.quaternion.set(rot.x, rot.y, rot.z, rot.w);
      }
    },

    // =========================================================================
    // КЛИКИ ПО ОБЪЕКТАМ И КЛАВИШИ
    // =========================================================================
    initSwitchLookup() {
      if (this._swMeshMap) return;
      this._swMeshMap = new Map();
      for (const sw of this.house.switches) {
        sw.group.traverse((o) => { if (o.isMesh && o.userData.isSwitch) this._swMeshMap.set(o, sw); });
      }
    },

    handleSceneClick(clientX, clientY) {
      if (this.mode !== 'level' || this.paused) return false;
      this.initSwitchLookup();
      const rect = this.canvas.getBoundingClientRect();
      const ndc = new THREE.Vector2(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1);
      const rc = new THREE.Raycaster();
      rc.setFromCamera(ndc, this.camera);
      this.roomGroupUpdateMatrix(this.activeZone);

      // 1. Выключатели в текущей комнате
      const switchHits = rc.intersectObjects(this.house.switchMeshes, false);
      for (const h of switchHits) {
        const sw = this._swMeshMap.get(h.object);
        if (sw && sw.zoneKey === this.activeZone) {
          this.flipSwitch(sw);
          return true;
        }
      }

      // 2. Поставленные инструменты
      const zoneTools = this.tools.filter((tl) => tl.zoneKey === this.activeZone);
      if (zoneTools.length) {
        const th = rc.intersectObjects(zoneTools.map((tl) => tl.group), true);
        if (th.length) {
          let o = th[0].object;
          while (o && !o.userData.toolRef) o = o.parent;
          if (o && o.userData.toolRef) {
            this.clickTool(o.userData.toolRef);
            return true;
          }
        }
      }

      // 3. Соседи — лёгкое подначивание (мимика!)
      const neighborGroups = this.neighbors.filter((n) => n.zoneKey === this.activeZone).map((n) => n.rig.group);
      const nh = rc.intersectObjects(neighborGroups, true);
      if (nh.length) {
        let o = nh[0].object;
        const rig = this.neighbors.find((n) => { let p = nh[0].object; while (p) { if (p === n.rig.group) return true; p = p.parent; } return false; });
        void o;
        if (rig && this.phase === 'play') {
          rig.rig.emote('ANGRY', 2.2);
          rig.rig.lookAtWorld(nh[0].point, 1);
          this.audio.play('squeak', 0.35);
          return true;
        }
      }

      // 4. Пропсы уровня — в фазе игры можно кликом подшвырнуть (залей Витю ведром!)
      if (this.phase === 'play') {
        const zoneProps = this.props.filter((p) => p.zoneKey === this.activeZone && !p.swallowed && !p.hiddenByBird && p.body?.isEnabled());
        const ph = rc.intersectObjects(zoneProps.map((p) => p.group), true);
        if (ph.length) {
          let hitObj = ph[0].object;
          while (hitObj && !hitObj.userData.propRef) hitObj = hitObj.parent;
          const prop = hitObj?.userData.propRef;
          if (prop) {
            this.pokeProp(prop);
            return true;
          }
        }
      }
      return false;
    },

    pokeProp(p) {
      if (!p || !p.body) return;
      if (p.kind === 'drum' || p.kind === 'cymbal') {
        this.triggerDrum(p);
        return;
      }
      if (p.kind === 'mic_stand') {
        p.body.setLinvel({ x: 1.2, y: 0.6, z: 2.8 }, true);
        p.body.setAngvel({ x: 2.2, y: 0, z: -1.5 }, true);
        this.audio.play('pop');
        return;
      }
      if (p.isPaintContainer) {
        // Подбросить ведро краски вперёд/вверх в сторону ближайшего соседа в зоне!
        const Z = ZONES[p.zoneKey];
        const tr = p.body.translation();
        let best = null, bestD = 99;
        for (const n of this.neighbors) {
          if (n.zoneKey !== p.zoneKey || n.rig.ragdollActive) continue;
          const d = distXZ(tr.x, tr.z, n.rig.group.position.x, n.rig.group.position.z);
          if (d < bestD) { bestD = d; best = n; }
        }
        let vx = (Math.random() - 0.5) * 2.5, vz = (Math.random() - 0.5) * 2.5, vy = 7.5;
        if (best) {
          const np = best.rig.group.position;
          const flight = 0.62;
          vx = (np.x - tr.x) / flight;
          vz = (np.z - tr.z) / flight;
          vy = (np.y + 1.2 - tr.y) / flight + 0.5 * 16.5 * flight;
          p.paintMissionTarget = best;
          p.paintMissionTime = 2.2;
        }
        p.body.setLinvel({ x: THREE.MathUtils.clamp(vx, -14, 14), y: THREE.MathUtils.clamp(vy, 2, 13), z: THREE.MathUtils.clamp(vz, -14, 14) }, true);
        p.body.setAngvel({ x: 5, y: 2, z: 4 }, true);
        this.emitEvent('paint_fall', new THREE.Vector3(tr.x, tr.y, tr.z), p);
        this.audio.play('whoosh', 0.7);
        void Z;
        return;
      }
      // Любой обычный предмет — подкинем
      p.body.wakeUp?.();
      p.body.setLinvel({ x: (Math.random() - 0.5) * 4.5, y: 6.5, z: (Math.random() - 0.5) * 4.5 + 1.5 }, true);
      p.body.setAngvel({ x: (Math.random() - 0.5) * 9, y: 2, z: (Math.random() - 0.5) * 9 }, true);
      p.airTimer = 2.2;
      this.audio.play('pop', 0.6);
    },

    handleKey(code) {
      if (this.mode !== 'level' || this.paused) return false;
      if (code === 'KeyR') {
        return this.rotateFansInActiveZone();
      }
      if (code === 'Space' && this.phase === 'place') {
        this.startPlay();
        return true;
      }
      return false;
    },

    // Быстрые кнопки панели инструментов под текущий уровень
    getQuickActions() {
      if (this.mode !== 'level' || !this.level) return [];
      const out = [];
      const l = this.level.loadout || {};
      if (this.isSandbox) return out;
      if (l.catapult || l.confetti) {
        out.push({ id: 'shoot', label: t('shoot'), icon: 'zap', disabled: false });
      }
      if (l.chicken_box) {
        out.push({ id: 'chickens', label: t('chickensNow'), icon: 'gift', disabled: false });
      }
      if (this.level.goal.metrics?.switches || this.level.goal.metrics?.electricHits) {
        out.push({ id: 'switches', label: t('switchesButton'), icon: 'zap', disabled: false });
      }
      return out;
    },

    runQuickAction(id) {
      if (this.mode !== 'level' || this.paused) return false;
      if (id === 'shoot') {
        const shooters = this.tools.filter((tl) => tl.zoneKey === this.activeZone && (tl.itemId === 'catapult' || tl.itemId === 'confetti'));
        if (shooters.length) {
          for (const tl of shooters) {
            if (tl.itemId === 'catapult') this.fireCatapult(tl);
            else this.fireConfetti(tl);
          }
          return true;
        }
        if (this.placement && this.acceptsPlacement()) {
          const pick = this.level.loadout?.catapult ? 'catapult' : 'confetti';
          this.placement.beginSelect(pick, 'mouse');
        }
        return false;
      }
      if (id === 'chickens') {
        const boxes = this.tools.filter((tl) => tl.itemId === 'chicken_box' && !tl.open);
        for (const b of boxes) this.releaseChickens(b);
        if (!boxes.length && this.placement && this.acceptsPlacement() && (this.level.loadout?.chicken_box || this.isSandbox)) {
          this.placement.beginSelect('chicken_box', 'mouse');
        }
        return boxes.length > 0;
      }
      if (id === 'switches') {
        const sws = this.house.switches.filter((s) => s.zoneKey === this.activeZone);
        if (sws.length) { this.flipSwitch(sws[0], true); return true; }
      }
      return false;
    },

    // =========================================================================
    // СОСЕДИ: СОСТОЯНИЯ, ПАДЕНИЯ, СКОЛЬЖЕНИЕ, ДРЕЛЬ
    // =========================================================================
    _updateNeighbors(dt) {
      for (const n of this.neighbors) {
        const rig = n.rig;
        const Z = ZONES[n.zoneKey];
        if (!Z) continue;

        // Разгон соседей от рагдолла: возвращаем базовое поведение и сохраняем звёзды
        const ragActive = rig.ragdollActive;
        if (n._wasRagdoll && !ragActive) {
          n.lastRagdollEndAt = this.time;
          rig.setBehavior(n.drillStopped ? 'idle' : n.baseBehavior);
        }
        n._wasRagdoll = ragActive;

        if (rig.ragdollActive) {
          rig.update(dt, this.time, {});
          continue;
        }

        // Левитация (гравипушка или НЛО) — двигаем `group.position.y`, не `visual.position.y`!
        if (n.levitate) {
          const lv = n.levitate;
          const targetY = lv.floorY + lv.height + Math.sin(this.time * 3 + n.rotY) * 0.12;
          rig.group.position.y += (targetY - rig.group.position.y) * Math.min(1, dt * 4);
          rig.targetYaw += dt * (lv.spin ? 2.8 : 0.7);
          rig.externalPose = (t) => ({
            tx: -0.15, tz: Math.sin(t * 4) * 0.14, hx: -0.25,
            alx: -2.3, alz: 0.35, elx: -0.25, arx: -2.2, arz: -0.4, erx: -0.3,
            llx: 0.3 * Math.sin(t * 7), klx: 0.6, lrx: -0.3 * Math.sin(t * 7), krx: 0.5, bounceY: 0
          });
          if (lv.duration && (this.time - lv.startAt) > lv.duration && lv.autoDrop) {
            this._endLevitateDrop(n);
          }
          rig.update(dt, this.time, {});
          continue;
        }
        rig.externalPose = null;

        // Паника — бегает по комнате!
        if (n.panicUntil > this.time) {
          const spd = 2.65;
          const p = rig.group.position;
          p.x += n.panicDir.x * spd * dt;
          p.z += n.panicDir.z * spd * dt;
          const wb = n.zoneBounds;
          const inRoom = Z.type === 'room';
          if (inRoom) {
            if (p.x < Z.minX + 0.65) { p.x = Z.minX + 0.65; n.panicDir.x = Math.abs(n.panicDir.x); }
            if (p.x > Z.maxX - 0.65) { p.x = Z.maxX - 0.65; n.panicDir.x = -Math.abs(n.panicDir.x); }
            if (p.z < Z.minZ + 0.7) { p.z = Z.minZ + 0.7; n.panicDir.z = Math.abs(n.panicDir.z); }
            if (p.z > Z.maxZ - 0.45) { p.z = Z.maxZ - 0.45; n.panicDir.z = -Math.abs(n.panicDir.z); }
          } else {
            p.x = THREE.MathUtils.clamp(p.x, wb.minX + 0.8, wb.maxX - 0.8);
            p.z = THREE.MathUtils.clamp(p.z, wb.minZ + 0.8, wb.maxZ - 0.8);
          }
          if (!n.panicFloorOverride) p.y = n.homePos.y;
          rig.targetYaw = Math.atan2(n.panicDir.x, n.panicDir.z);
          rig.setBehavior('walk');
          // Во время паники сосед разбрасывает мелкие предметы вокруг (`furniture_hit`)
          if (this.phase === 'play') {
            n.panicFurnitureTimer = (n.panicFurnitureTimer || 0) - dt;
            for (const pr of this.props) {
              if (pr.zoneKey !== n.zoneKey || pr.swallowed || pr.hiddenByBird || !pr.body?.isEnabled() || pr.isFixedProp) continue;
              if (pr.hy > 0.28 || pr.kind === 'drum' || pr.kind === 'cymbal' || pr.champagnePyramid) continue;
              const tr = pr.body.translation();
              if (Math.abs(tr.y - p.y) < 0.6 && distXZ(p.x, p.z, tr.x, tr.z) < 0.85) {
                pr.body.setLinvel({ x: n.panicDir.x * 4 + (Math.random() - 0.5) * 2, y: 4.2, z: n.panicDir.z * 4 + (Math.random() - 0.5) * 2 }, true);
                if (n.panicFurnitureTimer <= 0) {
                  n.panicFurnitureTimer = 0.9;
                  this.emitEvent('furniture_hit', new THREE.Vector3(tr.x, tr.y, tr.z), pr);
                  this.audio.play('knock', 0.7);
                }
              }
            }
          }
        } else if (n.chaseProp && n.chaseUntil > this.time && n.chaseProp.group.visible) {
          const tp = n.chaseProp.group.position;
          const p = rig.group.position;
          const dx = tp.x - p.x, dz = tp.z - p.z;
          const d = Math.hypot(dx, dz) || 1;
          if (d > 0.6) {
            const step = Math.min(d, 2.2 * dt);
            p.x += (dx / d) * step; p.z += (dz / d) * step;
            rig.targetYaw = Math.atan2(dx, dz);
          }
          p.y = n.homePos.y;
          rig.setBehavior('walk');
        } else if (rig.state === 'shocked_idle' || rig.state === 'look_hands') {
          // Стоит в шоке (трясёт руками — поза приходит из CharacterFactory)
          pGround(rig, n);
        } else if (n.baseBehavior === 'jump_loop' && !n.walking) {
          // Жора прыгает на крыше L15 вверх-вниз и слегка двигается вдоль X через золотые кольца!
          const u = ((this.time * 1.05 + n.jumpPhase) % 1);
          const hop = Math.max(0, Math.sin(u * Math.PI));
          const pos = rig.group.position;
          pos.x = n.homePos.x + (Math.sin(this.time * 0.45 + n.jumpPhase) * 0.5 + 0.5) * 3.2;
          pos.z = n.homePos.z;
          pos.y = Z.floorY + hop * 1.65;
          rig.setBehavior('jump_loop');
        } else if (this._shouldPatrolNeighbor(n)) {
          const p = rig.group.position;
          n.patrolPause -= dt;
          if (n.patrolPause <= 0) {
            n.walking = true;
            const targetX = n.patrolDir > 0 ? n.patrolMaxX : n.patrolMinX;
            const dx = targetX - p.x;
            if (Math.abs(dx) < 0.12) {
              n.patrolDir *= -1;
              n.patrolPause = 0.9 + (Math.sin(this.time * 1.3) + 1) * 0.4;
              n.walking = false;
              rig.setBehavior(n.baseBehavior);
            } else {
              const speed = (this.level?.floorTile ? 1.55 : 1.05);
              const step = Math.sign(dx) * Math.min(Math.abs(dx), speed * dt);
              p.x += step;
              p.z += (n.homePos.z - p.z) * Math.min(1, dt * 3);
              p.y = n.homePos.y;
              rig.targetYaw = Math.PI / 2 * Math.sign(dx);
              rig.setBehavior('walk');
            }
          } else {
            n.walking = false;
            p.y = n.homePos.y;
            if (rig.behavior === 'walk') rig.setBehavior(n.baseBehavior);
          }
        } else {
          pGround(rig, n);
          if (rig.behavior === 'walk' || rig.behavior === 'idle' && n.baseBehavior !== 'idle' && rig.state === 'normal') {
            if (rig.behavior === 'walk') rig.setBehavior(n.baseBehavior);
          }
        }

        // Проверка бананов на полу/поверхности!
        if ((this.phase === 'play' || this.isSandbox) && n.panicUntil < this.time) {
          for (const tl of this.tools) {
            if (tl.itemId !== 'banana' || tl.zoneKey !== n.zoneKey || tl.cooldown > 0) continue;
            const bp = tl.group.position;
            if (Math.abs(bp.y - rig.group.position.y) > 0.85) continue;
            if (distXZ(bp.x, bp.z, rig.group.position.x, rig.group.position.z) < 0.78) {
              this.slipNeighbor(n, tl);
              break;
            }
          }
        }

        rig.update(dt, this.time, {});
      }
    },

    _shouldPatrolNeighbor(n) {
      if (!this.level || n.isGuest) return false;
      if (n.baseBehavior === 'patrol') return true;
      // На L2 Жора топает на месте по кругу маленького радиуса — пусть слегка шагает по ковру между бананами:
      if (n.baseBehavior === 'stomp' && this.level.goal.metrics?.knockdowns) return true;
      return false;
    },

    slipNeighbor(n, bananaTool) {
      bananaTool.cooldown = 4.6; // одна кожура снова срабатывает после паузы!
      n.lastSlipAt = this.time;
      n.lastShockTime = this.time;
      n.shockedUntil = this.time + (this.level?.windowSec || 8) + 2;
      this.audio.play('slip', 1.1);

      // Поворачиваем соседа мордой в сторону движения банана/патруля, и он летит вперёд
      const pos = n.rig.group.position;
      this.emitEvent('banana_slip', pos.clone().add(new THREE.Vector3(0, 0.3, 0)), bananaTool);
      this.vfx.text(pos.clone().add(new THREE.Vector3(0, 2.15, 0)), 'ОЙ-ОЙ!', '#ffd166', 0.85);

      // Если рядом батут — полёт на батут (`stairway_to_trampoline`)
      let nearTramp = null, bestD = 4.5;
      for (const tl of this.tools) {
        if (tl.itemId !== 'trampoline' || tl.zoneKey !== n.zoneKey) continue;
        const d = distXZ(tl.anchorPos.x, tl.anchorPos.z, pos.x, pos.z);
        if (d < bestD) { bestD = d; nearTramp = tl; }
      }
      // Ищем ведро краски поблизости — связка `banana_slip` -> `puddle_splash` -> `paint_on_face`
      let nearPaint = null;
      for (const p of this.props) {
        if (p.zoneKey === n.zoneKey && p.isPaintContainer && !p.swallowed) {
          if (distXZ(p.group.position.x, p.group.position.z, pos.x, pos.z) < 3.2) { nearPaint = p; break; }
        }
      }
      if (!nearPaint) {
        for (const tl of this.tools) {
          if (tl.itemId === 'paint' && tl.zoneKey === n.zoneKey) { nearPaint = tl; break; }
        }
      }

      let vx = (Math.random() - 0.5) * 3, vy = 6.5, vz = 2.5;
      if (nearTramp) {
        const tp = nearTramp.group.position;
        vx = (tp.x - pos.x) * 1.35; vz = (tp.z - pos.z) * 1.35; vy = 8.2;
      }
      if (n.type === 'elite') this.eliteStylesSet.add('flight');
      this.knockNeighbor(n, new THREE.Vector3(vx, vy, vz), 3.4, { reason: 'banana' });
      // Всплеск на банане — мультяшные искры звёзд
      this.vfx.burst(pos.clone().add(new THREE.Vector3(0, 0.2, 0)), { count: 14, colors: [0xffe066, 0xffffff], speed: 3, up: 3, size: 0.7, life: 0.9 });

      if (nearPaint && nearPaint.body) {
        // Сосед задевает ведро при падении -> ведро летит на него (`puddle_splash` / `paint_fall`)
        this.schedule(0.18, () => {
          if (nearPaint.body && !nearPaint.swallowed) {
            this.emitEvent('puddle_splash', nearPaint.group.position, nearPaint);
            nearPaint.paintMissionTarget = n;
            nearPaint.paintMissionTime = 2.2;
            nearPaint.body.setEnabled(true);
            nearPaint.body.setLinvel({ x: (pos.x - nearPaint.body.translation().x) * 1.2, y: 2.5, z: (pos.z - nearPaint.body.translation().z) * 1.2 }, true);
          }
        });
      } else if (nearTramp) {
        // Через мгновение он долетает до батута — эмит `trampoline_bounce` дополнительно поддержит цепочку, а физика реально подбросит
        this.schedule(0.45, () => {
          if (distXZ(n.rig.group.position.x, n.rig.group.position.z, nearTramp.group.position.x, nearTramp.group.position.z) < 2.8) {
            this._bounceRagdollOnTrampoline(n, nearTramp, 12.5);
          }
        });
      }
    },

    scareNeighbor(n, sourcePos = null, opts = {}) {
      n.lastShockTime = this.time;
      n.shockedUntil = this.time + (this.level?.windowSec || 8) + 2;
      n.rig.emote(opts.emotion || 'SCARED', 2.4);
      if (sourcePos && !n.rig.ragdollActive) n.rig.lookAtWorld(sourcePos, 1);
      if (!n.rig.ragdollActive && n.panicUntil <= this.time && Math.random() < (opts.panicChance ?? 0.55)) {
        n.panicUntil = this.time + (opts.panicDuration || 2.1);
        n.rig.setState('panic_run', Math.min(2.2, n.panicUntil - this.time));
        n.rig.baseBehavior = n.baseBehavior; // вернётся через stateDuration
        const dx = sourcePos ? (n.rig.group.position.x - sourcePos.x) : (Math.random() - 0.5);
        const dz = sourcePos ? (n.rig.group.position.z - sourcePos.z) : (Math.random() - 0.5);
        n.panicDir.set(dx || 1, 0, dz || 0.3).normalize();
        this.emitEvent('neighbor_panic_run', n.rig.group.position, n);
      } else if (!n.rig.ragdollActive && rigStateNormalOrRun(n.rig)) {
        n.rig.setState('shocked_idle', 1.4);
      }
      if (n.rig.setStars) { n.rig.starsTimer = 2.4; }
      if (this.time - n.lastScareScoreAt > 1.4) {
        n.lastScareScoreAt = this.time;
        this.emitEvent('neighbor_startle', n.rig.group.position.clone().add(new THREE.Vector3(0, 1.5, 0)), n);
      }
    },

    soakNeighbor(n, sourcePos = null) {
      const now = this.time;
      if (n.type === 'elite') {
        if (!this.eliteStylesSet.has('paint')) this.emitEvent('elite_surprise', n.rig.group.position, n);
        this.eliteStylesSet.add('paint');
      }
      const isFirstVisual = now - n.lastPaintFxAt > 0.6;
      if (isFirstVisual) {
        n.lastPaintFxAt = now;
        n.rig.setPaint(1);
        n.rig.emote('SURPRISED', 2.2);
        n.lastShockTime = now;
        n.shockedUntil = now + (this.level?.windowSec || 8) + 2;
        const p = n.rig.group.position.clone().add(new THREE.Vector3(0, 1.4, 0));
        this.vfx.burst(p, { count: 48, colors: [0x58e83a, 0x42d62b, 0x7dfc59], speed: 6, up: 5, size: 1.3, life: 1.4, gravity: 12 });
        this.vfx.ring(new THREE.Vector3(p.x, (n.floorY || n.homePos.y), p.z), 0x58e83a, 2.5, 0.5);
        if (n.zoneKey === this.activeZone) this.audio.play('splash', 1.1);
        // Зелёная лужа на полу под соседом (живёт ~20 с)
        this._spawnPaintPuddle(n.zoneKey, new THREE.Vector3(n.rig.group.position.x, n.floorY + 0.025, n.rig.group.position.z));
        this.emitEvent('paint_burst', p, n);
      }
      // Метрика и достижения краски — с перерывом для каждого соседа (повторный облив после перерыва!)
      if (now - n.lastPaintMetricAt >= 4.5) {
        n.lastPaintMetricAt = now;
        this.metricsObj.paint = (this.metricsObj.paint || 0) + 1;
        this.save.addStat('paintHits', 1);
        this.emitEvent('paint_hit', n.rig.group.position.clone().add(new THREE.Vector3(0, 1.3, 0)), n);
        this.schedule(0.22, () => { this.emitEvent('paint_on_face', n.rig.group.position.clone().add(new THREE.Vector3(0, 1.5, 0)), n); });
      }
      // Если у соседа в руках дрель (Витя) — ведро/брызги отбивают дрель!
      if (n.type === 'vitya' && n.rig.hasDrill() && n.rig.bones.drillMount?.visible && !n.drillStopped) {
        this.stopDrill(n, 'paint');
      }
    },

    knockNeighbor(n, vel = null, duration = 3.2, opts = {}) {
      if (!n || !n.rig) return false;
      const now = this.time;
      if (n.rig.ragdollActive) {
        // Если уже в рагдолле — просто подтолкнём импульсом тел
        if (vel) {
          const entry = this.ragdolls.active.get(n.rig);
          if (entry) {
            for (const rb of Object.values(entry.bodies)) {
              const lv = rb.linvel();
              rb.setLinvel({ x: lv.x + vel.x * 0.5, y: Math.max(lv.y, vel.y * 0.8), z: lv.z + vel.z * 0.5 }, true);
            }
          }
        }
        return false;
      }
      if (now - n.lastKnockAt < 1.4 || n.invulnUntil > now) return false;
      n.lastKnockAt = now;
      n.lastShockTime = now;
      n.shockedUntil = now + (this.level?.windowSec || 8) + 2;
      n.panicUntil = 0;
      n.chaseProp = null;
      n.levitate = null;
      n.rig.externalPose = null;
      const Z = ZONES[n.zoneKey] || ZONES.room1;
      n.rig.group.updateMatrixWorld(true);

      const imp = vel || new THREE.Vector3((Math.random() - 0.5) * 4, 6.5, 3 + Math.random() * 3);
      const bounds = n.zoneBounds || { minX: Z.minX, maxX: Z.maxX, minZ: Z.minZ, maxZ: Z.maxZ };
      const ok = this.ragdolls.start(n.rig, imp, {
        floorY: opts.floorY !== undefined ? opts.floorY : (n.wasOnStage ? Z.floorY + (n.baseBehavior === 'drum' ? 0.18 : 0.28) : Z.floorY),
        bounds,
        duration,
        restoreBehavior: n.drillStopped ? 'idle' : (n.baseBehavior === 'drill' ? 'drill' : n.baseBehavior),
        onRecover: () => { n.invulnUntil = this.time + 1.2; n.rig.setStars(false); }
      });
      if (ok) {
        this.metricsObj.knockdowns = (this.metricsObj.knockdowns || 0) + 1;
        this.emitEvent('neighbor_knockdown', n.rig.group.position.clone().add(new THREE.Vector3(0, 1, 0)), n);
        this.audio.play('knock', 0.9);
        if (n.zoneKey === this.activeZone) {
          this.vfx.text(n.rig.group.position.clone().add(new THREE.Vector3(0, 2.2, 0)), opts.label || 'БАМ!', '#ffd166', 0.95);
        }
      }
      return ok;
    },

    stopDrill(n, reason = 'bucket') {
      if (!n || n.drillStopped || !n.rig.hasDrill() || !n.rig.bones.drillMount?.visible) return;
      const info = n.rig.detachDrill(); // скрывает drillMount и ставит drillDetached=true, drillingActive=false
      n.drillStopped = true;
      n.rig.drillingActive = false;
      n.rig.baseBehavior = 'idle';
      n.rig.setBehavior('idle');
      n.rig.emote('PANIC', 3.5);
      n.rig.lookAtWorld(info.position, 1);

      // Создаём настоящую физическую жёлтую дрель на полу!
      const drillG = this.house.furniture.createDrill();
      drillG.userData.dynamic = true;
      optimizeTree(drillG, this.materialsOf(this.M), { castShadow: false, receiveShadow: true });
      const wrap = new THREE.Group();
      // Центрируем модель дрели вокруг центра массы корпуса (y≈0.05 вокруг рукоятки)
      drillG.position.set(0, -0.06, -0.05);
      wrap.add(drillG);
      const pos = info.position ? info.position.clone() : n.rig.group.position.clone().add(new THREE.Vector3(0, 1.1, 0.6));
      wrap.position.copy(pos);
      this.zoneContainers[n.zoneKey].add(wrap);

      const Z = ZONES[n.zoneKey];
      const R = this.RAPIER;
      const rb = this.physWorld.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(pos.x, pos.y, pos.z).setLinearDamping(0.2).setAngularDamping(0.8).setCcdEnabled(true));
      const cd = R.ColliderDesc.cuboid(0.16, 0.2, 0.32).setMass(2.5).setRestitution(0.35).setFriction(0.6);
      const col = this.physWorld.createCollider(cd, rb);
      // Отлетает к центру комнаты (Витя смотрит в -X -> дрель летит в +Z/-X от стены на пол):
      const awayX = Z.type === 'room' ? 1.5 : 0.8;
      rb.setLinvel({ x: awayX + (reason === 'magnet' ? 1.2 : 1.8), y: 3.5, z: 1.6 }, true);
      rb.setAngvel({ x: 7, y: 4, z: 5 }, true);
      if (this.phase === 'place') { try { rb.setEnabled(false); } catch (_) {} }

      const p = {
        id: this._nextId++, kind: 'drill_dropped', isProp: true, zoneKey: n.zoneKey,
        group: wrap, body: rb, collider: col, extraCols: [],
        tags: ['metal', 'drill', 'tool'], metal: true, hy: 0.2, rad: 0.3,
        initialPos: pos.clone(), initialQuat: new THREE.Quaternion(), isPaintContainer: false,
        prevSpeed: 0, lastImpactAt: -99, lastBounceAt: -99, hitNeighborAt: -99, swallowed: false, hiddenByBird: false, hiddenBirdTime: 0
      };
      wrap.userData.propRef = p;
      this.props.push(p);

      this.metricsObj.drillsStopped = (this.metricsObj.drillsStopped || 0) + 1;
      this.save.addStat('drillsDropped', 1);
      this.emitEvent('drill_stolen', pos, n);
      this.audio.play('drillFall', 1);
      this.vfx.text(pos.clone().add(new THREE.Vector3(0, 0.8, 0)), reason === 'magnet' ? 'МИНУС ДРЕЛЬ!' : 'ДРЕЛЬ ВЫБИТА!', '#ffd166', 0.85);
      this.vfx.burst(pos, { count: 22, colors: [0xffd166, 0xff9636, 0xffffff], speed: 4, up: 4, size: 1, life: 1.1 });
    },

    _spawnPaintPuddle(zoneKey, pos) {
      if (this.paintPuddles.length > 16) {
        const old = this.paintPuddles.shift();
        if (old.mesh.parent) old.mesh.parent.remove(old.mesh);
        old.mesh.geometry.dispose();
      }
      const geo = new THREE.CircleGeometry(0.85 + Math.random() * 0.35, 20);
      geo.userData.ownedByMesh = true;
      const mat = this.M.materials.color(0x4fe337, 'plastic');
      const m = new THREE.Mesh(geo, mat);
      m.rotation.x = -Math.PI / 2;
      m.position.copy(pos);
      m.userData.neverMerge = true;
      this.zoneContainers[zoneKey].add(m);
      this.paintPuddles.push({ mesh: m, zoneKey, until: this.time + 22 });
    },

    // =========================================================================
    // ИНСТРУМЕНТЫ (16)
    // =========================================================================
    _updateTools(dt) {
      for (const tl of [...this.tools]) {
        if (tl.cooldown > 0) tl.cooldown = Math.max(0, tl.cooldown - dt);
        if (tl.cooldownSim && tl.cooldownSim > 0) tl.cooldownSim = Math.max(0, tl.cooldownSim - dt);

        switch (tl.itemId) {
          case 'speaker': this._tickSpeaker(tl, dt); break;
          case 'fan': this._tickFan(tl, dt); break;
          case 'trampoline': this._tickTrampoline(tl, dt); break;
          case 'duck': this._tickDuck(tl, dt); break;
          case 'mouse': this._tickMouse(tl, dt); break;
          case 'paint': this._tickPaintTool(tl, dt); break;
          case 'vacuum': this._tickVacuum(tl, dt); break;
          case 'catapult': this._tickCatapult(tl, dt); break;
          case 'confetti': this._tickConfetti(tl, dt); break;
          case 'chicken_box': this._tickChickenBox(tl, dt); break;
          case 'pigeons': this._tickBirdhouse(tl, dt); break;
          case 'magnet': this._tickMagnet(tl, dt); break;
          case 'gravity_gun': this._tickGravityGun(tl, dt); break;
          case 'ufo': this._tickUfo(tl, dt); break;
          case 'black_hole': this._tickBlackHole(tl, dt); break;
          default: break;
        }
      }
    },

    _tickSpeaker(tl, dt) {
      // Лёгкая визуальная вибрация корпуса колонки при включённом басе (fixed тело не двигается — двигаем меш вокруг anchorPos)
      if (!tl.isFixedBody) return;
      tl.pulseTimer -= dt;
      if (this.phase !== 'play' && !this.isSandbox) {
        // Во время расстановки показываем слабую пульсацию для примера
        tl.group.position.copy(tl.anchorPos);
        return;
      }
      if (tl.pulseTimer <= 0 && !tl.off) {
        tl.pulseTimer = 1.2;
        this._speakerPulse(tl);
      }
      // Пока идёт волна — мелко вибрирует
      const since = (1.2 - tl.pulseTimer);
      const shake = since < 0.35 ? Math.sin(this.globalTime * 85) * 0.025 * (1 - since / 0.35) : 0;
      tl.group.position.set(tl.anchorPos.x + shake, tl.anchorPos.y, tl.anchorPos.z);
    },

    _speakerPulse(tl) {
      const pos = tl.anchorPos;
      const factor = this.upgradeFactor('speaker');
      const radius = 5.4 * factor;
      const vis = tl.zoneKey === this.activeZone;
      if (vis) {
        this.vfx.ring(new THREE.Vector3(pos.x, pos.y + 0.2, pos.z), 0x38d9b8, 4.2, 0.65, true);
        this.vfx.ring(pos.clone(), 0xff6b6b, 3.6, 0.5);
        this.audio.play('bass', 1.0);
      }

      if (!tl.onPulseSent) {
        tl.onPulseSent = true;
        this.emitEvent('speaker_on', pos, tl);
      }
      this.emitEvent('sound_wave', pos, tl);

      // Набор шума для L5 (цель перекричать Зину!)
      if (this.level && !this.isSandbox && this.level.goal.metrics?.noise && tl.zoneKey === (this.level.focusZone || this.selectableZones[0])) {
        this.metricsObj.noise = (this.metricsObj.noise || 0) + Math.round(22 * factor);
        if (tl.zoneKey === this.activeZone) this.vfx.text(pos.clone().add(new THREE.Vector3(0, 1.8, 0)), `ШУМ +${Math.round(22 * factor)}`, '#ff85bb', 0.85);
      }

      // Толкаем лёгкие и средние динамические предметы и динамические инструменты волной от колонки!
      const pushBody = (rb, cx, cz, strengthScale = 1) => {
        const tr = rb.translation();
        const dx = tr.x - cx, dz = tr.z - cz;
        const d = Math.hypot(dx, dz);
        if (d > radius || d < 0.05) return;
        const f = (1 - d / radius);
        const dirX = dx / d, dirZ = dz / d;
        rb.wakeUp?.();
        const lv = rb.linvel();
        rb.setLinvel({ x: lv.x * 0.6 + dirX * 7.5 * f * strengthScale, y: Math.max(lv.y, 3.5 * f * strengthScale), z: lv.z * 0.6 + dirZ * 7.5 * f * strengthScale }, true);
      };
      for (const p of this.props) {
        if (p.zoneKey !== tl.zoneKey || p.swallowed || p.hiddenByBird || !p.body || p.isFixedProp || !p.body.isEnabled()) continue;
        if (p.kind === 'barbell') continue;
        pushBody(p.body, pos.x, pos.z, p.champagnePyramid ? 0.35 : (p.kind === 'mic_stand' ? 1.35 : 1));
        if ((p.tags.includes('paint') || p.kind === 'mic_stand') && Math.abs(pos.y - p.group.position.y) < 3.5) {
          // Бас раскачивает вёдра краски на полках и выливает их! (Следующий вызов проверит падение)
          p.bassRattled = (p.bassRattled || 0) + 1;
        }
      }
      for (const t2 of this.tools) {
        if (t2 === tl || t2.zoneKey !== tl.zoneKey || t2.isFixedBody || t2.kinematic || !t2.body?.isEnabled()) continue;
        pushBody(t2.body, pos.x, pos.z, 0.8);
      }

      // Бас в комнате Вити раскачивает зелёный шкаф, и ведро летит на соседа!
      if (tl.zoneKey === 'room1') {
        this.wardrobeShakeTimer = 2.4;
        tl.shakeLevel = (tl.shakeLevel || 0) + 1;
        this.emitEvent('wardrobe_shake', this.house.wardrobeInfo ? new THREE.Vector3(this.house.wardrobeInfo.centerX, this.house.wardrobeInfo.topY, this.house.wardrobeInfo.centerZ) : pos, tl);
        if (this.wardrobeBucket && !this.wardrobeBucketDropped && (this.phase === 'play' || this.isSandbox)) {
          // Ведро срывается с шкафа — после 2-й волны летит на ближайшего соседа в комнате!
          if (tl.shakeLevel >= 2) this._dropWardrobeBucket();
        }
      }

      // Бас раскачивает барабаны и тарелки Бориса (`drumHits` L10!) — эмит `drum_hit`/`cymbal_ring`
      if (this.level && this.level.goal.metrics?.drumHits || tl.zoneKey === 'room4') {
        let bassDrums = 0;
        for (const p of this.props) {
          if ((p.kind !== 'drum' && p.kind !== 'cymbal') || p.zoneKey !== tl.zoneKey || p.swallowed) continue;
          if (distXZ(p.group.position.x, p.group.position.z, pos.x, pos.z) < radius * 0.85) {
            // Раскачиваем и засчитываем барабан — максимум 2 разных барабана за одну басовую волну, чтобы темп был приятным
            const hit = this.triggerDrum(p, true);
            if (hit) bassDrums++;
            if (bassDrums >= 2) break;
          }
        }
      }

      // Бас пугает артистов рядом (полезно для L16 шока Зины и L18 и L5 сбивания голоса)
      for (const n of this.neighbors) {
        if (n.zoneKey !== tl.zoneKey || n.rig.ragdollActive) continue;
        const d = distXZ(n.rig.group.position.x, n.rig.group.position.z, pos.x, pos.z);
        if (d < 4.4 * factor && this.time - (n.lastSpeakerScareAt || -99) > 2.2) {
          n.lastSpeakerScareAt = this.time;
          this.scareNeighbor(n, pos, { panicChance: 0.35 });
        }
      }

      // L1 вспомогательный механизм: громкий бас возле Вити после пары импульсов выбивает дрель прямо из рук (если ведро вдруг мимо)
      if (this.level && this.level.goal.metrics?.drillsStopped) {
        for (const n of this.neighbors) {
          if (n.zoneKey === tl.zoneKey && n.type === 'vitya' && !n.drillStopped && n.rig.hasDrill()) {
            const d = distXZ(n.rig.group.position.x, n.rig.group.position.z, pos.x, pos.z);
            if (d < 5.4) {
              n.bassBuzzCount = (n.bassBuzzCount || 0) + 1;
              if (n.bassBuzzCount >= 3) this.stopDrill(n, 'speaker');
            }
          }
        }
      }
    },

    _dropWardrobeBucket() {
      const b = this.wardrobeBucket;
      if (!b || this.wardrobeBucketDropped || !b.body) return;
      this.wardrobeBucketDropped = true;
      b.body.setEnabled(true);
      b.group.visible = true;
      // Находим соседа в room1 (Витю)
      let target = null, bestD = 99;
      for (const n of this.neighbors) {
        if (n.zoneKey !== 'room1') continue;
        const d = Math.abs(n.rig.group.position.x - this.house.wardrobeInfo.centerX);
        if (d < bestD) { bestD = d; target = n; }
      }
      const bp = b.body.translation();
      this.emitEvent('bucket_fall', new THREE.Vector3(bp.x, bp.y, bp.z), b);
      this.schedule(0.2, () => { this.emitEvent('paint_fall', b.group.position, b); });
      this.audio.play('whoosh', 0.9);
      if (target) {
        const np = target.rig.group.position;
        const dx = np.x - bp.x, dz = np.z - bp.z;
        const dh = Math.hypot(dx, dz) || 1;
        const T = THREE.MathUtils.clamp(dh / 6.5, 0.42, 0.85);
        const vx = dx / T, vz = dz / T;
        const vy = Math.max(1.2, ((np.y + 1.0 - bp.y) / T) + 0.5 * 16.5 * T * 0.45);
        b.body.setLinvel({ x: THREE.MathUtils.clamp(vx, -8, 8), y: vy, z: THREE.MathUtils.clamp(vz, -6, 6) }, true);
        b.paintMissionTarget = target;
        b.paintMissionTime = 3.0;
      } else {
        b.body.setLinvel({ x: 1.2, y: 2, z: 2.5 }, true);
      }
      b.body.setAngvel({ x: 4, y: 1, z: -5 }, true);
    },

    _tickFan(tl, dt) {
      if (tl.refs.rotor) tl.refs.rotor.rotation.z += dt * (tl.off ? 4 : (this.phase === 'place' && !this.isSandbox ? 10 : 42));
      if ((this.phase !== 'play' && !this.isSandbox) || tl.off) return;
      const factor = this.upgradeFactor('fan');
      const fx = Math.sin(tl.yaw), fz = Math.cos(tl.yaw); // модель дует вдоль локальной +Z
      const pos = tl.group.position; // origin вентилятора (пол = pos.y - bottomOffset)
      const baseY = pos.y - tl.bottomOffset;

      for (const p of this.props) {
        if (p.zoneKey !== tl.zoneKey || p.swallowed || p.hiddenByBird || !p.body || !p.body.isEnabled() || p.isFixedProp) continue;
        const kind = p.kind;
        if (['barbell', 'cymbal', 'drum', 'fitball'].includes(kind)) continue; // тяжёлое не сдуваем (только банки/бутылки/книги/газеты/коробки/пиццу/ведра)
        const isLight = kind === 'paper' || kind === 'book' || kind === 'mug' || kind === 'sock' || kind === 'yarn' || kind === 'can' || kind === 'pillow' || kind === 'paint_can' || kind === 'bottle' || kind === 'pizza' || kind === 'box';
        if (!isLight) continue;

        const tr = p.body.translation();
        const rx = tr.x - pos.x, rz = tr.z - pos.z;
        const along = rx * fx + rz * fz;
        if (along < -0.2 || along > 6.5) continue;
        const side = Math.abs(rx * fz - rz * fx);
        const coneHalfWidth = 1.25 + Math.max(0, along) * 0.22;
        if (side > coneHalfWidth) continue;
        if (tr.y < baseY - 0.4 || tr.y > baseY + 2.5) continue;

        // Небольшой вихрь к ближайшему соседу в потоке — бумаги летят прямо в цель!
        let dirX = fx, dirZ = fz;
        let bestN = null, bestND = 6.8;
        for (const n of this.neighbors) {
          if (n.zoneKey !== tl.zoneKey || n.rig.ragdollActive) continue;
          const np = n.rig.group.position;
          const nAlong = (np.x - pos.x) * fx + (np.z - pos.z) * fz;
          if (nAlong > 0.5 && nAlong < 6.8) {
            const d = distXZ(np.x, np.z, tr.x, tr.z);
            if (d < bestND) { bestND = d; bestN = n; }
          }
        }
        if (bestN) {
          const bx = bestN.rig.group.position.x - tr.x, bz = bestN.rig.group.position.z - tr.z;
          const bd = Math.hypot(bx, bz) || 1;
          dirX = fx * 0.72 + (bx / bd) * 0.38;
          dirZ = fz * 0.72 + (bz / bd) * 0.38;
          const dl = Math.hypot(dirX, dirZ) || 1; dirX /= dl; dirZ /= dl;
        }

        const windSpeed = (kind === 'paper' ? 3.1 : (kind === 'book' ? 2.6 : (kind === 'paint_bucket_static' ? 3.0 : 2.8))) * factor;
        p.body.wakeUp?.();
        const cur = p.body.linvel();
        p.body.setLinvel({ x: dirX * windSpeed + cur.x * 0.2, y: Math.max(cur.y, 0.85) + dt * 1.5, z: dirZ * windSpeed + cur.z * 0.2 }, true);
        p.windTimer = (p.windTimer || 0) + dt;
        p.windStartPos = p.windStartPos || p.initialPos.clone();
        if (!p.windFlyEmitted && p.windTimer > 0.35 && distXZ(tr.x, tr.z, p.windStartPos.x, p.windStartPos.z) > 0.85) {
          p.windFlyEmitted = true;
          this.emitEvent('glasses_fly', tr, p);
          this._maybeChaseGlasses(tl.zoneKey, p);
        }
      }

      // Ветер дует и брызги краски (`paint` инструмент в кастрюле или ведра на полках — `paint_bucket_static`):
      for (const t2 of this.tools) {
        if (t2.itemId !== 'paint' || t2.zoneKey !== tl.zoneKey || !t2.body || !t2.body.isEnabled()) continue;
        const tr = t2.body.translation();
        const along = (tr.x - pos.x) * fx + (tr.z - pos.z) * fz;
        const side = Math.abs((tr.x - pos.x) * fz - (tr.z - pos.z) * fx);
        if (along > 0 && along < 5.5 && side < 1.8) {
          t2.body.applyImpulse({ x: fx * 12 * factor * dt, y: 4 * factor * dt, z: fz * 12 * factor * dt }, true);
        }
      }

      // Визуальные струи ветра на активной сцене
      if (tl.zoneKey === this.activeZone && Math.random() < dt * 14) {
        const spread = 0.7;
        const p = new THREE.Vector3(pos.x + fx * 0.6 + (Math.random() - 0.5) * spread, baseY + 0.2 + Math.random() * 1.1, pos.z + fz * 0.6 + (Math.random() - 0.5) * spread);
        this.vfx.burst(p, { count: 1, colors: [0xd8f7ff, 0x9be7ff], speed: 1, up: 0.2, gravity: 0, size: 0.55, life: 0.45 });
      }
    },

    _maybeChaseGlasses(zoneKey, flyingProp) {
      if (this.time - (this._lastChaseEvent || -99) < 6) return;
      for (const n of this.neighbors) {
        if (n.type === 'slavik' && n.zoneKey === zoneKey && !n.rig.ragdollActive) {
          this._lastChaseEvent = this.time;
          n.chaseProp = flyingProp;
          n.chaseUntil = this.time + 4.5;
          this.emitEvent('slavik_chases_glasses', n.rig.group.position, n);
          break;
        }
      }
    },

    _tickTrampoline(tl, dt) {
      // Пружинистая анимация мата при сжатии
      const squash = tl.matSquash || 0;
      if (squash > 0) tl.matSquash = Math.max(0, squash - dt * 5);
      if (tl.refs.mat) tl.refs.mat.position.y = -squash * 0.14;

      const pos = tl.group.position; // верх мата на уровне anchorPos.y (`bottomOffset` 0.22 ниже до ног)
      const topY = pos.y;
      const R = 1.05 * this.upgradeFactor('trampoline');

      // Прыжки динамических тел предметов и инструментов (`duck`, `paint`, `mouse`):
      const bounceRb = (rb, isTrampOwnerId) => {
        if (!rb || !rb.isEnabled()) return;
        const tr = rb.translation();
        const d = distXZ(tr.x, tr.z, pos.x, pos.z);
        if (d > R) return;
        if (tr.y > topY + 0.55 || tr.y < topY - 0.35) return;
        const lv = rb.linvel();
        if (lv.y > 1.2) return;
        if (rb.userData_bounceAt && (this.time - rb.userData_bounceAt) < 0.45) return;
        rb.userData_bounceAt = this.time;
        const power = 10.5 * this.upgradeFactor('trampoline');
        rb.setLinvel({ x: lv.x * 0.65, y: power, z: lv.z * 0.65 }, true);
        tl.matSquash = 1;
        this._onTrampolineBounce(tl, new THREE.Vector3(tr.x, topY, tr.z));
        void isTrampOwnerId;
      };
      for (const p of this.props) {
        if (p.zoneKey === tl.zoneKey && !p.swallowed && !p.hiddenByBird) bounceRb(p.body);
      }
      for (const t2 of this.tools) {
        if (t2.zoneKey === tl.zoneKey && !t2.isFixedBody && !t2.kinematic) bounceRb(t2.body, t2.itemId);
      }
      for (const pr of this.projectiles) {
        if (!pr.dead) bounceRb(pr.body);
      }

      // Куры обожают батут!
      for (const ch of this.chickens) {
        if (ch.zoneKey !== tl.zoneKey) continue;
        const cp = ch.group.position;
        if (distXZ(cp.x, cp.z, pos.x, pos.z) < R && Math.abs(cp.y - topY) < 0.55 && ch.jumpCooldownUntil < this.time) {
          ch.jumpCooldownUntil = this.time + 1.4;
          ch.actor.setBehavior('fly');
          ch.actor.bounds.minY = ZONES[tl.zoneKey].floorY;
          ch.actor.vel.set((Math.random() - 0.5) * 4, 11, (Math.random() - 0.5) * 4);
          tl.matSquash = 1;
          this.emitEvent('chicken_flight', cp, ch);
          this._onTrampolineBounce(tl, cp);
        }
      }

      // Соседи, наступившие на батут — летят вверх в рагдолле!
      for (const n of this.neighbors) {
        if (n.zoneKey !== tl.zoneKey || n.trampBounceUntil > this.time || n.levitate) continue;
        const np = n.rig.group.position;
        const ny = n.rig.bones.torso && n.rig.ragdollActive ? np.y : np.y;
        void ny;
        if (n.rig.ragdollActive) {
          // Проверим торс рагдолла по телам RagdollController!
          const entry = this.ragdolls.active.get(n.rig);
          if (entry) {
            const tt = entry.bodies.torso.translation();
            if (distXZ(tt.x, tt.z, pos.x, pos.z) < R + 0.15 && tt.y < topY + 0.75 && tt.y > topY - 0.6) {
              const lv = entry.bodies.torso.linvel();
              if (lv.y < 0) this._bounceRagdollOnTrampoline(n, tl, 10.5);
            }
          }
          continue;
        }
        if (distXZ(np.x, np.z, pos.x, pos.z) < R * 0.88 && np.y < topY + 0.75) {
          n.trampBounceUntil = this.time + 2.2;
          if (n.type === 'elite') this.eliteStylesSet.add('flight');
          this.knockNeighbor(n, new THREE.Vector3((Math.random() - 0.5) * 2, 9.5, (Math.random() - 0.5) * 2), 3.5, { label: 'БАТУТ!' });
          this._bounceRagdollOnTrampoline(n, tl, 12);
          tl.matSquash = 1;
        }
      }
    },

    _bounceRagdollOnTrampoline(n, tl, upVel = 11) {
      n.trampBounceUntil = this.time + 1.6;
      const entry = this.ragdolls.active.get(n.rig);
      if (entry) {
        for (const rb of Object.values(entry.bodies)) {
          const lv = rb.linvel();
          rb.setLinvel({ x: lv.x * 0.7, y: upVel, z: lv.z * 0.7 }, true);
        }
      }
      tl.matSquash = 1;
      this._onTrampolineBounce(tl, new THREE.Vector3(tl.group.position.x, tl.group.position.y, tl.group.position.z));
    },

    _onTrampolineBounce(tl, atPos) {
      this.emitEvent('trampoline_bounce', atPos, tl);
      this.save.addStat('trampolines', 1);
      this.audio.play('boing', 0.9);
      this.vfx.ring(new THREE.Vector3(atPos.x, tl.group.position.y, atPos.z), 0x55b8ff, 1.8, 0.4);
      // Если в воздухе над батутом есть летящий сосед — усиливаем акробатику в краску/мебель
      this.schedule(0.32, () => {
        for (const n of this.neighbors) {
          if (n.zoneKey !== tl.zoneKey || !n.rig.ragdollActive) continue;
          const entry = this.ragdolls.active.get(n.rig);
          if (!entry) continue;
          const tt = entry.bodies.torso.translation();
          if (distXZ(tt.x, tt.z, tl.group.position.x, tl.group.position.z) < 2.2) {
            this.emitEvent('neighbor_air_hit', n.rig.group.position, n);
            // Проверим попадание в краску — при полёте после батута проверяем перекрёстное касание с вёдрами:
          }
        }
      });
    },

    _tickDuck(tl, dt) {
      if (tl.isFixedBody || !tl.body || !tl.body.isEnabled()) return;
      const tr = tl.body.translation();
      const lv = tl.body.linvel();
      const speed = Math.hypot(lv.x, lv.y, lv.z);
      const dv = Math.abs(speed - (tl.prevSpeed || 0));
      const floorY = ZONES[tl.zoneKey].floorY;
      const nearFloor = tr.y <= floorY + tl.bottomOffset + 0.12;
      if ((dv > 5.5 || (nearFloor && lv.y < -2.5 && (this.time - tl.lastBounceAt > 0.45))) && this.time - (tl.lastSqueakAt || -99) > 0.42) {
        tl.lastSqueakAt = this.time;
        tl.lastBounceAt = this.time;
        this.squeakDuck(posOf(tl), tl);
      }
      // Скрипит при касании соседа, если падает на него!
      for (const n of this.neighbors) {
        if (n.zoneKey !== tl.zoneKey || n.rig.ragdollActive) continue;
        const np = n.rig.group.position;
        if (speed > 3.2 && distXZ(tr.x, tr.z, np.x, np.z) < 0.65 && tr.y > np.y + 0.3 && tr.y < np.y + 2.1) {
          if (this.time - (tl.lastSqueakAt || -99) > 0.7) {
            tl.lastSqueakAt = this.time;
            this.squeakDuck(new THREE.Vector3(tr.x, tr.y, tr.z), tl);
            this.scareNeighbor(n, new THREE.Vector3(tr.x, tr.y, tr.z));
          }
        }
      }
      tl.prevSpeed = speed;
    },

    squeakDuck(pos, tl = null) {
      this.emitEvent('duck_squeak', pos, tl);
      this.audio.play('squeak', 1.0);
      this.vfx.text(pos.clone().add(new THREE.Vector3(0, 0.55, 0)), 'КРЯ!', '#ffe066', 0.85);
      this.vfx.ring(pos.clone(), 0xffd166, 2.2, 0.4);
      if (this.level && !this.isSandbox && this.level.goal.metrics?.noise) this.metricsObj.noise = (this.metricsObj.noise || 0) + 15;
      // Кря-колебания будят кота!
      for (const c of this.cats) {
        if (c.zoneKey !== (tl ? tl.zoneKey : this.activeZone)) continue;
        if (c.actor.sleeping) { c.actor.wakeUp(); c.wakeCooldown = 0; }
      }
      // Рецепт `duck_boom` = duck_squeak -> duck_shockwave -> furniture_hit
      this.emitEvent('duck_shockwave', pos, tl);
      for (const p of this.props) {
        if (!p.body || p.zoneKey !== (tl ? tl.zoneKey : this.activeZone) || p.swallowed || p.isFixedProp) continue;
        const tr = p.body.translation();
        const d = Math.hypot(tr.x - pos.x, tr.z - pos.z);
        if (d < 3.2 * this.upgradeFactor('duck') && d > 0.05) {
          p.body.setLinvel({ x: (tr.x - pos.x) / d * 5, y: 3.2, z: (tr.z - pos.z) / d * 5 }, true);
          p.impactHint = true;
        }
      }
      if (tl) tl._duckShockAt = this.time;
    },

    _tickMouse(tl, dt) {
      if (!tl.body || !tl.body.isEnabled()) {
        // Во время фазы `place` ключик всё равно крутится для красоты
        if (tl.refs.key) tl.refs.key.rotation.y += dt * 5;
        return;
      }
      const Z = ZONES[tl.zoneKey];
      tl.timer -= dt;
      const tr = tl.body.translation();
      let moving = false;
      if (tl.timer <= 0) {
        if (tl.running) {
          tl.running = false;
          tl.timer = 1.1 + Math.random() * 1.2;
        } else {
          tl.running = true;
          tl.timer = 2.4 + Math.random() * 1.4;
          // Направление мыши — по зоне к соседу/коту или по ходу
          const ang = tl.yaw + (Math.random() - 0.5) * 1.4;
          tl.dirAngle = ang;
          if (this.time - (tl.lastRunEmit || -99) > 3.5) {
            tl.lastRunEmit = this.time;
            this.emitEvent('mouse_run', tl.group.position, tl);
          }
        }
      }
      const lv = tl.body.linvel();
      if (tl.running) {
        moving = true;
        let dirA = tl.dirAngle ?? tl.yaw;
        // Отворачиваем от стен комнаты
        if (tr.x < Z.minX + 0.65) dirA = Math.PI / 2;
        if (tr.x > Z.maxX - 0.65) dirA = -Math.PI / 2;
        if (tr.z < Z.minZ + 0.65) dirA = 0;
        if (tr.z > Z.maxZ - 0.55) dirA = Math.PI;
        // Держим направление мыши вдоль `local +X` носом: нос мыши смотрит в направлении `(cos(θ), 0, -sin(θ))`
        // Пусть `moveX, moveZ` — вектор движения, тогда поворот группы вокруг Y должен превратить `(1,0,0)` в `(moveX, 0, moveZ)`:
        // `rotation.y = θ` даёт `(cos θ, 0, -sin θ)` -> `θ = Math.atan2(-moveZ, moveX)`!
        const mx = Math.sin(dirA), mz = Math.cos(dirA);
        tl.dirAngle = dirA;
        tl.body.setLinvel({ x: mx * 3.2, y: lv.y, z: mz * 3.2 }, true);
        const bodyYaw = Math.atan2(-mz, mx);
        _q1.setFromAxisAngle(_upAxis, bodyYaw);
        tl.body.setRotation({ x: _q1.x, y: _q1.y, z: _q1.z, w: _q1.w }, true);
        tl.group.rotation.y = bodyYaw;
        if (tl.refs.key) tl.refs.key.rotation.y += dt * 22;
      } else {
        tl.body.setLinvel({ x: lv.x * 0.85, y: lv.y, z: lv.z * 0.85 }, true);
        if (tl.refs.key) tl.refs.key.rotation.y += dt * 3;
      }
      void moving;
    },

    _tickPaintTool(tl, dt) {
      if (!tl.body || !tl.body.isEnabled()) return;
      const tr = tl.body.translation();
      const lv = tl.body.linvel();
      const speed = Math.hypot(lv.x, lv.y, lv.z);
      const upVec = new THREE.Vector3(0, 1, 0).applyQuaternion(new THREE.Quaternion(tl.body.rotation().x, tl.body.rotation().y, tl.body.rotation().z, tl.body.rotation().w));

      if (tl.paintMissionTarget) {
        tl.paintMissionTime = (tl.paintMissionTime || 0) - dt;
        const nt = tl.paintMissionTarget;
        const np = nt.rig.group.position;
        if (distXZ(tr.x, tr.z, np.x, np.z) < 1.35 && Math.abs(tr.y - np.y) < 2.4) {
          this.soakNeighbor(nt, new THREE.Vector3(tr.x, tr.y, tr.z));
          tl.paintMissionTarget = null;
        } else if (tl.paintMissionTime <= 0) {
          tl.paintMissionTarget = null;
        }
      }

      // Перевёрнутое ведро при ударе о пол или полёт быстрее 4.5 м/с — льёт краску!
      const droppedHard = (tr.y <= ZONES[tl.zoneKey].floorY + 0.45 && tl.prevVelY < -4.2);
      tl.prevVelY = lv.y;
      if ((upVec.y < 0.45 && speed < 2.5 && tr.y <= ZONES[tl.zoneKey].floorY + 0.75) || droppedHard || (speed > 5.5 && tr.y > ZONES[tl.zoneKey].floorY + 1.2)) {
        for (const n of this.neighbors) {
          if (n.zoneKey !== tl.zoneKey) continue;
          const np = n.rig.group.position;
          if (distXZ(tr.x, tr.z, np.x, np.z) < 2.35 * this.upgradeFactor('paint') && Math.abs(tr.y - np.y) < 3.0) {
            this.soakNeighbor(n, new THREE.Vector3(tr.x, tr.y, tr.z));
          }
        }
      }
    },

    _tickVacuum(tl, dt) {
      const Z = ZONES[tl.zoneKey];
      // Крутим щётку и датчик
      if (tl.refs.brush) tl.refs.brush.rotation.y += dt * 18;
      if (tl.refs.lidar) tl.refs.lidar.rotation.y += dt * 5;

      // Кинематичный робот-пылесос бродит по комнате к точкам на широком проходе!
      if (!tl.wp || tl.wpCooldown === undefined) {
        tl.wp = new THREE.Vector3(tl.group.position.x, Z.floorY + tl.bottomOffset, tl.group.position.z);
        tl.wpPause = 0;
      }
      if (this.phase === 'place') {
        tl.group.position.y = tl.anchorPos.y;
        return;
      }
      const p = tl.group.position;
      p.y = Z.floorY + tl.bottomOffset + 0.012;
      const targetY = p.y;

      if (tl.wpPause > 0) {
        tl.wpPause -= dt;
      } else {
        const dx = tl.wp.x - p.x, dz = tl.wp.z - p.z;
        const d = Math.hypot(dx, dz);
        if (d < 0.2) {
          this._pickVacuumWaypoint(tl);
          tl.wpPause = 0.35;
        } else {
          const spd = 1.55;
          p.x += (dx / d) * spd * dt;
          p.z += (dz / d) * spd * dt;
          const yaw = Math.atan2(dx, dz);
          tl.group.rotation.y = yaw;
        }
      }
      if (tl.body) tl.body.setNextKinematicTranslation({ x: p.x, y: targetY, z: p.z });
      void targetY;

      // Всасываем мелкие предметы!
      for (const pr of this.props) {
        if (pr.zoneKey !== tl.zoneKey || pr.swallowed || pr.hiddenByBird || !pr.body || !pr.body.isEnabled() || pr.isFixedProp) continue;
        if (!ITEM_POWER_TAGS_SMALL.includes(pr.kind)) continue;
        const tr = pr.body.translation();
        if (Math.abs(tr.y - p.y) > 0.65) continue;
        const d = distXZ(tr.x, tr.z, p.x, p.z);
        if (d < 1.65) {
          // Тянем к себе мягко и смешно — сосед видит, как носки ползут к роботу
          const pull = (1 - d / 1.8) * 2.8;
          pr.body.wakeUp?.();
          pr.body.setLinvel({ x: (p.x - tr.x) / (d || 1) * pull, y: 1.4, z: (p.z - tr.z) / (d || 1) * pull }, true);
          if (d < 0.58 && tl.storedProps.length < tl.capacity) {
            pr.swallowed = true;
            pr.group.visible = false;
            try { pr.body.setEnabled(false); } catch (_) {}
            tl.storedProps.push(pr);
            this.metricsObj.vacuumItems = (this.metricsObj.vacuumItems || 0) + 1;
            this.emitEvent('vacuum_swallow', p, tl);
            this.audio.play('pop', 0.5);
            if (tl.zoneKey === this.activeZone) this.vfx.burst(new THREE.Vector3(p.x, p.y + 0.2, p.z), { count: 6, colors: [0x38d9b8, 0xffffff], speed: 1.6, up: 2, size: 0.55, life: 0.5 });
          }
        }
      }
      // Если инвентарь заполнен — набираем `capacity` либо через 3.5 с авто-чих (`Кликни по пылесосу, чтобы он чихнул!`)
      if (tl.storedProps.length >= 4 && !tl.full) {
        tl.full = true;
        tl.burpTimer = 4.5; // даём игроку шанс нажать самому!
      }
      if (tl.full) {
        tl.burpTimer -= dt;
        if (tl.burpTimer <= 0 || tl.storedProps.length >= tl.capacity) {
          this.burpVacuum(tl);
        }
      }
    },

    _pickVacuumWaypoint(tl) {
      const Z = ZONES[tl.zoneKey];
      // Ищем ближайшую цель из мелких предметов на полу — пылесос целенаправленно «ищет мусор», как настоящий!
      let bestPr = null, bestD = 99;
      for (const pr of this.props) {
        if (pr.zoneKey !== tl.zoneKey || pr.swallowed || pr.hiddenByBird || !pr.body || !pr.body.isEnabled()) continue;
        if (!ITEM_POWER_TAGS_SMALL.includes(pr.kind)) continue;
        const tr = pr.body.translation();
        if (Math.abs(tr.y - (Z.floorY + 0.3)) > 0.85) continue;
        const d = distXZ(pr.group.position.x, pr.group.position.z, tl.group.position.x, tl.group.position.z);
        if (d < bestD) { bestD = d; bestPr = pr; }
      }
      if (bestPr && bestD > 0.45) {
        const bp = bestPr.group.position;
        tl.wp = new THREE.Vector3(bp.x, Z.floorY + tl.bottomOffset, bp.z);
        return;
      }
      for (let attempt = 0; attempt < 16; attempt++) {
        const x = Z.minX + 1.0 + Math.random() * (Z.maxX - Z.minX - 2.0);
        const z = Z.minZ + 1.3 + Math.random() * (Z.maxZ - Z.minZ - 1.85);
        const y = Z.floorY + tl.bottomOffset;
        if (!this.house.overlapsFurniture(tl.zoneKey, x, y, z, 0.55, 0.2)) {
          tl.wp = new THREE.Vector3(x, y, z);
          return;
        }
      }
      tl.wp = new THREE.Vector3(Z.centerX, Z.floorY + tl.bottomOffset, Z.maxZ - 0.8);
    },

    burpVacuum(tl) {
      if (!tl.storedProps.length) {
        // Даже пустой пылесос чихает воздухом с искрами и звуком (приятно кликать!)
        this.audio.play('pop', 0.8);
        this.vfx.burst(tl.group.position.clone().add(new THREE.Vector3(0, 0.3, 0)), { count: 12, colors: [0xd5e4f5, 0xffffff], speed: 2.5, up: 2, size: 0.8, life: 0.7 });
        return;
      }
      const pos = tl.group.position;
      const Z = ZONES[tl.zoneKey];
      const items = [...tl.storedProps];
      tl.storedProps.length = 0;
      tl.full = false;
      tl.burpTimer = 0;

      // Ближайший сосед для дуги «большого чиха»
      let victim = null, bestD = 99;
      for (const n of this.neighbors) {
        if (n.zoneKey !== tl.zoneKey) continue;
        const d = distXZ(n.rig.group.position.x, n.rig.group.position.z, pos.x, pos.z);
        if (d < bestD) { bestD = d; victim = n; }
      }

      items.forEach((pr, idx) => {
        pr.swallowed = false;
        pr.group.visible = true;
        const angle = (idx / Math.max(1, items.length)) * Math.PI * 2;
        const sx = pos.x + Math.cos(angle) * 0.55;
        const sy = pos.y + 0.5 + (idx % 3) * 0.25;
        const sz = THREE.MathUtils.clamp(pos.z + Math.sin(angle) * 0.55, Z.minZ + 0.4, Z.maxZ - 0.4);
        try {
          pr.body.setEnabled(true);
          pr.body.setTranslation({ x: sx, y: Math.max(sy, Z.floorY + 0.4), z: sz }, true);
          const tx = victim ? victim.rig.group.position.x : (pos.x + Math.cos(angle) * 4);
          const tz = victim ? victim.rig.group.position.z : (pos.z + Math.sin(angle) * 4);
          const dd = Math.hypot(tx - sx, tz - sz) || 1;
          pr.body.setLinvel({ x: ((tx - sx) / dd) * 6.5, y: 5.5 + (idx % 3), z: ((tz - sz) / dd) * 6.5 }, true);
          pr.fromBurpTimer = 2.4;
        } catch (_) {}
      });
      this.emitEvent('vacuum_burp', pos, tl);
      this.audio.play('bass', 0.8);
      this.vfx.burst(new THREE.Vector3(pos.x, pos.y + 0.4, pos.z), { count: 36, colors: [0xffffff, 0xffd166, 0x38d9b8], speed: 6, up: 5, size: 1, life: 1.2 });
      this.schedule(0.6, () => { this.emitEvent('prop_hit_neighbor', pos, tl); });
    },

    _tickCatapult(tl, dt) {
      if (tl.refs.aimArc) tl.refs.aimArc.visible = this.phase === 'place' || tl.cooldown < 0.5;
      // Анимация взвода рычага
      const arm = tl.refs.arm;
      if (arm) {
        if (tl.fireAnimTime > 0) {
          tl.fireAnimTime -= dt;
          if (tl.fireAnimTime > 0.65) {
            // Стремительный удар вперёд (вверх)
            arm.rotation.x += (-0.1 - arm.rotation.x) * Math.min(1, dt * 38);
          } else {
            arm.rotation.x += (tl.spec ? -0.72 : -0.72 - arm.rotation.x) * Math.min(1, dt * 8);
          }
        } else {
          arm.rotation.x += (-0.72 - arm.rotation.x) * Math.min(1, dt * 10);
        }
      }
      // Авто-выстрел один раз через 1.5 секунды после старта уровня, если катапульту поставили заранее!
      if ((this.phase === 'play' || this.isSandbox) && !tl.autoFired) {
        tl.autoTimer = (tl.autoTimer !== undefined ? tl.autoTimer : 1.5) - dt;
        if (tl.autoTimer <= 0 && (this.time - (tl.placedTime ?? 0) > 1.0 || this.time > 3.2)) {
          tl.autoFired = true;
          this.fireCatapult(tl, true);
        }
      }
    },

    fireCatapult(tl, isAuto = false) {
      if (!tl || tl.cooldown > 0) return false;
      if (this.phase !== 'play' && !this.isSandbox) return false;
      tl.cooldown = 1.1;
      tl.fireAnimTime = 0.95;
      if (tl.refs.arm) tl.refs.arm.rotation.x = -0.1;

      const Z = ZONES[tl.zoneKey];
      const origin = tl.group.position.clone();
      origin.y = tl.anchorPos.y + 0.45; // чаша снаряда над рамой

      // Цель зависит от цели уровня (`carAlarms` -> машины, `drumHits` -> барабаны, иначе сосед!)
      let targetPoint = null;
      let targetKind = 'neighbor';
      let targetRef = null;

      if (this.level && !this.isSandbox && this.level.goal.metrics?.carAlarms) {
        // Стреляем по машинам во дворе (выбираем ближайшую к катапульте или ещё не гудевшую!)
        let bestCar = null, bestScore = 1e9;
        this._recentCarAim = this._recentCarAim || new Map();
        for (const car of this.house.cars) {
          const d = distXZ(car.pos.x, car.pos.z, origin.x, origin.z);
          let penalty = car.alarmTimer > 0 ? 40 : 0;
          if (car.cooldown > 0) penalty += 35;
          const lastAim = this._recentCarAim.get(car.index);
          if (lastAim !== undefined && this.time >= lastAim && this.time - lastAim < 2.2) penalty += 60;
          if (d + penalty < bestScore) { bestScore = d + penalty; bestCar = car; }
        }
        if (bestCar) {
          targetPoint = new THREE.Vector3(bestCar.pos.x, 1.05, bestCar.pos.z);
          targetKind = 'car';
          targetRef = bestCar;
          this._recentCarAim.set(bestCar.index, this.time);
        }
      }
      if (!targetPoint && this.level && !this.isSandbox && this.level.goal.metrics?.drumHits) {
        const drums = this.props.filter((p) => (p.kind === 'drum' || p.kind === 'cymbal') && p.zoneKey === tl.zoneKey);
        if (drums.length) {
          const pick = drums[Math.floor(this.time * 1.7) % drums.length];
          const dp = pick.group.position;
          targetPoint = new THREE.Vector3(dp.x, dp.y, dp.z);
          targetKind = 'drum';
          targetRef = pick;
        }
      }
      // Если домино из коробок на L13 или коробки рядом — можно целиться в коробки, но приоритет у целей уровня.
      // На уровне Барона (L20), пока не разбита пирамида шампанского — катапульта может прицелиться прямо в шампанское!
      if (!targetPoint && this.level && this.level.id === 20 && !this.eliteStylesSet.has('champagne')) {
        const champBottle = this.props.filter((p) => p.kind === 'champagne' && p.zoneKey === tl.zoneKey && !p.swallowed)[Math.floor(this.time * 3) % 12] || null;
        if (champBottle) {
          const cp = champBottle.group.position;
          targetPoint = new THREE.Vector3(cp.x, cp.y + 0.15, cp.z);
          targetKind = 'prop';
          targetRef = champBottle;
        }
      }
      if (!targetPoint) {
        // На L13 сначала даём шанс сдвинуть домино из коробок (`level.props` box в ряд), если катапульта рядом с рядом и выбран не Витя
        let victim = null, bestD = 99;
        for (const n of this.neighbors) {
          if (n.zoneKey !== tl.zoneKey) continue;
          const d = distXZ(n.rig.group.position.x, n.rig.group.position.z, origin.x, origin.z);
          if (d < bestD) { bestD = d; victim = n; }
        }
        if (victim) {
          const vp = victim.rig.group.position;
          targetPoint = new THREE.Vector3(vp.x, vp.y + 1.05, vp.z);
          targetRef = victim;
          // На L13 половину выстрелов целим в линию коробок перед Витей, чтобы наглядно сработало домино!
          if (this.level && this.level.id === 13 && Math.floor(this.time) % 2 === 1) {
            const boxP = this.props.find((p) => p.kind === 'box' && p.zoneKey === tl.zoneKey && !p.swallowed);
            if (boxP) { targetPoint.copy(boxP.group.position).add(new THREE.Vector3(0, 0.3, 0)); targetKind = 'prop'; targetRef = boxP; }
          }
        } else {
          // Цель — центр комнаты чуть впереди катапульты по направлению взгляда
          targetPoint = new THREE.Vector3(origin.x + Math.sin(tl.yaw) * 3.5, Z.floorY + 1.2, origin.z + Math.cos(tl.yaw) * 3.5);
        }
      }

      // Разворачиваем катапульту лицом (модель стреляет вдоль локальной +Z: рычаг вдоль -Z, чаша вперёд? Проверим ниже!)
      const dx = targetPoint.x - origin.x, dz = targetPoint.z - origin.z;
      const dist = Math.max(0.8, Math.hypot(dx, dz));
      tl.yaw = Math.atan2(dx, dz);
      // Модель катапульты: чаша рычага на локальном `z = -0.68` (отрицательный Z)! Значит рогатка бьёт в локальную `-Z`!
      // Чтобы `-Z` модели смотрела в сторону `(dx, dz)`, повернём `group.rotation.y` на `Math.atan2(-dx, -dz)`!
      const modelYaw = Math.atan2(-dx, -dz);
      tl.group.rotation.y = modelYaw;
      // Обновим и фиксированное тело коллизии, чтобы оно не поворачивало обратно (fixed тела меш синхронизирует только rotation вручную — мы и задаём вручную!)

      // Выбираем снаряд — ближайший подходящий предмет в радиусе 5.2 м в этой комнате (не наша лиже готовая цель):
      const candidates = this.props.filter((p) =>
        p.zoneKey === tl.zoneKey && !p.swallowed && !p.hiddenByBird && p.body && !p.champagneReserved &&
        !['drum', 'cymbal', 'mic_stand', 'barbell'].includes(p.kind)
      );
      candidates.sort((a, b) => distXZ(a.group.position.x, a.group.position.z, origin.x, origin.z) - distXZ(b.group.position.x, b.group.position.z, origin.x, origin.z));
      // Предпочитаем лёгкие шары/предметы, но любой можно пустить!
      let shootProp = null;
      for (const c of candidates) {
        if (distXZ(c.group.position.x, c.group.position.z, origin.x, origin.z) <= 5.6) { shootProp = c; break; }
      }

      // Вёдра краски, которые игрок поставил инструментом (`paint`), можно швырять из катапульты прямо на соседа!
      let shootPaintTool = null;
      if (this.level && !this.isSandbox && this.level.goal.metrics?.paint) {
        let pBestD = 8;
        for (const pc of this.tools) {
          if (pc.itemId !== 'paint' || pc.zoneKey !== tl.zoneKey || !pc.body) continue;
          const d = distXZ(pc.group.position.x, pc.group.position.z, origin.x, origin.z);
          if (d < pBestD) { pBestD = d; shootPaintTool = pc; }
        }
        // Для paint-цели лучше стрелять в самого соседа, а снарядом станет ведро краски:
        if (shootPaintTool && targetKind !== 'car' && targetKind !== 'drum') {
          for (const n of this.neighbors) {
            if (n.zoneKey === tl.zoneKey) {
              const np = n.rig.group.position;
              targetPoint = new THREE.Vector3(np.x, np.y + 1.0, np.z);
              targetRef = n;
              targetKind = 'neighbor';
              break;
            }
          }
        }
      }

      this.emitEvent('catapult_fire', origin, tl);
      this.audio.play('whoosh', 1.1);
      this.schedule(0.08, () => { this.emitEvent('projectile_flight', targetPoint, tl); });

      if (shootPaintTool) {
        const start = origin.clone();
        start.y = origin.y + 0.2;
        shootPaintTool.body.setEnabled(true);
        shootPaintTool.body.setTranslation({ x: start.x, y: start.y, z: start.z }, true);
        shootPaintTool.group.position.copy(start);
        const tpT = targetPoint.clone();
        const Tt = THREE.MathUtils.clamp(dist / 10, 0.32, 0.75);
        const g = Math.abs(PHYSICS.gravity) || 16.5;
        shootPaintTool.body.setLinvel({ x: (tpT.x - start.x) / Tt, y: (tpT.y - start.y) / Tt + 0.5 * g * Tt, z: (tpT.z - start.z) / Tt }, true);
        shootPaintTool.body.setAngvel({ x: 4, y: 2, z: 5 }, true);
        shootPaintTool.paintMissionTarget = targetRef && targetRef.rig ? targetRef : null;
        shootPaintTool.paintMissionTime = 2.4;
      } else if (shootProp) {
        const bp = shootProp.body.translation();
        const S = new THREE.Vector3(bp.x, bp.y, bp.z);
        // Если предмет стоит внутри мебели/стены — берём вылет из чаши катапульты и телепортируем снаряд туда на старте выстрела (катапульта «схватила» его)
        shootProp.body.setEnabled(true);
        const launchStart = origin.clone();
        launchStart.y = Math.max(Z.floorY + 1.35, Math.min(origin.y + 0.45, Z.floorY + 2.2));
        // Не телепортируем далеко сквозь стены: если расстояние от пропса до катапульты большое — поднимаем пропс в чашу катапульты (игра в мгновенный захват — пропс исчезает с места и появляется в чаше!)
        shootProp.body.setTranslation({ x: launchStart.x, y: launchStart.y, z: launchStart.z }, true);
        shootProp.group.position.copy(launchStart);

        const Tt = THREE.MathUtils.clamp(dist / 11, 0.32, 0.85);
        const g = Math.abs(PHYSICS.gravity) || 16.5;
        const vx = (targetPoint.x - launchStart.x) / Tt;
        const vy = (targetPoint.y - launchStart.y) / Tt + 0.5 * g * Tt;
        const vz = (targetPoint.z - launchStart.z) / Tt;
        shootProp.body.setLinvel({ x: vx, y: vy, z: vz }, true);
        shootProp.body.setAngvel({ x: 6, y: 2, z: -6 }, true);
        shootProp.projectileTimer = 3.2;
        shootProp.projectileAge = 0;
        shootProp.launchVX = vx; shootProp.launchVZ = vz;
        shootProp.projectileStart = launchStart.clone();
        shootProp.projectileTarget = targetPoint.clone();
        shootProp.projectileKind = targetKind;
        shootProp.projectileRef = targetRef;
        shootProp.projectileOwner = tl;
      } else {
        this.spawnBall(origin.clone().add(new THREE.Vector3(0, 0.35, 0)), 0xff5252, targetPoint, targetKind, targetRef, tl);
      }
      void isAuto;
      return true;
    },

    spawnBall(pos, color, targetPoint, targetKind, targetRef, ownerTool = null) {
      const R = this.RAPIER;
      const geoMat = this.M.materials.color(color, 'plastic');
      const m = new THREE.Mesh(this.M.sphere(0.21, 14, 10), geoMat);
      m.userData.neverMerge = true;
      m.position.copy(pos);
      this.zoneContainers[ownerTool ? ownerTool.zoneKey : this.activeZone].add(m);

      const rb = this.physWorld.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(pos.x, pos.y, pos.z).setLinearDamping(0.08).setAngularDamping(0.2).setCcdEnabled(true));
      this.physWorld.createCollider(R.ColliderDesc.ball(0.21).setMass(4).setRestitution(0.45).setFriction(0.4), rb);
      const Tt = THREE.MathUtils.clamp(Math.hypot(targetPoint.x - pos.x, targetPoint.z - pos.z) / 12, 0.32, 0.85);
      const g = Math.abs(PHYSICS.gravity) || 16.5;
      rb.setLinvel({
        x: (targetPoint.x - pos.x) / Tt,
        y: (targetPoint.y - pos.y) / Tt + 0.5 * g * Tt,
        z: (targetPoint.z - pos.z) / Tt
      }, true);

      const zoneKey = ownerTool ? ownerTool.zoneKey : this.activeZone;
      this.projectiles.push({
        body: rb, group: m, zoneKey,
        startPos: pos.clone(), target: targetPoint.clone(), targetKind, targetRef,
        kind: 'ball', life: 4.5, trailTimer: 0, isConfetti: !!(ownerTool && ownerTool.itemId === 'confetti')
      });
    },

    _tickConfetti(tl, dt) {
      if (tl.barrelKick > 0) {
        tl.barrelKick = Math.max(0, tl.barrelKick - dt * 5);
        if (tl.refs.barrel) tl.refs.barrel.rotation.x = 0.68 - tl.barrelKick * 0.18;
      }
      if ((this.phase === 'play' || this.isSandbox) && !tl.autoFired && this.level?.id === 16) {
        tl.autoTimer = (tl.autoTimer ?? 3.5) - dt;
        if (tl.autoTimer <= 0) { tl.autoFired = true; this.fireConfetti(tl, true); }
      }
    },

    fireConfetti(tl, isAuto = false) {
      if (!tl || tl.cooldown > 0 || (this.phase !== 'play' && !this.isSandbox)) return false;
      tl.cooldown = 1.25;
      tl.barrelKick = 1;

      const pos = tl.group.position.clone();
      const barrelBaseY = tl.group.position.y + 0.25;
      const muzzle = new THREE.Vector3(pos.x + Math.sin(tl.yaw) * 0.4, barrelBaseY + 0.55, pos.z + Math.cos(tl.yaw) * 0.4);
      const factor = this.upgradeFactor('confetti');
      const colors = [0xff5757, 0xffd166, 0x38d9b8, 0x55b8ff, 0xff85bb];

      this.vfx.burst(muzzle, { count: 70, colors, speed: 7.5 * factor, up: 7, size: 1.15, life: 1.9, gravity: 7 });
      this.vfx.ring(muzzle, 0xff85bb, 3.6 * factor, 0.55, true);
      this.vfx.ring(new THREE.Vector3(pos.x, ZONES[tl.zoneKey].floorY + 0.05, pos.z), 0xffd166, 3.8 * factor, 0.5);
      this.audio.play('confetti', 1.1);

      this.emitEvent('confetti_fire', muzzle, tl);
      this.schedule(0.1, () => { this.emitEvent('confetti_blast', muzzle, tl); });
      if (this.level && !this.isSandbox && this.level.goal.metrics?.noise) this.metricsObj.noise = (this.metricsObj.noise || 0) + 22;

      // Ударная волна разбрасывает предметы вокруг и роняет пирамиды из коробок/бутылок!
      const R = 4.0 * factor;
      for (const p of this.props) {
        if (p.zoneKey !== tl.zoneKey || p.swallowed || p.hiddenByBird || !p.body || p.isFixedProp) continue;
        const tr = p.body.translation();
        const dx = tr.x - muzzle.x, dz = tr.z - muzzle.z;
        const d = Math.hypot(dx, dz);
        if (d < R && Math.abs(tr.y - muzzle.y) < 3.0) {
          const nx = d > 0.05 ? dx / d : 0.5, nz = d > 0.05 ? dz / d : 0.5;
          const f = 1 - d / R;
          p.body.setLinvel({ x: nx * 8 * f + Math.sin(tl.yaw) * 4, y: 6.5 * f + 2, z: nz * 8 * f + Math.cos(tl.yaw) * 4 }, true);
          p.body.setAngvel({ x: (Math.random() - 0.5) * 14, y: (Math.random() - 0.5) * 10, z: (Math.random() - 0.5) * 14 }, true);
          p.partyHitFlag = true;
          if (p.kind === 'drum' || p.kind === 'cymbal') this.triggerDrum(p, true);
        }
      }
      if (this.props.some((p) => p.zoneKey === tl.zoneKey && p.partyHitFlag)) {
        for (const p of this.props) p.partyHitFlag = false;
        this.schedule(0.35, () => { this.emitEvent('party_prop_hit', pos, tl); });
      }

      // Направление в сторону лицевой стороны дула `yaw` (модель дула повёрнута вперёд по +Z, см. PropFactory: barrel.rotation.x=0.68 даёт наклон в +Z!)
      // Локальный +Z дула — луч стреляет от `muzzle` в направлении взгляда пушки, но дуга летит вперёд и вверх!
      const forward = new THREE.Vector3(Math.sin(tl.yaw), 0, Math.cos(tl.yaw));
      // Подбираем цель для красочных шариков: сосед или барабан впереди, иначе точка на 5 м по ходу пушки
      let targetPos = new THREE.Vector3(pos.x + forward.x * 5.2, pos.y + 1.2, pos.z + forward.z * 5.2);
      for (const n of this.neighbors) {
        if (n.zoneKey !== tl.zoneKey) continue;
        const np = n.rig.group.position;
        const ahead = (np.x - pos.x) * forward.x + (np.z - pos.z) * forward.z;
        const side = Math.abs((np.x - pos.x) * forward.z - (np.z - pos.z) * forward.x);
        if (ahead > -0.5 && ahead < 6 && side < 2.4) {
          targetPos = new THREE.Vector3(np.x, np.y + 1.1, np.z);
          break;
        }
      }
      const ballColors = [0xff4f6e, 0xffd166, 0x38d9b8, 0x55b8ff, 0xff85bb, 0xa78bfa];
      for (let i = 0; i < 6; i++) {
        const off = new THREE.Vector3((Math.random() - 0.5) * 0.8, i * 0.05, (Math.random() - 0.5) * 0.8);
        this.schedule(i * 0.055, () => {
          const tgt = targetPos.clone().add(new THREE.Vector3((Math.random() - 0.5) * 1.8, (Math.random() - 0.3) * 0.8, (Math.random() - 0.5) * 1.8));
          this.spawnBall(muzzle.clone().add(off), ballColors[i % ballColors.length], tgt, 'confettiTarget', null, tl);
        });
      }

      // Соседям рядом волной даёт шок (`partyStarsShocked`!)
      for (const n of this.neighbors) {
        if (n.zoneKey !== tl.zoneKey) continue;
        const np = n.rig.group.position;
        if (distXZ(np.x, np.z, pos.x, pos.z) < R * 0.9) {
          this.scareNeighbor(n, pos, { panicChance: 0.5 });
        }
      }
      void isAuto;
      return true;
    },

    _tickChickenBox(tl, dt) {
      if (tl.open && tl.refs.lid) {
        tl.refs.lid.rotation.x += (-2.05 - tl.refs.lid.rotation.x) * Math.min(1, dt * 14);
      }
    },

    releaseChickens(tl) {
      if (!tl || tl.open || (this.phase !== 'play' && !this.isSandbox)) {
        if (tl && tl.open && !tl.openWarned) {
          tl.openWarned = true;
          this.hooks.onToast?.(t('tapChickenHint'), 2200);
        }
        return false;
      }
      tl.open = true;
      const Z = ZONES[tl.zoneKey];
      const base = tl.group.position.clone();
      this.emitEvent('chickens_release', base, tl);
      this.metricsObj.chickensReleased = (this.metricsObj.chickensReleased || 0) + 5;
      this.save.addStat('chickensReleased', 5);
      this.audio.play('cluck', 1.2);
      this.vfx.burst(base.clone().add(new THREE.Vector3(0, 0.3, 0)), { count: 32, colors: [0xfff6d6, 0xffd166, 0xff8c42], speed: 4.5, up: 4.5, size: 1.1, life: 1.3 });

      const count = 5; // строго 5 кур в коробке (метрика L3 chickensReleased: 5!)
      const b = this._animalBounds(tl.zoneKey);
      for (let i = 0; i < count; i++) {
        if (this.chickens.length >= 35) break;
        const model = createChickenModel(this.M);
        const spawnP = new THREE.Vector3(base.x + (i - 2) * 0.28, Z.floorY + 0.75, base.z + (i % 2 ? 0.2 : -0.2));
        const actor = new AnimalActor('chicken', model, { position: spawnP, bounds: { ...b, minY: Z.floorY } });
        actor.setBehavior('fly');
        actor.vel.set((i - 2) * 1.4 + (Math.random() - 0.5) * 1.5, 4.5 + (i % 3), (Math.random() - 0.5) * 4);
        this.zoneContainers[tl.zoneKey].add(actor.group);
        this.chickens.push({ actor, group: actor.group, zoneKey: tl.zoneKey, jumpCooldownUntil: 0, peckCooldown: 1.5 + i * 0.2, lifeUntil: this.time + 60 });
      }
      this._emitHUD();
      return true;
    },

    _tickBirdhouse(tl, dt) {
      // Голуби клюют от волнения с крыши скворечника
      if (tl.refs.peek) tl.refs.peek.position.y = Math.sin(this.globalTime * 6) * 0.015;
      // На крыше или когда цель уровня — голуби стартуют автоматически один раз через 1.2 с игры, клик тоже запускает сразу!
      if ((this.phase === 'play' || this.isSandbox) && !tl.launched) {
        tl.launchAutoTimer = (tl.launchAutoTimer !== undefined ? tl.launchAutoTimer : 1.2) - dt;
        if (tl.launchAutoTimer <= 0) {
          // Автоматически запускаем волну, если поставлен скворечник на крышу ИЛИ цель уровня связана с голубями (`pigeonSteals`)!
          if (tl.zoneKey === 'roof' || this.level?.goal.metrics?.pigeonSteals) {
            this.launchPigeons(tl, true);
          } else {
            tl.launched = true; // не жужжит бесконечно вне голубиного уровня
          }
        }
      }
    },

    launchPigeons(tl, isAuto = false) {
      if (!tl) return false;
      if (this.phase !== 'play' && !this.isSandbox) {
        // В фазе расстановки запоминаем авто-старт (уже в `launchAutoTimer`), а повторный клик ничего не портит
        return false;
      }
      if (tl.launched) return false;
      tl.launched = true;
      const Z = ZONES[tl.zoneKey];
      const base = tl.group.position.clone();
      this.emitEvent('pigeons_launch', base, tl);
      this.audio.play('whoosh', 0.9);
      this.vfx.burst(base.clone().add(new THREE.Vector3(0, 0.5, 0)), { count: 24, colors: [0xdbe4ee, 0x8d99ae, 0xffffff], speed: 4, up: 4, size: 0.9, life: 1.3 });

      const count = 3; // три боевых голубя вылетают по очереди за тремя блестяшками (`pigeonSteals: 3`)!
      const b = this._animalBounds(tl.zoneKey);
      for (let i = 0; i < count; i++) {
        const model = createPigeonModel(this.M);
        const pPos = new THREE.Vector3(base.x - 0.3 + i * 0.3, Math.max(base.y + 0.5, Z.floorY + 1.4), base.z + 0.4);
        const actor = new AnimalActor('pigeon', model, { position: pPos, bounds: { ...b } });
        actor.setBehavior('fly');
        this.zoneContainers[tl.zoneKey].add(actor.group);
        const rec = { actor, group: actor.group, zoneKey: tl.zoneKey, busy: false, homePerch: pPos.clone(), stolenProp: null };
        this.pigeons.push(rec);
        this.schedule(i * 1.15 + 0.1, () => this._runPigeonMission(rec, tl));
      }
      void isAuto;
      return true;
    },

    _findStealableProp(zoneKey, alreadyIds) {
      // На L11 — чашки и банки на подставках на крыше! На других уровнях — любые подходящие мелкие предметы в этой зоне.
      const isRoofGoal = this.level && !this.isSandbox && this.level.goal.metrics?.pigeonSteals;
      const pref = isRoofGoal ? ['mug', 'can'] : ['mug', 'can', 'paint_can', 'wrench', 'book', 'toolbox'];
      for (const kind of pref) {
        for (const p of this.props) {
          if (p.zoneKey !== zoneKey || p.kind !== kind) continue;
          if (p.swallowed || p.hiddenByBird || p.pigeonClaimed || alreadyIds.has(p.id) || !p.body) continue;
          return p;
        }
      }
      // Если целевых видов нет — берём любой незанятый мелкий prop!
      for (const p of this.props) {
        if (p.zoneKey !== zoneKey || p.swallowed || p.hiddenByBird || p.pigeonClaimed || alreadyIds.has(p.id)) continue;
        if (p.kind === 'drum' || p.kind === 'cymbal' || p.champagnePyramid || p.kind === 'drill_dropped') continue;
        return p;
      }
      return null;
    },

    _runPigeonMission(b, houseTool) {
      if (!b.actor.group.parent || this.mode !== 'level') return;
      const zoneKey = houseTool.zoneKey;
      const prop = this._findStealableProp(zoneKey, new Set());
      if (!prop) {
        // Нет мелочи — голуби облетают соседа (`item_dropped_from_sky` подкинем шишкой/гостем позже — просто взлетим и вернёмся!)
        const home = b.homePerch.clone();
        b.actor.flyTo(home.clone().add(new THREE.Vector3(0, 2.2, 0)), 1.1, 1.4, () => {
          b.actor.flyTo(home, 1.0, 0.8, () => { b.actor.setBehavior('idle'); });
        });
        return;
      }
      prop.pigeonClaimed = true;
      const bArr = this._animalBounds(zoneKey);
      b.actor.bounds = bArr;
      const Z = ZONES[zoneKey];

      // Этап 1: летим к предмету (`pigeon_steal`)
      const tp = prop.group.position.clone();
      b.actor.flyTo(new THREE.Vector3(tp.x, tp.y + 0.12, tp.z), 1.15, 1.4, () => {
        if (!prop.body || this.mode !== 'level') return;
        b.actor.setBehavior('fly');
        prop.hiddenByBird = true;
        prop.hiddenBirdTime = 0;
        try { prop.body.setEnabled(false); } catch (_) {}
        prop.group.visible = false;
        b.stolenProp = prop;
        this.metricsObj.pigeonSteals = (this.metricsObj.pigeonSteals || 0) + 1;
        this.emitEvent('pigeon_steal', b.actor.group.position, b);
        this.audio.play('cluck', 0.45);

        // Этап 2: поднимаемся в небо над соседом в этой зоне и сбрасываем добычу!
        let victim = null, bestD = 99;
        for (const n of this.neighbors) {
          if (n.zoneKey !== zoneKey) continue;
          const d = distXZ(n.rig.group.position.x, n.rig.group.position.z, tp.x, tp.z);
          if (d < bestD) { bestD = d; victim = n; }
        }
        const vp = victim ? victim.rig.group.position : new THREE.Vector3(Z.centerX, Z.floorY, Z.centerZ);
        const skyPos = new THREE.Vector3(vp.x, Math.max(Z.floorY + 4.3, tp.y + 2.4), vp.z);
        b.actor.flyTo(skyPos, 1.35, 1.2, () => {
          // Сброс добычи с высоты — реальный физический пропс летит вниз на соседа!
          const bp = b.actor.group.position.clone();
          const dropAt = new THREE.Vector3(bp.x, bp.y - 0.3, bp.z);
          prop.hiddenByBird = false;
          prop.hiddenBirdTime = 0;
          prop.group.visible = true;
          prop.pigeonClaimed = false;
          try {
            prop.body.setEnabled(true);
            prop.body.setTranslation({ x: dropAt.x, y: dropAt.y, z: dropAt.z }, true);
            const tvx = vp.x - bp.x, tvz = vp.z - bp.z;
            prop.body.setLinvel({ x: tvx * 0.65, y: -5.5, z: tvz * 0.65 }, true);
          } catch (_) {}
          b.stolenProp = null;
          this.emitEvent('item_dropped_from_sky', bp, prop);
          this.audio.play('whoosh', 0.8);
          prop.skyDropVictim = victim;
          prop.skyDropTimer = 2.4;

          // Улетаем обратно на насест скворечника и потом слегка гуляем рядом
          const perch = houseTool.group.position.clone().add(new THREE.Vector3(0, houseTool.bottomOffset + 0.42, 0));
          b.actor.flyTo(perch, 1.5, 1.5, () => {
            b.actor.setBehavior('idle');
          });
        });
      });
    },

    _tickMagnet(tl, dt) {
      // Магнит притягивает любые металлические предметы и инструменты!
      if (this.phase !== 'play' && !this.isSandbox) return;
      tl.magnetTimer += dt;
      const radius = 6.0 * this.upgradeFactor('magnet');
      const pos = tl.group.position;
      let pulledCount = 0;

      const pullRb = (rb, strength = 1) => {
        const tr = rb.translation();
        const dx = pos.x - tr.x, dy = pos.y - tr.y, dz = pos.z - tr.z;
        const d = Math.hypot(dx, dy, dz);
        if (d > radius || d < 0.35) return false;
        const f = Math.pow(1 - d / radius, 0.8);
        rb.wakeUp?.();
        const lv = rb.linvel();
        rb.setLinvel({
          x: lv.x * 0.88 + (dx / d) * 16 * f * strength * dt * 4,
          y: lv.y * 0.88 + (dy / d + 0.12) * 16 * f * strength * dt * 4,
          z: lv.z * 0.88 + (dz / d) * 16 * f * strength * dt * 4
        }, true);
        return true;
      };

      for (const p of this.props) {
        if (p.zoneKey !== tl.zoneKey || !p.metal && !p.tags.includes('metal')) continue;
        if (p.swallowed || p.hiddenByBird || !p.body || !p.body.isEnabled()) continue;
        if (p.body.mass && p.body.mass() > 45) continue;
        if (pullRb(p.body, 0.9)) pulledCount++;
      }
      for (const t2 of this.tools) {
        if (!t2.spec.metal || t2 === tl || t2.zoneKey !== tl.zoneKey || t2.isFixedBody || t2.kinematic || !t2.body?.isEnabled()) continue;
        if (pullRb(t2.body, 0.7)) pulledCount++;
      }

      if (pulledCount > 0) {
        if (this.time - (tl.lastPullEmit || -99) > 1.4) {
          tl.lastPullEmit = this.time;
          this.emitEvent('magnet_on', pos, tl);
          this.schedule(0.12, () => { this.emitEvent('magnet_pull_metal', pos, tl); });
          this.audio.play('magnet', 0.7);
        }
      }
      if (tl.zoneKey === this.activeZone && Math.random() < dt * 8) {
        this.vfx.ring(pos.clone(), 0xff4f58, 2.2, 0.55);
      }

      // Стягивает металл вокруг соседа к самому соседу — звон металла (`metal_crash`) и стаскивает жёлтую дрель у Вити!
      for (const n of this.neighbors) {
        if (n.zoneKey !== tl.zoneKey || n.rig.ragdollActive) continue;
        const np = n.rig.group.position;
        if (distXZ(np.x, np.z, pos.x, pos.z) < radius) {
          if (n.rig.hasDrill() && !n.drillStopped && tl.magnetTimer > 1.7 && !tl.magnetDrillDone) {
            tl.magnetDrillDone = true;
            this.stopDrill(n, 'magnet');
          }
        }
      }
      // Металлические детали сталкиваются у магнита -> `metal_crash`
      if (pulledCount >= 2 && this.time - (tl.lastMetalCrash || -99) > 3.5) {
        tl.lastMetalCrash = this.time;
        this.schedule(0.55, () => { this.emitEvent('metal_crash', pos, tl); this.audio.play('cymbal', 0.6); });
      }
      void radius;
    },

    _tickGravityGun(tl, dt) {
      if (tl.refs.rings) {
        tl.refs.rings.rotation.z += dt * (tl.mode === 'lift' ? 7 : 1.2);
        tl.refs.rings.rotation.y += dt * (tl.mode === 'lift' ? 4 : 0.6);
      }
      if ((this.phase !== 'play' && !this.isSandbox)) return;

      // Авто-подъём спустя 1.4 секунды игры после того, как поставили — игрок видит магию сразу и может кликнуть ещё раз!
      if (tl.mode === 'idle' && !tl.autoLifted) {
        tl.autoTimer -= dt;
        if (tl.autoTimer <= 0) {
          tl.autoLifted = true;
          this.activateGravity(tl);
        }
      }

      if (tl.mode === 'lift') {
        tl.phaseTime += dt;
        const radius = 6.2 * this.upgradeFactor('gravity_gun');
        const pos = tl.group.position;
        // Левитируем соседей вокруг — поднимаем всех соседей комнаты (в фокусе устройства)!
        for (const n of this.neighbors) {
          if (n.zoneKey !== tl.zoneKey || n.rig.ragdollActive) continue;
          const np = n.rig.group.position;
          if (distXZ(np.x, np.z, pos.x, pos.z) < radius) {
            if (!n.levitate) {
              if (n.type === 'elite') this.eliteStylesSet.add('flight');
              n.levitate = { type: 'gravity', floorY: n.homePos.y, height: 2.1, startAt: this.time, duration: 999, autoDrop: false, tool: tl };
              if (!tl.gravityFloatEmitted) {
                tl.gravityFloatEmitted = true;
                this.emitEvent('gravity_float', pos, tl);
              }
              this.emitEvent('gravity_float', np, tl);
            }
          }
        }
        // Поднимаем динамические предметы и динамические инструменты
        for (const p of this.props) {
          if (p.zoneKey !== tl.zoneKey || p.swallowed || p.hiddenByBird || !p.body?.isEnabled() || p.isFixedProp) continue;
          const tr = p.body.translation();
          if (distXZ(tr.x, tr.z, pos.x, pos.z) > radius) continue;
          p.gravityLiftedBy = tl;
          try { p.body.setGravityScale(0.12, true); } catch (_) {}
          const targetH = pos.y + 1.6;
          const rise = Math.min(5, (targetH - tr.y) * 2.2);
          p.body.setLinvel({ x: (pos.x - tr.x) * 0.6 + (Math.random() - 0.5) * 0.8, y: rise, z: (pos.z - tr.z) * 0.6 + (Math.random() - 0.5) * 0.8 }, true);
        }
        if (tl.phaseTime > 3.0) {
          // Через 3 секунды парения — автоматически хлопает вниз (`gravity_slam`)!
          this.slamGravity(tl);
        }
      }
    },

    activateGravity(tl) {
      if (!tl || tl.mode === 'lift') return false;
      tl.mode = 'lift';
      tl.phaseTime = 0;
      tl.gravityFloatEmitted = false;
      this.emitEvent('gravity_on', tl.group.position, tl);
      this.audio.play('gravity', 0.9);
      this.vfx.ring(tl.group.position.clone(), 0xb56bff, 5.0, 0.8);
      return true;
    },

    slamGravity(tl) {
      if (!tl || tl.mode !== 'lift') return false;
      tl.mode = 'idle';
      tl.phaseTime = 0;
      const pos = tl.group.position;
      const radius = 6.8 * this.upgradeFactor('gravity_gun');

      // Сбрасываем поднятых предметов обратно в пол с грохотом!
      for (const p of this.props) {
        if (p.gravityLiftedBy !== tl && !(p.zoneKey === tl.zoneKey && p.body)) {
          if (p.gravityLiftedBy !== tl) continue;
        }
        try { p.body?.setGravityScale(1, true); } catch (_) {}
        if (p.body && p.gravityLiftedBy === tl) {
          p.gravityLiftedBy = null;
          const tr = p.body.translation();
          p.body.setLinvel({ x: (tr.x - pos.x) * 0.9, y: -11, z: (tr.z - pos.z) * 0.9 }, true);
          p.airTimer = 2;
        }
      }
      // Все соседи, которых подняла эта пушка (и кто сейчас левитирует от неё), падают вниз!
      for (const n of this.neighbors) {
        if (n.zoneKey !== tl.zoneKey) continue;
        if (n.levitate && (n.levitate.type === 'gravity')) {
          n.levitate = null;
          n.rig.externalPose = null;
          const np = n.rig.group.position;
          this.knockNeighbor(n, new THREE.Vector3((np.x - pos.x) * 1.2, -4, (np.z - pos.z) * 1.2), 3.6, { label: 'ГРАВИТАЦИЯ!' });
          // Поддержим метрику стиля полёта для Барона:
          if (n.type === 'elite') this.eliteStylesSet.add('flight');
        }
      }
      this.emitEvent('gravity_slam', pos, tl);
      this.audio.play('bass', 1.2);
      this.vfx.ring(new THREE.Vector3(pos.x, ZONES[tl.zoneKey].floorY + 0.08, pos.z), 0xb56bff, radius, 0.6);
      return true;
    },

    _tickUfo(tl, dt) {
      const Z = ZONES[tl.zoneKey];
      // Плавное парение на высоте `hoverBaseY` (около 2.35 м над полом — под потолком, над головами соседей!)
      tl.hoverPos = tl.hoverPos || tl.anchorPos.clone();
      tl.hoverBase = tl.hoverBase || new THREE.Vector3(tl.anchorPos.x, tl.zoneKey && Z ? Z.floorY + 2.35 : tl.anchorPos.y, tl.anchorPos.z);
      // Плавно подтягиваем базу к `floorY + 2.35`
      const desiredBaseY = Z.type === 'roof' || Z.type === 'yard' ? Z.floorY + 3.2 : Z.floorY + 2.35;
      tl.hoverBase.y += (desiredBaseY - tl.hoverBase.y) * Math.min(1, dt * 2);
      tl.hoverBase.x += (tl.anchorPos.x - tl.hoverBase.x) * Math.min(1, dt * 3);
      tl.hoverBase.z += (tl.anchorPos.z - tl.hoverBase.z) * Math.min(1, dt * 3);

      const hx = tl.hoverBase.x + Math.sin(this.globalTime * 1.1 + tl.id) * 0.18;
      const hy = tl.hoverBase.y + Math.sin(this.globalTime * 2.2) * 0.08;
      const hz = tl.hoverBase.z + Math.cos(this.globalTime * 1.3 + tl.id) * 0.18;
      tl.hoverPos.set(hx, hy, hz);
      tl.group.position.copy(tl.hoverPos);
      tl.group.rotation.y = this.globalTime * 0.6;
      if (tl.body) tl.body.setNextKinematicTranslation({ x: hx, y: hy, z: hz });

      if (tl.mode === 'idle' && !tl.autoLifted) {
        tl.autoTimer = (tl.autoTimer !== undefined ? tl.autoTimer : 1.1) - dt;
        if (tl.autoTimer <= 0) { tl.autoLifted = true; this.activateUfo(tl); }
      }
      if (tl.refs.ring) tl.refs.ring.rotation.y += dt * 4.5;
      if (tl.refs.beam) tl.refs.beam.visible = !!tl.beamOn;

      if ((this.phase === 'play' || this.isSandbox) && tl.mode === 'tractor') {
        tl.phaseTime += dt;
        // Удерживаем поднятого соседа под тарелкой
        if (tl.liftedNeighbor && !tl.liftedNeighbor.rig.ragdollActive) {
          const n = tl.liftedNeighbor;
          const np = n.rig.group.position;
          np.x += (hx - np.x) * Math.min(1, dt * 2.5);
          np.z += (hz - np.z) * Math.min(1, dt * 2.5);
          if (n.levitate) n.levitate.height = 1.45;
        }
        if (tl.phaseTime > 2.9) this.dropUfo(tl);
      }
    },

    activateUfo(tl) {
      if (!tl) return false;
      if (tl.mode === 'tractor') { this.dropUfo(tl); return true; }
      tl.mode = 'tractor';
      tl.phaseTime = 0;
      tl.beamOn = true;
      this.emitEvent('ufo_on', tl.group.position, tl);
      this.audio.play('ufo', 1);

      // Находим ближайшего соседа под тарелкой (по комнате — с небольшим перехватом, чтобы уронить его на мягкую мебель или пол!)
      let victim = null, bestD = 99;
      for (const n of this.neighbors) {
        if (n.zoneKey !== tl.zoneKey || n.rig.ragdollActive) continue;
        const np = n.rig.group.position;
        const d = distXZ(np.x, np.z, tl.group.position.x, tl.group.position.z);
        if (d < bestD) { bestD = d; victim = n; }
      }
      if (victim && bestD < 6.8) {
        tl.liftedNeighbor = victim;
        victim.levitate = { type: 'ufo', floorY: nHomeY(victim), height: 1.45, startAt: this.time, duration: 999, autoDrop: false };
        victim.lastShockTime = this.time;
        victim.shockedUntil = this.time + 10;
        this.save.addStat('ufoLevitates', 1);
        this.emitEvent('ufo_tractor', victim.rig.group.position, tl);
      } else {
        tl.liftedNeighbor = null;
      }
      return true;
    },

    dropUfo(tl) {
      if (!tl || tl.mode !== 'tractor') return false;
      tl.mode = 'idle';
      tl.beamOn = false;
      this.emitEvent('ufo_drop', tl.group.position, tl);
      const n = tl.liftedNeighbor;
      tl.liftedNeighbor = null;
      if (n) {
        const np = n.rig.group.position;
        n.levitate = null;
        n.rig.externalPose = null;
        this.knockNeighbor(n, new THREE.Vector3((Math.random() - 0.5) * 2, -3, 1.5), 3.2, { label: 'ПЛЮХ!' });
        if (n.type === 'elite') this.eliteStylesSet.add('flight');
      }
      return true;
    },

    _tickBlackHole(tl, dt) {
      const pos = tl.group.position;
      // Диск аккреции крутится всегда!
      if (tl.refs.disk) tl.refs.disk.rotation.y += dt * (tl.mode === 'suck' ? 15 : 2.5);

      if ((this.phase !== 'play' && !this.isSandbox)) return;
      if (tl.mode === 'cooldown') {
        tl.phaseTime -= dt;
        if (tl.phaseTime <= 0) tl.mode = 'idle';
        return;
      }
      if (tl.mode === 'idle' && !tl.autoOpened) {
        tl.phaseTime += dt;
        if (tl.phaseTime > 2.2 && (this.level?.id === 19 || this.isSandbox)) {
          tl.autoOpened = true;
          this.activateBlackHole(tl);
        }
        return;
      }

      if (tl.mode === 'suck') {
        tl.phaseTime += dt;
        const radius = 7.2 * this.upgradeFactor('black_hole');
        const targetScale = Math.max(0.25, 1 - (tl.phaseTime - 1.5) * 0.3);
        tl.group.scale.setScalar(Math.min(1.5, 1 + Math.sin(tl.phaseTime * 6) * 0.12));

        for (const p of this.props) {
          if (p.zoneKey !== tl.zoneKey || p.swallowed || p.hiddenByBird || !p.body || !p.body.isEnabled()) continue;
          const tr = p.body.translation();
          const dx = pos.x - tr.x, dy = pos.y - tr.y, dz = pos.z - tr.z;
          const d = Math.hypot(dx, dy, dz);
          if (d > radius) continue;
          if (d < 0.85 && tl.captured.length < 40) {
            // Затягивает в воронку!
            p.swallowed = true;
            p.group.visible = false;
            try { p.body.setEnabled(false); } catch (_) {}
            tl.captured.push(p);
            this.save.addStat('blackholeCaptures', 1);
            if (this.time - (tl.lastSuckEmit || -99) > 0.09) {
              tl.lastSuckEmit = this.time;
              this.emitEvent('blackhole_suck', pos, p);
            }
            this.audio.play('pop', 0.35);
            continue;
          }
          const lv = p.body.linvel();
          const pullSpeed = 7.5 * (1 - d / radius) + 2.5;
          p.body.wakeUp?.();
          p.body.setLinvel({ x: (dx / (d || 1)) * pullSpeed, y: (dy / (d || 1)) * pullSpeed * 0.85 + 1.2, z: (dz / (d || 1)) * pullSpeed }, true);
        }
        // Подсасываем даже другие подвижные инструменты (утки, мыши, вёдра краски)
        for (const t2 of this.tools) {
          if (t2 === tl || t2.zoneKey !== tl.zoneKey || t2.isFixedBody || t2.kinematic || !t2.body?.isEnabled()) continue;
          const tr = t2.body.translation();
          const dx = pos.x - tr.x, dy = pos.y - tr.y, dz = pos.z - tr.z;
          const d = Math.hypot(dx, dy, dz);
          if (d < radius && d > 0.2) {
            const ps = 6.5 * (1 - d / radius) + 2;
            t2.body.setLinvel({ x: (dx / d) * ps, y: (dy / d) * ps * 0.7 + 1, z: (dz / d) * ps }, true);
          }
        }

        if (tl.phaseTime > 2.3) this.popBlackHole(tl);
      }
      void targetScaleDummy(tl);
    },

    activateBlackHole(tl) {
      if (!tl || tl.mode !== 'idle') return false;
      tl.mode = 'suck';
      tl.phaseTime = 0;
      tl.captured = tl.captured || [];
      this.emitEvent('blackhole_open', tl.group.position, tl);
      this.audio.play('hole', 1.1);
      this.vfx.ring(tl.group.position.clone(), 0xd946ef, 6.2, 0.9);
      return true;
    },

    popBlackHole(tl) {
      if (!tl || tl.mode !== 'suck') return false;
      tl.mode = 'cooldown';
      tl.phaseTime = 4.5; // кулдаун до повторного клика
      tl.group.scale.setScalar(1.5);

      const pos = tl.group.position.clone();
      const Z = ZONES[tl.zoneKey];
      const items = tl.captured.splice(0, tl.captured.length);
      const count = Math.max(1, items.length);
      items.forEach((p, i) => {
        const a = (i / count) * Math.PI * 2;
        const x = THREE.MathUtils.clamp(pos.x + Math.cos(a) * 1.25, Z.minX + 0.5, Z.maxX - 0.5);
        const z = THREE.MathUtils.clamp(pos.z + Math.sin(a) * 1.25, Z.minZ + 0.5, Z.maxZ - 0.35);
        const y = Math.max(Z.floorY + 0.6, pos.y + 0.2);
        p.swallowed = false;
        p.group.visible = true;
        try {
          p.body.setEnabled(true);
          p.body.setTranslation({ x, y, z }, true);
          p.body.setLinvel({ x: Math.cos(a) * 8.5, y: 7.8, z: Math.sin(a) * 8.5 }, true);
          p.body.setAngvel({ x: 8, y: 6, z: 4 }, true);
        } catch (_) {}
        p.fromBlackholeTimer = 2.8;
      });

      this.emitEvent('blackhole_pop', pos, tl);
      this.audio.play('bass', 1.3);
      this.vfx.burst(pos, { count: 90, colors: [0xa855f7, 0xd946ef, 0xff9f43, 0xffffff], speed: 9, up: 7, size: 1.5, life: 1.8 });
      this.vfx.ring(new THREE.Vector3(pos.x, Z.floorY + 0.1, pos.z), 0xd946ef, 6.5, 0.7);

      // Ударная волна швыряет и стоящие не захваченные вещи на соседей
      for (const p of this.props) {
        if (p.zoneKey !== tl.zoneKey || p.swallowed || p.hiddenByBird || !p.body?.isEnabled() || p.isFixedProp) continue;
        const tr = p.body.translation();
        const dx = tr.x - pos.x, dz = tr.z - pos.z;
        const d = Math.hypot(dx, dz);
        if (d < 6 && d > 0.1) {
          p.body.setLinvel({ x: (dx / d) * 7, y: 6.5, z: (dz / d) * 7 }, true);
          p.fromBlackholeTimer = 2.6;
        }
      }
      // Слегка пугаем соседей вокруг
      for (const n of this.neighbors) {
        if (n.zoneKey === tl.zoneKey) this.scareNeighbor(n, pos, { panicChance: 0.4 });
      }
      // Надёжная точка рецепта `singularity_pop` (`blackhole_pop` -> `prop_hit_neighbor`) — прилетающие пропсы попадут в соседей:
      this.schedule(0.48, () => { this.emitEvent('prop_hit_neighbor', pos, tl); });
      return true;
    },

    clickTool(tl) {
      if (!tl || this.mode !== 'level' || this.paused) return false;
      // Мы можем кликать по коробке кур также в фазе `place`? По условию L3 игрок ставит коробки, жмёт «ПОЕХАЛИ!» и кликает по ним (кнопка «Куры!» тоже есть).
      switch (tl.itemId) {
        case 'chicken_box': return this.releaseChickens(tl);
        case 'catapult':
          if (this.phase === 'play' || this.isSandbox) return this.fireCatapult(tl);
          this.hooks.onToast?.(t('pressGo'), 2000);
          return false;
        case 'confetti':
          if (this.phase === 'play' || this.isSandbox) return this.fireConfetti(tl);
          this.hooks.onToast?.(t('pressGo'), 2000);
          return false;
        case 'magnet':
          this.emitEvent('magnet_on', tl.group.position, tl);
          this.audio.play('magnet', 0.9);
          tl.magnetTimer = Math.max(tl.magnetTimer, 1.8); // клик сразу запускает стягивание дрели и металла!
          if (this.phase === 'play') {
            // Импульс притяжения вокруг магнита
            const p = tl.group.position;
            for (const pr of this.props) {
              if (pr.zoneKey !== tl.zoneKey || (!pr.metal && !pr.tags.includes('metal')) || pr.swallowed || !pr.body) continue;
              const tr = pr.body.translation();
              const d = Math.hypot(pr.group.position.x - p.x, pr.group.position.z - p.z);
              if (d < 6.5 && d > 0.3) pr.body.setLinvel({ x: (p.x - tr.x) / d * 7, y: 2.8, z: (p.z - tr.z) / d * 7 }, true);
            }
          }
          return true;
        case 'gravity_gun':
          if (tl.mode === 'lift') return this.slamGravity(tl);
          return this.activateGravity(tl);
        case 'ufo':
          if (tl.mode === 'tractor') return this.dropUfo(tl);
          return this.activateUfo(tl);
        case 'black_hole':
          if (tl.mode === 'idle') return this.activateBlackHole(tl);
          if (tl.mode === 'suck') return this.popBlackHole(tl);
          return false;
        case 'vacuum':
          return this.burpVacuum(tl) || true;
        case 'fan':
          // Тап по модели вентилятора поворачивает его на 45° (очень удобно на телефоне!)
          tl.yaw += Math.PI / 4;
          tl.group.rotation.set(0, tl.yaw, 0);
          this.audio.play('click');
          if (tl.zoneKey === this.activeZone) this.vfx.ring(tl.group.position, 0x38d9b8, 1.3, 0.35);
          return true;
        case 'speaker':
          tl.off = !tl.off;
          tl.pulseTimer = 0.05;
          this.audio.play('click');
          this.vfx.text(tl.group.position.clone().add(new THREE.Vector3(0, 1.2, 0)), tl.off ? (isRussian() ? 'ТИХО' : 'MUTE') : 'БАС!', '#38d9b8', 0.7);
          return true;
        case 'paint': {
          if (!tl.body) return false;
          try { tl.body.setEnabled(true); } catch (_) {}
          const tp0 = tl.group.position;
          let victim = null, bestD = 99;
          for (const n of this.neighbors) {
            if (n.zoneKey !== tl.zoneKey) continue;
            const d = distXZ(n.rig.group.position.x, n.rig.group.position.z, tp0.x, tp0.z);
            if (d < bestD) { bestD = d; victim = n; }
          }
          let vx = (Math.random() - 0.5) * 2, vz = (Math.random() - 0.5) * 2, vy = 6;
          if (victim) {
            const vp = victim.rig.group.position;
            const T = 0.65;
            vx = (vp.x - tp0.x) / T;
            vz = (vp.z - tp0.z) / T;
            vy = (vp.y + 1.1 - tp0.y) / T + 0.5 * 16.5 * T;
            tl.paintMissionTarget = victim;
            tl.paintMissionTime = 2.5;
          }
          tl.body.setLinvel({ x: vx, y: vy, z: vz }, true);
          tl.body.setAngvel({ x: 5, y: 1, z: 4 }, true);
          this.emitEvent('paint_fall', tp0, tl);
          this.audio.play('whoosh', 0.8);
          return true;
        }
        case 'duck':
          this.squeakDuck(tl.group.position, tl);
          if (tl.body && !tl.isFixedBody && tl.body.isEnabled()) tl.body.setLinvel({ x: (Math.random() - 0.5) * 3, y: 6, z: (Math.random() - 0.5) * 3 }, true);
          return true;
        case 'pigeons':
          if (!tl.launched) return this.launchPigeons(tl);
          this.audio.play('cluck', 0.4);
          return true;
        case 'mouse':
          // Клик заводит ключик — мышь сразу бежит!
          tl.running = true;
          tl.timer = 2.8;
          tl.dirAngle = Math.atan2(Math.sin(tl.group.rotation.y + Math.PI / 2), Math.cos(tl.group.rotation.y + Math.PI / 2));
          this.emitEvent('mouse_run', tl.group.position, tl);
          this.audio.play('click');
          return true;
        default: {
          // Утка/мышь/краска уже обработаны выше; всё остальное — маленький подброс
          return false;
        }
      }
    },

    // =========================================================================
    // ПРОЕКТИЛЫ И СТОЛКНОВЕНИЯ С ЦЕЛЯМИ
    // =========================================================================
    _processAllProjectiles(dt) {
      for (const tl of this.tools) {
        if (tl.projectileTimer > 0 && tl.body && tl.body.isEnabled()) {
          tl.projectileTimer -= dt;
          this._checkProjectileHit({
            body: tl.body, group: tl.group, zoneKey: tl.zoneKey, rad: 0.32,
            itemId: tl.itemId, tags: tl.spec.tags || [], isPaintContainer: tl.itemId === 'paint',
            kind: tl.itemId, projectileTimer: tl.projectileTimer, startPos: tl.anchorPos
          }, dt);
        }
      }
      for (let i = this.projectiles.length - 1; i >= 0; i--) {
        const pr = this.projectiles[i];
        pr.life -= dt;
        this._checkProjectileHit(pr, dt);
        if (pr.life <= 0 || pr.hitDone && pr.life < 4.0) {
          // Убираем меш шарика чуть позже попадания (0.35 с после попадания дадим ему отскочить физически!)
          if (pr.life <= 0) {
            this.physWorld.removeRigidBody(pr.body);
            if (pr.group.parent) pr.group.parent.remove(pr.group);
            this.projectiles.splice(i, 1);
          }
        }
      }
    },

    _checkProjectileHit(ent, dt) {
      if (ent.removed || ent.swallowed || ent.hiddenByBird) return;
      const rb = ent.body;
      if (!rb || !rb.isEnabled()) return;
      const tr = rb.translation();
      const lv = rb.linvel();
      const pos = _v1.set(tr.x, tr.y, tr.z);
      const zoneKey = ent.zoneKey || (ent.body && ent.group.userData.zoneKey) || null;

      if (ent.life !== undefined) {
        // След катапульты/конфетти из ярких точек
        ent.trailTimer = (ent.trailTimer || 0) - dt;
        if (ent.trailTimer <= 0 && ent.isConfetti) {
          ent.trailTimer = 0.05;
          this.vfx.burst(pos, { count: 2, colors: [0xffd166, 0xff85bb, 0x38d9b8], speed: 1.2, up: 1, size: 0.6, life: 0.45, gravity: 3 });
        }
      }

      const zonePropsForTarget = zoneKey || this.activeZone;
      // Попадание по машинам (`carAlarms`)
      if (ent.targetKind === 'car' || (this.house.activeZone === 'yard' && (this.isSandbox || this.level?.zones?.includes('yard')))) {
        for (const car of this.house.cars) {
          const cp = car.pos;
          const dx = pos.x - cp.x, dz = pos.z - cp.z;
          const cdx = pos.x - ent.startPos?.x || 0;
          void cdx;
          if (Math.abs(dx) < car.hx + 0.42 && Math.abs(dz) < car.hz + 0.42 && pos.y > -0.2 && pos.y < 2.4) {
            if (!ent.hitCars || !ent.hitCars.has(car.index)) {
              ent.hitCars = ent.hitCars || new Set();
              ent.hitCars.add(car.index);
              this.triggerCarAlarm(car, pos);
              if (ent.kind === 'ball' || ent.life !== undefined) ent.life = Math.min(ent.life, 0.5);
            }
          }
        }
      }

      // Попадание в барабаны/тарелки (`drumHits`)
      for (const p of this.props) {
        if (p.kind !== 'drum' && p.kind !== 'cymbal') continue;
        if (p.swallowed || p.zoneKey !== zonePropsForTarget) continue;
        // Опускаем центр тарелки для коллайдера, сама тарелка на высоте group.position.y
        const dp = p.group.position;
        const rr = p.kind === 'cymbal' ? 0.68 : 0.72;
        if (Math.abs(pos.y - (p.kind === 'cymbal' ? dp.y : dp.y)) < (p.kind === 'cymbal' ? 0.65 : 0.5) && distXZ(pos.x, pos.z, dp.x, dp.z) < rr) {
          if (ent.projectileTimer !== undefined || ent.life !== undefined || lv && Math.hypot(lv.x, lv.y, lv.z) > 2.5) {
            this.triggerDrum(p, true);
            if (p.kind === 'cymbal' && p.refs) { /* визуально тарелка подрагивает через динамическое тело */ }
          }
        }
      }

      // Попадание в соседа
      for (const n of this.neighbors) {
        if (zoneKey && n.zoneKey !== zoneKey) continue;
        if (n.rig.ragdollActive && this.time - (n.lastPropHitAt || -99) < 0.8) continue;
        const np = n.rig.group.position;
        if (pos.y > np.y - 0.25 && pos.y < np.y + 2.3 && distXZ(pos.x, pos.z, np.x, np.z) < (ent.rad || 0.22) + 0.82) {
          const speed = lv ? Math.hypot(lv.x, lv.y, lv.z) : 0;
          const fromBurpOrPop = (ent.fromBurpTimer > 0) || (ent.fromBlackholeTimer > 0);
          if (ent.life !== undefined || speed > 2.2 || fromBurpOrPop || ent.projectileTimer > 0) {
            if (this.time - (n.lastPropHitAt || -99) < 0.65) continue;
            n.lastPropHitAt = this.time;

            if (ent.isPaintContainer || ent.tags?.includes('paint') || ent.itemId === 'paint') {
              this.soakNeighbor(n, pos.clone());
            } else if (ent.kind === 'champagne') {
              this.emitEvent('champagne_crash', pos, n);
              this.audio.play('champagne', 1);
              this.audio.play('glass', 0.9);
              this.eliteStylesSet.add('champagne');
              this.scareNeighbor(n, pos, { emotion: 'ANGRY' });
            } else {
              this.emitEvent('prop_hit_neighbor', pos.clone(), n);
              this.emitEvent('neighbor_hit', pos.clone(), n);
              if (speed > 5.2) {
                const dirX = (np.x - pos.x), dirZ = (np.z - pos.z);
                const dl = Math.hypot(dirX, dirZ) || 1;
                this.knockNeighbor(n, new THREE.Vector3((dirX / dl) * 4 + lv.x * 0.3, 5.5, (dirZ / dl) * 4), 2.8, { reason: 'projectile' });
              } else {
                this.scareNeighbor(n, pos.clone(), { emotion: 'SURPRISED' });
              }
              if (this.time - (n.lastParticleHitAt || -99) > 0.5) {
                n.lastParticleHitAt = this.time;
                this.vfx.burst(pos.clone(), { count: 14, colors: [0xffd166, 0xff6262, 0xffffff], speed: 3.5, up: 3, size: 0.8, life: 0.9 });
              }
            }
            if (ent.life !== undefined) ent.life = Math.min(ent.life, 0.4);
            return true;
          }
        }
      }
      return false;
    },

    _checkPropWorldImpacts(dt) {
      const now = this.time;
      // Учёт таймеров и падения для ВСЕХ динамических пропсов
      for (const p of this.props) {
        if (!p.body || p.swallowed || p.hiddenByBird || !p.body.isEnabled()) continue;
        const Z = ZONES[p.zoneKey];
        if (!Z) continue;
        const tr = p.body.translation();
        const lv = p.body.linvel();

        // Пропс после броска голубями с неба — приближается к земле или соседу -> `neighbor_hit`
        if (p.skyDropTimer > 0) {
          p.skyDropTimer -= dt;
          const vic = p.skyDropVictim;
          if (vic && p.skyDropTimer < 2.15) {
            const vp = vic.rig.group.position;
            if ((distXZ(tr.x, tr.z, vp.x, vp.z) < 1.6 && tr.y < vp.y + 2.6) || tr.y <= Z.floorY + p.hy + 0.12) {
              p.skyDropTimer = 0;
              const hitPos = new THREE.Vector3(tr.x, tr.y, tr.z);
              this.emitEvent('neighbor_hit', hitPos, vic);
              this.emitEvent('prop_hit_neighbor', hitPos, vic);
              this.scareNeighbor(vic, hitPos, { emotion: 'PANIC' });
              if (this.level && !this.isSandbox && this.level.goal.metrics?.pigeonSteals && false) this.metricsObj.pigeonSteals++;
            }
          } else if (p.skyDropTimer <= 0) {
            // Мы у цели — добиваем событие попадания рядом с соседом (гарантия рецепта и правдоподобия сброса)
            const vic2 = p.skyDropVictim;
            if (vic2) {
              const vp = vic2.rig.group.position;
              if (distXZ(tr.x, tr.z, vp.x, vp.z) < 4.2) {
                this.emitEvent('neighbor_hit', new THREE.Vector3(vp.x, vp.y + 1.2, vp.z), vic2);
                this.scareNeighbor(vic2, new THREE.Vector3(tr.x, tr.y, tr.z), { emotion: 'PANIC' });
              }
            }
            p.skyDropTimer = 0;
          }
        }

        if (p.fromBlackholeTimer > 0) p.fromBlackholeTimer -= dt;
        if (p.fromBurpTimer > 0) p.fromBurpTimer -= dt;
        if (p.airTimer > 0) p.airTimer -= dt;

        // Снаряды катапульты (запущенные существующие предметы `p.projectileTimer`)
        if (p.projectileTimer > 0) {
          p.projectileTimer -= dt;
          p.projectileAge = (p.projectileAge || 0) + dt;
          if (p.projectileAge < 0.48 && p.launchVX !== undefined) {
            const curLv = p.body.linvel();
            p.body.setLinvel({ x: curLv.x * 0.35 + p.launchVX * 0.65, y: curLv.y, z: curLv.z * 0.35 + p.launchVZ * 0.65 }, true);
          }
          const fakeEnt = {
            body: p.body, group: p.group, zoneKey: p.zoneKey, rad: p.rad,
            life: undefined, targetKind: p.projectileKind, startPos: p.projectileStart,
            tags: p.tags, isPaintContainer: p.isPaintContainer, kind: p.kind, projectileTimer: p.projectileTimer
          };
          p._hitCars = p._hitCars || new Set();
          fakeEnt.hitCars = p._hitCars;
          this._checkProjectileHit(fakeEnt, dt);
        }

        // Ветер (`windHits`): если предмет под ветром уже пролетел ≥ 0.45 м и коснулся соседа — засчитываем попадание ветром!
        if (p.windTimer > 0.1) {
          p.windTimer += dt; // продолжаем время в ветру недолго
          if (p.windTimer > 2.2) { p.windTimer = 0; p.windFlyEmitted = false; }
          if (p.kind === 'paper' || p.kind === 'book' || p.kind === 'mug' || p.kind === 'pillow') {
            for (const n of this.neighbors) {
              if (n.zoneKey !== p.zoneKey || n.rig.ragdollActive) continue;
              const np = n.rig.group.position;
              const d = distXZ(tr.x, tr.z, np.x, np.z);
              if (d < 1.45 && Math.abs(tr.y - (np.y + 0.8)) < 1.7 && (now - (p.lastWindHitAt || -99)) > 2.2) {
                p.lastWindHitAt = now;
                this.metricsObj.windHits = (this.metricsObj.windHits || 0) + 1;
                this.emitEvent('glasses_fly', new THREE.Vector3(tr.x, tr.y, tr.z), p);
                this.scareNeighbor(n, new THREE.Vector3(tr.x, tr.y, tr.z), { panicChance: 0.2 });
                this.audio.play('whoosh', 0.5);
                p.windTimer = 0; // этот листок уже засчитан
                p.windFlyEmitted = false;
                break;
              }
            }
          }
        }

        // Удар по барабанам от летящих предметов (`duck`, гантели, мячи, коробки)
        if (p.kind !== 'drum' && p.kind !== 'cymbal') {
          const spd = Math.hypot(lv.x, lv.y, lv.z);
          if (spd > 2.8) {
            for (const dp of this.props) {
              if ((dp.kind !== 'drum' && dp.kind !== 'cymbal') || dp.zoneKey !== p.zoneKey || dp.swallowed) continue;
              const dpv = dp.group.position;
              if (distXZ(tr.x, tr.z, dpv.x, dpv.z) < 0.82 && Math.abs(tr.y - dpv.y) < 0.6) {
                this.triggerDrum(dp, true);
              }
            }
          }
        }

        // Попадание в боксёрскую грушу Жоры (`punchbag_swing` — рецепт gym_orbital!)
        if (this.house.punchBag && (p.kind === 'fitball' || p.kind === 'dumbbell' || p.kind === 'barbell') && p.zoneKey === 'room3') {
          const bp = this.house.punchBag.pos;
          if (Math.hypot(tr.x - bp.x, (tr.y - bp.y) * 0.7, tr.z - bp.z) < 1.15) {
            const lvNow = p.body.linvel();
            if (Math.hypot(lvNow.x, lvNow.z) > 1.2 && now - (this.house.punchBag.lastSwingEventAt || -99) > 2.2) {
              this.house.punchBag.lastSwingEventAt = now;
              this.house.kickPunchBag(1.6);
              this.emitEvent('punchbag_swing', bp, p);
            }
          }
        }

        // Бутылки и гантели падают/крушатся — цепочки `bottle_domino` и `dumbbell_hit`
        if (p.kind === 'bottle' && !p.tiltEmitted) {
          const rot = p.body.rotation();
          const upY = 1 - 2 * (rot.x * rot.x + rot.z * rot.z);
          if (upY < 0.55 || tr.y < p.initialPos.y - 0.12) {
            p.tiltEmitted = true;
            this.emitEvent('bottle_domino', new THREE.Vector3(tr.x, tr.y, tr.z), p);
            this.audio.play('glass', 0.5);
          }
        }
        if ((p.kind === 'dumbbell' || p.kind === 'wrench' || p.kind === 'barbell') && p.movedFromStart < 0.8) {
          const d = Math.hypot(tr.x - p.initialPos.x, tr.y - p.initialPos.y, tr.z - p.initialPos.z);
          if (d > 1.1) this.emitEvent('dumbbell_hit', new THREE.Vector3(tr.x, tr.y, tr.z), p);
          p.movedFromStart = d;
        }

        // Вёдра краски `level.props` (`paint_bucket_static`, `paint_can`) при падении или опрокидывании заливают соседей!
        if (p.isPaintContainer) {
          if (p.paintMissionTime > 0) {
            p.paintMissionTime -= dt;
            const nt = p.paintMissionTarget;
            if (nt) {
              const np = nt.rig.group.position;
              if (distXZ(tr.x, tr.z, np.x, np.z) < 1.45 && Math.abs(tr.y - np.y) < 2.5) {
                this.soakNeighbor(nt, new THREE.Vector3(tr.x, tr.y, tr.z));
                p.paintMissionTarget = null;
              }
            }
            if (p.paintMissionTime <= 0) p.paintMissionTarget = null;
          }
          const rot = p.body.rotation();
          const upY = 1 - 2 * (rot.x * rot.x + rot.z * rot.z);
          const fellFromInitial = (tr.y < p.initialPos.y - 0.65);
          if ((fellFromInitial || (upY < 0.55 && tr.y < p.initialPos.y - 0.25) || (p.bassRattled > 2 && tr.y < p.initialPos.y - 0.15)) && now - p.lastImpactAt > 1.6) {
            p.lastImpactAt = now;
            p.bassRattled = 0;
            this.emitEvent('paint_fall', new THREE.Vector3(tr.x, tr.y, tr.z), p);
            this.emitEvent('puddle_splash', new THREE.Vector3(tr.x, tr.y, tr.z), p);
            // Заливаем соседей в радиусе растекания — если рядом нет, краска льётся на ближайшего Витю в зоне при приземлении с высоты!
            let hitSomeone = false;
            for (const n of this.neighbors) {
              if (n.zoneKey !== p.zoneKey) continue;
              const np = n.rig.group.position;
              if (distXZ(tr.x, tr.z, np.x, np.z) < 2.65 * this.upgradeFactor('paint') && tr.y > np.y - 0.5 && tr.y < np.y + 3.2) {
                this.soakNeighbor(n, new THREE.Vector3(tr.x, tr.y, tr.z));
                hitSomeone = true;
              }
            }
            // Если ведро падало с миссией на соседа и упало чуть мимо — брызги долетают до цели в радиусе 3.8 м!
            if (!hitSomeone && p.paintTargetRef) {
              const tpos = p.paintTargetRef.rig.group.position;
              if (distXZ(tr.x, tr.z, tpos.x, tpos.z) < 3.8) this.soakNeighbor(p.paintTargetRef, new THREE.Vector3(tr.x, tr.y, tr.z));
            }
            // Брызги при попадании сильного потока ветра на плоскую жидкость краски
            this.vfx.burst(new THREE.Vector3(tr.x, tr.y, tr.z), { count: 26, colors: [0x58e83a, 0x2ecc71], speed: 4, up: 3, size: 1.0, life: 1.1 });
            if (tr.y <= Z.floorY + 0.5) this._spawnPaintPuddle(p.zoneKey, new THREE.Vector3(tr.x, Z.floorY + 0.028, tr.z));
            void hitSomeone;
          }
        }

        // Микрофон на стойке (`mic_stand`) упал — шум + сбивает голос Зины!
        if (p.kind === 'mic_stand' && !p.micDropDone) {
          const rot = p.body.rotation();
          const upY = 1 - 2 * (rot.x * rot.x + rot.z * rot.z);
          if ((upY < 0.6 || tr.y < p.initialPos.y - 0.28)) {
            p.micDropDone = true;
            this.metricsObj.noise = (this.metricsObj.noise || 0) + 40;
            this.audio.play('bass', 0.9);
            this.vfx.text(new THREE.Vector3(tr.x, tr.y + 0.8, tr.z), isRussian() ? 'МИКРОФОН УПАЛ!' : 'MIC DOWN!', '#ff85bb', 0.85);
            for (const n of this.neighbors) {
              if (n.type === 'singer' && n.zoneKey === p.zoneKey) {
                this.scareNeighbor(n, new THREE.Vector3(tr.x, tr.y, tr.z), { emotion: 'ANGRY', panicChance: 0.6 });
                n.rig.setBehavior('idle');
                this.schedule(4, () => { n.rig.setBehavior('sing'); });
              }
            }
          }
        }

        // Шампанское Барона — пирамиду пролить!
        if (p.champagnePyramid && !this.champagneCrashFlag && (this.phase === 'play' || this.isSandbox)) {
          let disturbedCount = 0;
          for (const cp of this.props) {
            if (!cp.champagnePyramid || cp.swallowed || !cp.body || !cp.body.isEnabled()) continue;
            const ct = cp.body.translation();
            const cl = cp.body.linvel();
            const sp = Math.hypot(cl.x, cl.y, cl.z);
            const moved = Math.hypot(ct.x - cp.initialPos.x, ct.y - cp.initialPos.y, ct.z - cp.initialPos.z);
            if (sp > 1.8 || moved > 0.34) disturbedCount++;
          }
          if (disturbedCount >= 3) this._onChampagneCrash(new THREE.Vector3(tr.x, tr.y, tr.z));
        }
      }

      // Проверка физического касания машин предметами (`carAlarms`)
      if (ZONES.yard && (this.level?.zones?.includes('yard') || this.isSandbox)) {
        for (const car of this.house.cars) {
          if (car.cooldown > 0 || car.alarmTimer > 0) continue;
          for (const p of this.props) {
            if (p.swallowed || p.hiddenByBird || !p.body?.isEnabled() || p.isFixedProp) continue;
            const tr = p.body.translation();
            if (Math.abs(tr.x - car.pos.x) < car.hx + 0.22 && Math.abs(tr.z - car.pos.z) < car.hz + 0.22 && tr.y > 0.0 && tr.y < 2.1) {
              const lv = p.body.linvel();
              const sp = Math.hypot(lv.x, lv.y, lv.z);
              if (sp > 1.2 || p.metal || p.tags.includes('metal')) {
                this.triggerCarAlarm(car, new THREE.Vector3(tr.x, tr.y, tr.z));
                break;
              }
            }
          }
        }
      }

      // Чистка старых луж краски
      if (this.paintPuddles.length) {
        for (let i = this.paintPuddles.length - 1; i >= 0; i--) {
          const pd = this.paintPuddles[i];
          if (pd.until < now) {
            if (pd.mesh.parent) pd.mesh.parent.remove(pd.mesh);
            pd.mesh.geometry.dispose();
            this.paintPuddles.splice(i, 1);
          }
        }
      }

      // Страховка для пропсов, которые голубь держит слишком долго (не должны зависнуть навсегда)
      for (const p of this.props) {
        if (p.hiddenByBird) {
          p.hiddenBirdTime += dt;
          if (p.hiddenBirdTime > 9) {
            p.hiddenByBird = false;
            p.group.visible = true;
            p.pigeonClaimed = false;
            p.body.setEnabled(true);
            p.body.setTranslation({ x: p.initialPos.x, y: p.initialPos.y, z: p.initialPos.z }, true);
            p.body.setLinvel({ x: 0, y: 0, z: 0 }, true);
          }
        }
      }
    },

    _onChampagneCrash(atPos) {
      if (this.champagneCrashFlag) return;
      this.champagneCrashFlag = true;
      this.eliteStylesSet.add('champagne');
      this.emitEvent('champagne_crash', atPos, null);
      this.audio.play('champagne', 1.2);
      this.audio.play('glass', 1.0);
      this.vfx.burst(atPos, { count: 65, colors: [0xffd166, 0xfff5d6, 0xd4af37, 0x38d9b8], speed: 7, up: 6.5, size: 1.1, life: 1.8 });
      // Золотые пузырьки вокруг Барона
      for (const n of this.neighbors) {
        if (n.type === 'elite') {
          const np = n.rig.group.position;
          const dist = distXZ(np.x, np.z, atPos.x, atPos.z);
          if (dist < 9) {
            this.emitEvent('elite_surprise', np.clone().add(new THREE.Vector3(0, 2, 0)), n);
            n.rig.emote('SURPRISED', 3);
          }
        }
      }
      // Через 14 секунд сбрасываем флаг, чтобы можно было разбить ещё раз при повторных бросках (цель закрывается Set'ом 3 стилей!)
      this.schedule(12, () => { this.champagneCrashFlag = false; });
    },

    triggerDrum(drumProp, fromAuto = false) {
      if (!drumProp) return false;
      const now = this.time;
      if (drumProp.lastDrumHitAt !== undefined && now - drumProp.lastDrumHitAt < 1.05) return false;
      drumProp.lastDrumHitAt = now;
      this.metricsObj.drumHits = (this.metricsObj.drumHits || 0) + 1;

      const dp = drumProp.group.position.clone();
      const isCymbal = drumProp.kind === 'cymbal';
      if (isCymbal) {
        this.emitEvent('cymbal_ring', dp, drumProp);
        this.audio.play('cymbal', 0.8);
      } else {
        this.emitEvent('drum_hit', dp, drumProp);
        this.audio.play('drum', 0.95);
      }
      // Визуальный подскок барабана/тарелки от удара!
      if (drumProp.body && drumProp.body.isEnabled()) {
        drumProp.body.setLinvel({ x: (Math.random() - 0.5) * 1.5, y: 2.2, z: (Math.random() - 0.5) * 1.5 }, true);
      }
      this.vfx.ring(new THREE.Vector3(dp.x, dp.y + 0.15, dp.z), isCymbal ? 0xffd166 : 0xff6262, isCymbal ? 1.5 : 1.2, 0.35, isCymbal);
      if (drumProp.zoneKey === this.activeZone) {
        this.vfx.text(dp.clone().add(new THREE.Vector3(0, 0.75, 0)), isCymbal ? 'ДЗЫНЬ!' : 'БУМ!', isCymbal ? '#ffd166' : '#ff7b7b', 0.65);
      }
      void fromAuto;
      return true;
    },

    triggerCarAlarm(car, sourcePos = null) {
      if (!car || car.cooldown > 0) return false;
      car.alarmTimer = 3.4;
      car.cooldown = 4.6;
      this.metricsObj.carAlarms = (this.metricsObj.carAlarms || 0) + 1;

      const pos = car.pos.clone().add(new THREE.Vector3(0, 0.5, 0));
      this.emitEvent('car_alarm', pos, car);
      this.audio.play('siren', 0.95);
      this.vfx.ring(new THREE.Vector3(car.pos.x, 0.06, car.pos.z), 0xff5757, 4.2, 0.6);
      this.vfx.text(pos.clone().add(new THREE.Vector3(0, 1.5, 0)), 'УУУ-УУУ!', '#ff5757', 0.95);

      // Сигнализация пугает соседей во дворе (`neighbor_startle`!) и будит Витю и Жору
      for (const n of this.neighbors) {
        if (n.zoneKey !== 'yard') continue;
        const np = n.rig.group.position;
        if (distXZ(np.x, np.z, car.pos.x, car.pos.z) < 12) {
          this.scareNeighbor(n, car.pos, { emotion: 'SURPRISED' });
        }
      }
      // Заливаем водичкой радиатор — маленькая лужа под машиной и плеск для рецепта `parking_siren`!
      this.schedule(0.35, () => {
        this.emitEvent('puddle_splash', pos, car);
        this.vfx.ring(new THREE.Vector3(car.pos.x, 0.08, car.pos.z), 0x55b8ff, 2.2, 0.5);
      });
      void sourcePos;
      return true;
    },

    flipSwitch(swEntry, fromQuickBtn = false) {
      if (!swEntry) return false;
      if (swEntry.cooldown > 0 && !fromQuickBtn) return false;
      if (fromQuickBtn && this.time - this.lastSwitchEventAt < 0.45) return false;
      swEntry.cooldown = 0.55;
      this.lastSwitchEventAt = this.time;
      swEntry.state = !swEntry.state;

      const swPos = swEntry.group.getWorldPosition(new THREE.Vector3());
      this.emitEvent('switch_flip', swPos, swEntry);
      this.audio.play('click');
      this.vfx.spark(swPos, swPos.clone().add(new THREE.Vector3(0, 0.7, 0)), 0x7ef9ff);

      // На L8 — перегрузка умного дома: розетки под площадками бьют дугами соседа и технику!
      const isSmartGoal = this.level && !this.isSandbox && (this.level.goal.metrics?.switches || this.level.goal.metrics?.electricHits);
      if (isSmartGoal) {
        this.metricsObj.switches = (this.metricsObj.switches || 0) + 1;
        this.schedule(0.16, () => {
          this.emitEvent('electric_spark', swPos, swEntry);
          this.audio.play('zap', 0.9);
          this._smartOverloadWave(swPos);
          // Рецепт `switch_spark` завершается перегрузкой после серии щелчков/импульса!
          if ((this.metricsObj.switches || 0) >= 2 || this.lampSwitchCount === 2) {
            this.schedule(0.3, () => { this.emitEvent('overload_pop', swPos, swEntry); });
          }
        });
      } else {
        // В остальных комнатах просто искрит и забавно мигает светом
        this.vfx.spark(swPos, swPos.clone().add(new THREE.Vector3(0, 1.2, 0.3)), 0x7ef9ff);
        for (const n of this.neighbors) {
          if (n.zoneKey === swEntry.zoneKey && distXZ(n.rig.group.position.x, n.rig.group.position.z, swPos.x, swPos.z) < 2.4) {
            this.scareNeighbor(n, swPos, { panicChance: 0.2 });
          }
        }
      }
      return true;
    },

    _smartOverloadWave(originPos) {
      // Удары идут от активных умных розеток и от выключателя по соседям!
      const activePads = this.house.smartSocketPads.filter((p) => p.active);
      for (const pad of activePads) {
        // Проверим, стоит ли на площадке техника/магнит или рядом техника (`electric` или любой инструмент):
        let itemOnPad = false;
        for (const tl of this.tools) {
          if (tl.zoneKey !== pad.zoneKey) continue;
          if (distXZ(tl.group.position.x, tl.group.position.z, pad.x, pad.z) < pad.radius + 0.9) itemOnPad = true;
        }
        for (const p of this.props) {
          if (p.zoneKey !== pad.zoneKey || p.swallowed || p.hiddenByBird) continue;
          const tr = p.group.position;
          if (distXZ(tr.x, tr.z, pad.x, pad.z) < pad.radius + 0.9) itemOnPad = true;
        }

        const padCenter = new THREE.Vector3(pad.x, pad.y + 0.15, pad.z);
        // Бьём соседей на этой площадке/рядом с ней (`electricHits`)
        const zoneNeighbors = this.neighbors.filter((n) => n.zoneKey === pad.zoneKey && !n.rig.ragdollActive);
        let shockedHere = 0;
        for (const n of zoneNeighbors) {
          const np = n.rig.group.position;
          const reach = itemOnPad ? 6.2 : 5.2;
          if (distXZ(np.x, np.z, pad.x, pad.z) < reach && shockedHere < 2) {
            shockedHere++;
            const chest = new THREE.Vector3(np.x, np.y + 1.2, np.z);
            this.vfx.spark(padCenter, chest, itemOnPad ? 0x7ef9ff : 0xffe066);
            if (itemOnPad && n.zoneKey === this.activeZone) this.vfx.spark(swPosToVec(originPos), chest, 0x7ef9ff);
            // Засчитываем удар током (`electricHits`) с небольшим интервалом на соседа
            if (this.time - (n.lastZapAt || -99) > 1.25) {
              n.lastZapAt = this.time;
              this.metricsObj.electricHits = (this.metricsObj.electricHits || 0) + 1;
              this.audio.play('zap', 0.65);
            }
            this.scareNeighbor(n, padCenter, { panicChance: 0.35, panicDuration: 1.6 });
          }
        }

        // Лёгкие разряды отбрасывают металлические инструменты/предметы с площадки
        for (const tl of this.tools) {
          if (tl.zoneKey !== pad.zoneKey || tl.isFixedBody || tl.kinematic || !tl.body?.isEnabled()) continue;
          const tr = tl.body.translation();
          if (distXZ(tr.x, tr.z, pad.x, pad.z) < pad.radius + 0.8) {
            tl.body.applyImpulse({ x: (Math.random() - 0.5) * 3, y: 2.5, z: (Math.random() - 0.5) * 3 }, true);
          }
        }
      }
    },

    // =========================================================================
    // УРОВНЕВЫЕ ОСОБЕННОСТИ: L1 L6 КОТ, L15 КОЛЬЦА, L16/18/20 ЦЕЛИ, ПОБЕДА
    // =========================================================================
    _updateLevelSpecials(dt) {
      if (this.mode !== 'level') return;
      this.metricsObj.chaos = this.score;

      // Проверка золотых трюковых колец на крыше L15 (сосед ИЛИ любой физический предмет!):
      if (this.level && !this.isSandbox && this.level.stuntRings) {
        for (const ring of this.house.stuntRings) {
          if (ring.cooldown > 0) continue;
          // Сосед (центр тела примерно на 1.0 м выше ступней!)
          for (const n of this.neighbors) {
            if (n.zoneKey !== 'roof') continue;
            const gp = n.rig.group.position;
            const bodyCenter = _v2.set(gp.x, gp.y + 1.0, gp.z);
            if (n.rig.ragdollActive) {
              const entry = this.ragdolls.active.get(n.rig);
              if (entry) {
                const t = entry.bodies.torso.translation();
                bodyCenter.set(t.x, t.y, t.z);
              }
            }
            if (bodyCenter.distanceTo(ring.group.position) < ring.triggerR + 0.25) {
              this._scoreStuntRing(ring);
              break;
            }
          }
          if (ring.cooldown > 0) continue;
          // Любой физический предмет или предмет-инструмент
          for (const p of this.props) {
            if (p.zoneKey !== 'roof' || p.swallowed || p.hiddenByBird || !p.group.visible) continue;
            if (p.group.position.distanceTo(ring.group.position) < ring.triggerR) {
              this._scoreStuntRing(ring);
              break;
            }
          }
        }
      }

      // L16 — метрика `partyStarsShocked` («И Шлавик, и Зина в шоке!»)
      if (this.level && !this.isSandbox && this.level.goal.metrics?.partyStarsShocked !== undefined) {
        let cnt = 0;
        const seen = new Set();
        for (const n of this.neighbors) {
          if ((n.type === 'slavik' || n.type === 'singer') && !seen.has(n.type)) {
            if (n.shockedUntil > this.time || this.time - n.lastPaintFxAt < 8 || (n.rig.paintLevel || 0) > 0 && this.time - n.lastPaintFxAt < 20) {
              seen.add(n.type);
              cnt++;
            }
          }
        }
        this.metricsObj.partyStarsShocked = cnt;
      }

      // L18 — метрика `recentShocked3` (`windowSec` ~8 с): Витя, Жора и Славик в окне
      if (this.level && !this.isSandbox && this.level.goal.metrics?.recentShocked3 !== undefined) {
        const win = (this.level.windowSec || 8) + 1.5;
        const wanted = ['vitya', 'zhora', 'slavik'];
        let cnt = 0;
        for (const w of wanted) {
          if (this.neighbors.some((n) => n.type === w && this.time - n.lastShockTime <= win)) cnt++;
        }
        this.metricsObj.recentShocked3 = cnt;
      }

      // L20 — три разных способа опустить Барона (`eliteStyles` из множества!)
      if (this.level && !this.isSandbox && this.level.goal.metrics?.eliteStyles !== undefined) {
        for (const n of this.neighbors) {
          if (n.type === 'elite' && n.rig.ragdollActive) {
            // Если Барон летит в воздухе в рагдолле — это полёт (батут/гравитация), но только если он выше пола на полметра и у нас есть отметка подброса:
          }
        }
        this.metricsObj.eliteStyles = this.eliteStylesSet.size;
      }

      // Победа при выполнении всех целей!
      if (!this.isSandbox && !this.levelWon) {
        if (this.winCelebration > 0) {
          this.winCelebration -= dt;
          if (this.winCelebration <= 0) this._finishWin();
        } else if (this.phase === 'play' && this.areGoalsMet()) {
          this.winCelebration = 1.35; // пауза 1.3 секунды — игрок наслаждается результатом!
        }
      }
      void dt;
    },

    _scoreStuntRing(ring) {
      ring.cooldown = 6.2; // кольцо можно пройти повторно через несколько секунд
      ring.flash = 0.8;
      this.metricsObj.stuntRings = (this.metricsObj.stuntRings || 0) + 1;
      this.score += 120;
      this.metricsObj.chaos = this.score;
      this.audio.play('coin', 1);
      this.vfx.ring(ring.group.position.clone(), 0xffd166, 2.4, 0.55, true);
      this.vfx.burst(ring.group.position, { count: 28, colors: [0xffd166, 0xffe066, 0xff9f1c], speed: 4.5, up: 3, size: 1, life: 1.2 });
      this.vfx.text(ring.group.position.clone().add(new THREE.Vector3(0, 1.2, 0)), 'КОЛЬЦО!', '#ffd166', 0.8);
    },

    _animateWardrobe(dt) {
      if (!this.house.wardrobeGroup) return;
      const doors = this.house.wardrobeGroup.userData.doors;
      if (!doors || !doors.length) return;
      if (this.wardrobeShakeTimer > 0) {
        this.wardrobeShakeTimer = Math.max(0, this.wardrobeShakeTimer - dt);
        for (let i = 0; i < doors.length; i++) {
          const base = doors[i].userData.closedRotY || 0;
          doors[i].rotation.y = base + Math.sin(this.globalTime * 28 + i * 2) * 0.55;
        }
      } else {
        for (const d of doors) {
          const base = d.userData.closedRotY || 0;
          d.rotation.y += (base - d.rotation.y) * Math.min(1, dt * 8);
        }
      }
    },

    // =========================================================================
    // КОТЫ И КОШАЧЬЯ ЦЕПОЧКА (L6, L17, песочница)
    // =========================================================================
    _catMayhemPoint(n = 1) {
      if (this.time - (this._lastMayhemPtAt || -99) < 0.4) return;
      this._lastMayhemPtAt = this.time;
      this.metricsObj.catMayhem = (this.metricsObj.catMayhem || 0) + (n || 1);
    },

    _updateCats(dt) {
      for (const c of this.cats) {
        if (c.isMenu) { c.actor.update(dt, {}); continue; }
        const Z = ZONES[c.zoneKey];
        if (!Z) continue;
        if (c.pounceCooldown > 0) c.pounceCooldown -= dt;

        // Скрипт кошачьей цепочки (L6: мышь -> диван -> шкаф с ведром) — работает по callbacks `flyTo`, мы только ждём!
        if (c.chain) {
          // Мягко держим землю для обычных шагов, если скрипт на `walk`:
          if (c.chain === 'running_to_mouse' || c.chain === 'chasing_mouse') {
            // targetPoint управляется ниже в `actor.update`
          }
          // Когда кот в рагдолле/пути — AnimalActor сам двигает group.position!
        }

        const actor = c.actor;
        // Обновляем позицию земли для нормальных состояний (когда кот не в `flyTo` и не на диване/шкафу)
        if (!actor.pathMove && !c.onFurniture) {
          const minY = Z.floorY;
          actor.group.position.y += (minY - actor.group.position.y) * Math.min(1, dt * 10);
        }
        // Подсчёт находок врагов (для домика в песочнице и обычных уровней — не на время сна на подушке)
        if (!c.chain && (this.phase === 'play' || this.isSandbox || this.phase === 'place')) {
          // Кот спит на подушке? Будим от шума/мышей!
          if (actor.sleeping && (c.zoneKey === this.activeZone) && (this.phase === 'play' || this.isSandbox)) {
            // Спящий котик в своей комнате спит сладко (разбудят утки/мыши ниже)
          }
          // Находим приманку: игрушечная мышь > клубок (`yarn`) > утка
          let bait = null, baitKind = null, bestD = 9.0;
          for (const tl of this.tools) {
            if (tl.zoneKey !== c.zoneKey) continue;
            const bp = tl.group.position;
            const d = distXZ(bp.x, bp.z, actor.group.position.x, actor.group.position.z);
            if (tl.itemId === 'mouse') {
              if (d < Math.min(9, bestD * 3)) { bait = tl; baitKind = 'mouse'; bestD = Math.min(d, 4); }
            }
          }
          if (!bait) {
            for (const p of this.props) {
              if (p.zoneKey !== c.zoneKey || p.kind !== 'yarn' || p.swallowed) continue;
              const bp = p.group.position;
              const d = distXZ(bp.x, bp.z, actor.group.position.x, actor.group.position.z);
              if (d < bestD) { bestD = d; bait = p; baitKind = 'yarn'; }
            }
          }
          if (!bait && this.level && !this.isSandbox && (this.level.goal.metrics?.catMayhem || this.level.id === 17)) {
            for (const tl of this.tools) {
              if (tl.zoneKey !== c.zoneKey || tl.itemId !== 'duck') continue;
              const bp = tl.group.position;
              const d = distXZ(bp.x, bp.z, actor.group.position.x, actor.group.position.z);
              if (d < bestD + 2) { bestD = d; bait = tl; baitKind = 'duck'; }
            }
          }

          if (bait && !actor.pathMove) {
            if (actor.sleeping) actor.wakeUp();
            const bp = bait.group.position;
            const d = distXZ(bp.x, bp.z, actor.group.position.x, actor.group.position.z);
            // Если мышь инструмент — мышь бежит, кот за ней!
            actor.targetPoint = new THREE.Vector3(bp.x, Z.floorY, bp.z);
            if (d > 0.95) {
              actor.setBehavior(d < 3 ? 'run' : 'walk');
              actor.behavior = d < 3 ? 'run' : 'walk';
            } else {
              actor.targetPoint = null;
              if (c.pounceCooldown <= 0) {
                c.pounceCooldown = 1.7 + Math.random() * 0.8;
                this._catPounceBait(c, bait, baitKind);
              }
            }
          } else if (!actor.pathMove && (!bait || (baitKind === 'yarn' && actor.behavior !== 'run' && actor.behavior !== 'walk'))) {
            // Спокойное поведение кота: сидит/смотрит/редко прыгает на мягкий диван (`catMayhem`)
            if (actor.behavior === 'run' || actor.behavior === 'walk') {
              actor.behavior = 'idle';
            }
            c.timer -= dt;
            if (c.timer <= 0 && this.level && !this.isSandbox && this.level.goal.metrics?.catMayhem && (this.phase === 'play')) {
              c.timer = 2.6 + Math.random() * 1.5;
              // Сам кот прыгает на диван, чтобы `catMayhem` жил, даже если мышь поставили в стороне!
              if (Z.key === 'room1') {
                this._catJumpSomewhere(c);
              }
            }
          }
        }

        actor.update(dt, {});
      }
    },

    _catPounceBait(c, bait, baitKind) {
      const bp = bait.group.position.clone();
      this.emitEvent('cat_jumps_wardrobe' in {} ? '' : 'cat_pounce', bp, c);
      this._catMayhemPoint();
      this.audio.play('meow', 0.65);
      this.vfx.burst(bp, { count: 10, colors: [0xffb347, 0xffe066], speed: 2.5, up: 2.5, size: 0.7, life: 0.8 });

      // Умный ход: на L6 мышь — старт специальной цепочки на диван и шкаф!
      if (baitKind === 'mouse') {
        const needChain = this.level && !this.isSandbox && this.level.goal.metrics?.catChain !== undefined;
        if (needChain && !c.chainDone && !c.chain && c.zoneKey === 'room1') {
          this.triggerCatChain(c, bait);
          return;
        }
        // Маленькая цепочка или прогон мыши
        this.emitEvent('mouse_run', bp, bait);
      }

      if (baitKind === 'yarn' && bait.body && bait.body.isEnabled()) {
        // Разбрасываем клубок физическим ударом!
        const b = bait.body;
        b.setEnabled(true);
        b.setLinvel({ x: (Math.random() - 0.5) * 7, y: 5.5, z: (Math.random() - 0.5) * 7 }, true);
        bait.kickedByCat = (bait.kickedByCat || 0) + 1;
        if (bait.kickedByCat % 2 === 1) this._catMayhemPoint();
        this.emitEvent('furniture_hit', bp, bait);
        // Рядом подушка на диване? Подкидываем подушку заодно (`pillow_jump` и `catMayhem`!)
        for (const p of this.props) {
          if (p.kind === 'pillow' && p.zoneKey === c.zoneKey && p.body && distXZ(p.group.position.x, p.group.position.z, bp.x, bp.z) < 2.2) {
            p.body.setLinvel({ x: (Math.random() - 0.5) * 3, y: 5.2, z: (Math.random() - 0.5) * 3 }, true);
            this._catMayhemPoint();
            this.emitEvent('pillow_jump', p.group.position, p);
          }
        }
      } else if (baitKind === 'duck' || baitKind === 'mouse') {
        // Кот прыгает в направлении мыши/утки коротким смешным скачком (`flyTo`) — добавляет `catMayhem`!
        const Z = ZONES[c.zoneKey];
        const dest = new THREE.Vector3(bp.x + (Math.random() - 0.5) * 0.8, Z.floorY, bp.z + (Math.random() - 0.5) * 0.8);
        c.actor.flyTo(dest, 0.55, 0.85, () => {
          this._catMayhemPoint();
        });
      }
      // Подкидываем подушки на диване, если кот оказался близко к дивану (`x_local ∈ [1.5, 3.5]`, `z_local ≈ -1.2` в room1)
      if (c.zoneKey === 'room1' && Math.random() < 0.45) {
        for (const p of this.props) {
          if (p.kind === 'pillow' && p.zoneKey === 'room1' && p.body) {
            p.body.setLinvel({ x: (Math.random() - 0.5) * 3.5, y: 6, z: (Math.random() - 0.5) * 3.5 }, true);
            this._catMayhemPoint();
            this.emitEvent('pillow_jump', p.group.position, p);
          }
        }
      }
    },

    _catJumpSomewhere(c) {
      const Z = ZONES[c.zoneKey];
      if (c.zoneKey === 'room1') {
        // Прыжок на зелёный диван и обратно на пол — пушистый марафон L17!
        const sofaY = Z.floorY + 0.66;
        const target = new THREE.Vector3(Z.centerX + 2.2 + (Math.random() - 0.5), sofaY, Z.centerZ - 1.2);
        c.onFurniture = true;
        c.actor.setBehavior('sit');
        c.actor.flyTo(target, 0.95, 1.0, () => {
          this._catMayhemPoint();
          this.audio.play('meow', 0.4);
          // Подкидываем подушку дивана при приземлении кота!
          for (const p of this.props) {
            if (p.kind === 'pillow' && p.zoneKey === 'room1' && p.body && distXZ(p.group.position.x, p.group.position.z, target.x, target.z) < 1.2) {
              p.body.setLinvel({ x: (Math.random() - 0.5) * 4, y: 5, z: 2.5 }, true);
              this.emitEvent('pillow_jump', p.group.position, p);
            }
          }
          c.scheduleBackTimer = true;
          this.schedule(1.4, () => {
            if (!c.actor.group.parent) return;
            const back = new THREE.Vector3(target.x, Z.floorY, target.z + 2.0);
            c.actor.flyTo(back, 0.85, 0.8, () => {
              c.onFurniture = false;
              c.actor.setBehavior('idle');
              this._catMayhemPoint();
            });
          });
        });
      } else {
        const dest = new THREE.Vector3(c.actor.group.position.x + (Math.random() - 0.5) * 2, Z.floorY, c.actor.group.position.z + (Math.random() - 0.5) * 1.5);
        dest.x = THREE.MathUtils.clamp(dest.x, Z.minX + 0.5, Z.maxX - 0.5);
        dest.z = THREE.MathUtils.clamp(dest.z, Z.minZ + 0.5, Z.maxZ - 0.4);
        c.actor.flyTo(dest, 0.7, 0.7, () => {});
      }
    },

    triggerCatChain(c, mouseTool) {
      if (c.chain || c.chainDone || c.zoneKey !== 'room1') return false;
      c.chain = 'start';
      c.onFurniture = false;
      const Z = ZONES.room1;
      const actor = c.actor;
      actor.wakeUp();
      actor.targetPoint = null;

      this.emitEvent('mouse_run', mouseTool.group.position, mouseTool);
      // Мышь убегает по направлению к дивану
      if (mouseTool.body) {
        try { mouseTool.body.setEnabled(true); } catch (_) {}
      }
      actor.setBehavior('run');
      this.emitEvent('cat_notice_mouse', actor.group.position, c);

      const mouseP = mouseTool.group.position.clone();
      const nearMouse = new THREE.Vector3(
        THREE.MathUtils.clamp(mouseP.x, Z.centerX + 1.3, Z.centerX + 3.0),
        Z.floorY,
        Math.max(Z.floorY * 0 + (mouseP.z + 0.5), Z.centerZ - 0.4)
      );
      // 1. Кот подбегает к мышке перед диваном
      actor.flyTo(nearMouse, 0.85, 0.55, () => {
        actor.setBehavior('pounce');
        this.schedule(0.32, () => {
          // 2. Прыжок на зелёный диван (`cat_lands_sofa`)
          const sofaSpot = new THREE.Vector3(Z.centerX + 2.15, Z.floorY + 0.67, Z.centerZ - 1.2);
          c.onFurniture = true;
          actor.flyTo(sofaSpot, 1.05, 1.15, () => {
            c.onFurniture = true;
            actor.setBehavior('sit');
            this.metricsObj.catChain = Math.max(this.metricsObj.catChain || 0, 2);
            this.emitEvent('cat_lands_sofa', sofaSpot, c);
            this.audio.play('meow', 0.8);
            // Кот задевает подушку на диване (`pillow_jump` — для рецепта cat_pillow_slap!)
            for (const p of this.props) {
              if (p.kind === 'pillow' && p.zoneKey === 'room1' && p.body && distXZ(p.group.position.x, p.group.position.z, sofaSpot.x, sofaSpot.z) < 1.5) {
                p.body.setLinvel({ x: (Math.random() - 0.5) * 3, y: 5.2, z: 1.8 }, true);
                this.emitEvent('pillow_jump', p.group.position, p);
              }
            }

            // 3. Прыжок с дивана на верх шкафа (`cat_jumps_wardrobe` -> банка с ведром летит!)
            this.schedule(0.7, () => {
              const wi = this.house.wardrobeInfo;
              const wardrobeTop = wi ? new THREE.Vector3(wi.centerX - 0.18, Z.floorY + 2.56, wi.centerZ) : new THREE.Vector3(Z.centerX + 0.7, Z.floorY + 2.56, Z.centerZ - 1.4);
              actor.flyTo(wardrobeTop, 1.25, 1.5, () => {
                c.onFurniture = true;
                actor.setBehavior('sit');
                this.metricsObj.catChain = Math.max(this.metricsObj.catChain || 0, 3);
                this.emitEvent('cat_jumps_wardrobe', wardrobeTop, c);
                this.wardrobeShakeTimer = 2.5;
                this.audio.play('knock', 1);

                // Сбрасывает ведро с зелёной краской на Витю! (`paint_fall` — 5-й шаг рецепта `cat_domino`!)
                this.schedule(0.55, () => {
                  if (this.wardrobeBucket && !this.wardrobeBucketDropped) {
                    this._dropWardrobeBucket();
                  } else {
                    this.emitEvent('paint_fall', wardrobeTop, c);
                    this.emitEvent('paint_burst', wardrobeTop, c);
                  }
                  c.chainDone = true;
                  c.chain = null;
                  // Продолжаем прыгать с шкафа вниз после праздника через несколько секунд:
                  this.schedule(3.5, () => {
                    if (c.actor.group.parent) {
                      c.actor.flyTo(new THREE.Vector3(Z.centerX + 2.1, Z.floorY, Z.centerZ + 0.7), 1.1, 1.2, () => {
                        c.onFurniture = false;
                        c.actor.setBehavior('idle');
                      });
                    }
                  });
                });
              });
            });
          });
        });
      });

      // Счётчик цели `catChain: 3` — засчитываем ступени цепочки последовательно:
      // 1. Мышь замечена (первые звенья у нас — `catChain` сделаем интуитивным: примечание мыши уже начало путь).
      // Мы уже ставим catChain=2 на диване и =3 на шкафу; поставим 1 здесь с небольшим шагом после старта:
      this.schedule(0.85, () => {
        if (this.metricsObj.catChain === undefined || this.metricsObj.catChain < 1) this.metricsObj.catChain = 1;
      });

      // Запоминаем цель краски на Витю для упавшего ведра!
      if (this.wardrobeBucket) {
        const vitya = this.neighbors.find((n) => n.zoneKey === 'room1');
        if (vitya) this.wardrobeBucket.paintTargetRef = vitya;
      }

      // Достижение «Кот в шоке, шкаф в шоке» (`catChains` stat = 1)
      this.save.addStat('catChains', 1);
      void saveUnused(this.save);
      return true;
    },

    _updateBirds(dt) {
      const Zmap = ZONES;
      // Куры — обновление, клевание соседей, падение на пол (`AnimalActor` обновляет себя в `fly`/`peck` сам)
      for (const ch of this.chickens) {
        if (ch.zoneKey && Zmap[ch.zoneKey]) {
          ch.actor.update(dt, {});
        }
        if (ch.group.parent && ch.zoneKey !== this.activeZone) ch.group.visible = false;
        // Куры клюют соседей и разгоняют их (`poultry_airlines`)!
        if (this.phase === 'play' || this.isSandbox) {
          ch.peckCooldown -= dt;
          if (ch.peckCooldown <= 0 && ch.group.position.y <= (ZONES[ch.zoneKey].floorY + 0.12)) {
            for (const n of this.neighbors) {
              if (n.zoneKey !== ch.zoneKey || n.rig.ragdollActive) continue;
              const np = n.rig.group.position;
              if (distXZ(np.x, np.z, ch.group.position.x, ch.group.position.z) < 2.4) {
                ch.peckCooldown = 2.4;
                ch.actor.setBehavior('panic');
                this.emitEvent('chicken_peck', ch.group.position, ch);
                this.audio.play('cluck', 0.45);
                this.scareNeighbor(n, ch.group.position, { panicChance: 0.85, panicDuration: 2.4 });
                break;
              }
            }
          }
        }
      }

      for (const p of this.pigeons) {
        p.actor.update(dt, {});
        // Сидящий на скворечнике голубь должен стоять на верхушке крыши скворечника
        if (p.actor.behavior === 'idle' && !p.actor.pathMove) {
          const bnd = p.actor.bounds;
          if (bnd) {
            p.group.position.x = THREE.MathUtils.clamp(p.group.position.x, bnd.minX, bnd.maxX);
            p.group.position.z = THREE.MathUtils.clamp(p.group.position.z, bnd.minZ, bnd.maxZ);
          }
        }
      }
    },

    materialsOf(M) { return M.materials; }
  });

  // Маленькие локальные помощники:
  function pGround(rig, n) {
    const Z = ZONES[n.zoneKey];
    if (!Z) return;
    // Стоим на уровне ступней (дома — на floor, сцена/подиум — на высоте подиума/сцены, если рядом домашняя позиция)
    const homeY = n.homePos.y;
    if (n.wasOnStage) {
      // Если после падения оказались внутри пятна сцены/подиума — ставим на площадку, иначе на пол
      rig.group.position.y += (homeY - rig.group.position.y) * 0.2;
      if (Math.abs(rig.group.position.y - homeY) < 0.05) rig.group.position.y = homeY;
    } else {
      rig.group.position.y += (Z.floorY - rig.group.position.y) * 0.3;
      if (Math.abs(rig.group.position.y - Z.floorY) < 0.04) rig.group.position.y = Z.floorY;
    }
  }
  function rigStateNormalOrRun(rig) { return rig.state === 'normal' || rig.state === 'shocked_idle'; }
  function swPosToVec(p) { return p.clone ? p.clone() : new THREE.Vector3(p.x, p.y, p.z); }
  function posOf(tl) { return tl.group.position.clone(); }
  function nHomeY(n) { return ZONES[n.zoneKey] ? ZONES[n.zoneKey].floorY : n.homePos.y; }

  function targetScaleDummy(tl) { return tl.mode; }
  function saveUnused(s) { return s; }
}
