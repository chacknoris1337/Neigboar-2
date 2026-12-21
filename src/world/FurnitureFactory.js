import * as THREE from 'three';
import { COLORS } from '../config.js';

export class FurnitureFactory {
  constructor(M) {
    this.M = M;
    this.materials = M.materials;
    this.textures = M.textures;
  }

  createSofa(opts = {}) {
    const { width = 2.35, depth = 1.04, color = 0x6f9e5b, accent = 0x86b96c, fabric = true } = opts;
    const g = new THREE.Group();
    g.name = 'Sofa';
    const wood = 0x8a5a35;
    // Ножки с резными втулками
    for (const x of [-width / 2 + 0.2, width / 2 - 0.2]) {
      for (const z of [-depth / 2 + 0.18, depth / 2 - 0.18]) {
        this.M.addCyl(g, 0.055, 0.08, 0.2, wood, [x, 0.1, z], [0, 0, x > 0 ? -0.08 : 0.08], 'matte');
        this.M.addCyl(g, 0.085, 0.085, 0.035, 0xc79a45, [x, 0.2, z], [0, 0, 0], 'metal');
      }
    }
    const baseCol = new THREE.Color(color);
    const backCol = baseCol.clone().multiplyScalar(0.92).getHex();
    const seatCol = baseCol.clone().lerp(new THREE.Color(0xffffff), 0.07).getHex();
    this.M.addRBox(g, width, 0.3, depth, color, [0, 0.29, 0], [0, 0, 0], 0.11, fabric ? 'fabric' : 'matte');
    // Передний кант
    this.M.addRBox(g, width - 0.2, 0.035, 0.035, accent, [0, 0.39, depth / 2 - 0.03], [0, 0, 0], 0.016, 'fabric');
    // Спинка с мягкими подушками и пуговицами
    this.M.addRBox(g, width - 0.08, 0.72, 0.26, backCol, [0, 0.79, -depth / 2 + 0.14], [-0.1, 0, 0], 0.12, 'fabric');
    const innerW = width - 0.58;
    const cushionW = innerW / 3;
    for (let i = 0; i < 3; i++) {
      const cx = -innerW / 2 + cushionW * (i + 0.5);
      const sc = i === 1 ? seatCol : new THREE.Color(seatCol).lerp(new THREE.Color(color), 0.35).getHex();
      this.M.addRBox(g, cushionW - 0.03, 0.2, depth - 0.32, sc, [cx, 0.52, 0.07], [0, (i - 1) * 0.012, 0], 0.09, 'fabric');
      this.M.addRBox(g, cushionW - 0.06, 0.5, 0.21, sc, [cx, 0.84, -depth / 2 + 0.32], [-0.16, 0, (i - 1) * 0.025], 0.095, 'fabric');
      for (const dx of [-cushionW * 0.2, cushionW * 0.2]) {
        this.M.addSphere(g, 0.032, backCol, [cx + dx, 0.86, -depth / 2 + 0.435], [1, 1, 0.45], 'fabric');
      }
      // Шов на передней кромке подушки
      this.M.addRBox(g, cushionW - 0.14, 0.018, 0.02, accent, [cx, 0.52, 0.07 + (depth - 0.32) / 2], [0, 0, 0], 0.008, 'fabric');
    }
    // Валики подлокотников
    for (const side of [-1, 1]) {
      const ax = side * (width / 2 - 0.12);
      this.M.addRBox(g, 0.23, 0.38, depth - 0.04, color, [ax, 0.49, 0], [0, 0, 0], 0.1, 'fabric');
      this.M.addCapsule(g, 0.145, depth - 0.3, color, [ax, 0.72, -0.02], [Math.PI / 2, 0, 0], [1, 1, 1], 'fabric');
      this.M.addTorus(g, 0.12, 0.017, accent, [ax, 0.72, (depth - 0.3) / 2 + 0.05], [0, 0, 0], 'fabric');
    }
    // Декоративные подушки
    this.M.addRBox(g, 0.46, 0.43, 0.17, 0xffc857, [-width * 0.28, 0.77, -0.12], [-0.24, 0.15, 0.22], 0.12, 'fabric');
    this.M.addRBox(g, 0.43, 0.41, 0.17, 0xff7a65, [width * 0.28, 0.76, -0.1], [-0.2, -0.12, -0.2], 0.12, 'fabric');
    // Поле размещения на сиденье (вдали от спинки)
    g.add(this.M.surfacePlane(width - 0.62, 0.56, 'SOFA', [0, 0.65, 0.06], [0, 1, 0]));
    g.add(this.M.contactShadow(width + 0.2, depth + 0.25, 0.85));
    g.userData.size = { w: width, h: 1.12, d: depth };
    g.userData.seatHeight = 0.64;
    return g;
  }

