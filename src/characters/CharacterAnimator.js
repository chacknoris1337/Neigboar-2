import * as THREE from 'three';
import { CAT_PALETTES } from '../data/characters.js';
import { optimizeTree } from '../graphics/GeometryBatch.js';

const _v = new THREE.Vector3();
const _w = new THREE.Vector3();

function shortAngleDiff(a, b) {
  let d = b - a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

/**
 * Помогает персонажам ходить по патрульному маршруту внутри разрешённой зоны,
 * разворачиваться, подбегать к предмету и совершать сценарные прыжки по параболе.
 */
export class CharacterAnimator {
  constructor() {
    this.movers = new Set();
  }

  attach(rig, zoneDef) {
    const mover = {
      rig,
      zone: zoneDef,
      patrolCenter: rig.group.position.clone(),
      patrolRange: 2.4,
      patrolDir: 1,
      patrolPause: 0,
      target: null,
      onArrive: null,
      speed: rig.def.speed || 2.5,
      jumping: null,
      originalBehavior: rig.behavior,
      prevBehavior: rig.behavior
    };
    this.movers.add(mover);
    rig._mover = mover;
    return mover;
  }

  walkTo(rig, worldPos, onArrive = null, speed = null) {
    const m = rig._mover || this.attach(rig, null);
    if (rig.behavior !== 'patrol' || m._wasMoving) m.prevBehavior = rig.behavior;
    rig.baseBehavior = 'patrol';
    rig.setBehavior('patrol');
    m._wasMoving = true;
    m.target = worldPos.clone();
    m.onArrive = onArrive;
    if (speed) m.speed = speed;
  }

  stopWalking(rig, restoreBehavior = null) {
    const m = rig._mover;
    if (!m) return;
    m.target = null;
    m.onArrive = null;
    m._wasMoving = false;
    const b = restoreBehavior || m.originalBehavior || rig.baseBehavior;
    rig.setBehavior(b);
  }

  jumpTo(rig, worldTarget, duration = 0.75, arcHeight = 1.2, onLand = null, arcSide = 0) {
    const m = rig._mover || this.attach(rig, null);
    m.jumping = {
      from: rig.group.position.clone(),
      to: worldTarget.clone(),
      t: 0,
      duration: Math.max(0.15, duration),
      height: arcHeight,
      onLand,
      side: arcSide
    };
    rig.setBehavior('walk');
    rig.emote('SURPRISED', duration);
  }

  update(dt, time) {
    for (const m of [...this.movers]) {
      const rig = m.rig;
      if (!rig || !rig.group.parent) { this.movers.delete(m); continue; }
      if (rig.ragdollActive || rig.state === 'ragdoll') continue;

      // Прыжок по параболе имеет наивысший приоритет
      if (m.jumping) {
        const j = m.jumping;
        j.t += dt;
        const u = Math.min(1, j.t / j.duration);
        const pos = j.from.clone().lerp(j.to, u);
        pos.y += Math.sin(u * Math.PI) * j.height;
        if (j.side) {
          _v.subVectors(j.to, j.from).normalize();
          const sideVec = new THREE.Vector3(-_v.z, 0, _v.x);
          pos.addScaledVector(sideVec, Math.sin(u * Math.PI) * j.side);
        }
        const flatDir = new THREE.Vector3(j.to.x - j.from.x, 0, j.to.z - j.from.z);
        if (flatDir.lengthSq() > 0.001) rig.targetYaw = Math.atan2(flatDir.x, flatDir.z);
        rig.group.position.copy(pos);
        rig.visual.position.y = Math.sin(u * Math.PI * 2) * 0.04;
        rig.externalPose = (t) => {
          const crouch = u < 0.15 ? 1 - u / 0.15 : 0;
          const air = Math.sin(u * Math.PI);
          return {
            hipDrop: crouch * 0.22,
            tx: 0.2 - air * 0.3, hx: -air * 0.3,
            alx: -0.6 - air * 1.8, arx: -0.6 - air * 1.8, alz: 0.35, arz: -0.35, elx: -0.4, erx: -0.4,
            llx: -0.4 * air - 0.3 * crouch, lrx: -0.4 * air - 0.3 * crouch,
            klx: 0.9 * air + 0.7 * crouch, krx: 0.9 * air + 0.7 * crouch
          };
        };
        if (u >= 1) {
          m.jumping = null;
          rig.externalPose = null;
          rig.group.position.copy(j.to);
          if (!rig.state || rig.state === 'normal') rig.setBehavior(j.restoreBehavior || rig.baseBehavior);
          const cb = j.onLand;
          if (cb) cb();
        }
        continue;
      }

      // Следование к цели на высоте пола
      if (m.target) {
        const pos = rig.group.position;
        const dx = m.target.x - pos.x;
        const dz = m.target.z - pos.z;
        const dist = Math.hypot(dx, dz);
        if (dist < 0.14) {
          const cb = m.onArrive;
          m.target = null;
          m.onArrive = null;
          m._wasMoving = false;
          rig.setBehavior(m.originalBehavior || rig.baseBehavior);
          if (cb) cb();
        } else {
          const step = Math.min(dist, m.speed * dt);
          pos.x += (dx / dist) * step;
          pos.z += (dz / dist) * step;
          rig.targetYaw = Math.atan2(dx, dz);
          // Сглаживание поворота
          rig.yaw += shortAngleDiff(rig.yaw, rig.targetYaw) * Math.min(1, dt * 10);
          rig.group.rotation.y = rig.yaw;
          rig.smoothYaw = false;
          rig.behavior = 'patrol';
          pos.y += (m.target.y - pos.y) * Math.min(1, dt * 8);
        }
      } else if (rig.behavior === 'patrol' && rig.state === 'normal' && m.zone) {
        // Патрулирование вдоль зоны
        m.patrolPause -= dt;
        if (m.patrolPause <= 0) {
          const pos = rig.group.position;
          const minX = m.zone.minX + 0.6, maxX = m.zone.maxX - 0.6;
          const span = Math.min(2.2, (maxX - minX) * 0.28);
          const tx = THREE.MathUtils.clamp(m.patrolCenter.x + m.patrolDir * span, minX, maxX);
          if (Math.abs(pos.x - tx) < 0.15) {
            m.patrolDir *= -1;
            m.patrolPause = 1.1 + (Math.sin(time + pos.x) + 1) * 0.5;
          } else {
            const spd = m.speed * 0.55 * Math.sign(tx - pos.x);
            pos.x += spd * dt;
            const desiredYaw = spd > 0 ? Math.PI / 2 : -Math.PI / 2;
            rig.yaw += shortAngleDiff(rig.yaw, desiredYaw) * Math.min(1, dt * 6);
            rig.group.rotation.y = rig.yaw;
            rig.smoothYaw = false;
          }
        }
      }
    }
  }
}

// ------------------------------- МОДЕЛИ ЖИВОТНЫХ -------------------------------
// У всех животных 0 на уровне лап, лицо смотрит в +Z, центр тела — локальная группа.

export function createCatModel(paletteIndex = 0, M) {
  const pal = CAT_PALETTES[Math.abs(paletteIndex || 0) % CAT_PALETTES.length];
  const root = new THREE.Group();
  root.name = 'Cat_' + pal.name;
  const bodyGroup = new THREE.Group();
  bodyGroup.position.set(0, 0.24, 0);
  bodyGroup.userData.dynamic = true;
  root.add(bodyGroup);

  // Упитанный вытянутый корпус вдоль Z
  M.addCapsule(bodyGroup, 0.19, 0.3, pal.main, [0, 0, -0.02], [Math.PI / 2, 0, 0], [1.04, 1, 1.08], 'fabric');
  // Светлый живот
  M.addSphere(bodyGroup, 0.16, pal.light, [0, -0.07, 0.04], [0.92, 0.72, 1.5], 'fabric');
  // Полоски на спинке
  for (let i = 0; i < 3; i++) {
    M.addCapsule(bodyGroup, 0.018, 0.22, pal.stripe, [0, 0.17, -0.13 + i * 0.12], [0, 0, Math.PI / 2], [1, 1, 1.4], 'fabric');
  }
  // Ошейник с колокольчиком
  M.addTorus(bodyGroup, 0.155, 0.024, 0xe53b44, [0, 0.03, 0.19], [1.15, 0, 0], 'fabric');
  M.addSphere(bodyGroup, 0.042, 0xffd166, [0, -0.1, 0.31], [1, 1, 1], 'metal');

  // Голова (округлая, широкая, с щёчками)
  const head = new THREE.Group();
  head.position.set(0, 0.2, 0.24);
  head.userData.dynamic = true;
  bodyGroup.add(head);
  M.addSphere(head, 0.19, pal.main, [0, 0.02, 0], [1.12, 0.95, 0.94], 'fabric');
  M.addSphere(head, 0.1, pal.light, [-0.075, -0.045, 0.135], [1.05, 0.85, 0.85], 'fabric');
  M.addSphere(head, 0.1, pal.light, [0.075, -0.045, 0.135], [1.05, 0.85, 0.85], 'fabric');
  M.addSphere(head, 0.034, 0xef7b8c, [0, -0.025, 0.222], [1.2, 0.85, 0.8], 'plastic');
  // Треугольные уши с розовой внутренней частью
  for (const s of [-1, 1]) {
    M.addCone(head, 0.095, 0.19, pal.main, [s * 0.13, 0.2, -0.02], [0, 0, s * -0.35], 'fabric');
    M.addCone(head, 0.058, 0.14, 0xff9eb0, [s * 0.128, 0.2, 0.025], [0.1, 0, s * -0.35], 'fabric');
  }
  // Глаза с вертикальными кошачьими зрачками
  const eyes = new THREE.Group();
  eyes.userData.mergeGroup = true;
  head.add(eyes);
  for (const s of [-1, 1]) {
    M.addSphere(eyes, 0.052, 0xbef266, [s * 0.082, 0.045, 0.162], [1, 1.1, 0.6], 'plastic');
    M.addSphere(eyes, 0.031, 0x1b2030, [s * 0.082, 0.045, 0.188], [0.52, 1.25, 0.5], 'plastic');
    M.addSphere(eyes, 0.013, 0xffffff, [s * 0.082 + 0.012, 0.065, 0.203], [1, 1, 0.7], 'plastic');
  }
  const closedEyes = new THREE.Group();
  closedEyes.userData.mergeGroup = true;
  closedEyes.visible = false;
  head.add(closedEyes);
  for (const s of [-1, 1]) M.addCapsule(closedEyes, 0.01, 0.065, 0x3a2c28, [s * 0.082, 0.035, 0.176], [0, 0, Math.PI / 2 - s * 0.2], [1, 1, 1], 'matte');
  // Усы
  for (const s of [-1, 1]) {
    for (let w = -1; w <= 1; w++) {
      M.addCyl(head, 0.0035, 0.0035, 0.15, 0xfff8ec, [s * 0.17, -0.04 + w * 0.018, 0.16], [0, 0, s * (Math.PI / 2 + w * 0.18)], 'matte', 4);
    }
  }

  // Лапы
  const legs = {};
  const legDefs = [
    ['fl', -0.12, -0.08, 0.16], ['fr', 0.12, -0.08, 0.16],
    ['bl', -0.12, -0.09, -0.18], ['br', 0.12, -0.09, -0.18]
  ];
  for (const [k, x, y, z] of legDefs) {
    const leg = new THREE.Group();
    leg.position.set(x, y, z);
    leg.userData.dynamic = true;
    bodyGroup.add(leg);
    M.addCapsule(leg, 0.055, 0.08, pal.main, [0, -0.07, 0], [0, 0, 0], [1, 1, 1], 'fabric');
    M.addSphere(leg, 0.062, pal.light, [0, -0.12, 0.02], [1, 0.75, 1.25], 'fabric');
    legs[k] = leg;
  }

  // Хвост (согнутый весёлый)
  const tail = new THREE.Group();
  tail.position.set(0, 0.09, -0.31);
  tail.userData.dynamic = true;
  bodyGroup.add(tail);
  M.addTube(tail, [[0, 0, 0], [0, 0.09, -0.16], [0, 0.29, -0.23], [0, 0.43, -0.13]], 0.04, pal.main, false, 'fabric', 16);
  M.addSphere(tail, 0.043, pal.stripe, [0, 0.43, -0.13], [1, 1, 1], 'fabric');

  optimizeTree(root, M.materials, { castShadow: true });
  // Пере-найдём меши глаз? optimizeTree сохранил `eyes` (mergeGroup) и `closedEyes` (mergeGroup) как дочерние группы head.
  return { group: root, bodyGroup, head, legs, tail, eyes, closedEyes, pal };
}

export function createChickenModel(M) {
  const root = new THREE.Group();
  root.name = 'Chicken';
  const body = new THREE.Group();
  body.position.set(0, 0.27, 0);
  body.userData.dynamic = true;
  root.add(body);
  M.addSphere(body, 0.21, 0xfdf8ee, [0, 0, 0], [0.95, 1.0, 1.25], 'fabric');
  M.addSphere(body, 0.14, 0xf2ead8, [0, -0.05, 0.13], [1, 1, 1], 'fabric');

  const head = new THREE.Group();
  head.position.set(0, 0.2, 0.2);
  head.userData.dynamic = true;
  body.add(head);
  M.addSphere(head, 0.135, 0xfffbf2, [0, 0.03, 0], [0.95, 1.1, 0.95], 'fabric');
  M.addCone(head, 0.052, 0.12, 0xffa726, [0, 0.005, 0.155], [Math.PI / 2, 0, 0], 'plastic');
  // Гребешок из 3 шариков и бородка
  M.addSphere(head, 0.05, 0xe53935, [0, 0.165, -0.03], [0.6, 1.1, 1], 'fabric');
  M.addSphere(head, 0.058, 0xef4444, [0, 0.18, 0.025], [0.6, 1.1, 1], 'fabric');
  M.addSphere(head, 0.048, 0xe53935, [0, 0.16, 0.08], [0.6, 1, 1], 'fabric');
  M.addSphere(head, 0.036, 0xd83232, [0, -0.065, 0.13], [0.8, 1.3, 0.8], 'fabric');
  // Глаза и сонные веки при испуге
  for (const s of [-1, 1]) {
    M.addSphere(head, 0.036, 0xffffff, [s * 0.09, 0.055, 0.085], [0.8, 1, 1], 'plastic');
    M.addSphere(head, 0.022, 0x182032, [s * 0.11, 0.055, 0.1], [0.8, 1, 1], 'plastic');
  }

  const wings = {};
  for (const s of [-1, 1]) {
    const w = new THREE.Group();
    w.position.set(s * 0.17, 0.05, 0);
    w.userData.dynamic = true;
    body.add(w);
    M.addSphere(w, 0.16, 0xf5ecdc, [s * 0.05, -0.03, -0.02], [0.45, 0.85, 1.25], 'fabric');
    for (let i = 0; i < 3; i++) {
      M.addSphere(w, 0.055, 0xe5d8c3, [s * 0.06, -0.06 + i * 0.02, -0.08 + i * 0.06], [0.6, 0.8, 1.8], 'fabric');
    }
    wings[s < 0 ? 'L' : 'R'] = w;
  }
  // Хвостовые перья
  for (let i = -1; i <= 1; i++) {
    M.addCapsule(body, 0.045, 0.12, 0xf6efe0, [i * 0.055, 0.12, -0.24], [-0.85, 0, i * 0.35], [1, 1, 0.6], 'fabric');
  }
  const legs = {};
  for (const s of [-1, 1]) {
    const l = new THREE.Group();
    l.position.set(s * 0.075, 0.13, 0);
    l.userData.dynamic = true;
    root.add(l);
    M.addCyl(l, 0.016, 0.014, 0.14, 0xf59e0b, [0, -0.06, 0], [0, 0, 0], 'plastic');
    M.addRBox(l, 0.07, 0.025, 0.1, 0xf59e0b, [0, -0.125, 0.03], [0, 0, 0], 0.012, 'plastic');
    legs[s < 0 ? 'L' : 'R'] = l;
  }
  optimizeTree(root, M.materials, { castShadow: true });
  return { group: root, body, head, wings, legs };
}

export function createPigeonModel(M) {
  const root = new THREE.Group();
  root.name = 'Pigeon';
  const body = new THREE.Group();
  body.position.set(0, 0.18, 0);
  body.userData.dynamic = true;
  root.add(body);
  M.addSphere(body, 0.16, 0x9aa5b8, [0, 0, 0], [0.9, 0.92, 1.35], 'fabric');
  // Хвост с тёмной полосой
  M.addRBox(body, 0.15, 0.03, 0.19, 0x7d889c, [0, 0.04, -0.25], [0.3, 0, 0], 0.015, 'fabric');
  M.addRBox(body, 0.155, 0.034, 0.035, 0x3f4758, [0, 0.065, -0.31], [0.3, 0, 0], 0.012, 'fabric');
  // Переливающийся шейный ошейник
  M.addSphere(body, 0.11, 0x39a889, [0, 0.1, 0.12], [1, 1.1, 1], 'metal');
  M.addSphere(body, 0.092, 0x7a5fa8, [0, 0.15, 0.13], [1, 1, 1], 'metal');

  const head = new THREE.Group();
  head.position.set(0, 0.21, 0.15);
  head.userData.dynamic = true;
  body.add(head);
  M.addSphere(head, 0.088, 0x6f7c94, [0, 0, 0], [1, 1, 1.05], 'fabric');
  M.addCone(head, 0.028, 0.08, 0x3b4354, [0, -0.01, 0.11], [Math.PI / 2, 0, 0], 'plastic');
  M.addSphere(head, 0.02, 0xe9edf2, [0, 0.012, 0.08], [1.4, 0.6, 1], 'matte');
  for (const s of [-1, 1]) {
    M.addSphere(head, 0.022, 0xff9f1c, [s * 0.068, 0.02, 0.035], [1, 1, 0.7], 'plastic');
    M.addSphere(head, 0.014, 0x151923, [s * 0.074, 0.02, 0.045], [1, 1, 0.7], 'plastic');
  }

  const wings = {};
  for (const s of [-1, 1]) {
    const w = new THREE.Group();
    w.position.set(s * 0.12, 0.07, 0.03);
    w.userData.dynamic = true;
    body.add(w);
    M.addSphere(w, 0.15, 0x8d98ad, [s * 0.08, -0.02, -0.05], [0.95, 0.22, 1.25], 'fabric');
    M.addCapsule(w, 0.016, 0.12, 0x3b4354, [s * 0.1, 0.01, -0.05], [Math.PI / 2, 0, 0], [1, 1, 1], 'fabric');
    M.addCapsule(w, 0.016, 0.12, 0x3b4354, [s * 0.13, 0.005, -0.1], [Math.PI / 2, 0, 0], [1, 1, 1], 'fabric');
    wings[s < 0 ? 'L' : 'R'] = w;
  }
  const legs = {};
  for (const s of [-1, 1]) {
    const l = new THREE.Group();
    l.position.set(s * 0.05, 0.09, 0.02);
    l.userData.dynamic = true;
    root.add(l);
    M.addCyl(l, 0.012, 0.012, 0.09, 0xeb6b5c, [0, -0.04, 0], [0, 0, 0], 'plastic');
    M.addRBox(l, 0.05, 0.016, 0.07, 0xeb6b5c, [0, -0.08, 0.02], [0, 0, 0], 0.008, 'plastic');
    legs[s < 0 ? 'L' : 'R'] = l;
  }
  optimizeTree(root, M.materials, { castShadow: true });
  return { group: root, body, head, wings, legs };
}

export class AnimalActor {
  constructor(kind, model, opts = {}) {
    this.kind = kind; // 'cat' | 'chicken' | 'pigeon'
    this.model = model;
    this.group = model.group;
    this.group.userData.isAnimal = true;
    this.group.userData.animal = this;
    this.homePos = opts.position ? opts.position.clone() : new THREE.Vector3();
    this.group.position.copy(this.homePos);
    this.homeZone = opts.zone || null;
    this.behavior = opts.sleeping ? 'sleep' : (opts.behavior || (kind === 'cat' ? 'idle' : 'peck'));
    this.sleeping = !!opts.sleeping;
    this.time = Math.random() * 30;
    this.yaw = opts.rotY ?? Math.random() * Math.PI * 2;
    this.group.rotation.y = this.yaw;
    this.modeTimer = 0;
    this.jump = null;
    this.pathTarget = null;
    this.onPathArrive = null;
    this.targetAnimal = null;
    this.carrying = null;
    this.extraOffset = new THREE.Vector3();
    this.vel = new THREE.Vector3();
    this.flyPhase = 0;
    this.bounds = opts.bounds || null; // {minX,maxX,minY,maxY,minZ,maxZ}
    this.paletteIndex = opts.paletteIndex || 0;
    this.suspiciousTimer = 0;
  }

  setBehavior(b) {
    this.behavior = b;
    this.modeTimer = 0;
    if (b === 'sleep') {
      this.sleeping = true;
      if (this.model.closedEyes) this.model.closedEyes.visible = true;
      if (this.model.eyes) this.model.eyes.visible = false;
    } else {
      this.sleeping = false;
      if (this.model.closedEyes) this.model.closedEyes.visible = false;
      if (this.model.eyes) this.model.eyes.visible = true;
    }
  }

  wakeUp() {
    if (this.sleeping || this.behavior === 'sleep') this.setBehavior(this.kind === 'cat' ? 'idle' : 'peck');
  }

  flyTo(target, duration = 1.0, arcHeight = 0.8, onArrive = null, kind = 'fly') {
    this.pathMove = { from: this.group.position.clone(), to: target.clone(), t: 0, duration: Math.max(0.1, duration), height: arcHeight, onArrive, kind };
  }

  update(dt, ctx = {}) {
    this.time += dt;
    this.modeTimer += dt;
    const t = this.time;
    const b = this.model.body || this.model.bodyGroup;
    const head = this.model.head;

    // Сброс базовых смещений
    b.rotation.set(0, 0, 0);
    head.rotation.set(0, 0, 0);
    head.position.y = this.kind === 'cat' ? 0.2 : this.kind === 'chicken' ? 0.2 : 0.21;
    b.position.y = this.kind === 'cat' ? 0.24 : this.kind === 'chicken' ? 0.27 : 0.18;

    // Движение по скриптовому пути (для кошачьей цепочки и голубиного налёта)
    if (this.pathMove) {
      const p = this.pathMove;
      p.t += dt;
      const u = Math.min(1, p.t / p.duration);
      const prev = this.group.position.clone();
      this.group.position.lerpVectors(p.from, p.to, u);
      this.group.position.y += Math.sin(u * Math.PI) * p.height;
      const dx = p.to.x - p.from.x, dz = p.to.z - p.from.z;
      if (dx * dx + dz * dz > 0.002) this.yaw = Math.atan2(dx, dz);
      this.group.rotation.y = this.yaw;
      if (this.kind === 'cat') this.animateCatJump(Math.min(1, u * 1.5), t);
      else this.animateBirdFlight(dt, t, 1);
      if (u >= 1) {
        const cb = p.onArrive;
        this.pathMove = null;
        if (cb) cb();
      }
      return;
    }

    if (this.kind === 'cat') {
      this.updateCat(dt, t, b, head, ctx);
    } else if (this.kind === 'chicken') {
      this.updateChicken(dt, t, b, head, ctx);
    } else {
      this.updatePigeon(dt, t, b, head, ctx);
    }
  }

  updateCat(dt, t, b, head, ctx) {
    const legs = this.model.legs;
    const l1 = Math.sin(t * 11), l2 = -l1;
    for (const k of Object.keys(legs)) legs[k].rotation.x = 0;
    legs.fl.position.y = -0.08; legs.fr.position.y = -0.08;
    legs.bl.position.y = -0.09; legs.br.position.y = -0.09;

    if (this.behavior === 'sleep') {
      b.scale.set(1.08, 0.82 + Math.sin(t * 1.8) * 0.04, 0.88);
      b.position.y = 0.19;
      for (const k of Object.keys(legs)) legs[k].position.y = -0.11;
      head.position.set(0.08, 0.08, 0.19);
      head.rotation.z = 0.25;
      for (const k of Object.keys(legs)) legs[k].scale.setScalar(0.62);
      this.model.tail.rotation.set(0.6, Math.sin(t * 0.9) * 0.3, 0);
      return;
    }
    this.model.tail.rotation.set(Math.sin(t * 2.3) * 0.2, Math.sin(t * 1.8) * 0.55, 0);
    b.scale.set(1, 1, 1);
    for (const k of Object.keys(legs)) legs[k].scale.setScalar(1);

    if (this.behavior === 'walk' || this.behavior === 'run' || this.behavior === 'chase') {
      const run = this.behavior !== 'walk';
      const speed = run ? 12 : 6;
      const amp = run ? 0.75 : 0.45;
      legs.fl.rotation.x = Math.sin(t * speed) * amp;
      legs.fr.rotation.x = -Math.sin(t * speed) * amp;
      legs.bl.rotation.x = -Math.sin(t * speed) * amp;
      legs.br.rotation.x = Math.sin(t * speed) * amp;
      b.position.y = 0.24 + Math.abs(Math.sin(t * speed)) * (run ? 0.05 : 0.02);
      b.rotation.x = run ? Math.sin(t * speed) * 0.08 : 0;
      head.rotation.y = Math.sin(t * 2) * 0.2;
      if (this.targetPoint) {
        this.stepToward(this.targetPoint, run ? 2.8 : 1.25, dt);
      }
      return;
    }
    if (this.behavior === 'sit') {
      b.rotation.x = -0.55;
      b.position.y = 0.28;
      head.position.y = 0.3;
      head.rotation.x = 0.35 + Math.sin(t * 1.4) * 0.15;
      head.rotation.y = Math.sin(t * 0.9) * 0.4;
      legs.fl.rotation.x = 0.3; legs.fr.rotation.x = 0.3;
      return;
    }
    if (this.behavior === 'pounce') {
      const c = Math.sin(t * 12);
      b.position.y = 0.2 + Math.max(0, c) * 0.12;
      b.rotation.x = c * 0.25;
      head.rotation.y = Math.sin(t * 5) * 0.25;
      legs.fl.rotation.x = -0.7; legs.fr.rotation.x = -0.7;
      return;
    }
    // idle
    head.rotation.y = Math.sin(t * 0.8) * 0.35;
    head.rotation.x = Math.sin(t * 1.3) * 0.1;
  }

  animateCatJump(u, t) {
    const legs = this.model.legs;
    b_scale(this.model.bodyGroup, 1, 1, 1.12);
    legs.fl.rotation.x = -1.1; legs.fr.rotation.x = -1.1;
    legs.bl.rotation.x = 0.8; legs.br.rotation.x = 0.8;
    this.model.bodyGroup.rotation.x = -Math.cos(u * Math.PI) * 0.25;
  }

  stepToward(point, speed, dt) {
    const p = this.group.position;
    const dx = point.x - p.x, dz = point.z - p.z;
    const d = Math.hypot(dx, dz);
    if (d > 0.06) {
      const step = Math.min(d, speed * dt);
      p.x += (dx / d) * step;
      p.z += (dz / d) * step;
      const ty = Math.atan2(dx, dz);
      let diff = ty - this.yaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.yaw += diff * Math.min(1, dt * 10);
      this.group.rotation.y = this.yaw;
    }
    if (this.bounds) {
      p.x = THREE.MathUtils.clamp(p.x, this.bounds.minX, this.bounds.maxX);
      p.z = THREE.MathUtils.clamp(p.z, this.bounds.minZ, this.bounds.maxZ);
    }
  }

  updateChicken(dt, t, b, head, ctx) {
    const wings = this.model.wings;
    const legs = this.model.legs;
    b.scale.setScalar(1);
    legs.L.rotation.x = 0; legs.R.rotation.x = 0;
    legs.L.position.y = 0.13; legs.R.position.y = 0.13;

    if (this.behavior === 'fly' || this.behavior === 'air') {
      wings.L.rotation.z = Math.sin(t * 38) * 1.2;
      wings.R.rotation.z = -Math.sin(t * 38) * 1.2;
      b.rotation.x = 0.45;
      legs.L.rotation.x = 0.8; legs.R.rotation.x = 0.8;
      // Простая баллистика под гравитацией
      this.vel.y -= 13 * dt;
      this.group.position.addScaledVector(this.vel, dt);
      if (this.bounds) {
        const g = this.bounds.minY || 0;
        if (this.group.position.y < g) {
          this.group.position.y = g;
          this.vel.set(0, 0, 0);
          this.setBehavior('peck');
        }
      }
      return;
    }

    // Слегка кружат/клюют и иногда пугаются и разбегаются
    if (this.behavior === 'panic' || this.modeTimer % 4.2 > 3.2) {
      if (this.behavior !== 'panic') {
        const a = t * 3.7 + this.homePos.x;
        this.targetPoint = new THREE.Vector3(this.homePos.x + Math.cos(a) * 1.1, this.group.position.y, this.homePos.z + Math.sin(a * 1.3) * 1.0);
      }
      if (!this.targetPoint || this.group.position.distanceTo(this.targetPoint) < 0.15) {
        const a = Math.random() * Math.PI * 2;
        this.targetPoint = new THREE.Vector3(
          (this.bounds ? (this.bounds.minX + this.bounds.maxX) / 2 : this.homePos.x) + Math.cos(a) * 1.3,
          this.group.position.y,
          (this.bounds ? (this.bounds.minZ + this.bounds.maxZ) / 2 : this.homePos.z) + Math.sin(a) * 0.8
        );
      }
      this.stepToward(this.targetPoint, 1.6, dt);
      legs.L.rotation.x = Math.sin(t * 32) * 0.9;
      legs.R.rotation.x = -Math.sin(t * 32) * 0.9;
      wings.L.rotation.z = 0.4 + Math.sin(t * 26) * 0.5;
      wings.R.rotation.z = -0.4 - Math.sin(t * 26) * 0.5;
      b.rotation.z = Math.sin(t * 32) * 0.12;
    } else {
      wings.L.rotation.z = 0; wings.R.rotation.z = 0;
      // Наклон клевка по очереди
      const peck = Math.max(0, Math.sin(t * 5.5));
      b.rotation.x = peck * 0.85;
      head.rotation.x = peck * 0.4;
      head.position.y = 0.2 - peck * 0.09;
      head.rotation.y = Math.sin(t * 2) * 0.2;
    }
  }

  updatePigeon(dt, t, b, head, ctx) {
    const wings = this.model.wings;
    wings.L.rotation.z = 0; wings.R.rotation.z = 0;
    if (this.behavior === 'fly' || this.behavior === 'steal') {
      this.animateBirdFlight(dt, t, 1);
    } else {
      head.rotation.x = Math.sin(t * 14) * 0.25;
      head.rotation.y = Math.sin(t * 2.1) * 0.45;
      b.rotation.x = Math.sin(t * 2.1) * 0.06;
    }
  }

  animateBirdFlight(dt, t, amp = 1) {
    const wings = this.model.wings;
    wings.L.rotation.z = Math.sin(t * 32) * 1.1 * amp;
    wings.R.rotation.z = -Math.sin(t * 32) * 1.1 * amp;
    (this.model.body).rotation.x = 0.25;
  }
}

function b_scale(obj, x, y, z) { obj.scale.set(x, y, z); }
