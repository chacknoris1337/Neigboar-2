import * as THREE from 'three';

export class DecorationFactory {
  constructor(M, furniture) {
    this.M = M;
    this.materials = M.materials;
    this.textures = M.textures;
    this.furniture = furniture;
  }

  createWindow(width = 1.38, height = 1.28) {
    const g = new THREE.Group();
    g.name = 'Window';
    // Углублённый наличник и оконный откос
    this.M.addRBox(g, width + 0.26, height + 0.26, 0.11, 0xd5c6af, [0, height / 2, 0.02], [0, 0, 0], 0.04);
    if (!this._windowSkyMat) {
      const skyCanvas = document.createElement('canvas');
      skyCanvas.width = 128; skyCanvas.height = 128;
      const ctx = skyCanvas.getContext('2d');
      const gr = ctx.createLinearGradient(0, 0, 0, 128);
      gr.addColorStop(0, '#62bff5'); gr.addColorStop(0.68, '#c7efff'); gr.addColorStop(1, '#e8f7dd');
      ctx.fillStyle = gr; ctx.fillRect(0, 0, 128, 128);
      ctx.fillStyle = 'rgba(255,255,255,.88)';
      for (const [x, y, s] of [[30, 30, 0.5], [94, 46, 0.6], [58, 20, 0.35]]) {
        ctx.beginPath(); ctx.arc(x, y, 19 * s, 0, Math.PI * 2); ctx.arc(x + 20 * s, y - 8 * s, 24 * s, 0, Math.PI * 2); ctx.arc(x + 42 * s, y + 3 * s, 18 * s, 0, Math.PI * 2); ctx.fill();
      }
      ctx.fillStyle = '#78bc75';
      ctx.beginPath(); ctx.moveTo(0, 110); ctx.quadraticCurveTo(32, 80, 65, 105); ctx.quadraticCurveTo(102, 82, 128, 102); ctx.lineTo(128, 128); ctx.lineTo(0, 128); ctx.fill();
      const skyTex = this.textures.toTexture(skyCanvas, 1, 1, false);
      this._windowSkyMat = new THREE.MeshBasicMaterial({ map: skyTex });
    }
    const skyMat = this._windowSkyMat;
    const outside = this.M.mesh(this.M.plane(width - 0.04, height - 0.04), skyMat, [0, height / 2, 0.075]);
    outside.castShadow = false;
    g.add(outside);

    // Стекло со слабым бликом и объёмный переплёт
    this.M.addRBox(g, width - 0.08, height - 0.08, 0.025, this.materials.glass(0xbdefff, 0.2), [0, height / 2, 0.105], [0, 0, 0], 0.01, 'glass');
    for (const x of [-width / 2, width / 2]) this.M.addRBox(g, 0.1, height + 0.12, 0.17, 0xfff8ec, [x, height / 2, 0.14], [0, 0, 0], 0.03, 'plastic');
    for (const y of [0, height]) this.M.addRBox(g, width + 0.12, 0.1, 0.17, 0xfff8ec, [0, y, 0.14], [0, 0, 0], 0.03, 'plastic');
    this.M.addRBox(g, 0.065, height - 0.05, 0.1, 0xfff8ec, [0, height / 2, 0.17], [0, 0, 0], 0.02, 'plastic');
    this.M.addRBox(g, width - 0.05, 0.06, 0.1, 0xfff8ec, [0, height * 0.56, 0.17], [0, 0, 0], 0.02, 'plastic');
    this.M.addRBox(g, 0.035, 0.14, 0.04, 0xd9b45b, [0.06, height * 0.48, 0.235], [0, 0, 0], 0.012, 'metal');
    // Подоконник и горшочек
    this.M.addRBox(g, width + 0.42, 0.085, 0.38, 0xfff4de, [0, -0.055, 0.18], [0, 0, 0], 0.035);
    const plant = this.createPlant(0.48, 0xd66b4f);
    plant.position.set(-width * 0.3, 0.0, 0.23);
    g.add(plant);
    return g;
  }