  createWardrobe(opts = {}) {
    const { width = 1.55, height = 2.48, depth = 0.88, color = 0xc58c54, trim = 0x966136 } = opts;
    const g = new THREE.Group();
    g.name = 'Wardrobe';
    // Каркас из отдельных досок (не сплошной куб)
    this.M.addRBox(g, width - 0.16, height - 0.2, 0.08, trim, [0, height / 2, -depth / 2 + 0.05], [0, 0, 0], 0.025);
    for (const side of [-1, 1]) {
      this.M.addRBox(g, 0.09, height - 0.14, depth, color, [side * (width / 2 - 0.045), height / 2, 0], [0, 0, 0], 0.03);
      // Копытцеобразные ножки
      for (const z of [-depth / 2 + 0.1, depth / 2 - 0.1]) {
        this.M.addCyl(g, 0.055, 0.075, 0.15, trim, [side * (width / 2 - 0.13), 0.075, z]);
      }
    }
    this.M.addRBox(g, width, 0.14, depth, trim, [0, 0.16, 0], [0, 0, 0], 0.035);
    this.M.addRBox(g, width + 0.16, 0.15, depth + 0.12, color, [0, height - 0.03, 0], [0, 0, 0], 0.045);
    this.M.addRBox(g, width + 0.22, 0.065, depth + 0.16, trim, [0, height + 0.045, 0], [0, 0, 0], 0.025);
    // Внутренние полки и вещи
    for (const sy of [0.58, 1.08, 1.58]) {
      this.M.addRBox(g, width - 0.2, 0.055, depth - 0.16, trim, [0, sy, -0.03], [0, 0, 0], 0.02);
      const colors = [0x55b8ff, 0xffd166, 0xff7f70, 0x7dde67, 0xf4e6cd];
      for (let k = 0; k < 3; k++) {
        this.M.addRBox(g, 0.31, 0.1 + (k % 2) * 0.035, 0.38, colors[(k + Math.round(sy * 3)) % colors.length], [-0.42 + k * 0.4, sy + 0.08 + k * 0.015, -0.05], [0, k * 0.04, 0], 0.035, 'fabric');
      }
    }
    const doorW = (width - 0.2) / 2;
    const doorH = height - 0.36;
    const doors = [];
    for (const side of [-1, 1]) {
      const hinge = new THREE.Group();
      hinge.userData.dynamic = true;
      hinge.position.set(side * (width / 2 - 0.08), 0.25, depth / 2 + 0.02);
      // Правая створка чуть приоткрыта — видно содержимое.
      if (side === 1) hinge.rotation.y = 0.34;
      const cx = -side * doorW / 2;
      this.M.addRBox(hinge, doorW - 0.015, doorH, 0.075, color, [cx, doorH / 2, 0], [0, 0, 0], 0.035);
      for (const py of [doorH * 0.28, doorH * 0.72]) {
        this.M.addRBox(hinge, doorW - 0.18, doorH * 0.34, 0.035, trim, [cx, py, 0.047], [0, 0, 0], 0.025);
        this.M.addRBox(hinge, doorW - 0.24, doorH * 0.29, 0.03, color, [cx, py, 0.06], [0, 0, 0], 0.025);
      }
      const hx = -side * (doorW - 0.12);
      this.M.addCyl(hinge, 0.018, 0.018, 0.17, 0xd9ae4e, [hx, doorH * 0.5, 0.09], [0, 0, 0], 'metal');
      this.M.addSphere(hinge, 0.032, 0xd9ae4e, [hx, doorH * 0.5 + 0.075, 0.075], [1, 1, 1], 'metal');
      this.M.addSphere(hinge, 0.032, 0xd9ae4e, [hx, doorH * 0.5 - 0.075, 0.075], [1, 1, 1], 'metal');
      for (const hy of [0.18, doorH - 0.18]) this.M.addCyl(hinge, 0.018, 0.018, 0.11, 0x7b542f, [0, hy, 0], [0, 0, 0], 'metal');
      hinge.userData.closedRotY = side === 1 ? 0.34 : 0;
      g.add(hinge);
      doors.push(hinge);
    }
    // Верхняя площадка доступна для размещения (SHELF)
    g.add(this.M.surfacePlane(width - 0.24, depth - 0.18, 'SHELF', [0, height + 0.09, 0], [0, 1, 0]));
    g.userData.doors = doors;
    g.userData.size = { w: width, h: height + 0.08, d: depth };
    g.userData.woodColor = color;
    g.userData.trimColor = trim;
    return g;
  }

