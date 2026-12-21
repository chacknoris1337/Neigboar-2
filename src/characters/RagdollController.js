import * as THREE from 'three';

// Группы коллизий: статика=1, пропы/инструменты=2, части ragdoll=4 (не сталкиваются друг с другом).
export const COLLISION = {
  STATIC: 0x0001,
  PROP: 0x0002,
  RAGDOLL: 0x0004,
  ragdollMembership: (0x0004 << 16) | (0x0001 | 0x0002)
};

const _one = new THREE.Vector3(1, 1, 1);
const _mBody = new THREE.Matrix4();
const _mLocal = new THREE.Matrix4();
const _invParent = new THREE.Matrix4();
const _pos = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _sTmp = new THREE.Vector3();

export class RagdollController {
  constructor(RAPIER, physWorld) {
    this.RAPIER = RAPIER;
    this.world = physWorld;
    this.active = new Map(); // rig -> entry
  }

  isActive(rig) {
    return this.active.has(rig);
  }

  start(rig, impulse = null, options = {}) {
    if (!rig || !this.world) return false;
    if (this.active.has(rig)) this.stop(rig, false);
    if (this.active.size >= 10) {
      const first = this.active.keys().next().value;
      this.stop(first, true);
    }

    const R = this.RAPIER;
    const b = rig.bones;
    const scaleVec = new THREE.Vector3();
    b.torso.getWorldScale(scaleVec);
    const s = scaleVec.x || 1;
    rig.group.updateMatrixWorld(true);

    // Размеры подгоняем под масштаб персонажа (Жора крупнее Славика!)
    const defs = [
      { key: 'torso', bone: b.torso, offset: [0, 0.3, 0], shape: { type: 'box', hx: 0.23 * s, hy: 0.28 * s, hz: 0.2 * s }, mass: 5.5 },
      { key: 'head', bone: b.head, offset: [0, 0.34, 0.02], shape: { type: 'ball', r: 0.3 * b.head.scale.x * s }, mass: 2.2 },
      { key: 'armL', bone: b.armL, offset: [0, -0.13 * s, 0], shape: { type: 'cap', hh: 0.08 * s, r: 0.085 * s }, mass: 0.9 },
      { key: 'armR', bone: b.armR, offset: [0, -0.13 * s, 0], shape: { type: 'cap', hh: 0.08 * s, r: 0.085 * s }, mass: 0.9 },
      { key: 'legL', bone: b.legL, offset: [0, -0.15 * s, 0], shape: { type: 'cap', hh: 0.08 * s, r: 0.11 * s }, mass: 1.7 },
      { key: 'legR', bone: b.legR, offset: [0, -0.15 * s, 0], shape: { type: 'cap', hh: 0.08 * s, r: 0.11 * s }, mass: 1.7 },
      { key: 'forearmL', bone: b.forearmL, offset: [0, -0.14 * s, 0.02 * s], shape: { type: 'cap', hh: 0.08 * s, r: 0.078 * s }, mass: 0.8 },
      { key: 'forearmR', bone: b.forearmR, offset: [0, -0.14 * s, 0.02 * s], shape: { type: 'cap', hh: 0.08 * s, r: 0.078 * s }, mass: 0.8 },
      { key: 'shinL', bone: b.shinL, offset: [0, -0.14 * s, 0.03 * s], shape: { type: 'cap', hh: 0.09 * s, r: 0.105 * s }, mass: 1.4 },
      { key: 'shinR', bone: b.shinR, offset: [0, -0.14 * s, 0.03 * s], shape: { type: 'cap', hh: 0.09 * s, r: 0.105 * s }, mass: 1.4 }
    ];

    rig.visual.position.set(0, 0, 0);
    rig.group.updateMatrixWorld(true);

    const bodies = {};
    const bonesInfo = new Map();

    for (const d of defs) {
      if (!d.bone) continue;
      const boneWorldPos = new THREE.Vector3().setFromMatrixPosition(d.bone.matrixWorld);
      const boneQuat = d.bone.getWorldQuaternion(new THREE.Quaternion());
      const bodyOriginWorld = d.bone.localToWorld(new THREE.Vector3(...d.offset));

      const rbDesc = R.RigidBodyDesc.dynamic()
        .setTranslation(bodyOriginWorld.x, bodyOriginWorld.y, bodyOriginWorld.z)
        .setRotation({ x: boneQuat.x, y: boneQuat.y, z: boneQuat.z, w: boneQuat.w })
        .setLinearDamping(0.6)
        .setAngularDamping(1.8)
        .setCcdEnabled(true);
      const rb = this.world.createRigidBody(rbDesc);
      rb.setMass ? null : null;

      let cd;
      if (d.shape.type === 'box') cd = R.ColliderDesc.cuboid(d.shape.hx, d.shape.hy, d.shape.hz);
      else if (d.shape.type === 'ball') cd = R.ColliderDesc.ball(d.shape.r);
      else cd = R.ColliderDesc.capsule(d.shape.hh, d.shape.r);
      cd.setMass(d.mass);
      cd.setRestitution(0.28);
      cd.setFriction(0.65);
      cd.setCollisionGroups(COLLISION.ragdollMembership);
      this.world.createCollider(cd, rb);

      bodies[d.key] = rb;
      d.bone.userData.restLocalPos = d.bone.userData.restLocalPos || d.bone.position.clone();
      const localOff = boneWorldPos.clone().sub(bodyOriginWorld).applyQuaternion(boneQuat.clone().invert());
      bonesInfo.set(rb.handle, {
        bone: d.bone, key: d.key,
        boneLocalMatrix: new THREE.Matrix4().makeTranslation(localOff.x, localOff.y, localOff.z)
      });
      d._bodyPos = bodyOriginWorld;
      d._bodyQuat = boneQuat;
      d._boneWorldPos = boneWorldPos;
      // Смещение от центра тела до точки крепления кости в локальных осях тела
      d._localOffsetInBody = boneWorldPos.clone().sub(bodyOriginWorld).applyQuaternion(boneQuat.clone().invert());
      d.bone.userData.ragdollKey = d.key;
    }

    // Связки в порядке «родитель -> ребёнок», якоря точно в суставных точках скелета.
    const links = [
      ['torso', 'head', b.head],
      ['torso', 'armL', b.armL],
      ['torso', 'armR', b.armR],
      ['torso', 'legL', b.legL],
      ['torso', 'legR', b.legR],
      ['armL', 'forearmL', b.forearmL],
      ['armR', 'forearmR', b.forearmR],
      ['legL', 'shinL', b.shinL],
      ['legR', 'shinR', b.shinR]
    ];
    const joints = [];
    for (const [pk, ck, jointBone] of links) {
      const parent = bodies[pk], child = bodies[ck];
      if (!parent || !child || !jointBone) continue;
      const pivot = jointBone.getWorldPosition(new THREE.Vector3());
      const pa = localAnchorInBody(parent, pivot);
      const ca = localAnchorInBody(child, pivot);
      const jd = R.JointData.spherical(pa, ca);
      const joint = this.world.createImpulseJoint(jd, parent, child, true);
      if (joint && joint.setContactsEnabled) joint.setContactsEnabled(false);
      joints.push(joint);
    }

    // Убедимся, что ни одна часть не появилась внутри мебели силой выталкивания вверх.
    const imp = impulse || new THREE.Vector3((Math.random() - 0.5) * 3, 6.5, (Math.random() - 0.5) * 3);
    const dirFromHead = bodies.head;
    const posOf = (k) => {
      const t = bodies[k].translation();
      return new THREE.Vector3(t.x, t.y, t.z);
    };
    for (const [k, rb] of Object.entries(bodies)) {
      const share = imp.clone().multiplyScalar(k === 'torso' || k === 'head' ? 1.15 : 0.85);
      share.x += (Math.random() - 0.5) * 2.2;
      share.z += (Math.random() - 0.5) * 2.2;
      rb.setLinvel({ x: share.x, y: Math.max(share.y, 2.5) * 0.9, z: share.z }, true);
      rb.setAngvel({ x: (Math.random() - 0.5) * 5, y: (Math.random() - 0.5) * 4, z: (Math.random() - 0.5) * 5 }, true);
    }
    void dirFromHead; void posOf;

    rig.ragdollActive = true;
    rig.state = 'ragdoll';
    rig.stateTime = 0;
    rig.stateDuration = options.duration || 4.2;
    rig.setEmotion('DIZZY', rig.stateDuration + 1);
    rig.setStars(true);
    rig.setPaint(rig.paintLevel || 0);
    if (b.contactShadow) b.contactShadow.visible = false;
    // Отключаем сценарные маршруты на время падения
    if (rig._mover) { rig._mover.jumping = null; rig._mover.target = null; }

    this.active.set(rig, {
      bodies,
      joints,
      bonesInfo,
      timer: 0,
      duration: options.duration || 4.2,
      homePos: rig.homePos.clone(),
      floorY: options.floorY !== undefined ? options.floorY : (rig.zoneFloorY !== undefined ? rig.zoneFloorY : 0),
      bounds: options.bounds || rig.zoneBounds || null,
      onRecover: options.onRecover || null,
      restoreBehavior: options.restoreBehavior || rig.baseBehavior || 'idle'
    });
    return true;
  }