  createCurtains(windowWidth = 1.4, height = 1.9, color = 0xffad73) {
    const g = new THREE.Group();
    g.name = 'Curtains';
    const span = windowWidth + 0.65;
    this.M.addCapsule(g, 0.026, span - 0.05, 0xcaa04e, [0, 0, 0], [0, 0, Math.PI / 2], [1, 1, 1], 'metal');
    for (const s of [-1, 1]) this.M.addSphere(g, 0.07, 0xe3b85c, [s * span / 2, 0, 0], [1, 1, 1], 'metal');
    const curtains = [];
    for (const s of [-1, 1]) {
      const c = new THREE.Group();
      c.userData.dynamic = true;
      c.position.set(s * (windowWidth / 2 + 0.2), -0.02, 0.16);
      const dark = new THREE.Color(color).multiplyScalar(0.82).getHex();
      for (let i = 0; i < 5; i++) {
        const x = -0.2 + i * 0.1;
        const len = height * (0.95 - Math.abs(i - 2) * 0.018);
        this.M.addSphere(c, 0.5, i % 2 ? color : dark, [x, -len / 2, (i % 2) * 0.025], [0.24, len, 0.25], 'fabric');
      }
      // Золотая подхватка
      this.M.addTorus(c, 0.13, 0.022, 0xe7b94f, [s * -0.02, -height * 0.46, 0], [Math.PI / 2, 0, 0], 'metal');
      c.userData.side = s;
      g.add(c);
      curtains.push(c);
    }
    g.userData.panels = curtains;
    return g;
  }

  createRadiator(width = 1.2) {
    const g = new THREE.Group();
    for (let i = 0; i < 8; i++) {
      const x = -width / 2 + 0.09 + i * ((width - 0.18) / 7);
      this.M.addCapsule(g, 0.055, 0.46, i % 2 ? 0xf6f2e8 : 0xe8e3d8, [x, 0.42, 0], [0, 0, 0], [1.1, 1, 0.8], 'plastic');
    }
    for (const y of [0.21, 0.63]) this.M.addCapsule(g, 0.026, width, 0xd3d0c7, [0, y, 0], [0, 0, Math.PI / 2], [1, 1, 1], 'metal');
    this.M.addCyl(g, 0.05, 0.05, 0.045, 0xff7b63, [width / 2 + 0.05, 0.64, 0], [0, 0, Math.PI / 2], 'plastic');
    return g;
  }

  createPicture(w = 0.8, h = 0.62, kind = 0) {
    const g = new THREE.Group();
    g.name = 'Picture';
    g.userData.dynamic = true;
    // Локальный ноль — гвоздик сверху картины
    this.M.addRBox(g, w + 0.12, h + 0.12, 0.065, 0xb68043, [0, -h / 2 - 0.05, 0], [0, 0, 0], 0.03);
    this.M.addRBox(g, w + 0.04, h + 0.04, 0.035, 0xf3d68b, [0, -h / 2 - 0.05, 0.04], [0, 0, 0], 0.02, 'metal');
    const artMat = new THREE.MeshStandardMaterial({ map: this.textures.artPainting(kind), roughness: 0.72 });
    const art = this.M.mesh(this.M.plane(w - 0.05, h - 0.05), artMat, [0, -h / 2 - 0.05, 0.063]);
    art.userData.keepSeparate = true;
    art.castShadow = false;
    g.add(art);
    this.M.addSphere(g, 0.025, 0x6e5436, [0, 0, -0.02], [1, 1, 0.6]);
    return g;
  }

  createSwitch(roomIndex = 0) {
    const g = new THREE.Group();
    g.name = 'LightSwitch';
    const plateMat = this.materials.color(0xfff7e8, 'plastic');
    const plate = this.M.addRBox(g, 0.23, 0.29, 0.05, plateMat, [0, 0, 0], [0, 0, 0], 0.035, 'plastic');
    plate.userData.isSwitch = true;
    plate.userData.roomIndex = roomIndex;
    const rocker = new THREE.Group();
    rocker.userData.dynamic = true;
    this.M.addRBox(rocker, 0.115, 0.165, 0.045, 0xfffdf7, [0, 0, 0.04], [0, 0, 0], 0.02, 'plastic');
    rocker.position.z = 0.03;
    g.add(rocker);
    const hit = new THREE.Mesh(this.M.rbox(0.55, 0.55, 0.3, 0.05, 1), this.M.placementMaterial);
    hit.userData.isSwitch = true;
    hit.userData.roomIndex = roomIndex;
    g.add(hit);
    g.userData.rocker = rocker;
    g.userData.roomIndex = roomIndex;
    return g;
  }