  createTV(opts = {}) {
    const { mode = 'cartoon' } = opts;
    const g = new THREE.Group();
    g.name = 'Television';
    const w = 1.22, h = 0.8;
    for (const x of [-0.39, 0.39]) this.M.addRBox(g, 0.12, 0.1, 0.22, 0x2c3343, [x, 0.05, 0], [0.1, 0, x > 0 ? -0.1 : 0.1], 0.03);
    this.M.addRBox(g, w, h, 0.27, 0x344052, [0, 0.48, 0], [0, 0, 0], 0.095, 'plastic');
    this.M.addRBox(g, w - 0.16, h - 0.15, 0.05, 0x1f2633, [-0.05, 0.49, 0.13], [0, 0, 0], 0.045, 'plastic');
    const screenObj = this.textures.createScreen(mode);
    const screenMat = this.materials.screen(screenObj, mode);
    const screenMesh = this.M.mesh(this.M.plane(1.0, 0.56), screenMat, [-0.055, 0.495, 0.16]);
    screenMesh.userData.keepSeparate = true;
    screenMesh.castShadow = false;
    g.add(screenMesh);
    // Панель кнопок и динамика справа
    this.M.addCyl(g, 0.048, 0.048, 0.04, 0xc6d0db, [0.52, 0.66, 0.145], [Math.PI / 2, 0, 0], 'metal');
    this.M.addCyl(g, 0.038, 0.038, 0.04, 0xc6d0db, [0.52, 0.51, 0.145], [Math.PI / 2, 0, 0], 'metal');
    this.M.addSphere(g, 0.022, this.materials.emissive(0x7dff85, 1.3), [0.52, 0.36, 0.15]);
    for (let i = 0; i < 4; i++) this.M.addRBox(g, 0.13, 0.014, 0.025, 0x171d28, [0.5, 0.2 + i * 0.032, 0.14], [0, 0, 0], 0.006);
    g.userData.screenObj = screenObj;
    g.userData.screenMesh = screenMesh;
    g.userData.size = { w, h: 0.9, d: 0.3 };
    return g;
  }

  createTVConsole(opts = {}) {
    const { width = 1.38, height = 0.62, depth = 0.66, color = 0xb67d4d } = opts;
    const g = new THREE.Group();
    g.name = 'TVConsole';
    for (const x of [-width / 2 + 0.13, width / 2 - 0.13]) {
      for (const z of [-depth / 2 + 0.12, depth / 2 - 0.12]) this.M.addRBox(g, 0.075, 0.16, 0.075, 0x714929, [x, 0.08, z], [0, 0, x > 0 ? -0.1 : 0.1], 0.02);
    }
    this.M.addRBox(g, width, height - 0.15, depth, color, [0, height / 2 + 0.05, 0], [0, 0, 0], 0.06);
    this.M.addRBox(g, width + 0.08, 0.07, depth + 0.06, 0xd59b62, [0, height - 0.02, 0], [0, 0, 0], 0.03);
    for (const side of [-1, 1]) {
      const dx = side * width * 0.255;
      this.M.addRBox(g, width * 0.46, height - 0.26, 0.04, 0xa86c3f, [dx, height / 2 + 0.05, depth / 2 + 0.015], [0, 0, 0], 0.025);
      this.M.addSphere(g, 0.03, 0xe2ba5b, [side * 0.1, height * 0.55, depth / 2 + 0.06], [1, 1, 1], 'metal');
    }
    // Пульт на верхней крышке слева
    this.M.addRBox(g, 0.12, 0.035, 0.29, 0x262f40, [-width * 0.36, height + 0.025, 0.12], [0, 0.35, 0], 0.018, 'plastic');
    this.M.addRBox(g, 0.06, 0.015, 0.06, 0xff6262, [-width * 0.35, height + 0.047, 0.02], [0, 0.35, 0], 0.01, 'plastic');
    g.add(this.M.contactShadow(width + 0.25, depth + 0.2, 0.8));
    g.userData.size = { w: width, h: height, d: depth };
    return g;
  }

  createTable(opts = {}) {
    const { width = 1.35, height = 0.62, depth = 0.78, color = 0xd79b62, topColor = null } = opts;
    const g = new THREE.Group();
    g.name = 'Table';
    this.M.addRBox(g, width, 0.11, depth, topColor || color, [0, height - 0.055, 0], [0, 0, 0], 0.05);
    this.M.addRBox(g, width - 0.18, 0.08, depth - 0.14, 0x9e673d, [0, height - 0.14, 0], [0, 0, 0], 0.02);
    for (const x of [-width / 2 + 0.11, width / 2 - 0.11]) {
      for (const z of [-depth / 2 + 0.11, depth / 2 - 0.11]) {
        this.M.addCyl(g, 0.048, 0.07, height - 0.11, color, [x, (height - 0.11) / 2, z], [0, 0, 0], 'matte');
      }
    }
    g.add(this.M.surfacePlane(width - 0.2, depth - 0.2, 'TABLE', [0, height + 0.008, 0], [0, 1, 0]));
    g.add(this.M.contactShadow(width + 0.2, depth + 0.2, 0.65));
    g.userData.size = { w: width, h: height, d: depth };
    return g;
  }

