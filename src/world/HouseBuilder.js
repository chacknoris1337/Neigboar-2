import * as THREE from 'three';
import { ZONES, ROOM_CLEAR_HEIGHT } from '../config.js';
import { FurnitureFactory } from './FurnitureFactory.js';
import { DecorationFactory } from './DecorationFactory.js';
import { optimizeTree } from '../graphics/GeometryBatch.js';

// Статический дом (3 этажа × 2 квартиры + двор + крыша), собранный ОДИН раз на старте.
// Все коллайдеры и плоскости размещения — в мировых координатах. Группы комнат работают в (0,0,0),
// а их видимость переключается через setVisibleZone(zoneKey) — так draw calls остаются низкими.

export class HouseBuilder {
  constructor(M, RAPIER, physWorld) {
    this.M = M;
    this.materials = M.materials;
    this.textures = M.textures;
    this.RAPIER = RAPIER;
    this.physWorld = physWorld;

    this.furniture = new FurnitureFactory(M);
    this.deco = new DecorationFactory(M, this.furniture);

    this.root = new THREE.Group();
    this.root.name = 'HouseRoot';
    this.fixedBody = physWorld.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation(0, 0, 0));

    this.surfaces = [];
    this.surfacesByZone = {};
    this.furnitureBoxes = [];
    this.switches = [];
    this.switchMeshes = [];
    this.cars = [];
    this.roomGroups = {};
    this.roomFloors = {};
    this.screens = [];
    this._eqDummy = new THREE.Object3D();
    this.alarmRinging = false;

    this._buildSkyBackdrop();
    this._buildDollhouseShell();
    this._buildRoomFurniture(0);
    this._buildRoomFurniture(1);
    this._buildRoomFurniture(2);
    this._buildRoomFurniture(3);
    this._buildRoomFurniture(4);
    this._buildRoomFurniture(5);
    this._buildYard();
    this._buildRoof();
    this._buildExtras();

    for (const g of Object.values(this.roomGroups)) {
      optimizeTree(g, this.materials, { castShadow: false, receiveShadow: true });
    }
    optimizeTree(this.yardGroup, this.materials, { castShadow: false, receiveShadow: true });
    optimizeTree(this.roofGroup, this.materials, { castShadow: false, receiveShadow: true });
    optimizeTree(this.facadeGroup, this.materials, { castShadow: false, receiveShadow: true });
    optimizeTree(this.skyBackdrop, this.materials, { castShadow: false, receiveShadow: false });