  createSocket() {
    const g = new THREE.Group();
    this.M.addRBox(g, 0.19, 0.21, 0.04, 0xfff6e6, [0, 0, 0], [0, 0, 0], 0.035, 'plastic');
    this.M.addCyl(g, 0.055, 0.055, 0.015, 0xd8d0c2, [0, 0, 0.026], [Math.PI / 2, 0, 0], 'plastic');
    for (const x of [-0.023, 0.023]) this.M.addCyl(g, 0.009, 0.009, 0.02, 0x293247, [x, 0, 0.038], [Math.PI / 2, 0, 0], 'plastic');
    return g;
  }

  createCeilingLamp(color = 0xffd166) {
    const g = new THREE.Group();
    g.name = 'CeilingLamp';
    g.userData.dynamic = true;
    this.M.addCyl(g, 0.11, 0.12, 0.06, 0xb98743, [0, -0.03, 0], [0, 0, 0], 'metal');
    this.M.addCyl(g, 0.018, 0.018, 0.38, 0x5f503d, [0, -0.24, 0], [0, 0, 0], 'matte');
    const shade = this.M.lathe([[0.07, 0.05], [0.24, -0.04], [0.34, -0.19], [0.31, -0.22]], color, [1, 1, 1], 26);
    shade.material = this.materials.color(color, 'metal');
    shade.position.set(0, -0.42, 0);
    g.add(shade);
    this.M.addSphere(g, 0.095, this.materials.emissive(0xffe49c, 1.1), [0, -0.57, 0]);
    return g;
  }

  createWallClock() {
    const g = new THREE.Group();
    this.M.addCyl(g, 0.32, 0.32, 0.07, 0x9d6b3f, [0, 0, 0], [Math.PI / 2, 0, 0], 'matte');
    this.M.addCyl(g, 0.27, 0.27, 0.025, 0xfff8ea, [0, 0, 0.045], [Math.PI / 2, 0, 0], 'plastic');
    for (let i = 0; i < 12; i++) {
      const a = i * Math.PI / 6;
      this.M.addRBox(g, 0.018, 0.045, 0.01, 0x293247, [Math.sin(a) * 0.225, Math.cos(a) * 0.225, 0.063], [0, 0, -a], 0.004);
    }
    // 07:00
    this.M.addRBox(g, 0.026, 0.18, 0.016, 0x293247, [0, -0.07, 0.07], [0, 0, 0], 0.007);
    this.M.addRBox(g, 0.022, 0.13, 0.018, 0xff6262, [0.065, 0, 0.078], [0, 0, -Math.PI / 2], 0.006);
    return g;
  }

  createPlant(size = 1, potColor = 0xd97855) {
    const g = new THREE.Group();
    g.name = 'Plant';
    const pot = this.M.lathe([[0.16, 0], [0.22, 0.06], [0.27, 0.38], [0.3, 0.4], [0.3, 0.45], [0.23, 0.45]], potColor, [size, size, size], 22);
    pot.material = this.materials.color(potColor, 'plastic');
    g.add(pot);
    this.M.addCyl(g, 0.22 * size, 0.22 * size, 0.025 * size, 0x5f4432, [0, 0.43 * size, 0]);
    const foliage = new THREE.Group();
    foliage.userData.dynamic = true;
    const greens = [0x3f9b62, 0x54b96f, 0x75c96c, 0x2f8255];
    for (let i = 0; i < 9; i++) {
      const a = i * 2.399, h = (0.75 + (i % 3) * 0.18) * size, spread = (0.18 + (i % 2) * 0.08) * size;
      this.M.addTube(foliage, [[0, 0.4 * size, 0], [Math.cos(a) * spread * 0.45, h * 0.8, Math.sin(a) * spread * 0.45], [Math.cos(a) * spread, h, Math.sin(a) * spread]], 0.014 * size, 0x397b4d, false, 'matte', 10);
      this.M.addSphere(foliage, 0.18 * size, greens[i % greens.length], [Math.cos(a) * (spread + 0.06 * size), h, Math.sin(a) * (spread + 0.06 * size)], [0.55, 1.35, 0.25], 'fabric').rotation.set(Math.sin(a) * 0.7, -a, Math.cos(a) * 0.65);
    }
    g.add(foliage);
    g.userData.foliage = foliage;
    g.userData.size = { w: size * 0.75, h: size * 1.4, d: size * 0.75 };
    return g;
  }