  createNightstand(color = 0xc58a52) {
    const g = this.createTable({ width: 0.56, height: 0.62, depth: 0.52, color });
    // Выдвижной ящик с ручкой, который можно видеть
    this.M.addRBox(g, 0.47, 0.23, 0.48, 0xd29a61, [0, 0.4, 0.02], [0, 0, 0], 0.04);
    this.M.addRBox(g, 0.43, 0.2, 0.04, color, [0, 0.4, 0.26], [0, 0, 0], 0.025);
    this.M.addSphere(g, 0.035, 0xe5bc5b, [0, 0.4, 0.3], [1, 1, 1], 'metal');
    // Кружка на краю стола, в стороне от будильника
    const mug = this.createMug(0x55b8ff, 0xffd166);
    mug.position.set(0.17, 0.62, 0.12);
    g.add(mug);
    return g;
  }

  createMug(color = 0x55b8ff, coffee = 0x5b3525) {
    const g = new THREE.Group();
    this.M.addCyl(g, 0.11, 0.095, 0.22, color, [0, 0.11, 0], [0, 0, 0], 'plastic', 20);
    this.M.addCyl(g, 0.088, 0.088, 0.012, coffee, [0, 0.219, 0], [0, 0, 0], 'matte', 20);
    this.M.addTorus(g, 0.075, 0.019, color, [0.105, 0.12, 0], [0, Math.PI / 2, 0], 'plastic');
    return g;
  }

  createBookshelf(opts = {}) {
    const { width = 1.1, height = 2.32, depth = 0.52, color = 0xc99259, toys = true } = opts;
    const g = new THREE.Group();
    g.name = 'Bookshelf';
    for (const s of [-1, 1]) this.M.addRBox(g, 0.075, height, depth, color, [s * (width / 2 - 0.037), height / 2, 0], [0, 0, 0], 0.025);
    this.M.addRBox(g, width - 0.1, height, 0.04, 0xa56f3f, [0, height / 2, -depth / 2 + 0.03], [0, 0, 0], 0.015);
    const shelfYs = [0.14, 0.72, 1.3, 1.88, height - 0.04];
    for (const y of shelfYs) this.M.addRBox(g, width, 0.065, depth, color, [0, y, 0], [0, 0, 0], 0.025);
    const colors = [0xff6262, 0x55b8ff, 0xffd166, 0x38d9b8, 0xa78bfa, 0xf28444, 0x7dde67];
    for (let s = 0; s < 3; s++) {
      const y = shelfYs[s] + 0.035;
      let x = -width / 2 + 0.11;
      let i = 0;
      while (x < width * 0.08) {
        const bw = 0.075 + ((i * 17 + s * 11) % 4) * 0.015;
        const bh = 0.3 + ((i * 7 + s) % 5) * 0.035;
        this.M.addRBox(g, bw, bh, depth * 0.66, colors[(i + s * 3) % colors.length], [x + bw / 2, y + bh / 2, 0.03], [0, 0, i === 5 ? -0.18 : 0], 0.016);
        // Золотые корешки
        this.M.addRBox(g, bw * 0.75, 0.018, 0.012, 0xf2d38b, [x + bw / 2, y + bh * 0.8, 0.03 + depth * 0.33], [0, 0, 0], 0.004);
        x += bw + 0.014;
        i++;
      }
      // На правой части одной из полок оставлен открытый променад для мелких предметов
      if (s === 1) {
        const sp = this.M.surfacePlane(width * 0.34, depth * 0.68, 'SHELF', [width * 0.27, y + 0.004, 0.02], [0, 1, 0]);
        g.add(sp);
      } else {
        // Маленькая керамическая ваза справа
        const vase = new THREE.Group();
        vase.add(this.M.lathe([[0.07, 0], [0.11, 0.06], [0.12, 0.16], [0.07, 0.25], [0.085, 0.3]], colors[s + 4], [1, 1, 1], 18));
        vase.position.set(width * 0.31, y, 0.02);
        g.add(vase);
      }
    }
    // Игрушки / книги на верхней полке сбоку
    if (toys) {
      const rocket = new THREE.Group();
      this.M.addCyl(rocket, 0.08, 0.09, 0.34, 0xfff1d6, [0, 0.2, 0], [0, 0, 0], 'plastic');
      rocket.add(this.M.mesh(this.M.cone(0.09, 0.18, 16), this.materials.color(0xff6262, 'plastic'), [0, 0.46, 0]));
      for (const s of [-1, 1]) this.M.addRBox(rocket, 0.035, 0.13, 0.12, 0x55b8ff, [s * 0.095, 0.1, 0], [0, 0, 0], 0.015);
      rocket.position.set(-width * 0.27, height + 0.01, -0.04);
      g.add(rocket);
      // Плюшевый мишка
      const bear = new THREE.Group();
      this.M.addSphere(bear, 0.13, 0xa76f45, [0, 0.14, 0], [1, 1.1, 0.85], 'fabric');
      this.M.addSphere(bear, 0.12, 0xb97e52, [0, 0.33, 0.02], [1, 0.95, 0.9], 'fabric');
      this.M.addSphere(bear, 0.045, 0xa76f45, [-0.09, 0.43, 0], [1, 1, 0.6], 'fabric');
      this.M.addSphere(bear, 0.045, 0xa76f45, [0.09, 0.43, 0], [1, 1, 0.6], 'fabric');
      this.M.addSphere(bear, 0.05, 0xf0d0a0, [0, 0.31, 0.1], [1, 0.8, 0.7], 'fabric');
      bear.position.set(width * 0.26, height - 0.01, 0.04);
      g.add(bear);
    }
    g.add(this.M.surfacePlane(width - 0.16, depth - 0.1, 'SHELF', [0, height + 0.035, 0], [0, 1, 0]));
    g.add(this.M.contactShadow(width + 0.16, depth + 0.18, 0.72));
    g.userData.size = { w: width, h: height, d: depth };
    return g;
  }