  applyImpulse(rig, vec) {
    const entry = this.active.get(rig);
    if (!entry) return;
    for (const [k, rb] of Object.entries(entry.bodies)) {
      const m = k === 'torso' || k === 'head' ? 1.2 : 0.8;
      rb.applyImpulse({ x: vec.x * m, y: vec.y * m, z: vec.z * m }, true);
    }
  }

  update(dt) {
    const done = [];
    for (const [rig, entry] of this.active) {
      entry.timer += dt;
      this.syncBones(rig, entry);
      // Не дадим персонажу улететь в бесконечность за пределы дома
      const tt = entry.bodies.torso.translation();
      if (tt.y < (entry.floorY - 14) || entry.timer >= entry.duration) {
        done.push(rig);
      }
    }
    for (const rig of done) this.stop(rig, true);
  }

  syncBones(rig, entry) {
    // Порядок: родительские сочленения раньше дочерних
    const order = ['torso', 'head', 'armL', 'armR', 'legL', 'legR', 'forearmL', 'forearmR', 'shinL', 'shinR'];
    const infoByKey = {};
    for (const info of entry.bonesInfo.values()) infoByKey[info.key] = info;

    for (const key of order) {
      const info = infoByKey[key];
      if (!info) continue;
      const rb = entry.bodies[key];
      if (!rb) continue;
      const t = rb.translation();
      const r = rb.rotation();
      _pos.set(t.x, t.y, t.z);
      _quat.set(r.x, r.y, r.z, r.w);

      const parent = info.bone.parent;
      parent.updateWorldMatrix(true, false);
      _invParent.copy(parent.matrixWorld).invert();

      _mBody.compose(_pos, _quat, _one);
      if (info.boneLocalMatrix) {
        _mBody.multiply(info.boneLocalMatrix);
      }
      _mLocal.multiplyMatrices(_invParent, _mBody);
      _mLocal.decompose(_pos, _quat, _sTmp);
      info.bone.position.copy(_pos);
      info.bone.quaternion.copy(_quat);
    }
  }

