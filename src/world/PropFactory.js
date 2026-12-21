import * as THREE from 'three';
import { ITEM_BY_ID } from '../data/items.js';
import { optimizeTree } from '../graphics/GeometryBatch.js';

// Центр всех моделей инструментов и пропсов — в геометрическом центре (локальная (0,0,0)).
// Для размещения `halfH` — полувысота нижней точки модели над поверхностью.

export class PropFactory {
  constructor(M) {
    this.M = M;
    this.materials = M.materials;
    this.textures = M.textures;
    this._labelCache = {};
  }

  _labelMat(key, drawFn) {
    if (!this._labelCache[key]) {
      const c = document.createElement('canvas');
      c.width = 128; c.height = 128;
      const ctx = c.getContext('2d');
      drawFn(ctx);
      const tex = this.textures.toTexture(c, 1, 1, false);
      const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.75, metalness: 0.05 });
      this._labelCache[key] = mat;
    }
    return this._labelCache[key];
  }

  finalizeModel(g, castShadow = true) {
    optimizeTree(g, this.materials, { castShadow, receiveShadow: true });
    return g;
  }

  // ======================================= ИНСТРУМЕНТЫ (16) =======================================
  createItem(itemId, opts = {}) {
    const spec = ITEM_BY_ID[itemId] || ITEM_BY_ID.duck;
    const M = this.M;
    const mat = this.materials;
    const group = new THREE.Group();
    group.name = `Item_${spec.id}`;
    group.userData.isTool = true;
    group.userData.itemId = spec.id;

    let bottomOffset = spec.halfHeight || (spec.half && spec.half[1]) || spec.radius || 0.3;
    let collider = { type: 'cuboid', hx: 0.3, hy: 0.3, hz: 0.3 };
    let forward = new THREE.Vector3(0, 0, 1);
    const refs = {};

    switch (spec.id) {
      case 'duck': {
        collider = { type: 'ball', r: 0.29 };
        bottomOffset = 0.29;
        // Тело — округлая утка лицом в +Z
        M.addSphere(group, 1, 0xffd42e, [0, -0.04, -0.03], [0.29, 0.24, 0.3], 'plastic');
        M.addSphere(group, 1, 0xffcf24, [0, -0.08, 0.06], [0.23, 0.2, 0.2], 'plastic');
        // Голова
        M.addSphere(group, 0.19, 0xffda38, [0, 0.15, 0.15], [1, 0.96, 1.02], 'plastic');
        // Клюв
        M.addSphere(group, 1, 0xff7b29, [0, 0.11, 0.32], [0.1, 0.036, 0.085], 'plastic');
        M.addRBox(group, 0.12, 0.02, 0.06, 0xe55c18, [0, 0.082, 0.33], [0, 0, 0], 0.01, 'plastic');
        // Крылышки и хвостик
        for (const s of [-1, 1]) {
          M.addSphere(group, 1, 0xf7bf1f, [s * 0.23, -0.02, -0.03], [0.06, 0.13, 0.21], 'plastic');
          M.addSphere(group, 0.04, 0x182030, [s * 0.13, 0.2, 0.26], [0.8, 1, 0.7], 'plastic');
          M.addSphere(group, 0.015, 0xffffff, [s * 0.13 + 0.01, 0.212, 0.283], [1, 1, 1], 'plastic');
        }
        M.addSphere(group, 0.09, 0xffd42e, [0, 0.06, -0.28], [0.8, 1.2, 0.9], 'plastic');
        // Глянцевый блик
        M.addSphere(group, 0.04, 0xfff6b3, [-0.09, 0.24, 0.26], [1, 0.7, 0.5], 'plastic');
        break;
      }
      case 'mouse': {
        // Размеры spec.half = [0.32, 0.16, 0.18] — длина по X, нос в +X!
        collider = { type: 'cuboid', hx: 0.42, hy: 0.16, hz: 0.18 };
        bottomOffset = 0.16;
        forward.set(1, 0, 0);
        M.addCapsule(group, 0.15, 0.26, 0x8d95a6, [0, -0.01, 0], [0, 0, Math.PI / 2], [1, 0.95, 1.08], 'fabric');
        // Светлый животик
        M.addSphere(group, 0.14, 0xc9d0dd, [0, -0.06, 0], [1.55, 0.65, 1.05], 'fabric');
        // Голова-носик в +X
        M.addCone(group, 0.14, 0.24, 0x9aa3b5, [0.26, 0, 0], [0, 0, -Math.PI / 2], 'fabric', 14);
        M.addSphere(group, 0.04, 0xff8da8, [0.375, 0.005, 0], [1, 1, 1], 'plastic');
        for (const s of [-1, 1]) {
          M.addSphere(group, 0.095, 0x8d95a6, [0.1, 0.13, s * 0.13], [1, 1, 0.48], 'fabric');
          M.addSphere(group, 0.062, 0xffb3c6, [0.115, 0.13, s * 0.155], [1, 1, 0.35], 'plastic');
          M.addSphere(group, 0.028, 0x1d2433, [0.27, 0.045, s * 0.095], [1, 1, 1], 'plastic');
        }
        // Хвост
        M.addTube(group, [[-0.25, -0.04, 0], [-0.4, -0.06, 0.08], [-0.47, -0.03, -0.04], [-0.38, 0.02, -0.12]], 0.018, 0xff9cb5, false, 'plastic', 16);
        // Заводной ключик (вращается)
        const key = new THREE.Group();
        key.position.set(-0.05, 0.18, 0);
        key.userData.mergeGroup = true;
        M.addCyl(key, 0.02, 0.02, 0.13, 0xe9c462, [0, 0.06, 0], [0, 0, 0], 'metal');
        M.addTorus(key, 0.065, 0.018, 0xffd166, [-0.06, 0.14, 0], [Math.PI / 2, 0, 0], 'metal');
        M.addTorus(key, 0.065, 0.018, 0xffd166, [0.06, 0.14, 0], [Math.PI / 2, 0, 0], 'metal');
        group.add(key);
        refs.key = key;
        break;
      }
      case 'banana': {
        collider = { type: 'cuboid', hx: 0.34, hy: 0.08, hz: 0.29 };
        bottomOffset = 0.08;
        // Банановая кожура — центр плотный, 4 раскрытых лепестка лежат по сторонам
        M.addCyl(group, 0.09, 0.12, 0.1, 0xffe466, [0, -0.03, 0], [0, 0, 0], 'plastic');
        M.addCyl(group, 0.045, 0.06, 0.14, 0xfff4b8, [0, 0.0, 0], [0, 0, 0], 'fabric');
        M.addSphere(group, 0.03, 0x6b4a2a, [0, 0.075, 0], [1, 0.6, 1], 'matte');
        for (let i = 0; i < 4; i++) {
          const a = (i / 4) * Math.PI * 2 + 0.4;
          const peel = new THREE.Group();
          peel.rotation.y = a;
          // Лепесток — выгнутый тубус от центра наружу и вверх на кончике
          M.addTube(peel, [[0.05, -0.05, 0], [0.18, -0.06, 0], [0.29, -0.03, 0], [0.33, 0.025, 0]], 0.052, 0xffd93b, false, 'plastic', 12);
          M.addTube(peel, [[0.06, -0.015, 0], [0.18, -0.025, 0], [0.27, -0.002, 0]], 0.028, 0xfff0a8, false, 'fabric', 10);
          group.add(peel);
        }
        break;
      }
      case 'paint': {
        // Ведро краски: center origin, hh = 0.34, r = 0.32
        collider = { type: 'cylinder', hh: 0.33, r: 0.32 };
        bottomOffset = 0.34;
        M.addCyl(group, 0.33, 0.29, 0.66, 0xf24b4b, [0, 0, 0], [0, 0, 0], 'metal');
        M.addTorus(group, 0.325, 0.024, 0xd9e2ee, [0, 0.32, 0], [Math.PI / 2, 0, 0], 'metal');
        M.addTorus(group, 0.3, 0.02, 0xaeb8c6, [0, -0.31, 0], [Math.PI / 2, 0, 0], 'metal');
        // Зелёная краска сверху и потёки на боках
        M.addCyl(group, 0.295, 0.295, 0.02, 0x58e83a, [0, 0.325, 0], [0, 0, 0], 'plastic');
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2 + 0.2;
          const len = 0.22 + (i % 3) * 0.1;
          M.addCapsule(group, 0.032, len, i % 2 ? 0x58e83a : 0x3ec927, [Math.cos(a) * 0.322, 0.31 - len * 0.5, Math.sin(a) * 0.322], [0, 0, 0], [1, 1, 1], 'plastic');
        }
        // Этикетка с валиком (цветные полосы — без текстур)
        M.addCyl(group, 0.305, 0.285, 0.28, 0xfff5de, [0, -0.02, 0], [0, 0, 0], 'plastic');
        M.addRBox(group, 0.26, 0.14, 0.04, 0x42d62b, [0, -0.02, 0.296], [0, 0, 0], 0.02, 'plastic');
        M.addRBox(group, 0.14, 0.045, 0.045, 0x293247, [0, 0.08, 0.3], [0, 0, 0], 0.015, 'plastic');
        // Ручка-дуга
        const handle = new THREE.Group();
        handle.position.set(0, 0.31, 0);
        M.addTorus(handle, 0.31, 0.018, 0xd5dfea, [0, 0, 0], [0, 0, 0], 'metal', Math.PI);
        group.add(handle);
        refs.handle = handle;
        refs.lid = null;
        break;
      }
      case 'speaker': {
        // Огромная колонка! half = [0.62, 0.8, 0.43], лицо (динамики) в +Z
        collider = { type: 'cuboid', hx: 0.62, hy: 0.8, hz: 0.43 };
        bottomOffset = 0.8;
        M.addRBox(group, 1.24, 1.56, 0.86, 0x2a3350, [0, 0, 0], [0, 0, 0], 0.12, 'plastic');
        M.addRBox(group, 1.12, 1.42, 0.06, 0x192035, [0, 0, 0.43], [0, 0, 0], 0.04, 'plastic');
        // Неоновая рамка
        for (const s of [-1, 1]) {
          M.addRBox(group, 0.07, 1.4, 0.05, 0x38d9b8, [s * 0.52, 0, 0.465], [0, 0, 0], 0.025, 'plastic');
          // Уголки-защитники по бокам корпуса
          for (const sy of [-1, 1]) M.addRBox(group, 0.16, 0.16, 0.92, 0xffc832, [s * 0.56, sy * 0.7, 0], [0, 0, 0], 0.04, 'plastic');
        }
        M.addRBox(group, 1.06, 0.06, 0.05, 0x38d9b8, [0, 0.69, 0.465], [0, 0, 0], 0.025, 'plastic');
        M.addRBox(group, 1.06, 0.06, 0.05, 0x38d9b8, [0, -0.69, 0.465], [0, 0, 0], 0.025, 'plastic');
        // Верхний эквалайзер (цветные столбики — в статичном батче, не нужно трогать)
        const eqColors = [0xffd166, 0xff85bb, 0x55b8ff, 0x7dde67, 0xff9636, 0x38d9b8];
        for (let i = 0; i < 8; i++) {
          const hh = 0.06 + ((i * 7) % 5) * 0.03;
          M.addRBox(group, 0.075, hh, 0.03, eqColors[i % eqColors.length], [-0.3 + i * 0.085, 0.56, 0.48], [0, 0, 0], 0.012, 'emissive');
        }
        // Два больших динамика с подвижными подвесами (woofers)
        refs.woofers = [];
        for (const wy of [0.17, -0.33]) {
          const wg = new THREE.Group();
          wg.position.set(0, wy, 0.465);
          wg.userData.mergeGroup = true;
          M.addTorus(wg, 0.25, 0.042, 0xff6b6b, [0, 0, 0], [0, 0, 0], 'plastic');
          M.addCyl(wg, 0.08, 0.235, 0.08, 0x33405c, [0, 0, -0.015], [Math.PI / 2, 0, 0], 'plastic');
          M.addSphere(wg, 0.085, 0x55b8ff, [0, 0, 0.04], [1, 1, 0.5], 'plastic');
          group.add(wg);
          refs.woofers.push(wg);
        }
        // Пищалка сверху
        M.addCyl(group, 0.08, 0.12, 0.06, 0x9fb2cc, [0, 0.38, 0.47], [Math.PI / 2, 0, 0], 'metal');
        // Ручки переноски по бокам и ручка сверху
        M.addRBox(group, 0.42, 0.07, 0.1, 0x111827, [0, 0.86, 0], [0, 0, 0], 0.03, 'plastic');
        for (const s of [-1, 1]) M.addRBox(group, 0.08, 0.12, 0.08, 0x111827, [s * 0.16, 0.81, 0], [0, 0, 0], 0.02, 'plastic');
        // Колёсики на дне
        for (const sx of [-1, 1]) for (const sz of [-1, 1]) M.addCyl(group, 0.06, 0.06, 0.06, 0x1b2230, [sx * 0.46, -0.8, sz * 0.3], [0, 0, Math.PI / 2], 'plastic');
        break;
      }
      case 'trampoline': {
        // r = 0.92, hh = 0.22 — мат на y = 0, ножки вниз до -0.22
        collider = { type: 'cylinder', hh: 0.22, r: 0.92 };
        bottomOffset = 0.22;
        // Ножки и дуги стоек
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2;
          const x = Math.cos(a) * 0.8, z = Math.sin(a) * 0.8;
          M.addCyl(group, 0.032, 0.035, 0.22, 0x3c465c, [x, -0.11, z], [0, 0, 0], 'metal');
          M.addSphere(group, 0.055, 0x262f42, [x, -0.2, z], [1.2, 0.6, 1.2], 'plastic');
        }
        // Пружинный борт и мат (мат в подгруппе, чтобы прижиматься при прыжке)
        M.addTorus(group, 0.87, 0.08, 0xff5f5f, [0, -0.02, 0], [Math.PI / 2, 0, 0], 'plastic');
        M.addTorus(group, 0.78, 0.028, 0xffd166, [0, -0.02, 0], [Math.PI / 2, 0, 0], 'metal');
        const mat = new THREE.Group();
        mat.position.set(0, 0, 0);
        mat.userData.mergeGroup = true;
        M.addCyl(mat, 0.8, 0.8, 0.045, 0x2f73d9, [0, -0.02, 0], [0, 0, 0], 'fabric');
        // Звезда на батуте в центре
        const st = M.star(mat, 0.34, 0xffd166, [0, 0.012, 0], 1);
        st.rotation.x = -Math.PI / 2;
        st.scale.set(1, 1, 0.12);
        group.add(mat);
        refs.mat = mat;
        break;
      }
      case 'vacuum': {
        // r=0.48, hh=0.16 — робот-пылесос высотой 0.32, origin в центре
        collider = { type: 'cylinder', hh: 0.16, r: 0.48 };
        bottomOffset = 0.16;
        M.addCyl(group, 0.48, 0.46, 0.24, 0xf4f7fb, [0, -0.02, 0], [0, 0, 0], 'plastic');
        M.addCyl(group, 0.44, 0.48, 0.08, 0x2c364c, [0, -0.13, 0], [0, 0, 0], 'plastic');
        M.addTorus(group, 0.455, 0.022, 0x38d9b8, [0, 0.05, 0], [Math.PI / 2, 0, 0], 'plastic');
        // Датчик-окно спереди (+Z)
        M.addRBox(group, 0.42, 0.1, 0.1, 0x1e2638, [0, -0.02, 0.44], [0, 0, 0], 0.04, 'plastic');
        M.addSphere(group, 0.035, 0x55b8ff, [0.1, -0.02, 0.49], [1, 1, 0.5], 'plastic');
        // Крышка круглая и кнопка пуска
        M.addCyl(group, 0.3, 0.32, 0.03, 0xdbe6f5, [0, 0.11, -0.02], [0, 0, 0], 'plastic');
        M.addCyl(group, 0.055, 0.055, 0.025, 0xff6b6b, [-0.12, 0.13, 0.14], [0, 0, 0], 'plastic');
        // Боковые щётки (вращаются)
        const brush = new THREE.Group();
        brush.position.set(0.36, -0.15, 0.3);
        brush.userData.mergeGroup = true;
        for (let i = 0; i < 5; i++) {
          const a = (i / 5) * Math.PI * 2;
          M.addRBox(brush, 0.16, 0.012, 0.03, 0xffd166, [Math.cos(a) * 0.07, 0, Math.sin(a) * 0.07], [0, -a, 0], 0.004, 'plastic');
        }
        group.add(brush);
        refs.brush = brush;
        const lidar = new THREE.Group();
        lidar.position.set(0.08, 0.13, -0.06);
        lidar.userData.mergeGroup = true;
        M.addCyl(lidar, 0.11, 0.11, 0.07, 0x38d9b8, [0, 0.03, 0], [0, 0, 0], 'plastic');
        M.addRBox(lidar, 0.12, 0.03, 0.03, 0x1b2436, [0, 0.04, 0.105], [0, 0, 0], 0.008, 'plastic');
        group.add(lidar);
        refs.lidar = lidar;
        break;
      }
      case 'fan': {
        // half [0.42, 0.72, 0.34] — напольный вентилятор высотой 1.45, origin в центре.
        // Обдув идёт вдоль локальной +Z, головка вентилятора в local y = +0.2 (0.92м от пола).
        collider = { type: 'cuboid', hx: 0.42, hy: 0.72, hz: 0.34 };
        bottomOffset = 0.72;
        M.addRBox(group, 0.82, 0.12, 0.64, 0x2f3c58, [0, -0.66, 0], [0, 0, 0], 0.055, 'plastic');
        M.addRBox(group, 0.64, 0.05, 0.5, 0x38d9b8, [0, -0.58, 0], [0, 0, 0], 0.02, 'plastic');
        M.addCyl(group, 0.065, 0.075, 0.82, 0xcbd6e6, [0, -0.18, 0], [0, 0, 0], 'metal');
        M.addRBox(group, 0.18, 0.14, 0.18, 0x38d9b8, [0, 0.2, -0.16], [0, 0, 0], 0.04, 'plastic');
        // Мотор-бочонок и кольца решётки вокруг оси Z
        const head = new THREE.Group();
        head.position.set(0, 0.2, 0.1);
        head.userData.mergeGroup = true;
        M.addCyl(head, 0.16, 0.18, 0.28, 0xffd166, [0, 0, -0.08], [Math.PI / 2, 0, 0], 'plastic');
        M.addTorus(head, 0.44, 0.028, 0x2f3c58, [0, 0, 0.12], [0, 0, 0], 'plastic');
        M.addTorus(head, 0.44, 0.024, 0x2f3c58, [0, 0, -0.1], [0, 0, 0], 'plastic');
        M.addTorus(head, 0.32, 0.013, 0x8b9ab2, [0, 0, 0.13], [0, 0, 0], 'metal');
        M.addTorus(head, 0.19, 0.013, 0x8b9ab2, [0, 0, 0.135], [0, 0, 0], 'metal');
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * Math.PI;
          M.addRBox(head, 0.88, 0.016, 0.016, 0x7b8ba3, [0, 0, 0.14], [0, 0, a], 0.005, 'metal');
        }
        group.add(head);
        // Пропеллер (крутится вокруг Z)
        const rotor = new THREE.Group();
        rotor.position.set(0, 0.2, 0.17);
        rotor.userData.mergeGroup = true;
        M.addSphere(rotor, 0.085, 0xff6b6b, [0, 0, 0.03], [1, 1, 0.8], 'plastic');
        for (let b = 0; b < 4; b++) {
          const a = (b / 4) * Math.PI * 2;
          const bladeHolder = new THREE.Group();
          bladeHolder.rotation.z = a;
          M.addSphere(bladeHolder, 0.15, b % 2 ? 0x38d9b8 : 0x28c4a4, [0, 0.2, 0], [0.6, 1.35, 0.14], 'plastic');
          rotor.add(bladeHolder);
        }
        group.add(rotor);
        refs.rotor = rotor;
        break;
      }
      case 'chicken_box': {
        // Ящик с курами, half [0.56, 0.42, 0.48]
        collider = { type: 'cuboid', hx: 0.56, hy: 0.42, hz: 0.48 };
        bottomOffset = 0.42;
        M.addRBox(group, 1.12, 0.84, 0.96, 0xd79a56, [0, 0, 0], [0, 0, 0], 0.05, 'matte');
        // Тёмные прорези-окна с куриными мордочками внутри (спереди и сбоку)
        M.addRBox(group, 0.86, 0.34, 0.04, 0x3a2b1f, [0, 0.06, 0.475], [0, 0, 0], 0.01, 'matte');
        for (const dx of [-0.26, 0, 0.26]) {
          M.addSphere(group, 0.11, 0xfffaf0, [dx, 0.05, 0.49], [1, 1, 0.45], 'fabric');
          M.addSphere(group, 0.032, 0xe53935, [dx, 0.14, 0.51], [1.2, 1, 0.6], 'fabric');
          M.addCone(group, 0.028, 0.06, 0xffa726, [dx, 0.05, 0.535], [Math.PI / 2, 0, 0], 'plastic');
          M.addSphere(group, 0.018, 0x1a202c, [dx - 0.045, 0.075, 0.53], [1, 1, 1], 'plastic');
          M.addSphere(group, 0.018, 0x1a202c, [dx + 0.045, 0.075, 0.53], [1, 1, 1], 'plastic');
        }
        for (const y of [-0.26, 0.27]) {
          M.addRBox(group, 1.16, 0.11, 1.0, 0xc48743, [0, y, 0], [0, 0, 0], 0.02, 'matte');
        }
        for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
          M.addRBox(group, 0.09, 0.8, 0.09, 0xb67938, [sx * 0.54, 0, sz * 0.46], [0, 0, 0], 0.02, 'matte');
        }
        // Боковые вентиляционные отверстия (тёмные бруски)
        for (const sx of [-1, 1]) for (let k = 0; k < 3; k++) {
          M.addRBox(group, 0.04, 0.06, 0.5, 0x4a3421, [sx * 0.555, -0.12 + k * 0.12, 0], [0, 0, 0], 0.01, 'matte');
        }
        // Съёмная крышка
        const lid = new THREE.Group();
        lid.position.set(0, 0.42, -0.48);
        lid.userData.mergeGroup = true;
        M.addRBox(lid, 1.16, 0.08, 1.02, 0xe0a962, [0, 0.03, 0.48], [0, 0, 0], 0.03, 'matte');
        M.addRBox(lid, 0.36, 0.06, 0.1, 0x8a5a2b, [0, 0.09, 0.48], [0, 0, 0], 0.02, 'matte');
        // Соломинки торчат из-под крышки
        for (let s = 0; s < 5; s++) {
          M.addCapsule(lid, 0.012, 0.16, 0xf4d35e, [-0.4 + s * 0.2, -0.02, 0.85 + (s % 2) * 0.05], [0.6, 0, (s - 2) * 0.3], [1, 1, 1], 'fabric');
        }
        group.add(lid);
        refs.lid = lid;
        break;
      }
      case 'catapult': {
        // half [0.72, 0.5, 0.62] — origin в центре рамы, колёса внизу на -0.5, стреляет в +Z!
        collider = { type: 'cuboid', hx: 0.72, hy: 0.5, hz: 0.62 };
        bottomOffset = 0.5;
        const wood = 0xb87840, woodDark = 0x7e4f2a, metalC = 0x5c687a;
        // Рама на полу (низ -0.44)
        for (const sx of [-1, 1]) {
          M.addRBox(group, 0.16, 0.16, 1.2, wood, [sx * 0.48, -0.32, 0], [0, 0, 0], 0.035, 'matte');
        }
        for (const z of [-0.45, 0.45]) {
          M.addRBox(group, 1.14, 0.14, 0.14, woodDark, [0, -0.3, z], [0, 0, 0], 0.03, 'matte');
        }
        // Колёса сбоку вдоль X
        for (const sx of [-1, 1]) {
          for (const z of [-0.42, 0.42]) {
            const wx = sx * 0.68;
            M.addCyl(group, 0.21, 0.21, 0.1, woodDark, [wx, -0.29, z], [0, 0, Math.PI / 2], 'matte');
            M.addCyl(group, 0.075, 0.075, 0.14, 0xffd166, [wx, -0.29, z], [0, 0, Math.PI / 2], 'metal');
            for (let s = 0; s < 4; s++) {
              const a = (s / 4) * Math.PI;
              M.addRBox(group, 0.04, 0.34, 0.035, 0xd9a05b, [wx + sx * 0.055, -0.29, z], [a, 0, 0], 0.01, 'matte');
            }
          }
        }
        // U-образные стойки кронштейна
        for (const sx of [-1, 1]) {
          M.addRBox(group, 0.14, 0.62, 0.16, wood, [sx * 0.38, 0.02, 0.02], [0.08, 0, 0], 0.03, 'matte');
        }
        M.addCyl(group, 0.05, 0.05, 0.92, metalC, [0, 0.28, -0.02], [0, 0, Math.PI / 2], 'metal');
        // Балка рычага (`arm` — поворотная группа вокруг оси X!)
        const arm = new THREE.Group();
        arm.position.set(0, 0.26, -0.02);
        arm.rotation.x = -0.72; // взведённое положение: рычаг откинут назад вверх
        arm.userData.mergeGroup = true;
        M.addRBox(arm, 0.13, 0.13, 1.08, wood, [0, 0, -0.25], [0, 0, 0], 0.03, 'matte');
        // Чаша-лоток на конце рычага (впереди по -Z в локалах рычага)
        M.addCyl(arm, 0.21, 0.14, 0.12, 0x3b475e, [0, 0.08, -0.68], [0, 0, 0], 'metal');
        M.addSphere(arm, 0.11, 0xff6b6b, [0, 0.15, -0.68], [1, 1, 1], 'plastic'); // снаряд в чаше
        // Портретная метка красной краской на чаше
        group.add(arm);
        refs.arm = arm;
        refs.armRestAngle = -0.72;
        // Дуга прицела (7 светящихся шариков по параболе вперёд в +Z) — красиво показывает траекторию
        const arc = new THREE.Group();
        arc.userData.mergeGroup = true;
        for (let i = 1; i <= 7; i++) {
          const u = i / 7;
          const zz = 0.35 + u * 2.85;
          const yy = 0.12 + Math.sin(u * Math.PI) * 1.25 + u * 0.35;
          M.addSphere(arc, 0.055 + (i % 2) * 0.018, i === 7 ? 0xff5f5f : 0xffe066, [0, yy, zz], [1, 1, 1], 'emissive');
        }
        group.add(arc);
        refs.aimArc = arc;
        // Механизм натяжения
        M.addCyl(group, 0.16, 0.16, 0.66, woodDark, [0, -0.14, 0.4], [0, 0, Math.PI / 2], 'matte');
        break;
      }
      case 'confetti': {
        // r = 0.43, hh = 0.6 — цилиндрическая пушка с рогаткой/дулом, origin в центре
        collider = { type: 'cylinder', hh: 0.6, r: 0.43 };
        bottomOffset = 0.6;
        // Основание и стойка (вниз до -0.6)
        M.addCyl(group, 0.43, 0.47, 0.16, 0x293247, [0, -0.52, 0], [0, 0, 0], 'plastic');
        M.addCyl(group, 0.09, 0.12, 0.46, 0x59657a, [0, -0.25, 0], [0, 0, 0], 'metal');
        // Сам бочонок пушки — под углом 40° вверх в сторону +Z, стоит на опоре
        const barrel = new THREE.Group();
        barrel.position.set(0, 0.22, 0);
        barrel.rotation.x = 0.68; // наклон вперёд (+Z): локальная +Y направлена вперёд и вверх
        barrel.userData.mergeGroup = true;
        M.addCyl(barrel, 0.26, 0.22, 0.88, 0xee3f52, [0, 0.05, 0], [0, 0, 0], 'metal');
        for (const yy of [-0.3, -0.02, 0.26]) {
          M.addTorus(barrel, 0.235 + (yy + 0.3) * 0.04, 0.028, 0xffd166, [0, yy, 0], [Math.PI / 2, 0, 0], 'metal');
        }
        M.addTorus(barrel, 0.265, 0.04, 0xffd166, [0, 0.49, 0], [Math.PI / 2, 0, 0], 'metal');
        M.addCyl(barrel, 0.23, 0.23, 0.03, 0x2d1e33, [0, 0.485, 0], [0, 0, 0], 'matte');
        // Звёздочки декор на боках (2 маленькие звезды)
        const st = M.star(barrel, 0.14, 0xffd166, [0, 0.05, 0.245], 1);
        st.scale.z = 0.5;
        group.add(barrel);
        refs.barrel = barrel;
        refs.muzzleLocal = new THREE.Vector3(0, 0.54, 0);
        // Ручка пружины сбоку
        M.addRBox(group, 0.22, 0.06, 0.08, 0xffd166, [0.28, 0.12, -0.06], [0, 0, 0], 0.02, 'metal');
        break;
      }
      case 'pigeons': {
        // Скворечник/голубятня, half [0.55, 0.6, 0.45], origin по центру, дно -0.6
        collider = { type: 'cuboid', hx: 0.55, hy: 0.6, hz: 0.45 };
        bottomOffset = 0.6;
        // Деревянные ножки от -0.6 до -0.36
        for (const sx of [-1, 1]) for (const sz of [-1, 1]) M.addRBox(group, 0.1, 0.24, 0.1, 0x7a4d29, [sx * 0.42, -0.48, sz * 0.33], [0, 0, 0], 0.025, 'matte');
        M.addRBox(group, 1.1, 0.08, 0.9, 0x9b6338, [0, -0.37, 0], [0, 0, 0], 0.02, 'matte');
        // Стенки будки
        M.addRBox(group, 1.04, 0.78, 0.84, 0x4f9be8, [0, 0.04, 0], [0, 0, 0], 0.04, 'matte');
        // Два яруса отверстий? 3 отверстия в ряд спереди
        for (const dx of [-0.32, 0, 0.32]) {
          M.addCyl(group, 0.12, 0.12, 0.06, 0x1f2838, [dx, 0.12, 0.41], [Math.PI / 2, 0, 0], 'matte');
          M.addTorus(group, 0.12, 0.018, 0xfff1d6, [dx, 0.12, 0.445], [0, 0, 0], 'matte');
          M.addCyl(group, 0.018, 0.018, 0.18, 0xd79b62, [dx, 0.0, 0.52], [Math.PI / 2, 0, 0], 'matte');
        }
        // Скатная крыша двухскатная (две наклонные доски + конёк)
        for (const s of [-1, 1]) {
          M.addRBox(group, 0.68, 0.07, 1.0, 0xef5350, [s * 0.28, 0.56, 0], [0, 0, -s * 0.52], 0.025, 'matte');
        }
        // Треугольный фронтон спереди/сзади — скрыть в пирамиде сфер/досок простым блоком
        M.addCyl(group, 0.06, 0.06, 1.0, 0xfff1d6, [0, 0.71, 0], [Math.PI / 2, 0, 0], 'matte');
        // Голуби выглядывают — головы в mergeGroup группе `peeking`
        const peek = new THREE.Group();
        peek.position.set(0, 0, 0);
        peek.userData.mergeGroup = true;
        for (const dx of [-0.32, 0.32]) {
          M.addSphere(peek, 0.095, 0x8d99ae, [dx, 0.12, 0.43], [1, 1, 1], 'fabric');
          M.addCone(peek, 0.028, 0.07, 0xffb703, [dx, 0.11, 0.53], [Math.PI / 2, 0, 0], 'plastic');
          M.addSphere(peek, 0.018, 0xff9f1c, [dx + 0.05, 0.145, 0.5], [1, 1, 1], 'plastic');
        }
        group.add(peek);
        refs.peek = peek;
        break;
      }
      case 'magnet': {
        // Подкова открыта в +Z (силовые полюса впереди), half [0.4, 0.43, 0.18]
        collider = { type: 'cuboid', hx: 0.4, hy: 0.43, hz: 0.18 };
        bottomOffset = 0.43;
        // U-образная подкова из U-торуса (дуга от PI до 2PI? Мы хотим чашу сзади в -Z и два полюса вперёд в +Z).
        const mg = new THREE.Group();
        mg.userData.mergeGroup = true;
        // Дуга вокруг задней части: углы от PI до 2PI в плоскости XY, если повернуть на -PI/2 вокруг X и сместить — проще собрать из цилиндров и тора:
        M.addTorus(mg, 0.29, 0.095, 0xe63946, [0, -0.02, -0.02], [Math.PI / 2, 0, 0], 'plastic', Math.PI);
        // Сделаем чистую подкову в плоскости XY открытой вверх (+Z после поворота всей модели) — используем простую ориентацию:
        mg.clear();
        // Дуга в плоскости XZ: торус в плоскости XY повёрнут rotation.x = PI/2 даёт кольцо в XZ. Хотим дугу в задней половине (-Z): углы от PI до 2PI в XZ (cos в X, sin в Z).
        // Вместо сложных углов соберём подкову из 2 толстых прямых ножек вдоль Z + полукруглой перемычки сзади через Tube!
        M.addTube(mg, [[-0.28, 0, 0.28], [-0.28, 0, -0.12], [-0.2, 0, -0.3], [0, 0, -0.38], [0.2, 0, -0.3], [0.28, 0, -0.12], [0.28, 0, 0.28]], 0.095, 0xe63946, false, 'plastic', 32);
        // Плоские серебристые наконечники-полюса впереди (+Z)
        for (const s of [-1, 1]) {
          M.addRBox(mg, 0.17, 0.2, 0.14, 0xd7e1ef, [s * 0.28, 0, 0.31], [0, 0, 0], 0.03, 'metal');
          M.addRBox(mg, 0.15, 0.12, 0.03, 0x334155, [s * 0.28, 0, 0.385], [0, 0, 0], 0.01, 'metal');
        }
        // Белые полоски на красном корпусе
        for (const s of [-1, 1]) M.addRBox(mg, 0.2, 0.03, 0.04, 0xffffff, [s * 0.28, 0.09, 0.05], [0, 0, 0], 0.008, 'plastic');
        // Подложка плоская (поэтому её halfH в Y?!) — ВНИМАНИЕ: модель построена плоско в XZ!
        // Но спецификация item.half = [0.4, 0.43, 0.18] — значит подкова стоит ВЕРТИКАЛЬНО в плоскости XY (высота 0.86 по Y, толщина 0.36 по Z)!
        // Перевернём внутреннюю группу mg так, чтобы магнит стоял вертикально: ножки идут по Y, дуга снизу (-Y), полюса смотрят вверх, а лицо с буквой «N/S» — в +Z!
        mg.rotation.x = -Math.PI / 2; // локальная +Z магнита теперь смотрит вверх (+Y)? Проверим: (0,0,1) при rx=-PI/2 -> (0, +1, 0). Да!
        mg.position.set(0, 0, 0);
        group.add(mg);
        refs.magnetInner = mg;
        // Маленькая подставка/магнитный блок снизу (нижняя дуга на y=-0.43 — ножки идут вверх до +0.38!)
        break;
      }
      case 'gravity_gun': {
        // Поляризационный излучатель на треноге, half [0.52, 0.53, 0.62], origin по центру, стреляет в +Z
        collider = { type: 'cuboid', hx: 0.52, hy: 0.53, hz: 0.62 };
        bottomOffset = 0.53;
        M.addRBox(group, 0.94, 0.24, 1.0, 0x4c3b8e, [0, -0.41, 0], [0, 0, 0], 0.08, 'plastic');
        M.addRBox(group, 0.84, 0.06, 0.9, 0xa78bfa, [0, -0.28, 0], [0, 0, 0], 0.025, 'plastic');
        for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
          M.addSphere(group, 0.09, 0x25213b, [sx * 0.36, -0.47, sz * 0.38], [1, 0.7, 1], 'plastic');
        }
        // Центральный корпус-конус с катушками в +Z
        M.addCyl(group, 0.28, 0.38, 0.76, 0x6c53c7, [0, 0.06, -0.04], [Math.PI / 2, 0, 0], 'metal');
        for (const z of [-0.2, -0.04, 0.12]) {
          M.addTorus(group, 0.33 - (z + 0.2) * 0.2, 0.028, 0x38d9b8, [0, 0.06, z], [0, 0, 0], 'metal');
        }
        // Три гироскопических кольца спереди (вращаются!)
        const rings = new THREE.Group();
        rings.position.set(0, 0.06, 0.4);
        rings.userData.mergeGroup = true;
        M.addTorus(rings, 0.36, 0.028, 0xd8b4fe, [0, 0, 0], [0, 0.3, 0], 'metal');
        M.addTorus(rings, 0.26, 0.024, 0x38d9b8, [0, 0, 0], [0.3, 0, 0], 'metal');
        M.addSphere(rings, 0.13, this.materials.emissive(0xb56bff, 1.4), [0, 0, 0], [1, 1, 1], 'emissive');
        group.add(rings);
        refs.rings = rings;
        // Светящееся ядро наверху и индикатор
        M.addCyl(group, 0.12, 0.12, 0.05, 0x1f1a33, [-0.25, -0.26, -0.3], [0, 0, 0], 'plastic');
        M.addSphere(group, 0.05, 0x38d9b8, [-0.25, -0.23, -0.3], [1, 0.5, 1], 'plastic');
        break;
      }
      case 'ufo': {
        // Летающая тарелка r=1.05, hh=0.35, origin по центру диска (y=0). CEILING — присасывается к потолку!
        collider = { type: 'cylinder', hh: 0.28, r: 1.02 };
        bottomOffset = 0.32;
        // Блестящий корпус тарелки — два сплюснутых тора/полусферы (lathe с красивым профилем)
        const disc = M.lathe([[0.0, -0.2], [0.45, -0.22], [0.95, -0.06], [1.08, 0.02], [0.92, 0.09], [0.42, 0.19], [0.0, 0.2]], 0xcfd8e6, [1, 1, 1], 28);
        disc.material = this.materials.color(0xcfd8e6, 'metal');
        group.add(disc);
        // Светящееся неоновое кольцо по ободу
        const lightsMat = this.materials.emissive(0x7bffb2, 1.6).clone();
        lightsMat.userData.preserveMaterial = true; lightsMat.userData.ownedMaterial = true;
        refs.lightsMat = lightsMat;
        M.addTorus(group, 1.02, 0.038, lightsMat, [0, 0.03, 0], [Math.PI / 2, 0, 0], 'emissive');
        // Огни по периметру (статичные цветные плашки внутри вращающегося кольца)
        const ring = new THREE.Group();
        ring.userData.mergeGroup = true;
        for (let i = 0; i < 12; i++) {
          const a = (i / 12) * Math.PI * 2;
          const colors = [0xff5fa2, 0xffd166, 0x38d9b8];
          M.addSphere(ring, 0.075, this.materials.emissive(colors[i % 3], 1.4), [Math.cos(a) * 0.98, 0.05, Math.sin(a) * 0.98], [1, 1, 1], 'emissive');
        }
        // Цветные точки сделаем одним материалом без потери яркости
        group.add(ring);
        refs.ring = ring;
        // Стеклянный купол сверху (не смешивается — материал стекла)
        const domeMat = this.materials.glass(0x8ef8e8, 0.32).clone();
        domeMat.userData.preserveMaterial = true; domeMat.userData.ownedMaterial = true;
        refs.domeMat = domeMat;
        const dome = new THREE.Mesh(this.M.sphere(1, 18, 12), domeMat);
        dome.scale.set(0.5, 0.36, 0.5);
        dome.position.set(0, 0.17, 0);
        dome.userData.dynamic = true;
        group.add(dome);
        // Инопланетянин-пилот под куполом!
        M.addCapsule(group, 0.14, 0.08, 0x78e65c, [0, 0.13, 0], [0, 0, 0], [1, 1, 1], 'plastic');
        M.addSphere(group, 0.21, 0x86f268, [0, 0.27, 0], [1.05, 0.95, 1], 'plastic');
        for (const s of [-1, 1]) {
          M.addSphere(group, 0.075, 0x16202e, [s * 0.095, 0.28, 0.16], [0.85, 1.15, 0.6], 'plastic');
        }
        // Нижнее сопло-стабилизатор
        M.addCyl(group, 0.32, 0.22, 0.12, 0x55627a, [0, -0.23, 0], [0, 0, 0], 'metal');
        // Луч трактора — отдельный конус вниз от тарелки (скрыт пока не активен)
        const beamGeo = new THREE.ConeGeometry(1.9, 6.2, 24, 1, true);
        beamGeo.translate(0, -3.1, 0);
        beamGeo.userData.ownedByMesh = true;
        const beamMat = new THREE.MeshBasicMaterial({ color: 0x7bffb2, transparent: true, opacity: 0.2, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending });
        const beam = new THREE.Mesh(beamGeo, beamMat);
        beam.position.set(0, -0.22, 0);
        beam.userData.neverMerge = true;
        beam.userData.ownedMaterial = true;
        beam.visible = false;
        group.add(beam);
        refs.beam = beam;
        break;
      }
      case 'black_hole': {
        // Чёрная дыра r=0.46, origin в центре сферы
        collider = { type: 'ball', r: 0.46 };
        bottomOffset = 0.46;
        M.addSphere(group, 0.42, 0x140d2b, [0, 0, 0], [1, 1, 1], 'plastic');
        M.addTorus(group, 0.45, 0.025, 0xa855f7, [0, 0, 0], [0.4, 0.2, 0], 'plastic');
        // Огненно-фиолетовый диск аккреции (отдельно крутится)
        const disk = new THREE.Group();
        disk.userData.mergeGroup = true;
        disk.rotation.set(0.35, 0, -0.25);
        M.addTorus(disk, 0.56, 0.055, 0xff9f43, [0, 0, 0], [Math.PI / 2, 0, 0], 'emissive');
        M.addTorus(disk, 0.72, 0.032, 0xd946ef, [0, 0, 0], [Math.PI / 2, 0, 0], 'emissive');
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2;
          M.addSphere(disk, 0.045, 0xfde047, [Math.cos(a) * 0.65, 0, Math.sin(a) * 0.65], [1, 1, 1], 'emissive');
        }
        group.add(disk);
        refs.disk = disk;
        break;
      }
      default: {
        M.addSphere(group, spec.radius || 0.3, spec.color || 0xffd166, [0, 0, 0], [1, 1, 1], 'plastic');
      }
    }

    // Исправим плоскую подкову `magnet` — после поворота mg.rotation.x=-PI/2 проверим высоту
    if (spec.id === 'magnet') {
      // Пересоберём magnet чисто и прозрачно: уберём кривую группу mg и сделаем ровную подкову вертикально в XY
      group.clear();
      const mg2 = new THREE.Group();
      mg2.userData.mergeGroup = true;
      // Дуга снизу в плоскости XY (углы от PI до 2*PI: (cos a * R, sin a * R - ...) — проверим: a=PI -> x=-R, y=0; a=1.5PI -> x=0, y=-R; a=2PI -> x=R, y=0). Дуга снизу, ножки идут вверх!
      M.addTube(mg2, [
        [-0.28, 0.28, 0], [-0.28, -0.02, 0], [-0.2, -0.25, 0], [0, -0.33, 0], [0.2, -0.25, 0], [0.28, -0.02, 0], [0.28, 0.28, 0]
      ], 0.1, 0xe63946, false, 'plastic', 28);
      // Серебряные полюса наверху (+Y) — но чтобы магнит можно было ставить на стену магнитной стороной,
      // сделаем плоскую шайбу-магнит с буквами? Нет — полюса подковы смотрят в +Y (вверх), на стене повернём.
      for (const s of [-1, 1]) {
        M.addRBox(mg2, 0.2, 0.14, 0.22, 0xdbe5f2, [s * 0.28, 0.31, 0], [0, 0, 0], 0.03, 'metal');
      }
      // Обмотка по центру дуги и буква «М» из двух красных полосок — красиво и просто
      M.addRBox(mg2, 0.2, 0.05, 0.23, 0xffd166, [0, -0.3, 0], [0, 0, 0], 0.015, 'metal');
      group.add(mg2);
      // Для подковы высота (от -0.38 до +0.38 = 0.76), а нижняя точка -0.38
      bottomOffset = 0.43;
      collider = { type: 'cuboid', hx: 0.4, hy: 0.42, hz: 0.15 };
      refs.magnetInner = mg2;
    }

    // Уберём возможные пустые мусорные группы из fan rotor выше, затем сливаем.
    this.finalizeModel(group, true);
    group.userData.bottomOffset = bottomOffset;
    group.userData.collider = collider;
    group.userData.refs = refs;
    group.userData.forward = forward;
    return { group, spec, bottomOffset, collider, forward: forward.clone(), refs };
  }

  // ======================================= ПРОПСЫ УРОВНЕЙ (26 kind) =======================================
  // Возвращает { group, hy, collider, mass, restitution, metal, tags }
  createProp(kind, opts = {}) {
    const M = this.M;
    const Mx = this.M;
    const mat = this.materials;
    const group = new THREE.Group();
    group.name = `Prop_${kind}`;
    group.userData.propKind = kind;

    const variant = opts.variant || 0;
    let hy = 0.2;
    let collider = null;
    let mass = 2;
    let restitution = 0.25;
    let metal = !!opts.metal;
    const tags = [];
    const refs = {};
    const inner = new THREE.Group(); // модель может быть отсчитана от пола — сдвигаем inner так, чтобы центр модели был в (0,0,0)
    group.add(inner);

    switch (kind) {
      case 'wrench': {
        hy = 0.05;
        collider = { type: 'cuboid', hx: 0.25, hy: 0.045, hz: 0.075 };
        metal = true; mass = 2.4; tags.push('metal', 'tool');
        const wg = new THREE.Group();
        wg.rotation.y = Math.PI / 2; // лежит вдоль X внутри inner? Оставим длину вдоль X напрямую
        wg.rotation.y = 0;
        wg.userData.mergeGroup = true;
        M.addRBox(wg, 0.36, 0.05, 0.075, 0xb8c4d4, [0, 0, 0], [0, 0, 0], 0.02, 'metal');
        M.addTorus(wg, 0.06, 0.026, 0xb8c4d4, [-0.2, 0, 0], [Math.PI / 2, 0, 0], 'metal');
        M.addRBox(wg, 0.11, 0.05, 0.045, 0xb8c4d4, [0.2, 0, 0.07], [0, -0.3, 0], 0.012, 'metal');
        M.addRBox(wg, 0.11, 0.05, 0.045, 0xb8c4d4, [0.2, 0, -0.07], [0, 0.3, 0], 0.012, 'metal');
        group.add(wg);
        break;
      }
      case 'paint_can': {
        hy = 0.21;
        collider = { type: 'cylinder', hh: 0.2, r: 0.175 };
        metal = true; mass = 4.5; restitution = 0.3; tags.push('paint_container', 'metal');
        const col = [0x3b82f6, 0xff7043, 0x8b5cf6, 0x22c55e][variant % 4];
        M.addCyl(group, 0.175, 0.16, 0.4, col, [0, 0, 0], [0, 0, 0], 'metal');
        M.addTorus(group, 0.172, 0.015, 0xdbe4ee, [0, 0.195, 0], [Math.PI / 2, 0, 0], 'metal');
        M.addCyl(group, 0.158, 0.158, 0.015, 0x58e83a, [0, 0.198, 0], [0, 0, 0], 'plastic');
        M.addCyl(group, 0.165, 0.15, 0.2, 0xfff6e5, [0, -0.02, 0], [0, 0, 0], 'plastic');
        M.addRBox(group, 0.16, 0.07, 0.04, 0x58e83a, [0, -0.02, 0.16], [0, 0, 0], 0.015, 'plastic');
        M.addTorus(group, 0.18, 0.01, 0xcbd5e1, [0, 0.18, 0], [0, 0, 0], 'metal', Math.PI);
        break;
      }
      case 'paint_bucket_static': {
        // Большое ведро на полках — полувысота 0.21 (совпадает с вычислением подставок)
        hy = 0.21;
        collider = { type: 'cylinder', hh: 0.2, r: 0.2 };
        metal = true; mass = 8; restitution = 0.22; tags.push('paint', 'paint_container', 'metal', 'bucket');
        M.addCyl(group, 0.2, 0.165, 0.42, 0xef4444, [0, 0, 0], [0, 0, 0], 'metal');
        M.addTorus(group, 0.2, 0.018, 0xf8fafc, [0, 0.205, 0], [Math.PI / 2, 0, 0], 'metal');
        M.addCyl(group, 0.182, 0.182, 0.02, 0x4fe337, [0, 0.202, 0], [0, 0, 0], 'plastic');
        M.addCyl(group, 0.18, 0.15, 0.2, 0xfff8eb, [0, -0.01, 0], [0, 0, 0], 'plastic');
        M.addRBox(group, 0.18, 0.09, 0.03, 0x3bc925, [0, -0.01, 0.175], [0, 0, 0], 0.015, 'plastic');
        for (const [a, len] of [[0.2, 0.18], [1.4, 0.24], [3.5, 0.16], [5.1, 0.2]]) {
          M.addCapsule(group, 0.022, len, 0x58e83a, [Math.cos(a) * 0.198, 0.18 - len * 0.5, Math.sin(a) * 0.198], [0, 0, 0], [1, 1, 1], 'plastic');
        }
        M.addTorus(group, 0.2, 0.012, 0xcbd5e1, [0, 0.2, 0], [0, 0, 0], 'metal', Math.PI);
        break;
      }
      case 'book': {
        hy = 0.055;
        collider = { type: 'cuboid', hx: 0.16, hy: 0.052, hz: 0.21 };
        mass = 1.3; restitution = 0.2; tags.push('lightish');
        const cols = [0xe11d48, 0x2563eb, 0x059669, 0xd97706, 0x7c3aed, 0x0e7490];
        const c = cols[variant % cols.length];
        M.addRBox(group, 0.32, 0.1, 0.42, c, [0, 0, 0], [0, 0, 0], 0.018, 'fabric');
        M.addRBox(group, 0.29, 0.075, 0.39, 0xfff8e7, [0.012, 0, 0.012], [0, 0, 0], 0.01, 'fabric');
        M.addRBox(group, 0.18, 0.012, 0.24, 0xffd166, [0, 0.053, 0], [0, 0, 0], 0.004, 'fabric');
        break;
      }
      case 'mug': {
        hy = 0.1;
        collider = { type: 'cylinder', hh: 0.09, r: 0.1 };
        mass = 0.9; restitution = 0.3; tags.push('ceramic');
        const c = [0x55b8ff, 0xff85bb, 0xffd166, 0x7dde67][variant % 4];
        M.addCyl(group, 0.1, 0.088, 0.19, c, [0, -0.01, 0], [0, 0, 0], 'plastic');
        M.addCyl(group, 0.086, 0.086, 0.01, 0x5b3525, [0, 0.075, 0], [0, 0, 0], 'plastic');
        M.addTorus(group, 0.055, 0.018, c, [0.105, -0.005, 0], [0, 0, 0], 'plastic');
        break;
      }
      case 'paper': {
        hy = 0.04;
        collider = { type: 'cuboid', hx: 0.16, hy: 0.038, hz: 0.18 };
        mass = 0.35; restitution = 0.15; tags.push('light', 'paper');
        for (let i = 0; i < 3; i++) {
          M.addRBox(group, 0.31 - i * 0.02, 0.022, 0.35 - i * 0.03, 0xfffcf4, [(i - 1) * 0.025, -0.022 + i * 0.025, (i % 2 - 0.5) * 0.03], [0.04 * i, (i - 1) * 0.2, -0.05 * i], 0.008, 'fabric');
        }
        break;
      }
      case 'fitball': {
        hy = 0.4;
        collider = { type: 'ball', r: 0.39 };
        mass = 2.4; restitution = 0.86; tags.push('fitball', 'bouncy');
        const c = [0xff5f8f, 0x38bdf8, 0xa855f7][variant % 3];
        M.addSphere(group, 0.41, c, [0, 0, 0], [1, 1, 1], 'plastic');
        M.addTorus(group, 0.408, 0.016, 0xffffff, [0, 0, 0], [Math.PI / 2, 0, 0], 'plastic');
        M.addTorus(group, 0.408, 0.014, 0xffffff, [0, 0, 0], [0, 0, 0], 'plastic');
        break;
      }
      case 'dumbbell': {
        hy = 0.13;
        collider = { type: 'cuboid', hx: 0.3, hy: 0.125, hz: 0.12 };
        mass = 8; restitution = 0.25; metal = true; tags.push('metal', 'heavy');
        M.addCyl(group, 0.03, 0.03, 0.5, 0xb8c4d4, [0, 0, 0], [0, 0, Math.PI / 2], 'metal');
        for (const s of [-1, 1]) {
          for (const [ox, r] of [[s * 0.21, 0.125], [s * 0.27, 0.11]]) {
            M.addCyl(group, r, r, 0.06, 0x283247, [ox, 0, 0], [0, 0, Math.PI / 2], 'metal');
          }
          M.addCyl(group, 0.05, 0.05, 0.03, 0xff6b6b, [s * 0.31, 0, 0], [0, 0, Math.PI / 2], 'plastic');
        }
        break;
      }
      case 'barbell': {
        hy = 0.15;
        collider = { type: 'cuboid', hx: 0.95, hy: 0.15, hz: 0.15 };
        mass = 32; restitution = 0.2; metal = true; tags.push('metal', 'heavy');
        M.addCyl(group, 0.028, 0.028, 1.85, 0xcbd5e1, [0, 0, 0], [0, 0, Math.PI / 2], 'metal');
        for (const s of [-1, 1]) {
          M.addCyl(group, 0.15, 0.15, 0.08, 0x1e293b, [s * 0.74, 0, 0], [0, 0, Math.PI / 2], 'metal');
          M.addCyl(group, 0.12, 0.12, 0.06, 0xef4444, [s * 0.82, 0, 0], [0, 0, Math.PI / 2], 'metal');
          M.addCyl(group, 0.04, 0.04, 0.03, 0xffd166, [s * 0.87, 0, 0], [0, 0, Math.PI / 2], 'metal');
        }
        break;
      }
      case 'bottle': {
        hy = 0.25;
        collider = { type: 'cylinder', hh: 0.24, r: 0.1 };
        mass = 1.1; restitution = 0.3; tags.push('bottle');
        const c = [0x2e9e5b, 0x38a3e8, 0xcf6a2c][variant % 3];
        M.addCyl(group, 0.1, 0.1, 0.34, c, [0, -0.08, 0], [0, 0, 0], 'plastic');
        M.addCyl(group, 0.045, 0.095, 0.1, c, [0, 0.14, 0], [0, 0, 0], 'plastic');
        M.addCyl(group, 0.043, 0.043, 0.08, c, [0, 0.225, 0], [0, 0, 0], 'plastic');
        M.addCyl(group, 0.048, 0.048, 0.04, 0xffd166, [0, 0.265, 0], [0, 0, 0], 'metal'); // top at 0.285 (tiny overhang ok -> visual shifted down)
        M.addCyl(group, 0.103, 0.103, 0.11, 0xfff7e2, [0, -0.06, 0], [0, 0, 0], 'plastic');
        M.addCyl(group, 0.105, 0.105, 0.035, 0xe63946, [0, -0.06, 0], [0, 0, 0], 'plastic');
        break;
      }
      case 'pillow': {
        hy = 0.055;
        collider = { type: 'cuboid', hx: 0.23, hy: 0.055, hz: 0.21 };
        mass = 0.7; restitution = 0.35; tags.push('soft');
        const c = [0xffc857, 0x7dd3fc, 0xf9a8d4, 0xa7f3d0][variant % 4];
        M.addRBox(group, 0.46, 0.11, 0.42, c, [0, 0, 0], [0, 0, 0], 0.05, 'fabric');
        M.addTorus(group, 0.21, 0.01, 0xfffaf0, [0, 0, 0], [Math.PI / 2, 0, 0], 'fabric');
        M.addSphere(group, 0.024, 0xfffaf0, [0, 0.052, 0], [1, 0.4, 1], 'fabric');
        break;
      }
      case 'pizza': {
        hy = 0.045;
        collider = { type: 'cylinder', hh: 0.04, r: 0.24 };
        mass = 0.8; restitution = 0.15; tags.push('food', 'pizza');
        M.addCyl(group, 0.24, 0.24, 0.03, 0xdca968, [0, -0.025, 0], [0, 0, 0], 'matte'); // поднос пиццы
        M.addCyl(group, 0.215, 0.2, 0.045, 0xf5b942, [0, 0, 0], [0, 0, 0], 'matte');
        M.addTorus(group, 0.2, 0.038, 0xc9843b, [0, 0.02, 0], [Math.PI / 2, 0, 0], 'matte');
        for (let i = 0; i < 7; i++) {
          const a = (i / 7) * Math.PI * 2;
          const r = i === 6 ? 0 : 0.11;
          M.addCyl(group, 0.036, 0.036, 0.012, 0xd63031, [Math.cos(a) * r, 0.028, Math.sin(a) * r], [0, 0, 0], 'plastic');
        }
        break;
      }
      case 'box': {
        hy = 0.25;
        collider = { type: 'cuboid', hx: 0.25, hy: 0.25, hz: 0.25 };
        mass = 2.2; restitution = 0.18; tags.push('box');
        const c = [0xd8a46a, 0xcf9858, 0xe4b77e][variant % 3];
        M.addRBox(group, 0.5, 0.5, 0.5, c, [0, 0, 0], [0, 0, 0], 0.025, 'matte');
        M.addRBox(group, 0.09, 0.012, 0.5, 0xf5deb3, [0, 0.253, 0], [0, 0, 0], 0.004, 'matte');
        M.addRBox(group, 0.09, 0.5, 0.012, 0xf5deb3, [0, 0, 0.252], [0, 0, 0], 0.004, 'matte');
        M.addRBox(group, 0.18, 0.13, 0.01, 0xffffff, [0.12, 0.06, 0.253], [0, 0, 0], 0.008, 'plastic');
        for (let k = 0; k < 4; k++) M.addRBox(group, 0.012, 0.1, 0.012, 0x293247, [0.065 + k * 0.026, 0.06, 0.258], [0, 0, 0], 0.002, 'plastic');
        break;
      }
      case 'toolbox': {
        hy = 0.2;
        collider = { type: 'cuboid', hx: 0.34, hy: 0.19, hz: 0.19 };
        mass = 5.5; restitution = 0.2; metal = true; tags.push('metal', 'tool');
        M.addRBox(group, 0.66, 0.3, 0.36, 0xe53935, [0, -0.03, 0], [0, 0, 0], 0.04, 'metal');
        M.addRBox(group, 0.7, 0.07, 0.4, 0xb71c1c, [0, 0.14, 0], [0, 0, 0], 0.025, 'metal');
        M.addTorus(group, 0.11, 0.022, 0x374151, [0, 0.19, 0], [0, 0, 0], 'metal', Math.PI);
        for (const x of [-0.18, 0.18]) M.addRBox(group, 0.05, 0.08, 0.025, 0xffd166, [x, 0.1, 0.19], [0, 0, 0], 0.01, 'metal');
        break;
      }
      case 'mic_stand': {
        hy = 0.5;
        collider = { type: 'cuboid', hx: 0.15, hy: 0.5, hz: 0.15 };
        mass = 4.5; restitution = 0.25; metal = true; tags.push('mic', 'metal');
        M.addCyl(group, 0.16, 0.18, 0.06, 0x1f2937, [0, -0.47, 0], [0, 0, 0], 'metal');
        M.addCyl(group, 0.022, 0.03, 0.92, 0x94a3b8, [0, -0.02, 0], [0, 0, 0], 'metal');
        M.addCyl(group, 0.018, 0.018, 0.34, 0x64748b, [0.14, 0.44, 0], [0, 0, Math.PI / 2], 'metal');
        M.addCapsule(group, 0.055, 0.1, 0x334155, [0.31, 0.44, 0], [0, 0, Math.PI / 2], [1, 1, 1], 'metal');
        M.addSphere(group, 0.048, 0xdbe4ee, [0.37, 0.44, 0], [1, 1, 1], 'metal');
        break;
      }
      case 'hammer': {
        hy = 0.045;
        collider = { type: 'cuboid', hx: 0.22, hy: 0.042, hz: 0.08 };
        mass = 2.2; restitution = 0.2; metal = true; tags.push('metal', 'tool');
        M.addRBox(group, 0.36, 0.05, 0.055, 0xc98b52, [-0.02, 0, 0], [0, 0, 0], 0.018, 'matte');
        M.addRBox(group, 0.1, 0.08, 0.16, 0x94a3b8, [0.18, 0.01, 0], [0, 0, 0], 0.02, 'metal');
        break;
      }
      case 'toaster': {
        hy = 0.15;
        collider = { type: 'cuboid', hx: 0.18, hy: 0.14, hz: 0.14 };
        mass = 2.5; metal = true; tags.push('electric', 'appliance');
        M.addRBox(group, 0.36, 0.27, 0.26, 0xff5757, [0, -0.005, 0], [0, 0, 0], 0.07, 'plastic');
        M.addRBox(group, 0.38, 0.04, 0.28, 0xcbd5e1, [0, -0.125, 0], [0, 0, 0], 0.015, 'metal');
        for (const z of [-0.055, 0.055]) M.addRBox(group, 0.24, 0.02, 0.04, 0x1e293b, [0, 0.13, z], [0, 0, 0], 0.008, 'plastic');
        for (const z of [-0.055, 0.055]) M.addRBox(group, 0.2, 0.06, 0.03, 0xe5b678, [0, 0.155, z], [0, 0, 0], 0.01, 'matte');
        M.addRBox(group, 0.04, 0.04, 0.06, 0xffd166, [0.19, -0.03, 0], [0, 0, 0], 0.01, 'plastic');
        break;
      }
      case 'phone': {
        hy = 0.025;
        collider = { type: 'cuboid', hx: 0.085, hy: 0.02, hz: 0.16 };
        mass = 0.35; tags.push('electric', 'small');
        M.addRBox(group, 0.17, 0.04, 0.32, 0x38d9b8, [0, 0, 0], [0, 0, 0], 0.018, 'plastic');
        M.addRBox(group, 0.15, 0.01, 0.29, 0x1e293b, [0, 0.021, 0], [0, 0, 0], 0.008, 'plastic');
        M.addRBox(group, 0.12, 0.01, 0.1, 0x3b82f6, [0, 0.026, -0.04], [0, 0, 0], 0.01, 'plastic');
        break;
      }
      case 'clock': {
        hy = 0.17;
        collider = { type: 'cuboid', hx: 0.15, hy: 0.16, hz: 0.07 };
        mass = 1.2; metal = true; tags.push('electric', 'clock');
        M.addRBox(group, 0.3, 0.28, 0.13, 0x38bdf8, [0, -0.02, 0], [0, 0, 0], 0.05, 'plastic');
        M.addCyl(group, 0.11, 0.11, 0.02, 0xffffff, [0, -0.02, 0.068], [Math.PI / 2, 0, 0], 'plastic');
        M.addRBox(group, 0.012, 0.075, 0.01, 0x1e293b, [0, 0.0, 0.082], [0, 0, 0.2], 0.004, 'plastic');
        M.addRBox(group, 0.06, 0.012, 0.01, 0x1e293b, [0.02, -0.025, 0.084], [0, 0, 0], 0.004, 'plastic');
        for (const s of [-1, 1]) M.addSphere(group, 0.055, 0xffd166, [s * 0.09, 0.14, 0], [1, 0.7, 1], 'metal');
        break;
      }
      case 'lamp_prop': {
        hy = 0.38;
        collider = { type: 'cuboid', hx: 0.15, hy: 0.38, hz: 0.15 };
        mass = 2; metal = true; tags.push('electric');
        M.addCyl(group, 0.16, 0.18, 0.05, 0x475569, [0, -0.355, 0], [0, 0, 0], 'metal');
        M.addCyl(group, 0.025, 0.025, 0.48, 0x94a3b8, [0, -0.1, 0], [0, 0, 0], 'metal');
        M.addTube(group, [[0, 0.12, 0], [0, 0.27, 0.04], [0, 0.33, 0.13]], 0.022, 0x94a3b8, false, 'metal', 10);
        M.addCyl(group, 0.11, 0.19, 0.18, 0xffd166, [0, 0.29, 0.2], [0.45, 0, 0], 'plastic');
        M.addSphere(group, 0.05, mat.emissive(0xfff3b0, 1.1), [0, 0.23, 0.21], [1, 1, 1], 'emissive');
        break;
      }
      case 'drum': {
        hy = 0.25;
        collider = { type: 'cylinder', hh: 0.22, r: 0.29 };
        mass = 12; restitution = 0.3; tags.push('drum', 'drum_percussion');
        const shell = [0xef4444, 0x3b82f6, 0x10b981][variant % 3];
        M.addCyl(group, 0.29, 0.29, 0.36, shell, [0, 0.0, 0], [0, 0, 0], 'plastic');
        for (const y of [0.18, -0.18]) M.addTorus(group, 0.292, 0.02, 0xdbe4ee, [0, y, 0], [Math.PI / 2, 0, 0], 'metal');
        M.addCyl(group, 0.275, 0.275, 0.015, 0xfff8e8, [0, 0.182, 0], [0, 0, 0], 'plastic');
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2;
          M.addRBox(group, 0.025, 0.32, 0.025, 0xcbd5e1, [Math.cos(a) * 0.295, 0, Math.sin(a) * 0.295], [0, -a, 0], 0.006, 'metal');
        }
        // Ножки подставки идут до y = -0.25
        for (let i = 0; i < 3; i++) {
          const a = (i / 3) * Math.PI * 2;
          M.addCyl(group, 0.016, 0.016, 0.12, 0x94a3b8, [Math.cos(a) * 0.22, -0.19, Math.sin(a) * 0.22], [0, 0, Math.cos(a) * -0.2], 'metal');
        }
        // Блёстящий обруч передней кромки (опорная площадка для «попадания»)
        refs.shell = true;
        break;
      }
      case 'cymbal': {
        // Центр origin = ЦЕНТР ТАРЕЛКИ, стойка вниз до y = -1.22 (при dy≈1.15–1.2 ножка на полу!)
        hy = 0.12; // для коллайдера используем тонкую цилиндр-тарелку вокруг y=0 (ниже стойка визуальная)
        collider = { type: 'cylinder', hh: 0.12, r: 0.35 };
        mass = 4; metal = true; restitution = 0.4; tags.push('cymbal', 'drum_percussion', 'metal');
        const stand = new THREE.Group();
        stand.userData.mergeGroup = true;
        M.addCyl(stand, 0.018, 0.022, 1.15, 0xcbd5e1, [0, -0.63, 0], [0, 0, 0], 'metal');
        for (let i = 0; i < 3; i++) {
          const a = (i / 3) * Math.PI * 2;
          M.addTube(stand, [[0, -1.0, 0], [Math.cos(a) * 0.24, -1.12, Math.sin(a) * 0.24], [Math.cos(a) * 0.3, -1.2, Math.sin(a) * 0.3]], 0.016, 0x94a3b8, false, 'metal', 8);
        }
        M.addCyl(stand, 0.05, 0.05, 0.03, 0x293247, [0, -0.06, 0], [0, 0, 0], 'plastic');
        group.add(stand);

        const discGroup = new THREE.Group();
        discGroup.userData.mergeGroup = true;
        discGroup.position.set(0, 0, 0);
        M.addCyl(discGroup, 0.06, 0.12, 0.045, 0xf3ca52, [0, 0.02, 0], [0, 0, 0], 'metal');
        // Сама тарелка конусная широкая
        M.addCyl(discGroup, 0.11, 0.37, 0.05, 0xe9b93b, [0, -0.008, 0], [0, 0, 0], 'metal');
        M.addSphere(discGroup, 0.035, 0xffe082, [0, 0.05, 0], [1, 0.6, 1], 'metal');
        group.add(discGroup);
        refs.discGroup = discGroup;
        break;
      }
      case 'can': {
        hy = 0.1;
        collider = { type: 'cylinder', hh: 0.1, r: 0.075 };
        mass = 0.5; restitution = 0.45; metal = true; tags.push('metal', 'small', 'lightish');
        const c = [0xff5757, 0x38bdf8, 0xa3e635][variant % 3];
        M.addCyl(group, 0.075, 0.075, 0.2, c, [0, 0, 0], [0, 0, 0], 'metal');
        M.addTorus(group, 0.07, 0.009, 0xe2e8f0, [0, 0.098, 0], [Math.PI / 2, 0, 0], 'metal');
        M.addTorus(group, 0.07, 0.009, 0xe2e8f0, [0, -0.098, 0], [Math.PI / 2, 0, 0], 'metal');
        M.addCyl(group, 0.076, 0.076, 0.05, 0xffffff, [0, 0, 0], [0, 0, 0], 'plastic');
        break;
      }
      case 'sock': {
        hy = 0.05;
        collider = { type: 'cuboid', hx: 0.15, hy: 0.048, hz: 0.08 };
        mass = 0.25; restitution = 0.15; tags.push('soft', 'lightish');
        const c = variant % 2 ? 0xff85bb : 0x38d9b8;
        M.addCapsule(group, 0.055, 0.16, c, [0, 0, 0], [0, 0, Math.PI / 2], [1, 0.75, 1], 'fabric');
        M.addRBox(group, 0.16, 0.05, 0.11, c, [0.06, 0.0, 0.07], [0, 0.4, 0], 0.022, 'fabric');
        M.addRBox(group, 0.04, 0.055, 0.12, 0xffffff, [-0.12, 0.0, 0], [0, 0, 0], 0.015, 'fabric');
        break;
      }
      case 'yarn': {
        hy = 0.19;
        collider = { type: 'ball', r: 0.18 };
        mass = 0.6; restitution = 0.6; tags.push('yarn', 'cat_bait', 'bouncy');
        const c = [0xf43f5e, 0x38bdf8, 0xc084fc][variant % 3];
        M.addSphere(group, 0.19, c, [0, 0, 0], [1, 1, 1], 'fabric');
        for (let i = 0; i < 4; i++) {
          const a = i * 0.78;
          M.addTorus(group, 0.185, 0.012, i % 2 ? 0xffffff : c, [0, 0, 0], [a, i * 0.6, a * 0.5], 'fabric');
        }
        M.addTube(group, [[0.14, -0.14, 0.06], [0.26, -0.17, 0.12], [0.36, -0.18, 0.02]], 0.013, c, false, 'fabric', 10);
        break;
      }
      case 'champagne': {
        // Бутылка шампанского: halfH = 0.12 (низ в y = -0.12, горлышко до +0.12)
        hy = 0.12;
        collider = { type: 'cylinder', hh: 0.11, r: 0.065 };
        mass = 0.9; restitution = 0.3; tags.push('champagne', 'glass');
        M.addCyl(group, 0.064, 0.068, 0.16, 0x1e4620, [0, -0.04, 0], [0, 0, 0], 'plastic');
        M.addCyl(group, 0.026, 0.06, 0.075, 0x1e4620, [0, 0.078, 0], [0, 0, 0], 'plastic'); // 0.04..0.115
        M.addCyl(group, 0.028, 0.029, 0.07, 0xf4c542, [0, 0.09, 0], [0, 0, 0], 'metal'); // фольга на горлышке (до 0.125)
        M.addCyl(group, 0.066, 0.068, 0.055, 0xfff5d6, [0, -0.04, 0], [0, 0, 0], 'matte');
        M.addTorus(group, 0.067, 0.005, 0xd4af37, [0, -0.012, 0], [Math.PI / 2, 0, 0], 'metal');
        break;
      }
      default: {
        hy = 0.15;
        collider = { type: 'cuboid', hx: 0.15, hy: 0.15, hz: 0.15 };
        M.addRBox(group, 0.3, 0.3, 0.3, 0xffd166, [0, 0, 0], [0, 0, 0], 0.04, 'matte');
      }
    }

    this.finalizeModel(group, true);
    group.userData.hy = hy;
    group.userData.collider = collider;
    group.userData.mass = mass;
    group.userData.refs = refs;
    return { group, hy, collider, mass, restitution, metal, tags, refs };
  }
}