  createBed() {
    const g = new THREE.Group();
    g.name = 'PlayerBed';
    const w = 1.95, len = 2.85;
    for (const x of [-w / 2 + 0.12, w / 2 - 0.12]) for (const z of [-len / 2 + 0.15, len / 2 - 0.15]) {
      this.M.addCyl(g, 0.065, 0.09, 0.22, 0x8e5a32, [x, 0.11, z], [0, 0, 0], 'matte');
      this.M.addSphere(g, 0.075, 0xd6a24f, [x, 0.22, z], [1, 0.8, 1], 'metal');
    }
    this.M.addRBox(g, w, 0.26, len, 0xb77945, [0, 0.31, 0], [0, 0, 0], 0.07);
    // Изголовье из округлых вертикальных панелей
    this.M.addRBox(g, w + 0.1, 1.12, 0.16, 0xb97943, [0, 0.84, -len / 2 - 0.02], [0, 0, 0], 0.08);
    for (let i = 0; i < 5; i++) {
      this.M.addRBox(g, 0.27, 0.84, 0.07, i % 2 ? 0xd99a5b : 0xc9894e, [-0.68 + i * 0.34, 0.86, -len / 2 + 0.075], [0, 0, 0], 0.05);
    }
    // Мягкий подножный борт
    this.M.addRBox(g, w + 0.02, 0.42, 0.13, 0xc98b52, [0, 0.49, len / 2], [0, 0, 0], 0.055);
    // Матрас и одеяло
    this.M.addRBox(g, w - 0.12, 0.27, len - 0.2, 0xfff5df, [0, 0.51, 0.02], [0, 0, 0], 0.1, 'fabric');
    for (const x of [-0.43, 0.43]) {
      this.M.addRBox(g, 0.76, 0.2, 0.5, 0xfff7e8, [x, 0.69, -1.04], [0.04, 0, x < 0 ? 0.04 : -0.04], 0.1, 'fabric');
      this.M.addRBox(g, 0.6, 0.025, 0.025, 0xf0cfa7, [x, 0.72, -0.79], [0, 0, 0], 0.01, 'fabric');
    }
    const blanket = new THREE.Group();
    blanket.name = 'Blanket';
    blanket.userData.dynamic = true;
    blanket.position.set(0, 0.77, 0.2);
    blanket.userData.baseY = 0.77;
    this.M.addRBox(blanket, w - 0.04, 0.24, 1.84, 0x35b7bd, [0, 0, 0], [0, 0, 0], 0.1, 'fabric');
    this.M.addRBox(blanket, w - 0.02, 0.13, 0.26, 0xfff1d6, [0, 0.07, -0.82], [0.1, 0, 0], 0.05, 'fabric');
    for (let i = 0; i < 5; i++) {
      this.M.addRBox(blanket, 1.62, 0.014, 0.03, 0x268f9b, [0, 0.125, -0.62 + i * 0.3], [0, 0, 0], 0.006, 'fabric');
    }
    g.add(blanket);
    g.add(this.M.contactShadow(w + 0.3, len + 0.25, 0.85));
    g.userData.blanket = blanket;
    g.userData.size = { w, h: 1.4, d: len };
    g.userData.mattressTop = 0.65;
    return g;
  }