    this.root.updateMatrixWorld(true);
    this.setVisibleZone('room1');
  }

  // ======================================= БАЗОВЫЕ ПОМОЩНИКИ =======================================
  _box(w, h, d, color, pos, kind = 'matte', rot = null, radius = 0.035) {
    const m = new THREE.Mesh(this.M.rbox(w, h, d, radius, 1), this.materials.color(color, kind));
    m.position.set(pos[0], pos[1], pos[2]);
    if (rot) m.rotation.set(rot[0], rot[1], rot[2]);
    return m;
  }

  _staticBox(cx, cy, cz, hx, hy, hz, opts = {}) {
    const R = this.RAPIER;
    const col = this.physWorld.createCollider(
      R.ColliderDesc.cuboid(hx, hy, hz)
        .setTranslation(cx, cy, cz)
        .setFriction(opts.friction ?? 0.6)
        .setRestitution(opts.restitution ?? 0.25),
      this.fixedBody
    );
    return col;
  }

  _furnitureCollider(zoneKey, cx, cy, cz, hx, hy, hz, opts = {}, track = true) {
    const col = this._staticBox(cx, cy, cz, hx, hy, hz, opts);
    if (track && zoneKey) {
      this.furnitureBoxes.push({ zoneKey, minX: cx - hx, maxX: cx + hx, minZ: cz - hz, maxZ: cz + hz, minY: cy - hy, maxY: cy + hy });
    }
    return col;
  }

  _registerSurface(mesh, zoneKey) {
    mesh.userData.zoneKey = zoneKey;
    mesh.userData.isPlacementSurface = true;
    this.surfaces.push(mesh);
    (this.surfacesByZone[zoneKey] ||= []).push(mesh);
    return mesh;
  }

  _collectInnerSurfaces(group, zoneKey) {
    group.traverse((o) => {
      if (o.isMesh && o.userData.isPlacementSurface && !o.userData.zoneKey) this._registerSurface(o, zoneKey);
    });
  }

  _addTexturedPlane(parent, w, h, mat, pos, rot = [-Math.PI / 2, 0, 0], uvScale = [2, 2]) {
    const g = new THREE.PlaneGeometry(w, h).toNonIndexed();
    g.userData.ownedByMesh = true;
    const uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * uvScale[0], uv.getY(i) * uvScale[1]);
    const m = this.M.mesh(g, mat, pos, [1, 1, 1], rot);
    parent.add(m);
    return m;
  }

  _putFurniture(group, obj, worldPos, rotY = 0) {
    obj.position.set(worldPos[0], worldPos[1], worldPos[2]);
    obj.rotation.y = rotY;
    group.add(obj);
    if (obj.userData.screenObj) this.screens.push({ obj: obj.userData.screenObj, group: obj, rootGroup: group });
    return obj;
  }

  // Диван с удобными коллайдерами (сиденье на высоте top=0.62, спинка, подлокотники) и готовой плоскостью SOFA.
  _sofa(group, key, localX, localZ, rotY, opts) {
    const Z = ZONES[key];
    const sofa = this.furniture.createSofa(opts);
    this._putFurniture(group, sofa, [Z.centerX + localX, Z.floorY, Z.centerZ + localZ], rotY);
    const w = opts.width || 2.35, d = opts.depth || 1.04;
    const part = (lx, ly, lz, hx, hy, hz) => {
      const wx = Z.centerX + localX + lx * Math.cos(rotY) + lz * Math.sin(rotY);
      const wz = Z.centerZ + localZ - lx * Math.sin(rotY) + lz * Math.cos(rotY);
      const ex = Math.abs(Math.cos(rotY)) * hx + Math.abs(Math.sin(rotY)) * hz;
      const ez = Math.abs(Math.sin(rotY)) * hx + Math.abs(Math.cos(rotY)) * hz;
      this._furnitureCollider(key, wx, Z.floorY + ly, wz, ex, hy, ez, { friction: 0.85, restitution: 0.18 });
    };
    part(0, 0.31, 0.03, w / 2 - 0.05, 0.31, d / 2 - 0.06);
    part(0, 0.56, -d / 2 + 0.14, w / 2, 0.56, 0.13);
    for (const s of [-1, 1]) part(s * (w / 2 - 0.12), 0.38, 0, 0.115, 0.38, d / 2);
    return sofa;
  }

  _switchAt(group, zoneKey, worldPos, rotY, roomIndex) {
    const sw = this.deco.createSwitch(roomIndex);
    sw.position.set(worldPos[0], worldPos[1], worldPos[2]);
    sw.rotation.y = rotY;
    sw.userData.dynamic = true;
    for (const child of sw.children) {
      if (child.isMesh && child.material === this.M.placementMaterial) {
        child.userData.neverMerge = true;
        child.userData.isSwitch = true;
        child.userData.roomIndex = roomIndex;
      }
    }
    group.add(sw);
    this.switches.push({ group: sw, rocker: sw.userData.rocker, roomIndex, zoneKey, state: false, cooldown: 0 });
    sw.traverse((o) => { if (o.isMesh && o.userData.isSwitch) this.switchMeshes.push(o); });
    return sw;
  }

  _shelfBoard(group, zoneKey, cx, topY, cz, width, depth, woodColor = 0xd89b5f, track = false) {
    this.M.addRBox(group, width, 0.05, depth, woodColor, [cx, topY - 0.025, cz], [0, 0, 0], 0.015);
    for (const s of [-1, 1]) {
      this.M.addRBox(group, 0.04, 0.2, 0.04, 0x8f5f36, [cx + s * (width * 0.34), topY - 0.13, cz - depth * 0.32], [0, 0, 0], 0.01);
      this.M.addRBox(group, 0.04, 0.03, depth * 0.65, 0x8f5f36, [cx + s * (width * 0.34), topY - 0.065, cz - depth * 0.2], [0, 0, 0], 0.01);
    }
    const col = this._staticBox(cx, topY - 0.03, cz, width / 2, 0.03, depth / 2, { friction: 0.65, restitution: 0.18 });
    const sp = this.M.surfacePlane(Math.max(0.2, width - 0.08), Math.max(0.2, depth - 0.06), 'SHELF', [cx, topY + 0.006, cz], [0, 1, 0]);
    group.add(sp);
    this._registerSurface(sp, zoneKey);
    if (track) this.furnitureBoxes.push({ zoneKey, minX: cx - width / 2, maxX: cx + width / 2, minZ: cz - depth / 2, maxZ: cz + depth / 2, minY: topY - 0.08, maxY: topY });
    return { col, sp };
  }

  // ======================================= НЕБО И ГОРОД =======================================
  _buildSkyBackdrop() {
    const g = new THREE.Group();
    g.name = 'SkyBackdrop';
    this.skyBackdrop = g;
    this.root.add(g);

    const c = document.createElement('canvas');
    c.width = 16; c.height = 256;
    const ctx = c.getContext('2d');
    const gr = ctx.createLinearGradient(0, 0, 0, 256);
    gr.addColorStop(0, '#2f8cf0');
    gr.addColorStop(0.45, '#76caff');
    gr.addColorStop(0.76, '#c8f0ff');
    gr.addColorStop(1, '#fff2d6');
    ctx.fillStyle = gr; ctx.fillRect(0, 0, 16, 256);
    const skyTex = this.textures.toTexture(c, 1, 1, false);
    const skyMat = new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, depthWrite: false });
    skyMat.userData.preserveMaterial = true;
    skyMat.userData.ownedMaterial = true;
    const skyGeo = new THREE.SphereGeometry(95, 24, 16);
    skyGeo.userData.ownedByMesh = true;
    const dome = new THREE.Mesh(skyGeo, skyMat);
    dome.renderOrder = -10;
    dome.userData.neverMerge = true;
    g.add(dome);

    const ringR = 64;
    for (let i = 0; i < 32; i++) {
      const a = (i / 32) * Math.PI * 2;
      const w = 5.5 + (i % 4) * 1.6, h = 7.5 + ((i * 7) % 9) * 1.25, d = 5.5;
      const bx = Math.sin(a) * ringR, bz = Math.cos(a) * ringR;
      const cols = [0xc9d6ea, 0xdbe2f2, 0xead2c5, 0xc4dbe2, 0xf2e2cb, 0xd2cbee];
      g.add(this._box(w, h, d, cols[i % cols.length], [bx, h / 2 - 5, bz], 'matte', [0, a, 0], 0.05));
      for (let wy = 1; wy < 4; wy++) {
        const wyPos = wy * (h * 0.2) - 4;
        const wx = bx - Math.sin(a) * (d / 2 + 0.08);
        const wz = bz - Math.cos(a) * (d / 2 + 0.08);
        g.add(this._box(w * 0.72, 0.7, 0.08, 0xfff3cc, [wx, wyPos, wz], 'emissive', [0, a, 0], 0.02));
      }
    }
    // Большие белые пушистые облака на небе — сливаются в один матовый батч
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 + 0.3;
      const cx = Math.sin(a) * 72, cz = Math.cos(a) * 72;
      const cy = 15 + (i % 3) * 6;
      this.M.addSphere(g, 4.2, 0xffffff, [cx, cy, cz], [1.7, 0.72, 1], 'plastic');
      this.M.addSphere(g, 3.4, 0xffffff, [cx + 5, cy - 0.8, cz + 2], [1.4, 0.7, 1], 'plastic');
      this.M.addSphere(g, 3.1, 0xffffff, [cx - 4.6, cy - 0.4, cz - 1.5], [1.3, 0.75, 1], 'plastic');
    }
  }

  // ======================================= ОБОЛОЧКА ДОМА =======================================
  _buildDollhouseShell() {
    const R = this.RAPIER;
    for (let idx = 0; idx < 6; idx++) {
      const key = `room${idx}`;
      const Z = ZONES[key];
      const g = new THREE.Group();
      g.name = key;
      this.roomGroups[key] = g;
      this.root.add(g);
      this.surfacesByZone[key] = [];

      const cx = Z.centerX, fy = Z.floorY;
      // Плита перекрытия: верх на floorY
      this.M.addRBox(g, 8.2, 0.3, 4.05, 0xd8cfc2, [cx, fy - 0.15, -0.05], [0, 0, 0], 0.04);
      this.M.addRBox(g, 8.24, 0.34, 0.08, 0xfff4e0, [cx, fy - 0.15, 1.97], [0, 0, 0], 0.02);

      const floorMat = this.materials.floorWood();
      this._addTexturedPlane(g, 7.76, 3.5, floorMat, [cx, fy + 0.004, -0.1], [-Math.PI / 2, 0, 0], [2.6, 1.2]);
      // Цветной мягкий ковёр ближе к центру для уюта (тонкая плитка в цвет акцента — декор без коллайдера)
      this.M.addRBox(g, 3.1, 0.012, 1.75, Z.wallColor ? (idx === 3 ? 0x4a7bb8 : 0xe86a6a) : 0xe86a6a, [cx + 0.2, fy + 0.01, -0.05], [0, 0, 0], 0.005, 'fabric');

      const floorCol = this.physWorld.createCollider(
        R.ColliderDesc.cuboid(4.1, 0.15, 2.05).setTranslation(cx, fy - 0.15, -0.05).setFriction(0.55).setRestitution(0.2),
        this.fixedBody
      );
      this.roomFloors[key] = floorCol;

      // Плоскость FLOOR чуть выше коврика? Ровно floorY + 0.012 (размещаем в мировых координатах по хиту плоскости)
      this._registerSurface(this.M.surfacePlane(7.55, 3.2, 'FLOOR', [cx, fy + 0.02, -0.1], [0, 1, 0]), key);

      // Задняя стена (обои) + коллайдер с гранью ровно на Z.minZ
      const wallMat = this.materials.wallpaper(Z.wallpaper);
      this._addTexturedPlane(g, 7.76, ROOM_CLEAR_HEIGHT, wallMat, [cx, fy + ROOM_CLEAR_HEIGHT / 2, Z.minZ + 0.003], [0, 0, 0], [2.6, 1.15]);
      this._staticBox(cx, fy + ROOM_CLEAR_HEIGHT / 2, Z.minZ - 0.1, 4.2, ROOM_CLEAR_HEIGHT / 2, 0.1, { friction: 0.6, restitution: 0.35 });
      this.M.addRBox(g, 7.76, 0.14, 0.05, 0xf7eedd, [cx, fy + 0.07, Z.minZ + 0.03], [0, 0, 0], 0.02);
      this._registerSurface(this.M.surfacePlane(7.4, 2.9, 'WALL', [cx, fy + 1.55, Z.minZ + 0.02], [0, 0, 1], { rotationY: 0 }), key);

      // Боковые стены визуально и коллайдеры по внутренним граням minX / maxX (толщиной 0.3 наружу, чтобы не перекрывать соседние комнаты!)
      const leftInner = Z.minX, rightInner = Z.maxX;
      const sideCol = idx % 2 ? 0xe6d4bb : 0xe9dac3;
      this.M.addRBox(g, 0.16, ROOM_CLEAR_HEIGHT, 3.72, sideCol, [leftInner - 0.08, fy + ROOM_CLEAR_HEIGHT / 2, -0.1], [0, 0, 0], 0.02);
      this.M.addRBox(g, 0.16, ROOM_CLEAR_HEIGHT, 3.72, sideCol, [rightInner + 0.08, fy + ROOM_CLEAR_HEIGHT / 2, -0.1], [0, 0, 0], 0.02);
      // Коллайдер боковых стен: центр вне комнаты на `0.13`, полуширина `0.11` -> внутренняя грань точно на leftInner и rightInner!
      this._staticBox(leftInner - 0.13, fy + ROOM_CLEAR_HEIGHT / 2, -0.05, 0.11, ROOM_CLEAR_HEIGHT / 2 + 0.05, 1.92, { friction: 0.4 });
      this._staticBox(rightInner + 0.13, fy + ROOM_CLEAR_HEIGHT / 2, -0.05, 0.11, ROOM_CLEAR_HEIGHT / 2 + 0.05, 1.92, { friction: 0.4 });
      this._staticBox(cx, fy + ROOM_CLEAR_HEIGHT / 2, 1.9, 4.3, ROOM_CLEAR_HEIGHT / 2 + 0.05, 0.06);

      // WALL-плоскости на боковых стенах и CEILING для НЛО
      this._registerSurface(this.M.surfacePlane(3.1, 2.7, 'WALL', [leftInner + 0.02, fy + 1.55, -0.1], [1, 0, 0], { rotationY: Math.PI / 2 }), key);
      this._registerSurface(this.M.surfacePlane(3.1, 2.7, 'WALL', [rightInner - 0.02, fy + 1.55, -0.1], [-1, 0, 0], { rotationY: -Math.PI / 2 }), key);
      this._registerSurface(this.M.surfacePlane(7.0, 2.7, 'CEILING', [cx, fy + ROOM_CLEAR_HEIGHT - 0.06, -0.15], [0, -1, 0]), key);

      // Карниз и люстра сзади
      this.M.addRBox(g, 7.8, 0.12, 0.24, 0xfff4e3, [cx, fy + ROOM_CLEAR_HEIGHT - 0.06, Z.minZ + 0.12], [0, 0, 0], 0.03);
      const lamp = this.deco.createCeilingLamp(Z.accent || 0xffd166);
      lamp.position.set(cx - 1.9, fy + ROOM_CLEAR_HEIGHT + 0.02, Z.minZ + 0.55);
      g.add(lamp);

      // Колонны у открытого края фасада
      this.M.addRBox(g, 0.2, ROOM_CLEAR_HEIGHT + 0.3, 0.2, 0xc7b8a2, [leftInner - 0.08, fy + (ROOM_CLEAR_HEIGHT + 0.3) / 2 - 0.15, 1.74], [0, 0, 0], 0.03);

      // Цоколь под первым этажом (комнаты 0 и 1)
      if (idx < 2) {
        this.M.addRBox(g, 8.2, 0.35, 4.05, 0x9f8d7b, [cx, 0.175, -0.05], [0, 0, 0], 0.03);
      }
    }
    this._staticBox(0, 0.175, -0.05, 8.2, 0.175, 2.05);
  }

  // ======================================= МЕБЕЛЬ КОМНАТ =======================================
  _buildRoomFurniture(idx) {
    const key = `room${idx}`;
    const Z = ZONES[key];
    const g = this.roomGroups[key];
    const wx = (lx) => Z.centerX + lx;
    const wy = (ly) => Z.floorY + ly;
    const wz = (lz) => Z.centerZ + lz;

    // Окна с красивым выходом на город — подобраны так, чтобы подоконник не наезжал на мебель.
    // Окно в фабрике имеет ноль у низа рамы, высота height=1.2 → ставим на local y = 1.42 (низ рамы 1.42 > спинки дивана 1.12).
    const winDefs = {
      room0: [[0.85, 1.42]],
      room1: [[-2.85, 1.42]],
      room2: [[2.65, 1.42]],
      room3: [[1.9, 1.42]],
      room4: [[2.3, 1.42]],
      room5: [[2.1, 1.42]]
    };
    for (const [lx, ly] of (winDefs[key] || [])) {
      const win = this.deco.createWindow(1.28, 1.18);
      this._putFurniture(g, win, [wx(lx), wy(ly), wz(-1.83)], 0);
      const curt = this.deco.createCurtains(1.28, 1.65, idx === 5 ? 0xd8436e : (idx === 2 ? 0xff6bb5 : 0xffb067));
      // У штор локальный 0 — карниз (панели вниз на -height), поэтому вешаем наверх окна:
      this._putFurniture(g, curt, [wx(lx), wy(ly + 1.32), wz(-1.8)], 0);
    }

    if (key === 'room0') {
      // Кровать игрока — центр local (-2.75, 0, -0.32): изголовье сзади ≈ -1.845 (внутри стены -1.85), правая подушка в (-2.32, 0.79, -1.36) под кота из L1!
      const bed = this.furniture.createBed();
      this._putFurniture(g, bed, [wx(-2.75), wy(0), wz(-0.32)], 0);
      this._furnitureCollider(key, wx(-2.75), wy(0.31), wz(-0.32), 0.975, 0.31, 1.38, { friction: 0.85, restitution: 0.2 });
      this._furnitureCollider(key, wx(-2.75), wy(0.78), wz(-0.32 - 1.445), 1.02, 0.56, 0.08, { friction: 0.7 });
      const bedSP = this.M.surfacePlane(1.72, 2.1, 'SOFA', [wx(-2.75), wy(0.652), wz(-0.12)], [0, 1, 0]);
      g.add(bedSP); this._registerSurface(bedSP, key);
      this.bedInfo = { zoneKey: key, x: wx(-2.75), z: wz(-0.32), pillowX: wx(-2.32), pillowY: wy(0.79), pillowZ: wz(-1.34), mattressTop: wy(0.65) };

      // Тумбочка между кроватью (правый край -1.775) и диваном (левый край -0.275)
      const night = this.furniture.createNightstand(0xc58a52);
      this._putFurniture(g, night, [wx(-1.40), wy(0), wz(-1.42)], 0);
      this._furnitureCollider(key, wx(-1.40), wy(0.31), wz(-1.42), 0.28, 0.31, 0.26, { friction: 0.6 });
      const clock = this.furniture.createAlarmClock();
      clock.position.set(wx(-1.40 - 0.14), wy(0.62), wz(-1.42 - 0.08));
      clock.userData.dynamic = true;
      g.add(clock);
      this.alarmClock = clock;
      this._clockTex = clock.userData.clockTexture;

      // Диван игрока
      this._sofa(g, key, 0.85, -1.25, 0, { width: 2.25, depth: 1.0, color: 0x3b9ab2, accent: 0xffd166 });

      // Компьютерный стол вдоль задней стены справа от дивана: local x = 2.85 (x ∈ [2.10, 3.60]), z = -1.38 (z ∈ [-1.76, -1.00]) — передний проход комнаты полностью свободен!
      const desk = this.furniture.createComputerDesk();
      this._putFurniture(g, desk, [wx(2.85), wy(0), wz(-1.38)], 0);
      this._furnitureCollider(key, wx(2.85), wy(0.37), wz(-1.38), 0.75, 0.37, 0.38, { friction: 0.6 });

      // Комод/тумбочка правой стороны у боковой стены? Не нужно — фронт открыт для роботов-пылесосов L14!
      // Декор: растение у правой стены сзади рядом со столом и картина
      const plant = this.deco.createPlant(0.8, 0xd97855);
      this._putFurniture(g, plant, [wx(3.45), wy(0), wz(-1.55)], 0); // за спинкой стола/в углу (без коллайдера)
      plant.position.set(wx(3.45), wy(0), wz(-1.55));

      const pic = this.deco.createPicture(0.8, 0.62, 0);
      this._putFurniture(g, pic, [wx(-0.95), wy(2.8), wz(-1.83)], 0);

      // Выключатели в room0 на правой боковой стене (`x = Z.maxX`, нормаль в -X внутрь комнаты 0)
      this._switchAt(g, key, [Z.maxX - 0.03, wy(1.28), wz(0.65)], -Math.PI / 2, 0);
      this._switchAt(g, key, [Z.maxX - 0.03, wy(1.28), wz(-0.2)], -Math.PI / 2, 0);
    }

    if (key === 'room1') {
      // Зелёный шкаф: local (0.7, 0, -1.40), width 1.08 (x ∈ [0.16, 1.24]), height 2.48 (карниз до 2.5575)
      const wX = 0.7, wZ = -1.40;
      const wardrobe = this.furniture.createWardrobe({ width: 1.08, height: 2.48, depth: 0.88, color: 0x62b14e, trim: 0x448836 });
      this._putFurniture(g, wardrobe, [wx(wX), wy(0), wz(wZ)], 0);
      this._furnitureCollider(key, wx(wX), wy(1.275), wz(wZ), 0.54, 1.275, 0.44, { friction: 0.65, restitution: 0.2 });
      this.wardrobeGroup = wardrobe;
      this.wardrobeInfo = { zoneKey: key, centerX: wx(wX), topY: wy(2.555), centerZ: wz(wZ), leftX: wx(wX - 0.54), rightX: wx(wX + 0.54) };
      this.wardrobeBucketWorld = new THREE.Vector3(wx(wX), wy(2.56 + 0.2 + 0.004), wz(wZ));

      // Зелёный диван справа от шкафа: local (2.55, 0, -1.28), width 1.95 (x ∈ [1.575, 3.525]) — прямо под подушки `onSofa` (`dx = 2.1, 2.55`, `dy = 0.68/0.72`, `dz = -1.18, -1.28`)!
      this._sofa(g, key, 2.55, -1.28, 0, { width: 1.95, depth: 1.04, color: 0x6fb554, accent: 0xa4df72 });

      // Антресоль на задней стене слева от шкафа: верх local y = 2.555, x_local ∈ [-1.85, -0.85] — под книгу L6 (`[-1.2, 2.62, -1.45]`, низ книги 2.57!)
      this._shelfBoard(g, key, wx(-1.35), wy(2.555), wz(-1.58), 1.0, 0.52, 0xd29a5e, false);
      // Статичные стеллажи `shelfSpot` не ставим тут постоянно — LevelRuntime создаёт их ровно под вёдра `shelfSpot` текущего уровня!

      // Подставка под лестницу и мастерская стена Вити
      const ladder = this.furniture.createStepladder();
      ladder.rotation.y = 0.15;
      ladder.position.set(wx(-3.35), wy(0), wz(-1.56));
      ladder.scale.setScalar(0.78);
      g.add(ladder);

      const dmg = this.deco.createWallpaperDamage();
      dmg.rotation.y = Math.PI / 2;
      dmg.position.set(wx(-3.84), wy(0), wz(-0.25));
      g.add(dmg);

      // Столик-верстак Вити под диваном не нужен — оставляем передний центр свободным для колонки из круга L1 и домино L13!
      const pic = this.deco.createPicture(0.74, 0.56, 3);
      this._putFurniture(g, pic, [wx(2.55), wy(2.85), wz(-1.83)], 0);

      // Три выключателя ВНУТРИ room1 на левой общей стене (`x = Z.minX`, нормаль в +X)
      this._switchAt(g, key, [Z.minX + 0.03, wy(1.28), wz(-0.2)], Math.PI / 2, 1);
      this._switchAt(g, key, [Z.minX + 0.03, wy(1.28), wz(0.55)], Math.PI / 2, 1);
      this._switchAt(g, key, [Z.minX + 0.03, wy(1.28), wz(1.25)], Math.PI / 2, 1);
    }

    if (key === 'room2') {
      // Вечеринка! Все предметы `level.props` лежат на `dz >= -0.2`, соседи на `dz ≈ 0.35`, бумаги L12 на `dx ∈ [-3.0, -1.65]` и `dz ∈ [-0.2, 1.06]`.
      // Поэтому мебель идёт вдоль задней стены (`z_local = -1.40`, до переднего края `z ≈ -1.0`) — вентиляторы и бумаги полностью свободны!
      const dj = this.deco.createDJConsole();
      // DJ шириной 2.35: при центре local x = -1.55 -> x ∈ [-2.725, -0.375], глубина 0.75 (z ∈ [-1.775, -1.025])
      this._putFurniture(g, dj, [wx(-1.55), wy(0), wz(-1.4)], 0);
      this._furnitureCollider(key, wx(-1.55), wy(0.55), wz(-1.4), 1.17, 0.55, 0.37, { friction: 0.6 });
      this.djConsole = dj;

      const spkL = this.deco.createSpeakerTower(2.3, 0x28243b, 0xff5ca8);
      this._putFurniture(g, spkL, [wx(-3.38), wy(0), wz(-1.36)], 0); // x ∈ [-3.855, -2.905] — левее DJ (-2.725) на 0.18 м и в пределах стены (-3.88)!
      this._furnitureCollider(key, wx(-3.38), wy(1.15), wz(-1.36), 0.45, 1.15, 0.36, { friction: 0.5 });

      const spkR = this.deco.createSpeakerTower(2.15, 0x28243b, 0x38d9b8);
      this._putFurniture(g, spkR, [wx(0.62), wy(0), wz(-1.38)], 0); // x ∈ [0.145, 1.095]
      this._furnitureCollider(key, wx(0.62), wy(1.075), wz(-1.38), 0.45, 1.075, 0.36, { friction: 0.5 });

      // Ярко-фиолетовый диван на задней стене справа: local (2.65, 0, -1.32), width 1.95 -> x ∈ [1.675, 3.625] (зазор от правой башни `1.095` = 0.58 м!)
      this._sofa(g, key, 2.65, -1.32, 0, { width: 1.95, depth: 1.0, color: 0x8d5cf0, accent: 0xff6bb5 });

      // Диско-шар под потолком и гирлянда
      const disco = this.deco.createDiscoBall();
      this._putFurniture(g, disco, [wx(0.4), wy(ROOM_CLEAR_HEIGHT + 0.02), wz(0.15)], 0);
      const garland = this.deco.createGarland(7.0);
      this._putFurniture(g, garland, [wx(0), wy(3.1), wz(-1.78)], 0);

      const pic = this.deco.createPicture(0.9, 0.68, 5);
      this._putFurniture(g, pic, [wx(2.65), wy(2.88), wz(-1.83)], 0);

      this._switchAt(g, key, [Z.minX + 0.03, wy(1.28), wz(0.85)], Math.PI / 2, 2);
    }

    if (key === 'room3') {
      // Спортзал Жоры: диван (мягкая мебель для приземлений L2!) вдоль левой боковой стены лицом в центр (+X при rotY = PI/2).
      // Локальный центр x = -3.28 (глубина дивана 1.0 -> x ∈ [-3.78, -2.78]), z = -0.05 (ширина 2.0 -> z ∈ [-1.05, 0.95])!
      this._sofa(g, key, -3.28, -0.05, Math.PI / 2, { width: 2.0, depth: 1.0, color: 0x3f83d6, accent: 0xff9636 });

      // Боксёрская груша, подвешенная с потолка (низ груши на y_local ≈ 0.88 — над бутылками и свободна!)
      const bag = this.furniture.createPunchingBag();
      const bx = wx(-2.05), bz = wz(-1.32), by = wy(2.85);
      bag.position.set(bx, by, bz);
      g.add(bag);
      this.M.addCyl(g, 0.025, 0.025, ROOM_CLEAR_HEIGHT - 2.85 + 0.1, 0x8c97a8, [bx, wy((ROOM_CLEAR_HEIGHT + 2.85) / 2), bz], [0, 0, 0], 'metal');
      this.punchBag = { pivot: bag, pos: new THREE.Vector3(bx, wy(1.45), bz), vx: 0, vz: 0, ax: 0, az: 0 };

      // Скамья у задней стены справа от центра (z_local = -1.48 -> до -1.23, гантели/штанга L2 на dz = 0.85..1.12 — в 2 м впереди!)
      const bench = this.furniture.createTable({ width: 1.45, height: 0.46, depth: 0.5, color: 0x3b4a63, topColor: 0x26334a });
      this._putFurniture(g, bench, [wx(2.2), wy(0), wz(-1.48)], 0);
      this._furnitureCollider(key, wx(2.2), wy(0.23), wz(-1.48), 0.72, 0.23, 0.25, { friction: 0.7 });

      // Зеркало на правой стене (пластиковый блеск) и постер
      this.M.addRBox(g, 0.05, 1.7, 2.2, 0xd9e8f5, [Z.maxX - 0.04, wy(1.65), wz(0.2)], [0, 0, 0], 0.01, 'plastic');
      const pic = this.deco.createPicture(0.85, 0.66, 2);
      this._putFurniture(g, pic, [wx(-0.35), wy(2.85), wz(-1.83)], 0);
      this._switchAt(g, key, [Z.minX + 0.03, wy(1.28), wz(0.85)], Math.PI / 2, 3);
    }

    if (key === 'room4') {
      // Подиум барабанщика Бориса: верх на local y = 0.18 (у Бориса neighbor.dy = 0.18!), позиция Бориса local (-0.7, 0.18, -1.35) на подиуме!
      // Подиум z_local ∈ [-1.8, -0.72], x_local ∈ [-1.85, 0.45] — физические барабаны L10 стоят на dz = -0.2..0.2 (на полу ПЕРЕД подиумом!)
      const pLX = -0.7, pLZ = -1.26, pW = 2.3, pD = 1.08;
      this.M.addRBox(g, pW, 0.18, pD, 0x3f2d5c, [wx(pLX), wy(0.09), wz(pLZ)], [0, 0, 0], 0.03);
      this.M.addRBox(g, pW + 0.04, 0.04, 0.05, 0xffd166, [wx(pLX), wy(0.16), wz(pLZ + pD / 2)], [0, 0, 0], 0.015, 'metal');
      this._furnitureCollider(key, wx(pLX), wy(0.09), wz(pLZ), pW / 2, 0.09, pD / 2, { friction: 0.8, restitution: 0.15 }, false);
      const podSP = this.M.surfacePlane(pW - 0.2, pD - 0.15, 'FLOOR', [wx(pLX), wy(0.184), wz(pLZ)], [0, 1, 0]);
      g.add(podSP); this._registerSurface(podSP, key);

      // Барабанный табурет за спиной Бориса (`dz = -1.62` — Борис на `dz = -1.35`, тело не на табурете)
      this.M.addCyl(g, 0.21, 0.21, 0.06, 0x2b263b, [wx(pLX), wy(0.66), wz(-1.62)], [0, 0, 0], 'plastic');
      this.M.addCyl(g, 0.04, 0.06, 0.48, 0x9aa5b8, [wx(pLX), wy(0.42), wz(-1.62)], [0, 0, 0], 'metal');

      // Усилители и колонки по краям (`x_local = ±3.28` — далеко от тарелок на `-1.85` и `0.45` и барабанов)
      for (const [sx, trim] of [[-3.28, 0xffd166], [3.28, 0x55b8ff]]) {
        const spk = this.deco.createSpeakerTower(2.0, 0x2d2438, trim);
        this._putFurniture(g, spk, [wx(sx), wy(0), wz(-1.38)], 0);
        this._furnitureCollider(key, wx(sx), wy(1.0), wz(-1.38), 0.45, 1.0, 0.36, { friction: 0.5 });
      }

      const g1 = this.deco.createGuitar(0xff5b4f);
      g1.position.set(wx(-2.45), wy(0.95), wz(-1.78)); g1.rotation.z = -0.08; g1.scale.setScalar(0.85);
      g.add(g1);
      const g2 = this.deco.createGuitar(0xffd166);
      g2.position.set(wx(1.55), wy(1.05), wz(-1.79)); g2.rotation.z = 0.1; g2.scale.setScalar(0.85);
      g.add(g2);

      // Комбо-усилитель и комод с правой стороны подиума (`x_local = 2.1, z_local = -1.42`)
      const ampCab = this.furniture.createTVConsole({ width: 1.1, height: 0.62, depth: 0.5, color: 0x343047 });
      this._putFurniture(g, ampCab, [wx(2.1), wy(0), wz(-1.42)], 0);
      this._furnitureCollider(key, wx(2.1), wy(0.31), wz(-1.42), 0.55, 0.31, 0.25, { friction: 0.6 });
      this.M.addRBox(g, 0.55, 0.5, 0.32, 0x202536, [wx(2.1), wy(0.87), wz(-1.42)], [0, 0, 0], 0.04, 'plastic');
      this.M.addCyl(g, 0.15, 0.15, 0.03, 0x475569, [wx(2.1), wy(0.87), wz(-1.25)], [Math.PI / 2, 0, 0], 'metal');

      this._switchAt(g, key, [Z.minX + 0.03, wy(1.28), wz(0.85)], Math.PI / 2, 4);
    }

    if (key === 'room5') {
      // Сцена караоке: scale (0.49, 1, 0.72), позиция local (-0.05, 0, -0.32) -> плита x_local ∈ [-1.446, 1.346], z_local ∈ [-1.742, -0.554], верх ровно на y = 0.28!
      const stage = this.deco.createKaraokeStage();
      stage.scale.set(0.49, 1, 0.72);
      stage.position.set(wx(-0.05), wy(0), wz(-0.32));
      g.add(stage);
      this.screens.push({ obj: stage.userData.screenObj, group: stage, rootGroup: g });
      this._furnitureCollider(key, wx(-0.05), wy(0.14), wz(-1.148), 1.395, 0.14, 0.594, { friction: 0.75, restitution: 0.2 }, false);
      const stageSP = this.M.surfacePlane(2.5, 1.0, 'FLOOR', [wx(-0.05), wy(0.286), wz(-1.15)], [0, 1, 0]);
      g.add(stageSP); this._registerSurface(stageSP, key);
      this._furnitureCollider(key, wx(-0.81), wy(0.28 + 0.41), wz(-1.15), 0.18, 0.41, 0.17, { friction: 0.5 }, false);

      // Пуфик под подушку L20 (`offset [-1.8, 0.45, -0.9]`, hy = 0.055 -> низ подушки 0.395, высота пуфика 0.39)
      const poufX = -1.8, poufZ = -0.9, poufH = 0.39;
      this.M.addCyl(g, 0.33, 0.35, poufH - 0.06, 0xd9466f, [wx(poufX), wy((poufH - 0.06) / 2), wz(poufZ)], [0, 0, 0], 'fabric');
      this.M.addCyl(g, 0.32, 0.33, 0.06, 0xf06595, [wx(poufX), wy(poufH - 0.03), wz(poufZ)], [0, 0, 0], 'fabric');
      this.M.addTorus(g, 0.34, 0.018, 0xffd166, [wx(poufX), wy(poufH - 0.06), wz(poufZ)], [Math.PI / 2, 0, 0], 'metal');
      this._furnitureCollider(key, wx(poufX), wy(poufH / 2), wz(poufZ), 0.31, poufH / 2, 0.25, { friction: 0.9, restitution: 0.2 });
      const poufSP = this.M.surfacePlane(0.52, 0.4, 'SOFA', [wx(poufX), wy(poufH + 0.005), wz(poufZ)], [0, 1, 0]);
      g.add(poufSP); this._registerSurface(poufSP, key);

      // 3-ярусный мраморно-золотой подиум под шампанское L20 (`dx = 1.5..2.46` -> центр x_local = 1.98; верхи ступеней local y = 0.06, 0.28, 0.50 при dz = -0.55, -0.37, -0.19)
      const riserX = 1.98, riserW = 1.24;
      for (const t of [{ z: -0.55, h: 0.06 }, { z: -0.37, h: 0.28 }, { z: -0.19, h: 0.50 }]) {
        this.M.addRBox(g, riserW, t.h, 0.17, 0xfdf6e7, [wx(riserX), wy(t.h / 2), wz(t.z)], [0, 0, 0], 0.012, 'plastic');
        this.M.addRBox(g, riserW + 0.02, 0.025, 0.18, 0xe6b94a, [wx(riserX), wy(t.h - 0.0125), wz(t.z)], [0, 0, 0], 0.008, 'metal');
        this._furnitureCollider(key, wx(riserX), wy(t.h / 2), wz(t.z), riserW / 2, t.h / 2, 0.085, { friction: 0.6, restitution: 0.15 }, false);
      }

      // Колонки караоке — правее подиума шампанского (`2.60`) на x_local = 3.25 (`x ∈ [2.78, 3.72]`) и слева на `-3.12`.
      for (const [sx, trim] of [[-3.12, 0xd8b4fe], [3.25, 0xffd166]]) {
        const ks = this.deco.createSpeakerTower(2.1, 0x2b2340, trim);
        this._putFurniture(g, ks, [wx(sx), wy(0), wz(-1.46)], 0);
        this._furnitureCollider(key, wx(sx), wy(1.05), wz(-1.46), 0.46, 1.05, 0.36, { friction: 0.5 });
      }

      // Элитные золотые шторы и рамы для L20 (показываются только при themeOverride === 'elite')
      this.eliteGroup = new THREE.Group();
      this.eliteGroup.name = 'EliteDecor';
      for (const sx of [-3.12, 3.25]) {
        const curt = this.deco.createCurtains(1.0, 2.1, 0xe5b83b);
        curt.position.set(wx(sx), wy(3.02), wz(-1.78));
        this.eliteGroup.add(curt);
      }
      for (const fx of [-2.2, -0.7]) {
        this.eliteGroup.add(this._box(0.68, 0.86, 0.06, 0xe6b94a, [wx(fx), wy(2.2), wz(-1.83)], 'metal'));
        this.eliteGroup.add(this._box(0.52, 0.7, 0.05, 0x3b2754, [wx(fx), wy(2.2), wz(-1.8)], 'plastic'));
      }
      this.eliteGroup.visible = false;
      g.add(this.eliteGroup);

      this._switchAt(g, key, [Z.minX + 0.03, wy(1.28), wz(0.85)], Math.PI / 2, 5);
    }

    this._collectInnerSurfaces(g, key);
  }

  // ======================================= ДВОР И 3 МАШИНЫ =======================================
  _buildYard() {
    const Z = ZONES.yard;
    const key = 'yard';
    const g = new THREE.Group();
    g.name = 'Yard';
    this.yardGroup = g;
    this.root.add(g);
    this.surfacesByZone.yard = [];

    const c = document.createElement('canvas');
    c.width = 512; c.height = 512;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#596172'; ctx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 3800; i++) {
      const v = 70 + ((i * 37) % 50);
      ctx.fillStyle = `rgba(${v},${v + 4},${v + 12},0.35)`;
      ctx.fillRect((i * 73) % 512, (i * 131) % 512, 2 + (i % 3), 2 + (i % 2));
    }
    ctx.strokeStyle = 'rgba(255,248,215,0.88)';
    ctx.lineWidth = 7;
    for (let x = 36; x < 512; x += 120) {
      ctx.beginPath(); ctx.moveTo(x, 30); ctx.lineTo(x, 230); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x, 282); ctx.lineTo(x, 482); ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(255,214,102,0.65)';
    ctx.setLineDash([26, 22]); ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(0, 256); ctx.lineTo(512, 256); ctx.stroke();
    ctx.setLineDash([]);
    for (const [ox, oy] of [[140, 120], [365, 360], [80, 390]]) {
      ctx.fillStyle = 'rgba(35,38,48,0.32)';
      ctx.beginPath(); ctx.ellipse(ox, oy, 18, 11, 0.4, 0, Math.PI * 2); ctx.fill();
    }
    const asphaltTex = this.textures.toTexture(c, 1, 1, true);
    const asphaltMat = this.materials.standard('yardAsphaltMat', { color: 0xffffff, map: asphaltTex, roughness: 0.92 }, 'none');
    this._addTexturedPlane(g, 26.4, 11.6, asphaltMat, [0, 0.006, Z.centerZ], [-Math.PI / 2, 0, 0], [4.2, 1.9]);

    // Газон и бордюры
    this.M.addRBox(g, 90, 0.06, 30, 0x6cb658, [0, -0.04, 27], [0, 0, 0], 0.01, 'fabric');
    for (const s of [-1, 1]) this.M.addRBox(g, 30, 0.06, 34, 0x6cb658, [s * 28.2, -0.04, 6], [0, 0, 0], 0.01, 'fabric');
    this.M.addRBox(g, 26.8, 0.14, 0.28, 0xe5dfd1, [0, 0.07, Z.maxZ + 0.15], [0, 0, 0], 0.04);
    for (const s of [-1, 1]) this.M.addRBox(g, 0.3, 0.14, 9.2, 0xe5dfd1, [s * 12.75, 0.07, Z.centerZ], [0, 0, 0], 0.04);

    // Коллайдеры двора
    const R = this.RAPIER;
    this.physWorld.createCollider(R.ColliderDesc.cuboid(30, 0.2, 30).setTranslation(0, -0.2, Z.centerZ).setFriction(0.85).setRestitution(0.2), this.fixedBody);
    this._staticBox(Z.minX - 0.25, 2.5, Z.centerZ, 0.25, 2.5, 5.2);
    this._staticBox(Z.maxX + 0.25, 2.5, Z.centerZ, 0.25, 2.5, 5.2);
    this._staticBox(0, 2.5, Z.maxZ + 0.25, 13.5, 2.5, 0.25);
    this._staticBox(0, 2.5, 2.45, 14, 2.5, 0.12);

    this._registerSurface(this.M.surfacePlane(23.5, 7.6, 'FLOOR', [0, 0.015, Z.centerZ + 0.05], [0, 1, 0]), key);

    // Деревья за парковкой (`z = 13..16` — позади машин и соседей от камеры, камера двора смотрит из больших z к дому!)
    // Если камера смотрит с +Z в сторону дома (-Z), деревья на z=14 ОКАЖУТСЯ ЗА СПИНОЙ камеры и НЕ закроют обзор двора!
    for (const [tx, tz, sc] of [[-15.5, 5.5, 1.2], [-15.8, 10.5, 1.0], [15.5, 5.5, 1.2], [15.2, 10.5, 1.1]]) {
      const tree = new THREE.Group();
      this.M.addCyl(tree, 0.22, 0.34, 2.4, 0x8d5b38, [0, 1.2, 0], [0, 0, 0], 'matte');
      this.M.addSphere(tree, 1.45, 0x45a44f, [0, 2.9, 0], [1, 1.15, 1], 'fabric');
      this.M.addSphere(tree, 1.1, 0x5cc263, [0.8, 3.4, 0.4], [1, 1, 1], 'fabric');
      this.M.addSphere(tree, 0.95, 0x3c9346, [-0.85, 3.1, -0.4], [1, 1, 1], 'fabric');
      tree.position.set(tx, 0, tz);
      tree.scale.setScalar(sc);
      g.add(tree);
    }
    // Фонари сбоку парковки
    for (const lx of [-11.8, 11.8]) {
      this.M.addCyl(g, 0.08, 0.12, 3.8, 0x374151, [lx, 1.9, 3.4], [0, 0, 0], 'metal');
      this.M.addCyl(g, 0.22, 0.12, 0.3, 0xffe49c, [lx, 3.85, 3.4], [0, 0, 0], 'emissive');
      this.M.addCyl(g, 0.1, 0.28, 0.22, 0x293247, [lx, 4.05, 3.4], [0, 0, 0], 'metal');
    }

    // 3 машины в свободных от пропсов местах:
    // - L4 коробки стоят на world z = 6.6 + dz (dz ≈ -0.9) → world z ≈ 5.7 при x = -4.5..-0.5
    // - Мелкие металлопредметы (`wrench (0.5, 8.2)`, `dumbbell (1.3, 8.0)`, `toolbox (2.2, 7.9)`, `paint_can (-1.2, 8.4)`)
    // - Соседи Vitya world (-2.2, z=6.7) и Zhora world (3.2, z=6.2)
    this._createCar(0, 0xe64545, 0xfff3d6, [-7.8, 0, 5.4], 0);        // x ∈ [-8.7, -6.9], z ∈ [3.7, 7.1] — красная слева
    this._createCar(1, 0x3b92ff, 0xffd166, [8.4, 0, 5.4], 0);         // x ∈ [7.5, 9.3], z ∈ [3.7, 7.1] — синяя справа
    this._createCar(2, 0xffc928, 0x2d3648, [6.8, 0, 9.75], Math.PI / 2); // поперёк: x ∈ [5.1, 8.5], z ∈ [8.83, 10.67] — жёлтая справа спереди!

    for (const [bx, col] of [[-11.2, 0x2f7d5c], [-10.1, 0x3f68a8]]) {
      this.M.addRBox(g, 0.85, 1.05, 0.85, col, [bx, 0.53, 3.05], [0, 0.12, 0], 0.07, 'plastic');
      this.M.addRBox(g, 0.92, 0.12, 0.92, 0x26323b, [bx, 1.08, 3.05], [0, 0.12, -0.08], 0.04, 'plastic');
    }

    // Кирпичный фасад дома позади парковки (z ≈ 2.08, виден только при виде на двор!)
    this.facadeGroup = new THREE.Group();
    this.facadeGroup.name = 'HouseFacadeFront';
    this.root.add(this.facadeGroup);
    const fg = this.facadeGroup;
    const brickMat = this.materials.standard('brickFacadeMat', { color: 0xffffff, map: this.textures.brick(), roughness: 0.9 }, 'none');
    this._addTexturedPlane(fg, 16.3, 11.3, brickMat, [0, 11.3 / 2, 2.08], [0, 0, 0], [6, 4]);
    for (const fy of [1.85, 5.5, 9.15]) {
      for (const ox of [-5.8, -2.4, 2.4, 5.8]) {
        fg.add(this._box(1.55, 1.45, 0.12, 0xfff5e2, [ox, fy, 2.13], 'plastic'));
        fg.add(this._box(1.3, 1.2, 0.06, (Math.round(fy + ox) % 2) ? 0x7cc8ff : 0xffd98a, [ox, fy, 2.2], 'emissive'));
        fg.add(this._box(0.06, 1.2, 0.08, 0xfff5e2, [ox, fy, 2.23], 'plastic'));
      }
    }
    fg.add(this._box(1.8, 2.2, 0.18, 0x4c3d36, [0, 1.1, 2.14], 'matte'));
    fg.add(this._box(2.7, 0.16, 1.1, 0x3b7bd9, [0, 2.42, 2.6], 'plastic'));
    fg.add(this._box(16.5, 0.25, 0.5, 0xf4e4c8, [0, 11.3, 2.12], 'matte'));
    this._staticBox(0, 6, 2.0, 8.3, 6, 0.14);
  }

  _createCar(index, bodyColor, roofAccent, pos, yaw) {
    const cg = new THREE.Group();
    cg.name = `Car_${index}`;
    cg.position.set(pos[0], pos[1], pos[2]);
    cg.rotation.y = yaw;

    this.M.addRBox(cg, 1.82, 0.62, 3.34, bodyColor, [0, 0.58, 0], [0, 0, 0], 0.2, 'plastic');
    this.M.addRBox(cg, 1.56, 0.56, 1.85, bodyColor, [0, 1.12, -0.15], [0, 0, 0], 0.18, 'plastic');
    this.M.addRBox(cg, 1.38, 0.42, 0.08, 0x1e3048, [0, 1.15, 0.77], [-0.32, 0, 0], 0.03, 'plastic');
    this.M.addRBox(cg, 1.36, 0.4, 0.08, 0x1e3048, [0, 1.15, -1.07], [0.32, 0, 0], 0.03, 'plastic');
    for (const s of [-1, 1]) {
      this.M.addRBox(cg, 0.06, 0.36, 1.42, 0x1e3048, [s * 0.78, 1.16, -0.15], [0, 0, 0], 0.03, 'plastic');
      this.M.addRBox(cg, 0.16, 0.14, 0.24, bodyColor, [s * 1.0, 0.98, 0.7], [0, 0, 0], 0.04, 'plastic');
      this.M.addRBox(cg, 0.05, 0.05, 0.22, 0xdbe4f0, [s * 0.92, 0.82, 0.12], [0, 0, 0], 0.015, 'metal');
      this.M.addRBox(cg, 0.34, 0.18, 0.06, 0xfff4b8, [s * 0.58, 0.66, 1.67], [0, 0, 0], 0.03, 'emissive');
      this.M.addRBox(cg, 0.3, 0.16, 0.06, 0xff4747, [s * 0.6, 0.66, -1.67], [0, 0, 0], 0.03, 'emissive');
      for (const wz of [-1.06, 1.06]) {
        this.M.addCyl(cg, 0.35, 0.35, 0.26, 0x222834, [s * 0.86, 0.35, wz], [0, 0, Math.PI / 2], 'plastic', 16);
        this.M.addCyl(cg, 0.19, 0.19, 0.29, 0xe2e8f0, [s * 0.86, 0.35, wz], [0, 0, Math.PI / 2], 'metal', 14);
      }
    }
    this.M.addRBox(cg, 1.88, 0.16, 0.14, 0xdbe4f0, [0, 0.35, 1.7], [0, 0, 0], 0.04, 'metal');
    this.M.addRBox(cg, 1.88, 0.16, 0.14, 0xdbe4f0, [0, 0.35, -1.7], [0, 0, 0], 0.04, 'metal');
    this.M.addRBox(cg, 0.65, 0.2, 0.06, 0x2c3644, [0, 0.62, 1.69], [0, 0, 0], 0.03, 'plastic');
    this.M.addRBox(cg, 1.2, 0.04, 1.1, roofAccent, [0, 1.42, -0.18], [0, 0, 0], 0.015, 'plastic');
    this.M.addRBox(cg, 0.92, 0.08, 0.22, 0xf8fafc, [0, 1.44, -0.15], [0, 0, 0], 0.03, 'plastic');

    const fb = new THREE.Group();
    fb.userData.mergeGroup = true;
    this.M.addRBox(fb, 0.38, 0.16, 0.2, 0x55b8ff, [-0.24, 1.56, -0.15], [0, 0, 0], 0.04, 'emissive');
    const fr = new THREE.Group();
    fr.userData.mergeGroup = true;
    this.M.addRBox(fr, 0.38, 0.16, 0.2, 0xff3b3b, [0.24, 1.56, -0.15], [0, 0, 0], 0.04, 'emissive');
    cg.add(fb); cg.add(fr);
    this.yardGroup.add(cg);

    const hx = Math.abs(Math.cos(yaw)) * 0.92 + Math.abs(Math.sin(yaw)) * 1.7;
    const hz = Math.abs(Math.sin(yaw)) * 0.92 + Math.abs(Math.cos(yaw)) * 1.7;
    const body = this.physWorld.createRigidBody(this.RAPIER.RigidBodyDesc.fixed().setTranslation(pos[0], 0.75, pos[2]));
    const collider = this.physWorld.createCollider(this.RAPIER.ColliderDesc.cuboid(hx, 0.75, hz).setFriction(0.5).setRestitution(0.5), body);
    this.cars.push({
      index, group: cg, body, collider,
      pos: new THREE.Vector3(pos[0], 0.8, pos[2]),
      hx, hz, hy: 0.8, yaw,
      flasherBlue: fb, flasherRed: fr,
      alarmTimer: 0, cooldown: 0
    });
  }

  // ======================================= КРЫША =======================================
  _buildRoof() {
    const key = 'roof';
    const g = new THREE.Group();
    g.name = 'Roof';
    this.roofGroup = g;
    this.root.add(g);
    this.surfacesByZone.roof = [];

    const fy = 11.3;
    this.M.addRBox(g, 16.28, 0.32, 4.1, 0xd7cdbd, [0, 11.14, -0.05], [0, 0, 0], 0.04);
    this.M.addRBox(g, 15.7, 0.02, 3.5, 0xb65d4b, [0, 11.302, -0.08], [0, 0, 0], 0.01, 'matte');
    this.M.addRBox(g, 16.28, 0.34, 0.24, 0xc9baa4, [0, fy + 0.17, -1.96], [0, 0, 0], 0.03);
    this.M.addRBox(g, 16.32, 0.07, 0.3, 0xece0cd, [0, fy + 0.375, -1.96], [0, 0, 0], 0.02);
    this.M.addRBox(g, 16.28, 0.18, 0.2, 0xc9baa4, [0, fy + 0.09, 1.95], [0, 0, 0], 0.02);
    for (const s of [-1, 1]) this.M.addRBox(g, 0.26, 0.34, 3.95, 0xc9baa4, [s * 8.0, fy + 0.17, -0.05], [0, 0, 0], 0.03);

    this.physWorld.createCollider(this.RAPIER.ColliderDesc.cuboid(8.14, 0.16, 2.05).setTranslation(0, 11.14, -0.05).setFriction(0.8).setRestitution(0.2), this.fixedBody);
    this._staticBox(0, fy + 0.6, -1.92, 8.3, 0.6, 0.1);
    this._staticBox(0, fy + 0.6, 1.92, 8.3, 0.6, 0.1);
    this._staticBox(-7.84, fy + 0.6, 0, 0.12, 0.6, 2.0);
    this._staticBox(7.84, fy + 0.6, 0, 0.12, 0.6, 2.0);

    this._registerSurface(this.M.surfacePlane(15.1, 3.2, 'FLOOR', [0, fy + 0.01, -0.05], [0, 1, 0]), key);

    // Антенны и тарелка по краям (`x = ±5.75`, `±4.65` — вне пикника `x ∈ [-2.7, 2.7]` и умеренно по высоте от колец `|x| <= 4.4`? Кольца на `z=0.5`, антенны на `z=-1.3` — на 1.8 м позади колец, не задевают!)
    for (const ax of [-5.75, 5.75]) {
      this.M.addCyl(g, 0.05, 0.08, 2.6, 0xcbd5e1, [ax, fy + 1.3, -1.3], [0, 0, 0], 'metal');
      for (let k = 0; k < 4; k++) {
        this.M.addCyl(g, 0.022, 0.022, 1.3 - k * 0.2, 0xe2e8f0, [ax, fy + 1.7 + k * 0.24, -1.3], [0, 0, Math.PI / 2], 'metal');
      }
      this.M.addSphere(g, 0.09, this.materials.emissive(0xff5757, 1.5), [ax, fy + 2.65, -1.3], [1, 1, 1], 'emissive');
    }
    const dishG = new THREE.Group();
    this.M.addCyl(dishG, 0.04, 0.05, 0.9, 0x64748b, [0, 0.45, 0], [0, 0, 0], 'metal');
    const dish = this.M.lathe([[0.02, 0], [0.38, 0.06], [0.62, 0.22]], 0xe8eef7, [1, 1, 1], 22);
    dish.material = this.materials.color(0xe8eef7, 'plastic');
    dish.rotation.x = 0.85; dish.position.set(0, 0.9, 0);
    dishG.add(dish);
    dishG.position.set(-4.65, fy, -1.28);
    g.add(dishG);
    this.M.addRBox(g, 0.75, 0.7, 0.65, 0x94a3b8, [4.7, fy + 0.35, -1.28], [0, 0, 0], 0.06, 'metal');
    this.M.addCyl(g, 0.22, 0.22, 0.65, 0xcbd5e1, [4.7, fy + 0.9, -1.28], [0, 0, 0], 'metal');
    this.M.addCyl(g, 0.34, 0.34, 0.08, 0x64748b, [4.7, fy + 1.24, -1.28], [0, 0, 0], 'metal');

    // Низкие подставки для пикника L11 (скамеечные планки высотой до floorY+0.10 — включены только на уровне с чашками/банками на крыше!)
    this.roofPicnicGroup = new THREE.Group();
    this.roofPicnicGroup.name = 'RoofPicnicBenches';
    this.roofPicnicColliders = [];
    for (const rz of [-0.85, 0.65]) {
      this.M.addRBox(this.roofPicnicGroup, 6.3, 0.04, 0.28, 0xd99b58, [0, fy + 0.08, rz], [0, 0, 0], 0.01);
      for (const lx of [-2.7, -1.35, 0, 1.35, 2.7]) {
        this.M.addRBox(this.roofPicnicGroup, 0.07, 0.06, 0.2, 0x8c5b33, [lx, fy + 0.03, rz], [0, 0, 0], 0.01);
      }
      this.roofPicnicColliders.push(this._staticBox(0, fy + 0.05, rz, 3.15, 0.05, 0.14, { friction: 0.8, restitution: 0.15 }));
    }
    this.roofPicnicGroup.visible = false;
    g.add(this.roofPicnicGroup);

    // 5 золотых трюковых колец L15 — отдельно оптимизированы, чтобы анимироваться при подсветке.
    this.stuntRingGroup = new THREE.Group();
    this.stuntRingGroup.name = 'StuntRings';
    this.stuntRings = [];
    const ringXs = [-4.4, -2.2, 0, 2.2, 4.4];
    const ringHeights = [2.75, 3.2, 3.6, 3.2, 2.75];
    const goldMat = this.materials.color(0xffc824, 'plastic');
    const glowMat = this.materials.emissive(0xffe066, 1.25);
    for (let i = 0; i < 5; i++) {
      const rg = new THREE.Group();
      const rx = ringXs[i], ry = fy + ringHeights[i], rz = 0.5;
      rg.position.set(rx, ry, rz);
      this.M.addTorus(rg, 1.14, 0.12, goldMat, [0, 0, 0], [0, 0, 0], 'plastic');
      this.M.addTorus(rg, 1.02, 0.026, glowMat, [0, 0, 0], [0, 0, 0], 'emissive');
      for (let k = 0; k < 5; k++) {
        const a = (k / 5) * Math.PI * 2 + Math.PI / 2;
        this.M.star(rg, 0.14, 0xff6262, [Math.cos(a) * 1.14, Math.sin(a) * 1.14, 0.1], 1);
      }
      this.M.addTorus(rg, 0.5, 0.035, goldMat, [0, -(ry - fy) + 0.06, 0], [Math.PI / 2, 0, 0], 'plastic');
      rg.userData.mergeGroup = true;
      this.stuntRingGroup.add(rg);
      this.stuntRings.push({ group: rg, pos: new THREE.Vector3(rx, ry, rz), baseY: ry, radius: 1.05, triggerR: 0.88, cooldown: 0, flash: 0 });
    }
    this.stuntRingGroup.visible = false;
    g.add(this.stuntRingGroup);
  }

  // ======================================= ЦЕЛЬ И УМНЫЕ РОЗЕТКИ =======================================
  _buildExtras() {
    this.placementTargetGroup = new THREE.Group();
    this.placementTargetGroup.name = 'PlacementTargetCircle';
    const ringMat = this.materials.emissive(0x38e86e, 1.35);
    this.M.addTorus(this.placementTargetGroup, 1.35, 0.065, ringMat, [0, 0.04, 0], [Math.PI / 2, 0, 0], 'emissive');
    this.M.addTorus(this.placementTargetGroup, 1.15, 0.035, ringMat, [0, 0.035, 0], [Math.PI / 2, 0, 0], 'emissive');
    const discGeo = new THREE.CircleGeometry(1.35, 40);
    discGeo.userData.ownedByMesh = true;
    const discMat = new THREE.MeshBasicMaterial({ color: 0x38e86e, transparent: true, opacity: 0.24, depthWrite: false, side: THREE.DoubleSide });
    discMat.userData.preserveMaterial = true;
    discMat.userData.ownedMaterial = true;
    const disc = new THREE.Mesh(discGeo, discMat);
    disc.rotation.x = -Math.PI / 2;
    disc.position.y = 0.025;
    disc.userData.neverMerge = true;
    this.placementTargetGroup.add(disc);
    this.placementTargetGroup.visible = false;
    this.root.add(this.placementTargetGroup);

    this.smartSocketPads = [];
    this.smartSocketGroup = new THREE.Group();
    this.smartSocketGroup.name = 'SmartSocketPads';
    this.root.add(this.smartSocketGroup);
    const padDefs = [
      { zoneKey: 'room1', x: 4.8, z: 0.55, radius: 0.78 },
      { zoneKey: 'room1', x: 6.4, z: 0.45, radius: 0.78 },
      { zoneKey: 'room0', x: -2.3, z: 0.75, radius: 0.78 }
    ];
    for (const pd of padDefs) {
      const Z = ZONES[pd.zoneKey];
      const pg = new THREE.Group();
      pg.position.set(pd.x, Z.floorY + 0.012, pd.z);
      const ringMat2 = this.materials.emissive(0x38d9b8, 1.4);
      this.M.addTorus(pg, pd.radius - 0.06, 0.045, ringMat2, [0, 0.03, 0], [Math.PI / 2, 0, 0], 'emissive');
      this.M.addTorus(pg, pd.radius * 0.55, 0.025, ringMat2, [0, 0.03, 0], [Math.PI / 2, 0, 0], 'emissive');
      this.M.addCyl(pg, pd.radius - 0.04, pd.radius - 0.04, 0.024, 0x174b52, [0, 0.012, 0], [0, 0, 0], 'plastic');
      for (const ox of [-0.12, 0.12]) this.M.addCyl(pg, 0.045, 0.045, 0.035, 0xffe066, [ox, 0.03, 0], [0, 0, 0], 'emissive');
      optimizeTree(pg, this.materials, { castShadow: false, receiveShadow: false });
      pg.visible = false;
      this.smartSocketGroup.add(pg);

      const sp = this.M.surfacePlane(pd.radius * 1.65, pd.radius * 1.65, 'SPECIAL_SOCKET', [pd.x, Z.floorY + 0.04, pd.z], [0, 1, 0]);
      sp.userData.isSmartSocket = true;
      this.root.add(sp);
      this._registerSurface(sp, pd.zoneKey);

      this.smartSocketPads.push({ group: pg, zoneKey: pd.zoneKey, x: pd.x, y: Z.floorY, z: pd.z, radius: pd.radius, surface: sp, active: false });
    }
  }

  setRoofBenchesEnabled(on) {
    if (!this.roofPicnicGroup) return;
    this.roofPicnicGroup.visible = on;
    for (const c of this.roofPicnicColliders) {
      try { c.setEnabled(on); } catch (_) { /* ignore */ }
    }
  }

  setStuntRingsEnabled(on) {
    if (this.stuntRingGroup) this.stuntRingGroup.visible = on;
  }

  setSmartSocketsEnabled(on) {
    if (!this.smartSocketPads) return;
    for (const p of this.smartSocketPads) {
      p.active = on;
      p.group.visible = on && this.activeZone === p.zoneKey;
      p.surface.visible = true; // PlacementManager проверяет `p.surface.userData.smartSocketActive` или общий список
      p.surface.userData.smartSocketActive = on;
    }
  }

  setEliteDecor(on) {
    if (this.eliteGroup) this.eliteGroup.visible = on;
  }

  setPlacementTargetVisible(on, target = null) {
    const g = this.placementTargetGroup;
    if (!g) return;
    g.visible = !!on;
    if (target) {
      const Z = ZONES[target.zone] || ZONES.room1;
      g.position.set(target.x, Z.floorY + 0.01, target.z);
    }
  }

  setL9TileMode(on) {
    const key = 'room1';
    if (this.roomFloors[key]) {
      try { this.roomFloors[key].setFriction(on ? 0.04 : 0.55); } catch (_) { /* ignore */ }
    }
    if (!this._l9TileOverlay) {
      const Z = ZONES.room1;
      const mat = this.materials.tile();
      const geo = new THREE.PlaneGeometry(7.74, 3.48);
      geo.userData.ownedByMesh = true;
      const m = new THREE.Mesh(geo, mat);
      m.position.set(Z.centerX, Z.floorY + 0.009, -0.1);
      m.rotation.x = -Math.PI / 2;
      m.userData.neverMerge = true;
      this.roomGroups.room1.add(m);
      this._l9TileOverlay = m;
    }
    this._l9TileOverlay.visible = !!on;
  }

  setVisibleZone(zoneKey) {
    this.activeZone = zoneKey;
    for (const [k, g] of Object.entries(this.roomGroups)) g.visible = k === zoneKey;
    if (this.yardGroup) this.yardGroup.visible = zoneKey === 'yard';
    if (this.facadeGroup) this.facadeGroup.visible = zoneKey === 'yard';
    if (this.roofGroup) this.roofGroup.visible = zoneKey === 'roof';
    for (const p of this.smartSocketPads || []) p.group.visible = p.active && zoneKey === p.zoneKey;
  }

  kickPunchBag(strength = 1) {
    if (!this.punchBag) return;
    this.punchBag.vx += (0.8 + Math.random() * 0.6) * strength * (Math.random() > 0.5 ? 1 : -1);
    this.punchBag.vz += (0.9 + Math.random() * 0.7) * strength;
  }

  overlapsFurniture(zoneKey, x, y, z, rad, hy) {
    const Z = ZONES[zoneKey];
    if (!Z) return false;
    if (Z.type === 'room') {
      const minX = Z.minX + rad + 0.06, maxX = Z.maxX - rad - 0.06;
      const minZ = Z.minZ + rad + 0.06, maxZ = Z.maxZ - Math.min(0.16, rad * 0.5) - 0.03;
      if (x < minX || x > maxX || z < minZ || z > maxZ) return true;
    }
    const pMinY = y - hy, pMaxY = y + hy;
    for (const b of this.furnitureBoxes) {
      if (b.zoneKey !== zoneKey) continue;
      if (pMaxY <= b.minY + 0.01 || pMinY >= b.maxY - 0.01) continue;
      if (x + rad > b.minX && x - rad < b.maxX && z + rad > b.minZ && z - rad < b.maxZ) return true;
    }
    return false;
  }

  findFreeSpot(zoneKey, pos, rad = 0.2, hy = 0.1, forbidden = []) {
    const Z = ZONES[zoneKey];
    const tryList = [pos.clone()];
    const offsets = [
      [0, 0.35], [0, 0.65], [0.45, 0], [-0.45, 0], [0, -0.35], [0.5, 0.45], [-0.5, 0.45], [0.85, 0], [-0.85, 0],
      [0, 1.0], [0, 1.35], [0.8, 0.85], [-0.8, 0.85], [1.3, 0.4], [-1.3, 0.4], [1.25, 1.2], [-1.25, 1.2],
      [0.45, -0.55], [-0.45, -0.55], [1.7, 0.7], [-1.7, 0.7], [0, 1.7], [1.9, 1.1], [-1.9, 1.1]
    ];
    for (const [ox, oz] of offsets) tryList.push(new THREE.Vector3(pos.x + ox, pos.y, pos.z + oz));

    const ok = (p) => {
      if (this.overlapsFurniture(zoneKey, p.x, p.y, p.z, rad, hy)) return false;
      for (const f of forbidden) {
        const dx = p.x - f.x, dz = p.z - f.z;
        const lim = rad + (f.rad || 0.2) + 0.03;
        if (dx * dx + dz * dz < lim * lim && Math.abs(p.y - f.y) < (hy + (f.hy || 0.1) + 0.04)) return false;
      }
      return true;
    };

    for (const p of tryList) if (ok(p)) return p;
    if (Z.type === 'room') {
      for (let zz = Z.maxZ - 0.35; zz >= Z.minZ + 0.4; zz -= 0.3) {
        for (let xx = Z.minX + 0.45; xx <= Z.maxX - 0.45; xx += 0.34) {
          const p = new THREE.Vector3(xx, Math.max(pos.y, Z.floorY + hy + 0.02), zz);
          if (ok(p)) return p;
        }
      }
    } else {
      for (let zz = Z.minZ + 0.5; zz <= Z.maxZ - 0.5; zz += 0.6) {
        for (let xx = Z.minX + 0.5; xx <= Z.maxX - 0.5; xx += 0.6) {
          const p = new THREE.Vector3(xx, Math.max(pos.y, Z.floorY + hy + 0.02), zz);
          if (ok(p)) return p;
        }
      }
    }
    return new THREE.Vector3(Z.centerX, Z.floorY + hy + 0.05, Z.centerZ);
  }

  // Ставит полку под `shelfSpot` на `topY` (мировой Y верхней грани!) и возвращает функцию удаления.
  createDynamicShelf(zoneKey, centerX, topY, centerZ, width = 0.44, depth = 0.44, color = 0xd89b5f) {
    const R = this.RAPIER;
    const g = new THREE.Group();
    this.M.addRBox(g, width, 0.05, depth, color, [0, -0.025, 0], [0, 0, 0], 0.014);
    for (const s of [-1, 1]) {
      this.M.addRBox(g, 0.035, 0.2, 0.035, 0x8f5f36, [s * (width * 0.34), -0.13, -depth * 0.25], [0, 0, 0], 0.01);
      this.M.addRBox(g, 0.035, 0.03, depth * 0.6, 0x8f5f36, [s * (width * 0.34), -0.06, -depth * 0.12], [0, 0, 0], 0.01);
    }
    optimizeTree(g, this.materials, { castShadow: false, receiveShadow: true });
    g.position.set(centerX, topY, centerZ);
    this.root.add(g);
    const sp = this.M.surfacePlane(width - 0.06, depth - 0.06, 'SHELF', [centerX, topY + 0.005, centerZ], [0, 1, 0]);
    this.root.add(sp);
    sp.userData.zoneKey = zoneKey;
    const col = this.physWorld.createCollider(
      R.ColliderDesc.cuboid(width / 2, 0.03, depth / 2).setTranslation(centerX, topY - 0.03, centerZ).setFriction(0.65).setRestitution(0.18),
      this.fixedBody
    );
    return {
      group: g, surface: sp,
      dispose: () => {
        this.root.remove(g);
        this.root.remove(sp);
        try { this.physWorld.removeCollider(col, true); } catch (_) { /* ignore */ }
      }
    };
  }

  update(dt, time) {
    if (this.roomGroups.room2 && this.roomGroups.room2.visible && this.djConsole && this.djConsole.userData.eq) {
      const eq = this.djConsole.userData.eq;
      for (let i = 0; i < 12; i++) {
        const h = 0.05 + Math.abs(Math.sin(time * 6.5 + i * 0.9) * Math.cos(time * 3.1 + i * 1.7)) * 0.28;
        this._eqDummy.position.set((i - 5.5) * 0.073, h / 2, 0);
        this._eqDummy.scale.set(1, h, 1);
        this._eqDummy.rotation.set(0, 0, 0);
        this._eqDummy.updateMatrix();
        eq.setMatrixAt(i, this._eqDummy.matrix);
      }
      eq.instanceMatrix.needsUpdate = true;
      const decks = this.djConsole.userData.decks || [];
      for (let i = 0; i < decks.length; i++) decks[i].rotation.y += dt * (3 + i);
    }
    if (this.roomGroups.room2 && this.roomGroups.room2.visible) {
      for (const o of this.roomGroups.room2.children) {
        if (o.name === 'DiscoBallPivot') o.rotation.y = time * 1.6;
      }
    }

    if (this.punchBag) {
      const pb = this.punchBag;
      pb.vx += -pb.ax * 16 * dt; pb.ax += pb.vx * dt; pb.vx *= Math.exp(-2.2 * dt);
      pb.vz += -pb.az * 16 * dt; pb.az += pb.vz * dt; pb.vz *= Math.exp(-2.2 * dt);
      pb.ax = THREE.MathUtils.clamp(pb.ax, -0.55, 0.55);
      pb.az = THREE.MathUtils.clamp(pb.az, -0.55, 0.55);
      pb.pivot.rotation.z = pb.ax;
      pb.pivot.rotation.x = pb.az;
    }

    if (this.alarmClock) {
      if (this.alarmRinging) this.alarmClock.rotation.z = Math.sin(time * 58) * 0.16;
      else if (Math.abs(this.alarmClock.rotation.z) > 0.001) this.alarmClock.rotation.z *= Math.exp(-12 * dt);
    }

    if (this.placementTargetGroup.visible) {
      const s = 1 + Math.sin(time * 4.5) * 0.035;
      this.placementTargetGroup.scale.set(s, 1, s);
    }

    for (const car of this.cars) {
      if (car.alarmTimer > 0) {
        car.alarmTimer -= dt;
        const phase = Math.floor(time * 9) % 2;
        car.flasherBlue.visible = phase === 0;
        car.flasherRed.visible = phase === 1;
        if (car.alarmTimer <= 0) { car.flasherBlue.visible = true; car.flasherRed.visible = true; }
      }
      if (car.cooldown > 0) car.cooldown -= dt;
    }

    for (const p of this.smartSocketPads || []) {
      if (p.active && p.group.visible) {
        const sc = 1 + Math.sin(time * 5 + p.x) * 0.03;
        p.group.scale.set(sc, 1, sc);
      }
    }

    for (const r of this.stuntRings || []) {
      if (r.cooldown > 0) r.cooldown -= dt;
      r.group.position.y = r.baseY + Math.sin(time * 1.8 + r.pos.x) * 0.07;
      r.group.rotation.z = Math.sin(time * 0.9 + r.pos.x) * 0.05;
      if (r.flash > 0) {
        r.flash -= dt;
        r.group.scale.setScalar(1 + r.flash * 0.35);
      } else {
        r.group.scale.setScalar(1);
      }
    }

    for (const sw of this.switches) {
      if (sw.cooldown > 0) sw.cooldown -= dt;
      if (sw.rocker) {
        const targetZ = sw.state ? -0.18 : 0.18;
        sw.rocker.rotation.x += (targetZ - sw.rocker.rotation.x) * Math.min(1, dt * 16);
      }
    }
  }
}
