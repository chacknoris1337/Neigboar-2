import * as THREE from 'three';

const _m4 = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _p = new THREE.Vector3();
const _s = new THREE.Vector3();

export class VFX {
  constructor(scene, M) {
    this.M = M;
    this.scene = scene;
    this.max = 700;
    this.cursor = 0;

    const geo = new THREE.BoxGeometry(0.12, 0.12, 0.12);
    geo.userData.ownedByMesh = true;
    this.mat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.mat.userData.preserveMaterial = true;
    this.mat.userData.ownedMaterial = true;
    this.inst = new THREE.InstancedMesh(geo, this.mat, this.max);
    this.inst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.inst.frustumCulled = false;
    // Инициализируем instanceColor и нулевые матрицы
    _m4.makeScale(0, 0, 0);
    const c = new THREE.Color(1, 1, 1);
    for (let i = 0; i < this.max; i++) {
      this.inst.setMatrixAt(i, _m4);
      this.inst.setColorAt(i, c);
    }
    this.inst.instanceColor.needsUpdate = true;
    this.inst.renderOrder = 5;
    scene.add(this.inst);

    this.parts = Array.from({ length: this.max }, () => ({
      active: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0,
      life: 0, maxLife: 1, size: 1, gravity: 12, drag: 0.4,
      rx: 0, ry: 0, rz: 0, sx: 0, sy: 0, sz: 0
    }));

    // Пул колец ударных волн
    this.rings = [];
    for (let i = 0; i < 6; i++) {
      const m = new THREE.MeshBasicMaterial({ color: 0xffd166, transparent: true, opacity: 0.85, depthWrite: false, side: THREE.DoubleSide });
      m.userData.preserveMaterial = true;
      m.userData.ownedMaterial = true;
      const rm = new THREE.Mesh(M.torus(1, 0.05, 6, 28), m);
      rm.rotation.x = Math.PI / 2;
      rm.visible = false;
      rm.userData.neverMerge = true;
      scene.add(rm);
      this.rings.push({ mesh: rm, life: 0, maxLife: 0.5, maxR: 2, vertical: false });
    }

    // Пул всплывающих текстов (2D-канвас со шрифтом системы — поддерживает любую кириллицу, без эмодзи)
    this.texts = [];
    for (let i = 0; i < 10; i++) {
      const canvas = document.createElement('canvas');
      canvas.width = 320; canvas.height = 128;
      const texture = new THREE.CanvasTexture(canvas);
      const sm = new THREE.SpriteMaterial({ map: texture, transparent: true, depthTest: false, depthWrite: false });
      sm.userData.preserveMaterial = true;
      sm.userData.ownedMaterial = true;
      const sp = new THREE.Sprite(sm);
      sp.visible = false;
      sp.renderOrder = 999;
      scene.add(sp);
      this.texts.push({ sprite: sp, canvas, texture, life: 0, maxLife: 1.3, baseY: 0, size: 1 });
    }

    // Пул молний/дуг
    this.sparks = [];
    for (let i = 0; i < 5; i++) {
      const sg = new THREE.BufferGeometry();
      sg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(16 * 3), 3));
      sg.userData.ownedGeometry = true;
      const sm = new THREE.LineBasicMaterial({ color: 0x7ef9ff, transparent: true, opacity: 1 });
      sm.userData.preserveMaterial = true;
      sm.userData.ownedMaterial = true;
      const line = new THREE.Line(sg, sm);
      line.visible = false;
      line.frustumCulled = false;
      line.userData.neverMerge = true;
      scene.add(line);
      this.sparks.push({ line, life: 0, maxLife: 0.25 });
    }
  }

  _color(c) { return c instanceof THREE.Color ? c : new THREE.Color(c); }

  burst(pos, opts = {}) {
    const count = opts.count ?? 26;
    const colors = opts.colors || [0xffd166, 0xff6262, 0x38d9b8, 0x55b8ff, 0xff85bb];
    const speed = opts.speed ?? 5.5;
    const up = opts.up ?? 4.2;
    const size = opts.size ?? 1;
    const gravity = opts.gravity ?? 13;
    const life = opts.life ?? 1.35;
    const spread = opts.spread ?? 0.15;
    const colorObj = new THREE.Color();
    for (let n = 0; n < count; n++) {
      const i = this.cursor;
      this.cursor = (this.cursor + 1) % this.max;
      const p = this.parts[i];
      p.active = true;
      p.x = pos.x + (Math.random() - 0.5) * spread;
      p.y = pos.y + (Math.random() - 0.5) * spread;
      p.z = pos.z + (Math.random() - 0.5) * spread;
      const a = Math.random() * Math.PI * 2;
      const sp = (0.3 + Math.random() * 0.9) * speed;
      p.vx = Math.cos(a) * sp;
      p.vz = Math.sin(a) * sp;
      p.vy = (Math.random() * 1.1 + 0.25) * up;
      p.maxLife = p.life = life * (0.7 + Math.random() * 0.6);
      p.size = size * (0.7 + Math.random() * 0.7);
      p.gravity = gravity;
      p.rx = Math.random() * 6; p.ry = Math.random() * 6; p.rz = Math.random() * 6;
      p.sx = (Math.random() - 0.5) * 12; p.sy = (Math.random() - 0.5) * 12; p.sz = (Math.random() - 0.5) * 12;
      colorObj.set(colors[(Math.random() * colors.length) | 0]);
      this.inst.setColorAt(i, colorObj);
    }
    if (this.inst.instanceColor) this.inst.instanceColor.needsUpdate = true;
  }

  ring(pos, color = 0xffd166, maxR = 2.4, dur = 0.45, vertical = false) {
    let r = this.rings.find((x) => x.life <= 0) || this.rings[0];
    r.life = r.maxLife = dur;
    r.maxR = maxR;
    r.vertical = vertical;
    r.mesh.material.color.set(color);
    r.mesh.material.opacity = 0.9;
    r.mesh.position.copy(pos);
    r.mesh.rotation.set(vertical ? 0 : Math.PI / 2, 0, 0);
    r.mesh.scale.setScalar(0.1);
    r.mesh.visible = true;
  }

  text(pos, str, color = '#ffd166', size = 1) {
    let t = this.texts.find((x) => x.life <= 0) || this.texts[0];
    const ctx = t.canvas.getContext('2d');
    ctx.clearRect(0, 0, 320, 128);
    let fontSize = 46;
    ctx.font = `900 ${fontSize}px system-ui, -apple-system, 'Segoe UI', sans-serif`;
    while (ctx.measureText(str).width > 286 && fontSize > 22) {
      fontSize -= 2;
      ctx.font = `900 ${fontSize}px system-ui, -apple-system, 'Segoe UI', sans-serif`;
    }
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#293247';
    ctx.lineWidth = 11;
    ctx.strokeText(str, 160, 66);
    ctx.fillStyle = color;
    ctx.fillText(str, 160, 66);
    t.texture.needsUpdate = true;
    t.life = t.maxLife = 1.3;
    t.baseY = pos.y;
    t.size = size;
    t.sprite.position.copy(pos);
    t.sprite.scale.set(2.2 * size, 0.88 * size, 1);
    t.sprite.material.opacity = 1;
    t.sprite.visible = true;
  }

  spark(from, to, color = 0x7ef9ff) {
    let s = this.sparks.find((x) => x.life <= 0) || this.sparks[0];
    s.life = s.maxLife = 0.28;
    s.line.material.color.set(color);
    s.line.material.opacity = 1;
    const arr = s.line.geometry.attributes.position.array;
    for (let i = 0; i < 16; i++) {
      const u = i / 15;
      const jitter = (i === 0 || i === 15) ? 0 : 0.28;
      arr[i * 3] = from.x + (to.x - from.x) * u + (Math.random() - 0.5) * jitter;
      arr[i * 3 + 1] = from.y + (to.y - from.y) * u + (Math.random() - 0.5) * jitter;
      arr[i * 3 + 2] = from.z + (to.z - from.z) * u + (Math.random() - 0.5) * jitter;
    }
    s.line.geometry.attributes.position.needsUpdate = true;
    s.line.visible = true;
  }

  clear() {
    for (const p of this.parts) p.active = false;
    _m4.makeScale(0, 0, 0);
    for (let i = 0; i < this.max; i++) this.inst.setMatrixAt(i, _m4);
    this.inst.instanceMatrix.needsUpdate = true;
    for (const r of this.rings) { r.life = 0; r.mesh.visible = false; }
    for (const t of this.texts) { t.life = 0; t.sprite.visible = false; }
    for (const s of this.sparks) { s.life = 0; s.line.visible = false; }
  }

  update(dt) {
    let dirty = false;
    for (let i = 0; i < this.max; i++) {
      const p = this.parts[i];
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        _m4.makeScale(0, 0, 0);
        this.inst.setMatrixAt(i, _m4);
        dirty = true;
        continue;
      }
      const u = p.life / p.maxLife;
      p.vy -= p.gravity * dt;
      p.vx *= (1 - 0.4 * dt); p.vz *= (1 - 0.4 * dt);
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      p.rx += p.sx * dt; p.ry += p.sy * dt; p.rz += p.sz * dt;
      const sc = p.size * Math.min(1, u * 2.5);
      _p.set(p.x, p.y, p.z);
      _e.set(p.rx, p.ry, p.rz);
      _q.setFromEuler(_e);
      _s.set(sc, sc, sc);
      _m4.compose(_p, _q, _s);
      this.inst.setMatrixAt(i, _m4);
      dirty = true;
    }
    if (dirty) this.inst.instanceMatrix.needsUpdate = true;

    for (const r of this.rings) {
      if (r.life <= 0) continue;
      r.life -= dt;
      if (r.life <= 0) { r.mesh.visible = false; continue; }
      const u = 1 - r.life / r.maxLife;
      const rad = r.maxR * (0.15 + 0.85 * (1 - Math.pow(1 - u, 2)));
      r.mesh.scale.set(rad, rad, rad);
      r.mesh.material.opacity = (1 - u) * 0.85;
    }

    for (const t of this.texts) {
      if (t.life <= 0) continue;
      t.life -= dt;
      if (t.life <= 0) { t.sprite.visible = false; continue; }
      const u = 1 - t.life / t.maxLife;
      t.sprite.position.y = t.baseY + u * 1.3;
      const pop = u < 0.15 ? (0.5 + u / 0.15 * 0.65) : 1;
      t.sprite.scale.set(2.2 * t.size * pop, 0.88 * t.size * pop, 1);
      t.sprite.material.opacity = Math.min(1, t.life / 0.4);
    }

    for (const s of this.sparks) {
      if (s.life <= 0) continue;
      s.life -= dt;
      if (s.life <= 0) { s.line.visible = false; continue; }
      s.line.material.opacity = s.life / s.maxLife;
    }
  }
}