  createAlarmClock() {
    const g = new THREE.Group();
    g.name = 'AlarmClock';
    g.userData.dynamic = true;
    this.M.addRBox(g, 0.46, 0.34, 0.22, 0xff6262, [0, 0.2, 0], [0, 0, 0], 0.11, 'plastic');
    this.M.addRBox(g, 0.39, 0.23, 0.03, 0x253348, [0, 0.21, 0.115], [0, 0, 0], 0.055, 'plastic');
    const clockTex = this.textures.alarmClock();
    const faceMat = this.materials.screen(clockTex, 'clock');
    faceMat.emissiveIntensity = 0.75;
    const face = this.M.mesh(this.M.plane(0.35, 0.19), faceMat, [0, 0.21, 0.134]);
    face.userData.keepSeparate = true;
    g.add(face);
    for (const s of [-1, 1]) {
      this.M.addSphere(g, 0.1, 0xffd166, [s * 0.15, 0.42, 0], [1, 0.72, 0.85], 'metal');
      this.M.addCyl(g, 0.022, 0.03, 0.09, 0x8f5e33, [s * 0.14, 0.045, 0], [0, 0, s * 0.3], 'matte');
    }
    this.M.addTorus(g, 0.12, 0.018, 0xffd166, [0, 0.47, -0.01], [0, 0, 0], 'metal', Math.PI);
    g.userData.clockTexture = clockTex;
    g.userData.size = { w: 0.48, h: 0.5, d: 0.25 };
    return g;
  }

  createChair(color = 0x3b8ea5) {
    const g = new THREE.Group();
    g.name = 'Chair';
    this.M.addCyl(g, 0.055, 0.055, 0.38, 0x8c96a6, [0, 0.22, 0], [0, 0, 0], 'metal');
    for (let i = 0; i < 5; i++) {
      const a = i * Math.PI * 2 / 5;
      this.M.addCapsule(g, 0.028, 0.3, 0x7d8798, [Math.cos(a) * 0.19, 0.09, Math.sin(a) * 0.19], [0, -a, Math.PI / 2], [1, 1, 1], 'metal');
      this.M.addSphere(g, 0.045, 0x293247, [Math.cos(a) * 0.32, 0.045, Math.sin(a) * 0.32], [1, 1, 1], 'plastic');
    }
    this.M.addRBox(g, 0.62, 0.14, 0.58, color, [0, 0.47, 0], [0, 0, 0], 0.08, 'fabric');
    this.M.addRBox(g, 0.55, 0.72, 0.13, color, [0, 0.88, -0.25], [-0.12, 0, 0], 0.08, 'fabric');
    for (const s of [-1, 1]) {
      this.M.addRBox(g, 0.07, 0.06, 0.42, 0x344052, [s * 0.33, 0.7, -0.02], [0, 0, 0], 0.025);
      this.M.addCyl(g, 0.022, 0.022, 0.22, 0x8c96a6, [s * 0.33, 0.58, -0.1], [0, 0, 0], 'metal');
    }
    g.add(this.M.contactShadow(0.95, 0.95, 0.65));
    g.userData.size = { w: 0.7, h: 1.25, d: 0.65 };
    return g;
  }

  createComputerDesk() {
    const g = new THREE.Group();
    g.name = 'ComputerDesk';
    const desk = this.createTable({ width: 1.5, height: 0.74, depth: 0.76, color: 0xdca56d });
    // Удаляем плоскость стандартного стола и заменяем открытым участком справа.
    desk.children.filter((c) => c.userData.isPlacementSurface).forEach((c) => desk.remove(c));
    g.add(desk);
    this.M.addRBox(g, 0.4, 0.46, 0.66, 0xc48750, [-0.51, 0.48, 0], [0, 0, 0], 0.045);
    for (const y of [0.34, 0.51, 0.67]) {
      this.M.addRBox(g, 0.34, 0.13, 0.03, 0xb67642, [-0.51, y, 0.34], [0, 0, 0], 0.02);
      this.M.addRBox(g, 0.11, 0.018, 0.03, 0xe1bd65, [-0.51, y, 0.37], [0, 0, 0], 0.008, 'metal');
    }
    // Монитор
    const screenObj = this.textures.createScreen('game');
    this.M.addRBox(g, 0.16, 0.18, 0.14, 0x2f394d, [-0.15, 0.83, -0.12], [0, 0, 0], 0.03);
    this.M.addRBox(g, 0.34, 0.035, 0.24, 0x2f394d, [-0.15, 0.76, -0.1], [0, 0, 0], 0.018);
    this.M.addRBox(g, 0.78, 0.52, 0.08, 0x2e374b, [-0.15, 1.16, -0.13], [0, 0, 0], 0.045, 'plastic');
    const screenMesh = this.M.mesh(this.M.plane(0.69, 0.43), this.materials.screen(screenObj, 'game'), [-0.15, 1.16, -0.086]);
    screenMesh.userData.keepSeparate = true;
    screenMesh.castShadow = false;
    g.add(screenMesh);
    // Клавиатура с клавишами
    this.M.addRBox(g, 0.52, 0.035, 0.2, 0xe8ecf2, [-0.13, 0.765, 0.17], [0, 0, 0], 0.02, 'plastic');
    for (let r = 0; r < 3; r++) for (let k = 0; k < 10; k++) {
      this.M.addRBox(g, 0.038, 0.015, 0.04, (r + k) % 9 === 0 ? 0xff6262 : 0x9aa5b8, [-0.35 + k * 0.048, 0.79, 0.11 + r * 0.05], [0, 0, 0], 0.006);
    }
    // Мышка проводная
    this.M.addSphere(g, 0.055, 0xe8ecf2, [0.24, 0.775, 0.17], [0.85, 0.6, 1.35], 'plastic');
    this.M.addTube(g, [[0.24, 0.76, 0.1], [0.3, 0.76, -0.02], [0.2, 0.76, -0.14]], 0.008, 0x3e475c, false, 'matte', 12);
    // Системный блок с подсветкой
    this.M.addRBox(g, 0.24, 0.5, 0.46, 0x35415a, [0.54, 0.27, -0.08], [0, 0, 0], 0.045, 'plastic');
    this.M.addTorus(g, 0.085, 0.018, this.materials.emissive(0x38d9b8, 1), [0.54, 0.34, 0.158], [0, 0, 0], 'plastic');
    // Настольная лампа
    this.M.addCyl(g, 0.11, 0.12, 0.035, 0xffd166, [-0.58, 0.765, -0.23], [0, 0, 0], 'metal');
    this.M.addCapsule(g, 0.022, 0.34, 0xd6a64b, [-0.55, 0.94, -0.23], [0, 0, -0.25], [1, 1, 1], 'metal');
    const shade = this.M.lathe([[0.05, 0.15], [0.14, 0.02], [0.15, 0]], 0xffd166, [1, 1, 1], 20);
    shade.material = this.materials.color(0xffd166, 'metal');
    shade.position.set(-0.48, 1.12, -0.2); shade.rotation.z = -0.4;
    g.add(shade);
    const coffee = this.createMug(0x38d9b8, 0x5b321e);
    coffee.position.set(-0.55, 0.74, 0.19);
    g.add(coffee);
    g.add(this.M.surfacePlane(0.38, 0.5, 'TABLE', [0.48, 0.75, 0.12], [0, 1, 0]));
    g.userData.screenObj = screenObj;
    g.userData.size = { w: 1.5, h: 1.45, d: 0.76 };
    return g;
  }