  createWallpaperDamage() {
    const g = new THREE.Group();
    // Недоклеенные обои с волнистым заворотом и клеевые подтёки
    this.M.addRBox(g, 0.52, 1.45, 0.025, 0xf4e6ce, [0, 1.1, 0], [0, 0, 0.035], 0.01);
    for (let i = 0; i < 5; i++) this.M.addRBox(g, 0.03, 1.36, 0.012, 0xe7cfa8, [-0.2 + i * 0.1, 1.1, 0.02], [0, 0, 0.03], 0.006);
    this.M.addRBox(g, 0.18, 0.7, 0.03, 0xfbf1dc, [0.13, 0.42, 0.08], [-0.32, 0, -0.22], 0.02);
    // Рулон обоев
    this.M.addCyl(g, 0.11, 0.11, 1.25, 0xebd3ad, [0.52, 0.62, 0.12], [0, 0, -0.13], 'matte');
    this.M.addCyl(g, 0.05, 0.05, 0.02, 0x9c7047, [0.61, 1.25, 0.12], [0.13, 0, Math.PI / 2], 'matte');
    return g;
  }

  createDiscoBall() {
    const g = new THREE.Group();
    g.name = 'DiscoBallPivot';
    g.userData.dynamic = true;
    this.M.addCyl(g, 0.012, 0.012, 0.45, 0x3d3654, [0, -0.22, 0]);
    const mirrorMat = new THREE.MeshStandardMaterial({
      color: 0xffffff, map: this.textures.mirrorTiles(), metalness: 0.95, roughness: 0.14
    });
    const ball = this.M.mesh(this.M.sphere(0.42, 28, 20), mirrorMat, [0, -0.78, 0]);
    ball.userData.keepSeparate = true;
    g.add(ball);
    this.M.addTorus(g, 0.43, 0.018, 0xffd166, [0, -0.78, 0], [Math.PI / 2, 0, 0], 'metal');
    g.userData.ball = ball;
    return g;
  }

  createDJConsole() {
    const g = new THREE.Group();
    g.name = 'DJConsole';
    const w = 2.35, h = 0.92, d = 0.75;
    this.M.addRBox(g, w, 0.12, d, 0x2c2446, [0, h - 0.06, 0], [0, 0, 0], 0.05, 'plastic');
    for (const s of [-1, 1]) {
      this.M.addRBox(g, 0.09, h - 0.1, d - 0.08, 0x463267, [s * (w / 2 - 0.06), (h - 0.1) / 2, 0], [0, 0, 0], 0.035);
      this.M.addCyl(g, 0.05, 0.06, h - 0.15, 0x262038, [s * (w / 2 - 0.12), (h - 0.15) / 2, 0.2], [0, 0, 0], 'metal');
    }
    this.M.addRBox(g, w - 0.12, 0.55, 0.08, 0x8f4ec4, [0, 0.38, d / 2 - 0.02], [0, 0, 0], 0.04, 'plastic');
    const decks = [];
    for (const x of [-0.7, 0.7]) {
      this.M.addRBox(g, 0.7, 0.07, 0.62, 0x3d3658, [x, h + 0.03, 0], [0, 0, 0], 0.04, 'plastic');
      const platter = new THREE.Group();
      platter.position.set(x - 0.05, h + 0.085, 0);
      this.M.addCyl(platter, 0.25, 0.25, 0.025, 0x191723, [0, 0, 0], [0, 0, 0], 'plastic', 28);
      this.M.addTorus(platter, 0.24, 0.015, 0xff6bb5, [0, 0.01, 0], [Math.PI / 2, 0, 0], 'plastic');
      this.M.addCyl(platter, 0.075, 0.075, 0.03, 0xffd166, [0, 0.012, 0], [0, 0, 0], 'plastic');
      platter.userData.mergeGroup = true;
      g.add(platter);
      decks.push(platter);
      this.M.addTube(g, [[x + 0.23, h + 0.1, -0.2], [x + 0.25, h + 0.13, -0.08], [x + 0.14, h + 0.11, 0.14]], 0.012, 0xd8deea, false, 'metal', 12);
    }
    // Микшер с ручками
    this.M.addRBox(g, 0.56, 0.08, 0.62, 0x26203b, [0, h + 0.035, 0], [0, 0, 0], 0.03, 'plastic');
    for (let i = 0; i < 12; i++) {
      const x = -0.2 + (i % 4) * 0.13, z = -0.2 + Math.floor(i / 4) * 0.15;
      this.M.addCyl(g, 0.03, 0.035, 0.05, i % 3 ? 0xffd166 : 0xff6262, [x, h + 0.1, z], [0, 0, 0], 'plastic');
    }
    // Анимированный эквалайзер — один InstancedMesh!
    const barGeo = this.M.rbox(0.055, 1, 0.04, 0.015, 1);
    const barMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const eq = new THREE.InstancedMesh(barGeo, barMat, 12);
    eq.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    const colors = [0xff6262, 0xffd166, 0x38d9b8, 0x55b8ff, 0xa78bfa];
    for (let i = 0; i < 12; i++) eq.setColorAt(i, new THREE.Color(colors[i % colors.length]));
    eq.position.set(0, 0.47, d / 2 + 0.03);
    eq.userData.dynamic = true;
    g.add(eq);
    g.userData.eq = eq;
    g.userData.decks = decks;
    g.userData.size = { w, h: h + 0.2, d };
    return g;
  }