  stop(rig, recoverPose = true) {
    const entry = this.active.get(rig);
    if (!entry) return;
    this.active.delete(rig);
    const lastTorso = entry.bodies.torso ? { ...entry.bodies.torso.translation() } : null;

    for (const j of entry.joints) {
      try { this.world.removeImpulseJoint(j, true); } catch (_) { /* уже удалён */ }
    }
    for (const rb of Object.values(entry.bodies)) {
      try { this.world.removeRigidBody(rb); } catch (_) { /* уже удалён */ }
    }

    const b = rig.bones;
    // Восстанавливаем позиции костей относительно родителей
    for (const bone of [b.torso, b.head, b.armL, b.armR, b.legL, b.legR, b.forearmL, b.forearmR, b.shinL, b.shinR]) {
      if (bone) bone.rotation.set(0, 0, 0);
    }
    for (const bone of [b.torso, b.head, b.armL, b.armR, b.legL, b.legR, b.forearmL, b.forearmR, b.shinL, b.shinR]) {
      if (bone && bone.userData.restLocalPos) bone.position.copy(bone.userData.restLocalPos);
    }
    rig.visual.position.set(0, 0, 0);

    if (recoverPose) {
      // Встаём там, где упали (в пределах зоны), либо дома, если вылетели далеко
      const p = rig.group.position;
      if (lastTorso && isFinite(lastTorso.x)) {
        p.x = lastTorso.x;
        p.z = lastTorso.z;
      }
      if (entry.bounds) {
        p.x = THREE.MathUtils.clamp(p.x, entry.bounds.minX + 0.4, entry.bounds.maxX - 0.4);
        p.z = THREE.MathUtils.clamp(p.z, entry.bounds.minZ + 0.4, entry.bounds.maxZ - 0.4);
        p.y = entry.floorY;
      } else {
        p.y = entry.floorY;
      }
      rig.setEmotion('DIZZY', 2.4);
      rig.starsTimer = 2.4;
      rig._recoverStarsTimer = 2.4;
      rig.state = 'normal';
      rig.stateTime = 0;
      rig.setBehavior(entry.restoreBehavior);
      rig.emote('CONFUSED', 1.4);
    } else {
      rig.ragdollActive = false;
      rig.state = 'normal';
      if (b.contactShadow) b.contactShadow.visible = true;
      return;
    }

    rig.ragdollActive = false;
    rig.state = 'normal';
    if (b.contactShadow) b.contactShadow.visible = true;
    // Плавно возвращаем позу стойки, сбрасывая интерполированные углы к целевым
    for (const k of Object.keys(rig.pose)) rig.pose[k] = 0;
    if (rig.pose.bounceY !== undefined) rig.pose.bounceY = 0;
    if (entry.onRecover) entry.onRecover();
  }

  stopAll() {
    for (const rig of [...this.active.keys()]) this.stop(rig, false);
  }
}

// Храним точную локальную матрицу кости внутри тела (с учётом масштаба кости), заполненную при start()
function localAnchorInBody(rb, worldPoint) {
  const t = rb.translation();
  const r = rb.rotation();
  const q = new THREE.Quaternion(r.x, r.y, r.z, r.w).invert();
  const v = new THREE.Vector3(worldPoint.x - t.x, worldPoint.y - t.y, worldPoint.z - t.z).applyQuaternion(q);
  return { x: v.x, y: v.y, z: v.z };
}