  createStepladder() {
    const g = new THREE.Group();
    g.name = 'Stepladder';
    const h = 1.78;
    for (const side of [-1, 1]) {
      this.M.addCapsule(g, 0.038, h - 0.15, 0xd8e0e8, [side * 0.23, h / 2, 0.24], [-0.2, 0, side * -0.08], [1, 1, 1], 'metal');
      this.M.addCapsule(g, 0.038, h - 0.18, 0xc3ccd8, [side * 0.23, h / 2, -0.24], [0.22, 0, side * -0.07], [1, 1, 1], 'metal');
    }
    for (let i = 0; i < 5; i++) {
      const y = 0.26 + i * 0.3;
      const z = 0.24 - y * 0.12;
      this.M.addRBox(g, 0.49 - i * 0.015, 0.055, 0.17, 0xff9636, [0, y, z], [0, 0, 0], 0.02, 'plastic');
    }
    this.M.addRBox(g, 0.52, 0.12, 0.22, 0xff6262, [0, h - 0.02, -0.03], [0, 0, 0], 0.04, 'plastic');
    g.userData.size = { w: 0.65, h, d: 0.8 };
    return g;
  }

  createToolbox() {
    const g = new THREE.Group();
    this.M.addRBox(g, 0.82, 0.34, 0.44, 0xe54952, [0, 0.19, 0], [0, 0, 0], 0.055, 'metal');
    this.M.addRBox(g, 0.86, 0.075, 0.48, 0xb9323d, [0, 0.38, 0], [0, 0, 0], 0.03, 'metal');
    this.M.addTorus(g, 0.16, 0.026, 0x293247, [0, 0.48, 0], [Math.PI / 2, 0, 0], 'matte', Math.PI);
    for (const x of [-0.22, 0.22]) this.M.addRBox(g, 0.075, 0.09, 0.025, 0xffd166, [x, 0.32, 0.23], [0, 0, 0], 0.012, 'metal');
    return g;
  }

  createTapeMeasure() {
    const g = new THREE.Group();
    this.M.addRBox(g, 0.24, 0.24, 0.11, 0xffd166, [0, 0.13, 0], [0, 0, 0], 0.075, 'plastic');
    this.M.addCyl(g, 0.055, 0.055, 0.12, 0x293247, [0, 0.13, 0], [Math.PI / 2, 0, 0], 'plastic');
    this.M.addRBox(g, 0.28, 0.035, 0.07, 0xf5de6d, [0.2, 0.04, 0], [0, 0, -0.05], 0.01, 'metal');
    return g;
  }