  createSpeakerTower(height = 2.2, color = 0x28243b, trim = 0xff5ca8) {
    const g = new THREE.Group();
    g.name = 'SpeakerTower';
    this.M.addRBox(g, 0.92, height, 0.7, color, [0, height / 2, 0], [0, 0, 0], 0.08, 'plastic');
    this.M.addRBox(g, 0.82, height - 0.14, 0.04, 0x171522, [0, height / 2, 0.35], [0, 0, 0], 0.035, 'plastic');
    const cones = [];
    for (const [y, r] of [[height * 0.3, 0.29], [height * 0.63, 0.25]]) {
      const cg = new THREE.Group();
      cg.position.set(0, y, 0.38);
      this.M.addTorus(cg, r, 0.035, trim, [0, 0, 0], [0, 0, 0], 'plastic');
      this.M.addCyl(cg, r * 0.22, r * 0.88, 0.09, 0x24243a, [0, 0, 0.01], [Math.PI / 2, 0, 0], 'plastic');
      this.M.addSphere(cg, r * 0.27, 0x555470, [0, 0, 0.07], [1, 1, 0.45], 'plastic');
      cg.userData.mergeGroup = true;
      g.add(cg);
      cones.push(cg);
    }
    this.M.addCyl(g, 0.11, 0.11, 0.05, 0x38405a, [0, height - 0.2, 0.38], [Math.PI / 2, 0, 0], 'metal');
    this.M.addSphere(g, 0.025, this.materials.emissive(trim, 1.2), [0.32, height - 0.14, 0.39]);
    g.userData.cones = cones;
    g.userData.size = { w: 0.95, h: height, d: 0.74 };
    return g;
  }

  createGarland(span = 6.2) {
    const g = new THREE.Group();
    g.name = 'Garland';
    const pts = [];
    for (let i = 0; i <= 24; i++) {
      const t = i / 24;
      pts.push(new THREE.Vector3(-span / 2 + span * t, Math.sin(t * Math.PI) * -0.45, 0));
    }
    this.M.addTube(g, pts, 0.012, 0x2b263d, false, 'matte', 40);
    const colors = [0xffd166, 0xff6262, 0x38d9b8, 0x55b8ff, 0xff77c8];
    const bulbMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    bulbMat.userData.batchKind = 'emissive';
    bulbMat.userData.forceColor = true;
    // Используем стандартный emissive-batch: установим emissiveIntensity и цвета геометрий
    for (let i = 1; i < 24; i += 2) {
      const t = i / 24;
      const x = -span / 2 + span * t, y = Math.sin(t * Math.PI) * -0.45;
      const b = this.M.mesh(this.M.sphere(0.065, 10, 8), this.materials.emissive(colors[(i >> 1) % colors.length], 1.4), [x, y - 0.07, 0]);
      g.add(b);
    }
    void bulbMat;
    return g;
  }

