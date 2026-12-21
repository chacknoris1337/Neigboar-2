import * as THREE from 'three';
import { FontLoader } from 'three/addons/loaders/FontLoader.js';
import { TextGeometry } from 'three/addons/geometries/TextGeometry.js';
import { ITEMS } from '../data/items.js';
import fontJson from '../assets/neigboar-font.json';

function computeVisibleBox(root) {
  const box = new THREE.Box3();
  const tmp = new THREE.Box3();
  const check = (obj, parentVisible) => {
    const vis = parentVisible && obj.visible;
    if (!vis) return;
    if (obj.isMesh && obj.geometry && !obj.userData.isPlacementSurface) {
      obj.updateWorldMatrix(true, false);
      tmp.setFromObject(obj);
      if (!tmp.isEmpty()) box.union(tmp);
    }
    for (const ch of obj.children) check(ch, vis);
  };
  root.updateMatrixWorld(true);
  check(root, true);
  return box;
}

function bakeLogoCanvasEN() {
  const c = document.createElement('canvas');
  c.width = 1100; c.height = 420;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, c.width, c.height);
  const drawLine = (txt, y, size, fillTop, fillBottom, rot) => {
    ctx.save();
    ctx.translate(550, y);
    ctx.rotate(rot);
    ctx.font = `900 ${size}px system-ui, -apple-system, 'Segoe UI', sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    // Мягкая глубокая тень снизу
    ctx.strokeStyle = '#141c2e';
    ctx.lineWidth = 40;
    ctx.strokeText(txt, 0, 14);
    // Тёмный контур
    ctx.strokeStyle = '#293247';
    ctx.lineWidth = 30;
    ctx.strokeText(txt, 0, 0);
    const gr = ctx.createLinearGradient(0, -size * 0.45, 0, size * 0.5);
    gr.addColorStop(0, fillTop);
    gr.addColorStop(1, fillBottom);
    ctx.fillStyle = gr;
    ctx.fillText(txt, 0, 0);
    // Блик
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 4;
    ctx.strokeText(txt, 0, -size * 0.1);
    ctx.restore();
  };
  drawLine('HEY,', 120, 150, '#ffe678', '#ffb628', -0.05);
  drawLine('NEIGHBOR?!', 295, 132, '#ff7b8c', '#e62e43', -0.04);
  return c.toDataURL('image/png');
}

export function bakeThumbnailsAndLogo(propFactory, M, materials) {
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true, powerPreference: 'low-power' });
  } catch (_) {
    // Fallback без WebGL: простые иконки-цветные шары нарисуем на 2D — игра не должна падать!
    const itemThumbs = {};
    for (const it of ITEMS) {
      const c = document.createElement('canvas');
      c.width = 160; c.height = 160;
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#' + it.color.toString(16).padStart(6, '0');
      ctx.beginPath(); ctx.arc(80, 80, 54, 0, Math.PI * 2); ctx.fill();
      ctx.lineWidth = 8; ctx.strokeStyle = '#293247'; ctx.stroke();
      itemThumbs[it.id] = c.toDataURL('image/png');
    }
    const font = new FontLoader().parse(fontJson);
    void font;
    return { itemThumbs, logoRU: bakeLogoCanvasEN(), logoEN: bakeLogoCanvasEN() };
  }

  renderer.setPixelRatio(1);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NoToneMapping;

  // 1. Миниатюры 16 инструментов
  const itemScene = new THREE.Scene();
  const hemi = new THREE.HemisphereLight(0xffffff, 0x637298, 2.1);
  itemScene.add(hemi);
  const key = new THREE.DirectionalLight(0xfff3d6, 2.6);
  key.position.set(3, 6, 6);
  itemScene.add(key);
  const rim = new THREE.DirectionalLight(0x9be7ff, 1.4);
  rim.position.set(-5, 3, -4);
  itemScene.add(rim);

  const cam = new THREE.PerspectiveCamera(32, 1, 0.05, 50);
  renderer.setSize(176, 176, false);

  const itemThumbs = {};
  for (const item of ITEMS) {
    const built = propFactory.createItem(item.id, { forThumb: true });
    const g = built.group;
    // Любые специальные лучи-конусы для миниатюры выключаем явно, чтобы коробка обзора была плотной
    if (built.refs?.beam) built.refs.beam.visible = false;
    // Небольшая художественная поза инструмента, чтобы он смотрел объёмно и лицевой стороной:
    g.rotation.set(0.18, -0.52, 0.08);
    const specialRot = {
      fan: [0.18, 0.32, 0],
      catapult: [0.42, -0.6, 0.1],
      speaker: [0.14, 0.42, 0],
      gravity_gun: [0.25, 0.48, 0],
      confetti: [0.12, 0.45, 0],
      banana: [0.95, -0.65, 0.2],
      paint: [0.52, 0.5, 0],
      trampoline: [1.05, 0.45, 0],
      vacuum: [0.72, 0.6, 0],
      duck: [0.2, 0.6, 0],
      mouse: [0.32, 0.75, 0],
      chicken_box: [0.32, 0.5, 0],
      pigeons: [0.22, 0.45, 0],
      magnet: [0.3, -0.45, 0],
      black_hole: [0.4, 0.2, 0],
      ufo: [0.62, 0.4, -0.1]
    };
    if (specialRot[item.id]) g.rotation.set(specialRot[item.id][0], specialRot[item.id][1], specialRot[item.id][2]);
    itemScene.add(g);

    const box = computeVisibleBox(g);
    const size = box.getSize(new THREE.Vector3());
    const center = box.getCenter(new THREE.Vector3());
    g.position.sub(center); // центрируем модель относительно камеры

    const maxDim = Math.max(size.x, size.y, size.z, 0.3);
    const dist = (maxDim * 0.68) / Math.tan(THREE.MathUtils.degToRad(cam.fov * 0.5));
    cam.position.set(0, size.y * 0.08, dist + maxDim * 0.55);
    cam.lookAt(0, 0, 0);
    cam.updateMatrixWorld();

    renderer.clear();
    renderer.render(itemScene, cam);
    itemThumbs[item.id] = renderer.domElement.toDataURL('image/png');

    itemScene.remove(g);
    // Освобождаем только слитые геометрии этой миниатюры (шаренные и материалы MaterialFactory остаются!)
    g.traverse((o) => {
      if (o.isMesh && o.geometry && o.geometry.userData?.ownedMergedGeometry) {
        try { o.geometry.dispose(); } catch (_) {}
      }
    });
  }

  // 2. 3D логотип из шрифта FontLoader (`TextGeometry` по кириллице из neigboar-font.json)
  let logoRU = '';
  try {
    const logoScene = new THREE.Scene();
    logoScene.add(new THREE.HemisphereLight(0xffffff, 0x334466, 1.7));
    const dl = new THREE.DirectionalLight(0xffffff, 2.9);
    dl.position.set(-3, 8, 12);
    logoScene.add(dl);
    const rim2 = new THREE.DirectionalLight(0xff9f43, 1.6);
    rim2.position.set(5, -2, 4);
    logoScene.add(rim2);

    const font = new FontLoader().parse(fontJson);
    const root = new THREE.Group();

    const makeLine = (text, targetW, frontHex, rotZ) => {
      const holder = new THREE.Group();
      const geoFront = new TextGeometry(text, {
        font, size: 1, depth: 0.34, bevelEnabled: true, bevelThickness: 0.055, bevelSize: 0.028, bevelSegments: 2, curveSegments: 5
      });
      geoFront.computeBoundingBox();
      const bb = geoFront.boundingBox;
      const cx = (bb.min.x + bb.max.x) / 2;
      const cy = (bb.min.y + bb.max.y) / 2;
      geoFront.translate(-cx, -cy, -0.17);
      geoFront.userData.ownedByMesh = true;

      const frontMat = new THREE.MeshStandardMaterial({ color: frontHex, roughness: 0.28, metalness: 0.08 });
      frontMat.userData.ownedMaterial = true;
      const front = new THREE.Mesh(geoFront, frontMat);
      holder.add(front);

      // Тёмная обводка-объём сзади, увеличенная чуть-чуть — делает буквы «конфеткой»
      const backMat = new THREE.MeshBasicMaterial({ color: 0x1b2438 });
      backMat.userData.ownedMaterial = true;
      const back = new THREE.Mesh(geoFront, backMat);
      back.scale.set(1.11, 1.14, 1.3);
      back.position.set(0, -0.04, -0.12);
      holder.add(back);

      const scale = targetW / (bb.max.x - bb.min.x);
      holder.scale.setScalar(scale);
      holder.rotation.z = rotZ;
      return holder;
    };

    const line1 = makeLine('СОСЕД,', 6.6, 0xffcf2e, 0.06);
    line1.position.set(0, 1.25, 0);
    const line2 = makeLine('ТЫ ОФИГЕЛ?!', 10.4, 0xff4356, -0.04);
    line2.position.set(0, -0.85, 0.1);
    root.add(line1, line2);
    // Небольшой наклон всей композиции для объёма
    root.rotation.x = -0.08;
    logoScene.add(root);
    root.updateMatrixWorld(true);

    const lbox = computeVisibleBox(root);
    const lsize = lbox.getSize(new THREE.Vector3());
    const lcenter = lbox.getCenter(new THREE.Vector3());
    root.position.sub(lcenter);

    renderer.setSize(1100, 430, false);
    const lcam = new THREE.PerspectiveCamera(28, 1100 / 430, 0.1, 200);
    const tanV = Math.tan(THREE.MathUtils.degToRad(lcam.fov * 0.5));
    const needW = (lsize.x * 0.5 * 1.08) / (tanV * lcam.aspect);
    const needH = (lsize.y * 0.5 * 1.15) / tanV;
    const dist = Math.max(needW, needH);
    lcam.position.set(0, 0, dist);
    lcam.lookAt(0, 0, 0);
    lcam.updateMatrixWorld();

    renderer.setClearColor(0x000000, 0);
    renderer.clear();
    renderer.render(logoScene, lcam);
    logoRU = renderer.domElement.toDataURL('image/png');

    logoScene.remove(root);
    const disposed = new Set();
    root.traverse((o) => {
      if (o.isMesh) {
        if (!disposed.has(o.geometry)) { try { o.geometry.dispose(); } catch (_) {} disposed.add(o.geometry); }
        if (o.material?.userData?.ownedMaterial) { try { o.material.dispose(); } catch (_) {} }
      }
    });
  } catch (e) {
    console.warn('Logo bake fallback', e);
  }

  try { renderer.dispose(); renderer.forceContextLoss?.(); } catch (_) {}
  const logoEN = bakeLogoCanvasEN();
  return { itemThumbs, logoRU: logoRU || logoEN, logoEN };
}