  createDrill() {
    const g = new THREE.Group();
    g.name = 'UncleVityaDrill';
    // Нулевая точка — ладонь на рукоятке. Сверло направлено вдоль локального +Z.
    this.M.addRBox(g, 0.32, 0.3, 0.44, 0xffcb2e, [0, 0.17, 0.04], [0, 0, 0], 0.085, 'plastic');
    this.M.addRBox(g, 0.29, 0.25, 0.18, 0x2d3850, [0, 0.17, -0.21], [0, 0, 0], 0.055, 'plastic');
    for (let i = 0; i < 4; i++) this.M.addRBox(g, 0.2, 0.018, 0.02, 0x161d29, [0, 0.11 + i * 0.038, -0.305], [0, 0, 0], 0.006);
    this.M.addRBox(g, 0.14, 0.34, 0.15, 0x2b3448, [0, -0.05, 0.01], [-0.18, 0, 0], 0.04, 'plastic');
    this.M.addRBox(g, 0.3, 0.14, 0.26, 0x222b3c, [0, -0.25, -0.03], [0, 0, 0], 0.04, 'plastic');
    this.M.addRBox(g, 0.28, 0.035, 0.27, 0xff9636, [0, -0.19, -0.03], [0, 0, 0], 0.012, 'plastic');
    this.M.addRBox(g, 0.06, 0.06, 0.05, 0xff9636, [0, 0.05, 0.1], [0, 0, 0], 0.015);
    // Патрон
    this.M.addCyl(g, 0.1, 0.12, 0.18, 0x9da9ba, [0, 0.17, 0.33], [Math.PI / 2, 0, 0], 'metal');
    this.M.addCyl(g, 0.055, 0.08, 0.1, 0x3c4658, [0, 0.17, 0.46], [Math.PI / 2, 0, 0], 'metal');
    // Боковая рукоятка и наклейка
    this.M.addCapsule(g, 0.045, 0.22, 0x293247, [-0.2, 0.17, 0.23], [0, 0, Math.PI / 2], [1, 1, 1], 'plastic');
    this.M.addRBox(g, 0.02, 0.13, 0.22, 0xff9636, [0.165, 0.18, 0.03], [0, 0, 0], 0.008, 'plastic');
    // Вращающийся спиральный бур (кончик на z ≈ 0.84 от рукоятки)
    const bitGroup = new THREE.Group();
    bitGroup.userData.dynamic = true;
    bitGroup.position.set(0, 0.17, 0.44);
    bitGroup.add(this.M.mesh(this.M.cyl(0.028, 0.028, 0.32, 12), this.materials.color(0xc9d4e2, 'metal'), [0, 0, 0.16], [1, 1, 1], [Math.PI / 2, 0, 0]));
    const spiral = [];
    for (let i = 0; i <= 36; i++) {
      const t = i / 36, a = t * Math.PI * 7;
      spiral.push(new THREE.Vector3(Math.cos(a) * 0.042, Math.sin(a) * 0.042, 0.015 + t * 0.285));
    }
    const spiralGeo = this.M.tube(spiral, 0.014, 40, 6);
    spiralGeo.userData = { ownedGeometry: true };
    bitGroup.add(this.M.mesh(spiralGeo, this.materials.color(0xaebbc9, 'metal')));
    bitGroup.add(this.M.mesh(this.M.cone(0.032, 0.09, 12), this.materials.color(0xc9d4e2, 'metal'), [0, 0, 0.36], [1, 1, 1], [Math.PI / 2, 0, 0]));
    g.add(bitGroup);
    // Мешочный пылевой колпачок на сопле (мультяшный масштаб)
    g.userData.bitGroup = bitGroup;
    g.userData.baseParentTransform = null;
    return g;
  }

  createPunchingBag() {
    const root = new THREE.Group();
    root.name = 'PunchingBagPivot';
    root.userData.dynamic = true;
    // Пивот в потолочной точке крепления
    this.M.addCyl(root, 0.14, 0.16, 0.08, 0x4a5468, [0, -0.02, 0], [0, 0, 0], 'metal');
    for (const sx of [-0.12, 0.12]) this.M.addCapsule(root, 0.014, 0.46, 0x7c8799, [sx, -0.32, 0], [0, 0, sx > 0 ? -0.2 : 0.2], [1, 1, 1], 'metal');
    this.M.addTorus(root, 0.1, 0.022, 0x8e99a8, [0, -0.6, 0], [0, 0, 0], 'metal');
    this.M.addCapsule(root, 0.31, 0.95, 0xe64c54, [0, -1.42, 0], [0, 0, 0], [1, 1, 1], 'fabric');
    for (const y of [-1.08, -1.74]) this.M.addTorus(root, 0.31, 0.025, 0x293247, [0, y, 0], [Math.PI / 2, 0, 0], 'plastic');
    this.M.addRBox(root, 0.34, 0.18, 0.02, 0xfff1d6, [0, -1.4, 0.31], [0, 0, 0], 0.02, 'matte');
    return root;
  }
}