  createGuitar(color = 0xff5b4f) {
    const g = new THREE.Group();
    const shape = new THREE.Shape();
    shape.moveTo(0, -0.38);
    shape.bezierCurveTo(0.3, -0.38, 0.32, -0.16, 0.17, -0.08);
    shape.bezierCurveTo(0.26, 0.04, 0.22, 0.24, 0, 0.24);
    shape.bezierCurveTo(-0.22, 0.24, -0.26, 0.04, -0.17, -0.08);
    shape.bezierCurveTo(-0.32, -0.16, -0.3, -0.38, 0, -0.38);
    const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.12, bevelEnabled: true, bevelSize: 0.025, bevelThickness: 0.025, bevelSegments: 2, curveSegments: 10 });
    const body = this.M.mesh(geo, this.materials.color(color, 'plastic'), [0, 0.42, -0.06]);
    body.material = this.materials.color(color, 'plastic');
    g.add(body);
    this.M.addCyl(g, 0.1, 0.1, 0.02, 0x2a2330, [0, 0.49, 0.095], [Math.PI / 2, 0, 0]);
    this.M.addRBox(g, 0.12, 0.95, 0.06, 0x6f452b, [0, 1.2, 0.01], [0, 0, 0], 0.018);
    this.M.addRBox(g, 0.18, 0.24, 0.065, 0x6f452b, [0, 1.75, 0.01], [0, 0, 0], 0.03);
    for (let i = 0; i < 6; i++) {
      const x = -0.035 + i * 0.014;
      this.M.addRBox(g, 0.004, 1.3, 0.004, 0xe3d7b4, [x, 1.05, 0.088], [0, 0, 0], 0.001, 'metal');
    }
    for (const x of [-0.075, 0.075]) for (const y of [1.68, 1.78]) this.M.addSphere(g, 0.025, 0xe0b65c, [x, y, 0.04], [1, 1, 1], 'metal');
    g.add(this.M.rbox ? (() => { const m = this.M.mesh(this.M.rbox(0.2, 0.06, 0.04, 0.015, 1), this.materials.color(0x2a2330, 'matte'), [0, 0.28, 0.1]); return m; })() : new THREE.Group());
    return g;
  }

  createDrumKit() {
    const g = new THREE.Group();
    g.name = 'DrumKit';
    const shell = 0xe85354, metal = 0xcbd6e2;
    // Бас-бочка передней шкурой к зрителю
    this.M.addCyl(g, 0.48, 0.48, 0.48, shell, [0, 0.48, 0.35], [Math.PI / 2, 0, 0], 'plastic', 28);
    for (const z of [0.11, 0.59]) this.M.addTorus(g, 0.48, 0.025, metal, [0, 0.48, z], [0, 0, 0], 'metal');
    this.M.addCyl(g, 0.43, 0.43, 0.02, 0xfff2dc, [0, 0.48, 0.6], [Math.PI / 2, 0, 0], 'plastic', 28);
    this.M.addCyl(g, 0.16, 0.16, 0.025, 0x293247, [0.1, 0.42, 0.62], [Math.PI / 2, 0, 0], 'plastic');
    // Малый и том-барабаны
    for (const [x, y, z, r] of [[-0.34, 1.12, 0.02, 0.24], [0.35, 1.12, 0.02, 0.26], [-0.76, 0.78, 0.12, 0.24], [0.78, 0.66, 0.08, 0.31]]) {
      this.M.addCyl(g, r, r, 0.32, shell, [x, y, z], [0.12, 0, x * 0.1], 'plastic', 22);
      this.M.addTorus(g, r, 0.018, metal, [x, y + 0.16, z], [Math.PI / 2, 0, 0], 'metal');
      this.M.addCyl(g, 0.02, 0.025, Math.max(0.4, y - 0.15), metal, [x, (y - 0.1) / 2, z], [0, 0, 0], 'metal');
    }
    const cymbals = [];
    for (const [x, y, z, tilt] of [[-0.95, 1.68, -0.05, -0.25], [0.98, 1.75, -0.08, 0.28], [0.05, 1.85, -0.38, 0.08]]) {
      this.M.addCyl(g, 0.02, 0.025, y, metal, [x, y / 2, z], [0, 0, 0], 'metal');
      const cg = new THREE.Group();
      cg.position.set(x, y, z);
      cg.rotation.z = tilt;
      const disc = this.M.lathe([[0.03, 0.06], [0.11, 0.055], [0.28, 0.012], [0.37, 0]], 0xecc15d, [1, 1, 1], 28);
      disc.material = this.materials.color(0xecc15d, 'metal');
      cg.add(disc);
      cg.userData.mergeGroup = true;
      g.add(cg);
      cymbals.push(cg);
    }
    g.userData.cymbals = cymbals;
    g.userData.size = { w: 2.3, h: 2.0, d: 1.35 };
    return g;
  }

  createKaraokeStage() {
    const g = new THREE.Group();
    g.name = 'KaraokeStage';
    const w = 5.7, d = 1.65, h = 0.28;
    this.M.addRBox(g, w, h, d, 0x8b4f79, [0, h / 2, -1.15], [0, 0, 0], 0.06);
    this.M.addRBox(g, w + 0.04, 0.08, 0.08, 0xffd166, [0, h - 0.02, -0.32], [0, 0, 0], 0.025, 'metal');
    for (let i = 0; i < 16; i++) this.M.addSphere(g, 0.035, this.materials.emissive([0xffd166, 0xff5fa2, 0x38d9b8][i % 3], 1.2), [-2.5 + i * 0.33, h - 0.07, -0.29]);
    // Сценические красные портьеры слева и справа — не закрывают певицу
    for (const side of [-1, 1]) {
      const c = new THREE.Group();
      for (let k = 0; k < 5; k++) this.M.addSphere(c, 0.5, k % 2 ? 0xb62f5a : 0xd03b6b, [k * 0.13, 1.55, 0], [0.32, 3.1, 0.35], 'fabric');
      c.position.set(side * 2.85 - (side < 0 ? 0.5 : 0), h, -1.8);
      g.add(c);
      // Два сценических световых бочонка сверху
    }
    // Караоке-аппаратура на стойке слева от певицы
    this.M.addRBox(g, 0.72, 0.82, 0.45, 0x292742, [-1.55, h + 0.41, -1.15], [0, 0.2, 0], 0.07, 'plastic');
    const scr = this.textures.createScreen('karaoke');
    const screen = this.M.mesh(this.M.plane(0.54, 0.36), this.materials.screen(scr, 'karaoke'), [-1.55 + Math.sin(0.2) * 0.23, h + 0.52, -1.15 + Math.cos(0.2) * 0.23], [1, 1, 1], [0, 0.2, 0]);
    screen.userData.keepSeparate = true;
    g.add(screen);
    g.userData.screenObj = scr;
    // Напольный микрофон на стойке справа от центра
    this.M.addCyl(g, 0.2, 0.23, 0.05, 0x293247, [0.72, h + 0.025, -0.65], [0, 0, 0], 'metal');
    this.M.addCyl(g, 0.022, 0.026, 1.35, 0x6d7787, [0.72, h + 0.69, -0.65], [0, 0, 0], 'metal');
    this.M.addCapsule(g, 0.06, 0.13, 0x293247, [0.72, h + 1.4, -0.62], [0.4, 0, -0.5], [1, 1, 1], 'metal');
    g.userData.size = { w, h, d };
    return g;
  }

  createHandMicrophone() {
    const g = new THREE.Group();
    this.M.addCyl(g, 0.028, 0.033, 0.25, 0x293247, [0, 0, 0], [0, 0, 0]);
    this.M.addSphere(g, 0.062, 0x8895a8, [0, 0.17, 0], [1, 1.1, 1], 'metal');
    this.M.addTorus(g, 0.055, 0.008, 0xffd166, [0, 0.11, 0], [Math.PI / 2, 0, 0], 'metal');
    return g;
  }
}
