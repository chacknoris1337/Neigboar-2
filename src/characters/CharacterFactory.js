import * as THREE from 'three';
import { CHARACTER_DEFS } from '../data/characters.js';
import { optimizeTree } from '../graphics/GeometryBatch.js';

const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _cA = new THREE.Color();

function mixHex(hex1, hex2, t) {
  _cA.set(hex1).lerp(new THREE.Color(hex2), t);
  return _cA.getHex();
}
function damp(cur, target, lambda, dt) {
  return cur + (target - cur) * (1 - Math.exp(-lambda * dt));
}

const EMOTION_PRESETS = {
  NORMAL: { mSX: 0.85, mSY: 0.22, teeth: false, eyeY: 1.0, eyeX: 1.0, bLY: 0, bRY: 0, bLR: 0.06, bRR: -0.06, tilt: 0 },
  HAPPY: { mSX: 1.12, mSY: 0.7, teeth: true, eyeY: 0.86, eyeX: 1.0, bLY: 0.02, bRY: 0.02, bLR: -0.18, bRR: 0.18, tilt: -0.04 },
  SMUG: { mSX: 1.2, mSY: 0.3, teeth: true, eyeY: 0.72, eyeX: 1.0, bLY: 0.015, bRY: 0.045, bLR: -0.08, bRR: 0.28, tilt: 0.06 },
  ANGRY: { mSX: 0.88, mSY: 0.44, teeth: true, eyeY: 0.86, eyeX: 1.0, bLY: -0.025, bRY: -0.025, bLR: -0.44, bRR: 0.44, tilt: 0 },
  SURPRISED: { mSX: 0.72, mSY: 1.32, teeth: false, eyeY: 1.26, eyeX: 1.04, bLY: 0.065, bRY: 0.065, bLR: -0.16, bRR: 0.16, tilt: 0 },
  SCARED: { mSX: 1.0, mSY: 1.32, teeth: true, eyeY: 1.28, eyeX: 1.02, bLY: 0.055, bRY: 0.055, bLR: 0.42, bRR: -0.42, tilt: -0.08 },
  PANIC: { mSX: 1.08, mSY: 1.48, teeth: true, eyeY: 1.3, eyeX: 1.04, bLY: 0.065, bRY: 0.065, bLR: 0.5, bRR: -0.5, tilt: 0.12 },
  CONFUSED: { mSX: 0.92, mSY: 0.26, teeth: false, eyeY: 0.9, eyeX: 1.0, bLY: 0.055, bRY: -0.035, bLR: -0.28, bRR: -0.18, tilt: 0.16 },
  DIZZY: { mSX: 1.0, mSY: 0.38, teeth: true, eyeY: 0.38, eyeX: 1.06, bLY: -0.02, bRY: 0.02, bLR: 0.28, bRR: 0.28, tilt: 0.24 },
  SUSPICIOUS: { mSX: 0.6, mSY: 0.24, teeth: false, eyeY: 0.58, eyeX: 1.0, bLY: -0.02, bRY: 0.01, bLR: -0.24, bRR: 0.12, tilt: 0.06 }
};

// Художественные плашки «ХРРР»/эмоций не нужны в 3D — вся мимика моделируется геометрией и анимируется плавно.

export class CharacterFactory {
  constructor(M) {
    this.M = M;
    this.materials = M.materials;
    this.textures = M.textures;
    this.hawaiianMat = new THREE.MeshStandardMaterial({
      map: this.textures.hawaiianPattern(), roughness: 0.86, metalness: 0.01
    });
    this.hawaiianMat.userData.batchKind = 'matte';
    this.rigCacheMeshes = [];
  }

  create(type, opts = {}) {
    const def = { ...(CHARACTER_DEFS[type] || CHARACTER_DEFS.vitya) };
    return new CharacterRig(this, type, def, opts);
  }

  buildCharacterRig(type, def, opts = {}) {
    const M = this.M;
    const skin = def.skin;
    const skinWarm = mixHex(skin, def.noseColor, 0.22);
    const earInner = mixHex(skin, 0xd56c68, 0.45);
    const hairC = def.hair || 0x4b3327;
    const hipY = 0.66;
    const slimFactor = def.slim ? 0.85 : 1;

    const root = new THREE.Group();
    root.name = `Character_${type}`;
    const visual = new THREE.Group();
    visual.name = 'Visual';
    visual.userData.dynamic = true;
    root.add(visual);

    const contactShadow = M.contactShadow(1.35, 1.15, 0.78);
    root.add(contactShadow);

    const bones = { root, visual, contactShadow };
    const torso = new THREE.Group();
    torso.position.set(0, hipY, 0);
    torso.name = 'Torso';
    visual.add(torso);
    bones.torso = torso;

    // Таз / бёдра в брюках
    const b = def.bellyScale.map((v) => v * 0.62 * slimFactor);
    const hipW = Math.max(b[0] * 0.94, 0.25);
    M.addSphere(torso, 1, def.pants, [0, 0.02, 0], [hipW, 0.17, b[2] * 0.95], 'fabric');
    // Пояс с резинкой и шнурком
    if (!def.dress) {
      M.addCapsule(torso, 0.035, hipW * 1.45, mixHex(def.pants, 0x000000, 0.18), [0, 0.13, b[2] * 0.88], [0, 0, Math.PI / 2], [1, 1, 1], 'fabric');
      M.addTube(torso, [[-0.04, 0.12, b[2] * 0.95], [-0.05, 0.02, b[2] * 1.02], [-0.03, -0.06, b[2]]], 0.011, def.stripe || 0xffffff, false, 'fabric', 8);
      M.addTube(torso, [[0.04, 0.12, b[2] * 0.95], [0.07, 0.04, b[2] * 1.02], [0.05, -0.03, b[2]]], 0.011, def.stripe || 0xffffff, false, 'fabric', 8);
    }

    // Живот / грудная клетка
    const isHawaiian = def.shirtPattern === 'hawaiian';
    const shirtMat = isHawaiian ? this.hawaiianMat : def.shirt;
    M.addSphere(torso, 1, shirtMat, [0, 0.29, b[2] * 0.2], [b[0], b[1], b[2]], isHawaiian ? 'fabric' : 'fabric');

    // Плечи / грудная клетка сверху
    const shoulderHalf = def.shoulderWidth * 0.68 * (def.muscular ? 0.92 : 0.78);
    M.addSphere(torso, 1, isHawaiian ? shirtMat : def.shirt, [0, 0.46, 0], [Math.max(shoulderHalf * 0.95, b[0] * 0.88), 0.2, b[2] * 0.86], 'fabric');

    // Специфические элементы одежды
    if (type === 'vitya') {
      // Майка на бретельках с вырезом, откуда видна грудь и волосики
      for (const s of [-1, 1]) {
        M.addRBox(torso, 0.13, 0.15, b[2] * 1.62, def.shirt, [s * b[0] * 0.58, 0.53, b[2] * 0.1], [0.06, 0, s * -0.12], 0.05, 'fabric');
      }
      M.addSphere(torso, 1, skin, [0, 0.52, b[2] * 0.86], [0.19, 0.13, 0.085], 'matte');
      for (let i = 0; i < 5; i++) {
        const cx = -0.06 + i * 0.03;
        M.addTube(torso, [[cx, 0.56, b[2] * 0.92], [cx + 0.018, 0.52, b[2] * 0.96], [cx - 0.012, 0.48, b[2] * 0.95]], 0.006, hairC, false, 'matte', 6);
      }
      // Кожа животика, выглядывающая под майкой
      M.addSphere(torso, 1, skin, [0, 0.035, b[2] * 0.82], [b[0] * 0.68, 0.05, 0.11], 'matte');
      // Растяжка ткани на животе (мягкие складки)
      for (const yy of [0.16, 0.26]) {
        M.addCapsule(torso, 0.016, b[0] * 0.9, def.shirtAccent, [0, yy, b[2] * 0.97], [0, 0, Math.PI / 2], [1, 1, 1], 'fabric');
      }
    } else if (def.muscular) {
      // Оранжевая майка спортсмена, большие мышцы груди и белые кантa
      for (const s of [-1, 1]) {
        M.addSphere(torso, 1, def.shirt, [s * b[0] * 0.38, 0.4, b[2] * 0.75], [b[0] * 0.42, 0.13, 0.1], 'fabric');
        M.addRBox(torso, 0.15, 0.17, b[2] * 1.66, def.shirt, [s * b[0] * 0.6, 0.53, b[2] * 0.06], [0, 0, s * -0.12], 0.05, 'fabric');
      }
      M.addSphere(torso, 1, skin, [0, 0.53, b[2] * 0.87], [0.15, 0.1, 0.07], 'matte');
      M.addRBox(torso, 0.26, 0.17, 0.03, 0xfff6e5, [0, 0.3, b[2] * 1.0], [0, 0, 0], 0.015, 'fabric');
      M.addRBox(torso, 0.05, 0.13, 0.035, 0xe53b44, [0, 0.3, b[2] * 1.02], [0, 0, 0], 0.01, 'fabric');
    } else if (isHawaiian) {
      // Воротник гавайки и открытая грудь с золотой цепью
      M.addSphere(torso, 1, skin, [0, 0.49, b[2] * 0.86], [0.13, 0.16, 0.075], 'matte');
      for (const s of [-1, 1]) {
        M.addRBox(torso, 0.1, 0.24, 0.05, 0x159c8d, [s * 0.12, 0.46, b[2] * 0.94], [0.05, 0, s * 0.45], 0.025, 'fabric');
      }
      M.addTorus(torso, 0.155, 0.018, 0xffd166, [0, 0.42, b[2] * 0.96], [0.42, 0, 0], 'metal', Math.PI * 1.2);
      M.addSphere(torso, 0.045, 0xffd166, [0, 0.33, b[2] * 1.06], [1, 1.2, 0.5], 'metal');
      // Наушники на шее (яркие чашки по бокам шеи)
      M.addTorus(torso, 0.23, 0.026, 0x293247, [0, 0.62, -0.02], [1.35, 0, 0], 'plastic', Math.PI * 1.25);
      for (const s of [-1, 1]) {
        M.addCyl(torso, 0.095, 0.095, 0.075, 0xff5ca8, [s * 0.24, 0.58, 0.06], [0, 0, Math.PI / 2], 'plastic');
        M.addCyl(torso, 0.065, 0.065, 0.02, 0x293247, [s * 0.285, 0.58, 0.06], [0, 0, Math.PI / 2], 'plastic');
      }
    } else if (type === 'player') {
      // Футболка с большой жёлтой звездой и мягким воротом
      M.star(torso, 0.14, 0xffd166, [0, 0.34, b[2] * 0.99]);
      M.addTorus(torso, 0.14, 0.026, def.shirtAccent, [0, 0.61, 0.03], [Math.PI / 2, 0, 0], 'fabric');
    } else if (type === 'musician') {
      // Полосатая футболка рокера
      for (let i = 0; i < 4; i++) {
        const yy = 0.17 + i * 0.105;
        const wScale = 1 - Math.pow((yy - 0.32) / 0.34, 2) * 0.25;
        M.addRBox(torso, b[0] * 1.75 * wScale, 0.045, 0.05, 0x8b6bb5, [0, yy, b[2] * 0.98], [0, 0, 0], 0.02, 'fabric');
      }
      M.addTorus(torso, 0.14, 0.026, 0xffd166, [0, 0.6, 0.03], [Math.PI / 2, 0, 0], 'fabric');
    } else if (type === 'singer') {
      // Золотой пояс, юбка-колокол и блёстки
      M.addTorus(torso, 0.22, 0.032, 0xffd166, [0, 0.14, 0], [Math.PI / 2, 0, 0], 'metal');
      const skirt = M.mesh(M.cyl(0.24, 0.42, 0.46, 20), M.materials.color(def.pants, 'fabric'), [0, -0.09, 0]);
      skirt.material = M.materials.color(def.pants, 'fabric');
      torso.add(skirt);
      M.addTorus(torso, 0.41, 0.025, 0xffd166, [0, -0.31, 0], [Math.PI / 2, 0, 0], 'metal');
      for (let i = 0; i < 9; i++) {
        const a = (i - 4) * 0.28;
        M.addSphere(torso, 0.018, 0xffd166, [Math.sin(a) * b[0] * 0.85, 0.28 + (i % 3) * 0.08, Math.cos(a) * b[2] * 0.96], [1, 1, 0.7], 'metal');
      }
    } else if (type === 'elite') {
      // Белый смокинг, тёмный жилет, бабочка и золотой нагрудный платок
      M.addRBox(torso, b[0] * 1.1, 0.46, 0.08, 0x2d2838, [0, 0.34, b[2] * 0.94], [0, 0, 0], 0.03, 'fabric');
      for (const s of [-1, 1]) {
        M.addRBox(torso, 0.12, 0.38, 0.06, 0xded5c2, [s * b[0] * 0.48, 0.39, b[2] * 1.01], [0, 0, s * 0.32], 0.025, 'fabric');
      }
      for (const yy of [0.2, 0.31]) M.addSphere(torso, 0.025, 0xd4af37, [0, yy, b[2] * 1.02], [1, 1, 0.6], 'metal');
      M.addRBox(torso, 0.11, 0.08, 0.03, 0xd4af37, [b[0] * 0.55, 0.46, b[2] * 0.99], [0, 0, 0.2], 0.012, 'fabric');
      M.addRBox(torso, 0.15, 0.11, 0.06, 0x9c1f3c, [-0.075, 0.61, b[2] * 0.95], [0, 0, -0.24], 0.03, 'fabric');
      M.addRBox(torso, 0.15, 0.11, 0.06, 0x9c1f3c, [0.075, 0.61, b[2] * 0.95], [0, 0, 0.24], 0.03, 'fabric');
      M.addSphere(torso, 0.045, 0xb42c4c, [0, 0.61, b[2] * 0.99], [1, 1, 0.9], 'fabric');
    }

    // Шея (отдельно, чтобы не сливалась со спинкой)
    M.addCyl(torso, 0.12, 0.135, 0.22, skin, [0, 0.62, 0], [0, 0, 0], 'matte', 14);

    // Ноги: бедро -> колено -> голень/сапог. Поворотная точка в тазобедренном суставе.
    const legSpan = def.slim ? 0.17 : def.muscular ? 0.25 : 0.21;
    const thighLen = 0.31;
    bones.legs = [];
    for (const s of [-1, 1]) {
      const key = s < 0 ? 'L' : 'R';
      const leg = new THREE.Group();
      leg.name = `Leg${key}`;
      leg.userData.dynamic = true;
      leg.position.set(s * legSpan, hipY, 0);
      visual.add(leg);
      bones[`leg${key}`] = leg;

      const thighR = def.muscular ? 0.155 : def.slim ? 0.1 : 0.135;
      const pantsShort = def.muscular; // у Жоры шорты
      M.addCapsule(leg, thighR, thighLen * 0.6, pantsShort ? def.pants : def.pants, [0, -thighLen * 0.48, 0], [0, 0, 0], [1, 1, 1], 'fabric');
      // Полоски на штанах по переду и бокам
      for (const ox of [-thighR * 0.55, 0, thighR * 0.55]) {
        M.addCapsule(leg, 0.011, thighLen * 0.5, def.stripe, [ox, -thighLen * 0.45, thighR * 0.94], [0, 0, 0], [1, 1, 1], 'fabric');
      }

      const shin = new THREE.Group();
      shin.userData.dynamic = true;
      shin.name = `Shin${key}`;
      shin.position.set(0, -thighLen, 0);
      leg.add(shin);
      bones[`shin${key}`] = shin;

      const shinR = def.muscular ? 0.12 : def.slim ? 0.088 : 0.115;
      // У Жоры видны мускулистые голени из-под шорт + белые гетры
      if (pantsShort) {
        M.addCapsule(shin, shinR * 0.9, 0.08, skin, [0, -0.08, 0], [0, 0, 0], [1, 1, 1], 'matte');
        M.addCapsule(shin, shinR * 0.82, 0.09, 0xffffff, [0, -0.19, 0], [0, 0, 0], [1, 1, 1], 'fabric');
      } else {
        M.addCapsule(shin, shinR, 0.15, def.pants, [0, -0.12, 0], [0, 0, 0], [1, 1, 1], 'fabric');
        for (const ox of [-shinR * 0.5, shinR * 0.5]) {
          M.addCapsule(shin, 0.01, 0.14, def.stripe, [ox, -0.12, shinR * 0.95], [0, 0, 0], [1, 1, 1], 'fabric');
        }
      }
      M.addTorus(shin, shinR * 1.02, 0.02, mixHex(def.pants, 0x000000, 0.15), [0, -0.06, 0], [Math.PI / 2, 0, 0], 'fabric');

      // Ботинки/тапочки/огромные кроссовки
      const shoeMul = def.muscular ? 1.36 : type === 'vitya' ? 1.12 : 1.0;
      const sw = 0.25 * shoeMul, sl = 0.44 * shoeMul;
      const shoeCol = def.shoes;
      const soleCol = def.muscular || def.slim ? 0xffffff : mixHex(shoeCol, 0xffffff, 0.3);
      M.addRBox(shin, sw, 0.055, sl, soleCol, [0, -0.33, 0.07], [0, 0, 0], 0.026, 'plastic');
      if (type === 'vitya') {
        // Домашний мягкий тапочек с меховой опушкой и выглядывающими пальцами
        M.addRBox(shin, sw * 0.9, 0.08, sl * 0.88, shoeCol, [0, -0.27, 0.06], [0, 0, 0], 0.04, 'fabric');
        M.addCapsule(shin, 0.058, sw * 0.65, def.shoeAccent || 0xb58b67, [0, -0.235, 0.15], [0, 0, Math.PI / 2], [1.1, 1, 1.1], 'fabric');
        for (let t = 0; t < 3; t++) {
          M.addSphere(shin, 0.024 - t * 0.002, skin, [(t - 1) * 0.045, -0.255, 0.19], [1, 0.85, 1.2], 'matte');
        }
      } else {
        // Мягкий округлый кроссовок: каблук, подъём, носок, язычок, шнуровка
        M.addSphere(shin, 1, shoeCol, [0, -0.255, 0.065], [sw * 0.48, 0.085, sl * 0.48], 'plastic');
        M.addSphere(shin, 1, shoeCol, [0, -0.265, sl * 0.32], [sw * 0.45, 0.07, 0.09], 'plastic');
        M.addSphere(shin, 1, def.shoeAccent, [0, -0.275, sl * 0.36], [sw * 0.4, 0.055, 0.045], 'plastic');
        M.addRBox(shin, sw * 0.45, 0.13, 0.09, mixHex(shoeCol, 0xffffff, 0.3), [0, -0.23, 0.015], [0.3, 0, 0], 0.03, 'fabric');
        for (let l = 0; l < 3; l++) {
          M.addRBox(shin, sw * 0.58, 0.018, 0.022, 0xffffff, [0, -0.19 - l * 0.025, 0.045 + l * 0.045], [0.1, 0, 0], 0.007, 'fabric');
        }
        if (def.muscular || def.slim) {
          M.addCapsule(shin, 0.018, sl * 0.48, def.shoeAccent, [sw * 0.49, -0.26, 0.07], [Math.PI / 2, 0, 0], [1, 1, 1], 'plastic');
          M.addCapsule(shin, 0.018, sl * 0.48, def.shoeAccent, [-sw * 0.49, -0.26, 0.07], [Math.PI / 2, 0, 0], [1, 1, 1], 'plastic');
        }
      }
    }

    // Руки: плечо -> предплечье -> ладонь с пальцами и большим пальцем
    const longFactor = def.longArms || 1;
    const upperLen = 0.29 * longFactor;
    const foreLen = 0.26 * longFactor;
    const armR = def.muscular ? 0.115 : def.slim ? 0.074 : 0.1;
    for (const s of [-1, 1]) {
      const key = s < 0 ? 'L' : 'R';
      const arm = new THREE.Group();
      arm.name = `Arm${key}`;
      arm.userData.dynamic = true;
      arm.position.set(s * shoulderHalf, 0.5, 0);
      torso.add(arm);
      bones[`arm${key}`] = arm;

      M.addSphere(arm, 1, def.muscular || def.slim ? def.shirt : skin, [0, -0.03, 0], [armR * 1.28, armR * 1.35, armR * 1.28], def.muscular ? 'fabric' : 'matte');
      // Короткий рукав (у бориса/зины длиннее)
      const sleeveLen = def.shirtPattern === 'suit' || def.muscular || type === 'vitya' ? 0.02 : 0.12;
      if (sleeveLen > 0.05) {
        M.addCapsule(arm, armR * 1.24, sleeveLen, shirtMat, [0, -0.11, 0], [0, 0, 0], [1, 1, 1], isHawaiian ? 'fabric' : 'fabric');
      }
      if (def.muscular) {
        // Бицепс спортсмена
        M.addSphere(arm, 1, skin, [s * 0.025, -0.17, 0.045], [0.1, 0.13, 0.095], 'matte');
      }
      M.addCapsule(arm, armR * 0.92, Math.max(0.08, upperLen - sleeveLen - 0.12), skin, [0, -upperLen * 0.62, 0], [0, 0, 0], [1, 1, 1], 'matte');

      const forearm = new THREE.Group();
      forearm.userData.dynamic = true;
      forearm.name = `Forearm${key}`;
      forearm.position.set(0, -upperLen, 0);
      arm.add(forearm);
      bones[`forearm${key}`] = forearm;

      M.addCapsule(forearm, armR * 0.86, foreLen * 0.55, skin, [0, -foreLen * 0.45, 0], [0, 0, 0], [1, 1, 1], 'matte');
      if (def.shirtPattern === 'suit') {
        // Манжета белой рубашки и золотая запонка
        M.addCyl(forearm, armR * 1.1, armR * 1.1, 0.08, 0xfaf6ec, [0, -foreLen * 0.86, 0], [0, 0, 0], 'fabric');
        M.addSphere(forearm, 0.02, 0xd4af37, [s * armR * 1.1, -foreLen * 0.86, 0], [1, 1, 1], 'metal');
      }

      const hand = new THREE.Group();
      hand.name = `Hand${key}`;
      hand.userData.dynamic = true;
      hand.position.set(0, -foreLen, 0);
      forearm.add(hand);
      bones[`hand${key}`] = hand;

      // Мягкая объёмная ладонь + 4 пальца + большой палец (mergeGroup: 1 меш)
      const palmGroup = new THREE.Group();
      palmGroup.userData.mergeGroup = true;
      hand.add(palmGroup);
      const pR = armR * 1.05;
      M.addRBox(palmGroup, pR * 1.75, pR * 1.85, pR * 1.0, skin, [0, -pR * 0.9, 0], [0, 0, 0], pR * 0.48, 'matte');
      for (let f = 0; f < 4; f++) {
        const fx = (f - 1.5) * (pR * 0.43);
        M.addCapsule(palmGroup, pR * 0.23, pR * 0.55, skin, [fx, -pR * 2.05, pR * 0.14], [0.22, 0, 0], [1, 1, 1], 'matte');
      }
      M.addCapsule(palmGroup, pR * 0.28, pR * 0.5, skin, [-s * pR * 0.95, -pR * 0.85, pR * 0.32], [0, 0, s * 0.65], [1, 1, 1], 'matte');

      // Точка крепления для предметов в руке (в центре кулака, направление «вперёд» +Z)
      const socket = new THREE.Group();
      socket.userData.dynamic = true;
      socket.position.set(0, -pR * 1.4, pR * 0.7);
      hand.add(socket);
      bones[`socket${key}`] = socket;

      // Зелёная краска на ладонях и запястьях (скрыта до попадания!)
      const paintHands = new THREE.Group();
      paintHands.userData.mergeGroup = true;
      paintHands.visible = false;
      hand.add(paintHands);
      M.addRBox(paintHands, pR * 1.95, pR * 2.2, pR * 1.2, 0x4ed336, [0, -pR * 1.05, pR * 0.03], [0, 0, 0], pR * 0.4, 'plastic');
      for (let f = 0; f < 4; f++) {
        const fx = (f - 1.5) * (pR * 0.43);
        M.addCapsule(paintHands, pR * 0.26, pR * 0.6, 0x62e847, [fx, -pR * 2.05, pR * 0.15], [0.22, 0, 0], [1, 1, 1], 'plastic');
      }
      bones[`paintHand${key}`] = paintHands;
    }

    // ---------------- ГОЛОВА (35–38% роста, сложная скульптурная форма) ----------------
    const head = new THREE.Group();
    head.name = 'Head';
    head.userData.dynamic = true;
    head.position.set(0, 0.64, 0);
    head.scale.setScalar(def.headScale || 1);
    torso.add(head);
    bones.head = head;

    const headStatic = new THREE.Group();
    headStatic.name = 'HeadMesh';
    headStatic.userData.mergeGroup = true;
    head.add(headStatic);

    M.addSphere(headStatic, 0.35, skin, [0, 0.35, -0.015], [1.03, 0.98, 0.93], 'matte');
    M.addSphere(headStatic, 0.30, skin, [0, 0.24, 0.07], [1.06, 0.95, 0.94], 'matte');
    if (def.squareHead) {
      M.addRBox(headStatic, 0.58, 0.27, 0.47, skin, [0, 0.13, 0.12], [0, 0, 0], 0.11, 'matte');
      M.addSphere(headStatic, 0.11, skin, [0, 0.06, 0.33], [1.15, 0.85, 0.8], 'matte');
    } else {
      M.addSphere(headStatic, 0.29, skin, [0, 0.15, 0.08], [1.12, 0.66, 0.98], 'matte');
    }
    // Щёки
    for (const s of [-1, 1]) {
      M.addSphere(headStatic, 0.155, skinWarm, [s * 0.205, 0.245, 0.235], [1, 0.86, 0.85], 'matte');
      // Уши с завитком и ушным отверстием
      M.addSphere(headStatic, 0.1, skin, [s * 0.365, 0.315, -0.01], [0.56, 1, 0.8], 'matte');
      M.addSphere(headStatic, 0.062, earInner, [s * 0.39, 0.318, 0.012], [0.45, 1, 0.8], 'matte');
      if (def.earrings) {
        M.addTorus(headStatic, 0.048, 0.012, 0xffd166, [s * 0.375, 0.205, 0.01], [0, Math.PI / 2, 0], 'metal');
      }
    }
    // Надбровье
    M.addCapsule(headStatic, 0.05, 0.32, mixHex(skin, 0xd98263, 0.16), [0, 0.46, 0.245], [0, 0, Math.PI / 2], [1, 1, 0.9], 'matte');
    // Нос с переносицей, луковицей и крыльями
    M.addCapsule(headStatic, 0.066, 0.09, skin, [0, 0.335, 0.325], [0.32, 0, 0], [1, 1, 1], 'matte');
    M.addSphere(headStatic, 0.105, def.noseColor, [0, 0.272, 0.392], [1.06, 0.92, 1.06], 'plastic');
    for (const s of [-1, 1]) {
      M.addSphere(headStatic, 0.052, mixHex(def.noseColor, skin, 0.3), [s * 0.075, 0.24, 0.372], [1, 0.9, 1], 'matte');
      M.addSphere(headStatic, 0.016, 0x5d2d25, [s * 0.038, 0.205, 0.408], [1, 0.7, 0.7], 'matte');
    }

    // Глаза — цельные объёмные глазные яблоки (каждое сливается в один меш с радужкой и бликом)
    for (const s of [-1, 1]) {
      const key = s < 0 ? 'L' : 'R';
      const eye = new THREE.Group();
      eye.userData.mergeGroup = true;
      eye.position.set(s * 0.142, 0.382, 0.282);
      head.add(eye);
      // Склера
      M.addSphere(eye, 0.092, 0xffffff, [0, 0, 0], [1.02, 1.1, 0.78], 'plastic');
      // Радужка и зрачок (чуть внутри передней части глаза)
      M.addCyl(eye, 0.048, 0.048, 0.016, 0x5c8a52, [0, 0, 0.071], [Math.PI / 2, 0, 0], 'plastic');
      M.addSphere(eye, 0.036, 0x1b2030, [0, 0, 0.077], [1, 1, 0.55], 'plastic');
      // Блики
      M.addSphere(eye, 0.021, 0xffffff, [0.023, 0.028, 0.093], [1, 1, 0.6], 'plastic');
      M.addSphere(eye, 0.009, 0xffffff, [-0.018, -0.02, 0.09], [1, 1, 0.6], 'plastic');
      bones[`eye${key}`] = eye;

      // Неподвижная линия века/ресниц — при моргании глаз сжимается и ложится на эту дугу
      const lash = new THREE.Group();
      lash.userData.mergeGroup = true;
      lash.position.set(s * 0.142, 0.38, 0.345);
      lash.visible = false;
      head.add(lash);
      M.addCapsule(lash, 0.013, 0.11, hairC, [0, 0, 0], [0, 0, Math.PI / 2 + s * 0.1], [1, 1, 1], 'matte');
      bones[`lash${key}`] = lash;

      // Брови (отдельные группы для выразительной мимики)
      const brow = new THREE.Group();
      brow.userData.mergeGroup = true;
      brow.position.set(s * 0.145, 0.485, 0.305);
      head.add(brow);
      const browThick = type === 'vitya' ? 0.033 : def.muscular ? 0.03 : 0.022;
      M.addCapsule(brow, browThick, 0.11, hairC, [0, 0, 0], [0, 0, Math.PI / 2], [1, 1, 1.2], 'matte');
      bones[`brow${key}`] = brow;
    }

    // Усы
    if (def.mustache) {
      const mCol = def.mustache;
      if (def.mustacheThin) {
        // Тонкие подкрученные усы барона
        for (const s of [-1, 1]) {
          M.addTube(headStatic, [[0, 0.182, 0.405], [s * 0.11, 0.174, 0.395], [s * 0.21, 0.19, 0.345], [s * 0.245, 0.255, 0.31]], 0.019, mCol, false, 'matte', 16);
        }
      } else {
        for (const s of [-1, 1]) {
          const big = type === 'vitya' ? 1.0 : 0.75;
          M.addSphere(headStatic, 0.08 * big, mCol, [s * 0.095 * big, 0.182, 0.382], [1.42, 0.7, 0.68], 'matte');
          M.addSphere(headStatic, 0.06 * big, mCol, [s * 0.205 * big, 0.16, 0.338], [1.05, 0.78, 0.85], 'matte');
        }
      }
    }
    if (type === 'slavik') {
      // Бородка-эспаньолка под нижней губой и лёгкая щетина по подбородку
      M.addSphere(headStatic, 0.048, hairC, [0, 0.028, 0.352], [1.0, 0.8, 0.65], 'matte');
    }

    // Рот с полостью, языком и зубами
    const mouth = new THREE.Group();
    mouth.userData.dynamic = true;
    mouth.position.set(0, 0.095, 0.346);
    head.add(mouth);
    bones.mouth = mouth;
    const mouthInner = new THREE.Group();
    mouthInner.userData.mergeGroup = true;
    mouth.add(mouthInner);
    M.addSphere(mouthInner, 0.074, 0x581b26, [0, 0, 0], [1.2, 0.88, 0.5], 'matte');
    M.addSphere(mouthInner, 0.042, 0xe86a7b, [0, -0.035, 0.02], [1.2, 0.65, 0.6], 'matte');
    const teeth = new THREE.Group();
    teeth.userData.mergeGroup = true;
    mouth.add(teeth);
    M.addRBox(teeth, 0.12, 0.034, 0.025, 0xfffdf6, [0, 0.036, 0.034], [0, 0, 0], 0.012, 'matte');
    bones.teeth = teeth;

    // Причёски по персонажам (никогда не закрывают лицо!)
    this.buildHair(headStatic, head, def, type, hairC, headStatic, M);

    // Очки
    if (def.sunglasses) {
      const glasses = new THREE.Group();
      glasses.name = 'Sunglasses';
      glasses.userData.mergeGroup = true;
      glasses.position.set(0, 0.382, 0.385);
      head.add(glasses);
      for (const s of [-1, 1]) {
        M.addRBox(glasses, 0.152, 0.112, 0.045, 0x171b29, [s * 0.108, 0, 0], [0, s * -0.14, s * -0.05], 0.028, 'plastic');
        M.addRBox(glasses, 0.022, 0.082, 0.01, 0x9fd9ff, [s * 0.108 - 0.025, 0.008, 0.028], [0, 0, 0.35], 0.006, 'plastic');
        M.addRBox(glasses, 0.02, 0.03, 0.3, 0x171b29, [s * 0.185, 0.02, -0.15], [0, 0, 0], 0.008, 'plastic');
      }
      M.addCapsule(glasses, 0.015, 0.07, 0x171b29, [0, 0.028, 0.012], [0, 0, Math.PI / 2], [1, 1, 1], 'plastic');
      bones.sunglasses = glasses;
    }
    if (def.glassesRound) {
      for (const s of [-1, 1]) {
        M.addTorus(headStatic, 0.098, 0.014, 0x3b2d2a, [s * 0.142, 0.382, 0.365], [0, s * 0.1, 0], 'metal');
        M.addCapsule(headStatic, 0.01, 0.22, 0x3b2d2a, [s * 0.275, 0.388, 0.23], [Math.PI / 2, 0, 0], [1, 1, 1], 'metal');
      }
      M.addCapsule(headStatic, 0.012, 0.07, 0x3b2d2a, [0, 0.405, 0.37], [0, 0, Math.PI / 2], [1, 1, 1], 'metal');
    }

    // Монокль барона
    if (def.monocle) {
      M.addTorus(headStatic, 0.112, 0.014, 0xffd166, [0.145, 0.382, 0.375], [0, 0, 0], 'metal');
      M.addTube(headStatic, [[0.255, 0.37, 0.365], [0.3, 0.2, 0.35], [0.26, 0.02, 0.34], [0.21, -0.15, 0.4]], 0.009, 0xd4af37, false, 'metal', 18);
    }

    // Спящая маска игрока на финале (тёмно-синяя повязка с закрытыми глазками — красивый мягкий ободок)
    const sleepMask = new THREE.Group();
    sleepMask.userData.mergeGroup = true;
    sleepMask.visible = false;
    sleepMask.position.set(0, 0.382, 0.34);
    head.add(sleepMask);
    M.addRBox(sleepMask, 0.46, 0.15, 0.13, 0x4053b8, [0, 0, -0.04], [0.08, 0, 0], 0.06, 'fabric');
    M.addCapsule(sleepMask, 0.018, 0.56, 0x304090, [0, 0.01, -0.24], [0, 0, Math.PI / 2], [1, 1, 1], 'fabric');
    bones.sleepMask = sleepMask;

    // Зелёные пятна и потёки краски на одежде и лице (выключены изначально)
    const paintTorso = new THREE.Group();
    paintTorso.userData.mergeGroup = true;
    paintTorso.visible = false;
    torso.add(paintTorso);
    this.buildPaintSplat(paintTorso, M, [
      [0.05, 0.32, b[2] * 1.01, 0.22, 0.25, 0.07],
      [-0.22, 0.46, b[2] * 0.82, 0.15, 0.14, 0.1],
      [0.28, 0.17, b[2] * 0.86, 0.16, 0.13, 0.09]
    ], [[0.1, 0.12, b[2] * 1.04, 0.36], [-0.06, 0.16, b[2] * 1.04, 0.26], [0.24, 0.05, b[2] * 0.92, 0.22]]);
    const paintHead = new THREE.Group();
    paintHead.userData.mergeGroup = true;
    paintHead.visible = false;
    head.add(paintHead);
    this.buildPaintSplat(paintHead, M, [
      [-0.16, 0.53, 0.3, 0.14, 0.12, 0.08],
      [0.19, 0.33, 0.33, 0.1, 0.12, 0.08],
      [0.02, 0.61, 0.2, 0.22, 0.1, 0.16],
      [-0.04, 0.16, 0.41, 0.09, 0.08, 0.05]
    ], [[-0.18, 0.4, 0.35, 0.26], [0.23, 0.22, 0.34, 0.2], [0.05, 0.49, 0.37, 0.18]]);
    bones.paintTorso = paintTorso;
    bones.paintHead = paintHead;

    // Звёздочки над головой при головокружении / панике
    const stars = new THREE.Group();
    stars.position.set(0, 0, 0);
    stars.userData.mergeGroup = true;
    stars.visible = false;
    head.add(stars);
    for (let i = 0; i < 5; i++) {
      const a = (i * Math.PI * 2) / 5;
      const st = M.star(stars, 0.095, 0xffd166, [Math.cos(a) * 0.34, 0.88, Math.sin(a) * 0.34], 1);
      st.rotation.x = 0.25;
    }
    bones.stars = stars;

    // Оружие / реквизит в руках
    // Жёлтая дрель Вити держится на visual, чтобы стабильно упираться в общую стену
    if (type === 'vitya') {
      const drillMount = new THREE.Group();
      drillMount.name = 'DrillMount';
      drillMount.userData.dynamic = true;
      drillMount.position.set(0, 0.85, 0.47);
      visual.add(drillMount);
      const drill = opts.drillModel || this.defaultDrillModel();
      drill.rotation.set(0, 0, 0);
      drillMount.add(drill);
      bones.drillMount = drillMount;
      bones.drillModel = drill;
    }

    // Гантели для Жоры
    if (def.muscular) {
      for (const key of ['L', 'R']) {
        const sock = bones[`socket${key}`];
        const db = this.buildDumbbell();
        db.rotation.z = Math.PI / 2;
        db.position.set(0, 0, 0.03);
        db.visible = false;
        sock.add(db);
        bones[`dumbbell${key}`] = db;
      }
    }
    // Палочки барабанщика
    if (type === 'musician') {
      for (const key of ['L', 'R']) {
        const stick = new THREE.Group();
        stick.userData.mergeGroup = true;
        M.addCapsule(stick, 0.015, 0.34, 0xe0b06b, [0, 0.17, 0.1], [0.6, 0, 0], [1, 1, 1], 'matte');
        M.addSphere(stick, 0.025, 0xf0c884, [0, 0.3, 0.27], [1, 1, 1], 'matte');
        sockAdd(this, bones[`socket${key}`], stick);
        stick.visible = false;
        bones[`stick${key}`] = stick;
      }
    }
    // Микрофон певицы
    if (type === 'singer') {
      const mic = new THREE.Group();
      mic.userData.mergeGroup = true;
      M.addCyl(mic, 0.028, 0.032, 0.25, 0x2c3346, [0, 0.06, 0.02], [0.4, 0, 0], 'matte', 12);
      M.addSphere(mic, 0.062, 0xa8b4c6, [0, 0.19, 0.08], [1, 1.1, 1], 'metal');
      M.addTorus(mic, 0.05, 0.01, 0xffd166, [0, 0.13, 0.06], [Math.PI / 2, 0, 0], 'metal');
      sockAdd(this, bones.socketR, mic);
      bones.mic = mic;
    }

    return { root, bones };
  }

  defaultDrillModel() {
    const M = this.M;
    const g = new THREE.Group();
    g.userData.mergeGroup = true;
    M.addRBox(g, 0.32, 0.3, 0.44, 0xffcb2e, [0, 0.17, 0.04], [0, 0, 0], 0.085, 'plastic');
    M.addRBox(g, 0.29, 0.25, 0.18, 0x2d3850, [0, 0.17, -0.21], [0, 0, 0], 0.055, 'plastic');
    for (let i = 0; i < 4; i++) M.addRBox(g, 0.2, 0.02, 0.025, 0x161d29, [0, 0.11 + i * 0.038, -0.305], [0, 0, 0], 0.006, 'plastic');
    M.addRBox(g, 0.14, 0.34, 0.15, 0x2b3448, [0, -0.05, 0.01], [-0.18, 0, 0], 0.04, 'plastic');
    M.addRBox(g, 0.3, 0.14, 0.26, 0x222b3c, [0, -0.25, -0.03], [0, 0, 0], 0.04, 'plastic');
    M.addRBox(g, 0.28, 0.04, 0.27, 0xff9636, [0, -0.19, -0.03], [0, 0, 0], 0.012, 'plastic');
    M.addCapsule(g, 0.045, 0.22, 0x293247, [-0.2, 0.17, 0.23], [0, 0, Math.PI / 2], [1, 1, 1], 'plastic');
    for (const sx of [-1, 1]) M.addRBox(g, 0.02, 0.13, 0.22, 0xff9636, [sx * 0.165, 0.18, 0.03], [0, 0, 0], 0.008, 'plastic');
    M.addCyl(g, 0.1, 0.12, 0.18, 0x9da9ba, [0, 0.17, 0.33], [Math.PI / 2, 0, 0], 'metal');
    M.addCyl(g, 0.055, 0.08, 0.1, 0x3c4658, [0, 0.17, 0.46], [Math.PI / 2, 0, 0], 'metal');
    const bit = new THREE.Group();
    bit.userData.mergeGroup = true;
    bit.position.set(0, 0.17, 0.44);
    M.addCyl(bit, 0.028, 0.028, 0.32, 0xc9d4e2, [0, 0, 0.16], [Math.PI / 2, 0, 0], 'metal');
    M.addCone(bit, 0.032, 0.09, 0xc9d4e2, [0, 0, 0.36], [Math.PI / 2, 0, 0], 'metal');
    for (let k = 0; k < 4; k++) {
      const z0 = 0.04 + k * 0.075;
      M.addTorus(bit, 0.035, 0.009, 0xaebbc9, [0, 0, z0], [0.3, 0, 0], 'metal');
    }
    g.add(bit);
    g.userData.bitGroup = bit;
    return g;
  }

  buildDumbbell() {
    const M = this.M;
    const g = new THREE.Group();
    g.userData.mergeGroup = true;
    M.addCyl(g, 0.026, 0.026, 0.42, 0xb9c4d4, [0, 0, 0], [0, 0, Math.PI / 2], 'metal', 10);
    for (const s of [-1, 1]) {
      for (const [ox, r] of [[s * 0.18, 0.11], [s * 0.24, 0.095]]) {
        M.addCyl(g, r, r, 0.065, 0x2d3547, [ox, 0, 0], [0, 0, Math.PI / 2], 'metal', 12);
      }
    }
    optimizeTree(g, this.materials, { force: true });
    return g;
  }

  buildHair(headStatic, head, def, type, hairC, hs, M) {
    if (type === 'vitya') {
      // Лысина (бликовая макушка) с венчиком тёмных волос по бокам и сзади + 2 волоска-мультяшки
      M.addSphere(headStatic, 1, mixHex(def.skin, 0xffffff, 0.25), [0.07, 0.66, 0.08], [0.11, 0.025, 0.09], 'plastic');
      for (let i = 0; i < 13; i++) {
        const a = (54 + (i / 12) * 252) * Math.PI / 180; // отступ от передней части лица
        const x = Math.sin(a) * 0.325;
        const z = Math.cos(a) * 0.305 - 0.02;
        M.addSphere(headStatic, 0.095, hairC, [x, 0.31, z], [1, 1.2, 1], 'matte');
        M.addSphere(headStatic, 0.088, hairC, [x * 0.97, 0.2, z], [1.05, 1, 1], 'matte');
        M.addSphere(headStatic, 0.085, hairC, [x * 0.88, 0.41, z * 0.9], [1, 0.9, 1], 'matte');
      }
      // Бакенбарды
      for (const s of [-1, 1]) {
        M.addCapsule(headStatic, 0.045, 0.13, hairC, [s * 0.32, 0.28, 0.13], [0, 0, s * 0.12], [1, 1, 0.7], 'matte');
      }
      // Два забавных волоска на лысине (в динамическую группу, лёгкий покачиватель)
      M.addTube(headStatic, [[-0.04, 0.67, -0.02], [0.02, 0.79, 0.02], [0.08, 0.81, 0.05]], 0.008, hairC, false, 'matte', 8);
      M.addTube(headStatic, [[-0.05, 0.66, 0.03], [-0.09, 0.76, 0.06], [-0.05, 0.81, 0.08]], 0.008, hairC, false, 'matte', 8);
      return;
    }

    if (def.muscular) {
      // Короткий ёжик под красной повязкой
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * Math.PI * 2;
        const x = Math.cos(a) * 0.26, z = Math.sin(a) * 0.24 - 0.02;
        M.addSphere(headStatic, 0.095, hairC, [x, 0.64, z], [1, 0.9, 1], 'matte');
      }
      M.addSphere(headStatic, 0.31, hairC, [0, 0.61, -0.02], [1.04, 0.45, 1], 'matte');
      // Красная повязка с узлом и кончиками на затылке
      M.addCyl(headStatic, 0.356, 0.356, 0.105, def.headband, [0, 0.525, -0.01], [0, 0, 0], 'fabric', 24);
      M.addSphere(headStatic, 0.075, def.headband, [0, 0.52, -0.36], [1, 1, 1], 'fabric');
      M.addRBox(headStatic, 0.075, 0.24, 0.04, def.headband, [-0.06, 0.4, -0.38], [0.2, 0, 0.35], 0.025, 'fabric');
      M.addRBox(headStatic, 0.075, 0.26, 0.04, def.headband, [0.07, 0.39, -0.38], [-0.15, 0, -0.4], 0.025, 'fabric');
      return;
    }

    if (type === 'slavik') {
      // Огромная пышная причёска облаком (больше головы!) из множества округлых завитков
      const curls = [
        [0, 0.83, -0.05, 0.27], [-0.24, 0.78, -0.04, 0.23], [0.24, 0.78, -0.04, 0.23],
        [-0.38, 0.65, -0.06, 0.21], [0.38, 0.65, -0.06, 0.21], [0, 1.02, -0.08, 0.22],
        [-0.2, 0.99, -0.1, 0.2], [0.2, 0.99, -0.1, 0.2], [0, 0.72, -0.28, 0.26],
        [-0.24, 0.58, -0.27, 0.2], [0.24, 0.58, -0.27, 0.2], [-0.36, 0.52, -0.12, 0.16],
        [0.36, 0.52, -0.12, 0.16], [0, 0.87, 0.16, 0.2], [-0.19, 0.86, 0.14, 0.17], [0.19, 0.86, 0.14, 0.17]
      ];
      for (let i = 0; i < curls.length; i++) {
        const [x, y, z, r] = curls[i];
        M.addSphere(headStatic, r, i % 3 === 0 ? mixHex(hairC, 0x7b5b99, 0.22) : hairC, [x, y, z], [1, 1, 1], 'matte');
      }
      // Чёлка поверх лба (выше бровей!)
      M.addCapsule(headStatic, 0.1, 0.2, hairC, [0, 0.63, 0.22], [0, 0, Math.PI / 2 + 0.18], [1, 1, 1], 'matte');
      for (const s of [-1, 1]) {
        M.addCapsule(headStatic, 0.048, 0.14, hairC, [s * 0.325, 0.33, 0.11], [0, 0, s * -0.12], [1, 1, 0.8], 'matte');
      }
      return;
    }

    if (def.bobHair) {
      // Каре с объёмной укладкой — по периметру вокруг лица (угол от +Z: фронт ±50° свободен)
      for (let i = 0; i < 15; i++) {
        const deg = 58 + (i / 14) * 244;
        const a = deg * Math.PI / 180;
        const x = Math.sin(a) * 0.335;
        const z = Math.cos(a) * 0.315 - 0.01;
        M.addSphere(headStatic, 0.145, hairC, [x, 0.31, z], [1, 1.35, 1], 'fabric');
        M.addSphere(headStatic, 0.135, mixHex(hairC, 0xffffff, 0.12), [x * 0.96, 0.53, z * 0.96], [1, 1, 1], 'matte');
        // Подкрученные кончики каре кнаружи
        M.addSphere(headStatic, 0.085, hairC, [x * 1.07, 0.1, z * 1.05], [1.15, 0.8, 1.15], 'matte');
      }
      M.addSphere(headStatic, 0.34, hairC, [0, 0.62, -0.05], [1.12, 0.6, 1.1], 'matte');
      // Косая чёлка справа от лба (не на глазах)
      M.addCapsule(headStatic, 0.085, 0.28, mixHex(hairC, 0xffffff, 0.1), [-0.11, 0.555, 0.265], [0.18, 0.2, Math.PI / 2 - 0.35], [1, 1, 0.8], 'matte');
      return;
    }

    // Игрок / Борис / Гости / Элит: пышные волосы из локонов
    const col = def.hair;
    if (type === 'elite') {
      M.addSphere(headStatic, 0.35, col, [0, 0.43, -0.065], [1.04, 0.78, 1.02], 'matte');
      for (let i = 0; i < 5; i++) {
        M.addSphere(headStatic, 0.09, col, [-0.2 + i * 0.1, 0.62 - i * 0.012, 0.2 - i * 0.03], [1.1, 0.75, 1.5], 'matte');
      }
      // Цилиндр!
      const hat = new THREE.Group();
      hat.position.set(0, 0.66, -0.03);
      hat.rotation.z = -0.06;
      hat.userData.mergeGroup = true;
      head.add(hat);
      M.addCyl(hat, 0.48, 0.48, 0.04, 0x24212c, [0, 0, 0], [0, 0, 0], 'fabric', 24);
      M.addCyl(hat, 0.33, 0.3, 0.56, 0x2a2634, [0, 0.3, 0], [0, 0, 0], 'fabric', 24);
      M.addCyl(hat, 0.325, 0.322, 0.085, 0x9c1f3c, [0, 0.09, 0], [0, 0, 0], 'fabric', 24);
      M.addCyl(hat, 0.335, 0.335, 0.03, 0x1c1924, [0, 0.58, 0], [0, 0, 0], 'fabric', 24);
      M.addTorus(hat, 0.326, 0.012, 0xd4af37, [0, 0.13, 0], [Math.PI / 2, 0, 0], 'metal');
      return;
    }

    // Базовые волосы сзади и сверху по окружности без лица
    for (let i = 0; i < 12; i++) {
      const a = ((56 + (i / 11) * 248) * Math.PI) / 180;
      const x = Math.sin(a) * 0.325;
      const z = Math.cos(a) * 0.305 - 0.02;
      M.addSphere(headStatic, 0.11, col, [x, 0.44, z], [1, 1.2, 1], 'matte');
      M.addSphere(headStatic, 0.1, col, [x * 1.02, 0.58, z * 1.02], [1, 1.1, 1], 'matte');
    }
    M.addSphere(headStatic, 0.33, col, [0, 0.62, -0.03], [1.08, 0.58, 1.06], 'matte');
    // Вихрастые прядки сверху
    const tufts = type === 'player' ? 6 : 4;
    for (let i = 0; i < tufts; i++) {
      const x = -0.2 + (i / (tufts - 1)) * 0.4;
      M.addCapsule(headStatic, 0.075, 0.17, col, [x, 0.76 + (i % 2) * 0.04, 0.08 - Math.abs(x) * 0.3], [0.4, 0, -x * 1.8], [1, 1, 0.9], 'matte');
    }
    // Косая прядь спереди
    M.addCapsule(headStatic, 0.075, 0.22, col, [0.12, 0.575, 0.265], [0.15, 0, Math.PI / 2 + 0.32], [1, 1, 0.75], 'matte');
  }

  buildPaintSplat(group, M, blobs, drips) {
    const greens = [0x4ad633, 0x67ec4c, 0x35b524];
    blobs.forEach(([x, y, z, rx, ry, rz], i) => {
      M.addSphere(group, 1, greens[i % greens.length], [x, y, z], [rx, ry, rz], 'plastic');
    });
    for (const [x, y, z, len] of drips) {
      M.addCapsule(group, 0.018, len * 0.7, 0x45c72d, [x, y - len * 0.4, z], [0, 0, 0], [1, 1, 0.6], 'plastic');
      M.addSphere(group, 0.028, 0x62e847, [x, y - len * 0.8, z], [1, 1.3, 0.8], 'plastic');
    }
  }
}

function sockAdd(_, parent, child) { parent.add(child); }

export class CharacterRig {
  constructor(factory, type, def, opts = {}) {
    this.factory = factory;
    this.M = factory.M;
    this.materials = this.M.materials;
    this.type = type;
    this.def = def;
    this.behavior = opts.behavior || def.baseAnim || 'idle';
    this.baseBehavior = this.behavior;
    this.state = 'normal';
    this.stateTime = 0;
    this.basePos = opts.position ? opts.position.clone() : new THREE.Vector3();
    this.homePos = this.basePos.clone();
    this.patrolRadius = opts.patrolRadius ?? 1.65;
    this.patrolDir = 1;
    this.emotion = def.isPlayer ? 'NORMAL' : 'NORMAL';
    this.baseEmotion = opts.emotion || (this.behavior === 'drill' || this.behavior === 'dance' || this.behavior === 'smug' ? 'SMUG' : 'NORMAL');
    this.emotionTimer = 0;
    this.curEmo = { ...EMOTION_PRESETS[this.baseEmotion] || EMOTION_PRESETS.NORMAL };
    this.blinkTimer = 1 + Math.random() * 3;
    this.blinkProgress = -1;
    this.lookPoint = null;
    this.lookWeight = 0;
    this.lookLocal = { x: 0, y: 0 };
    this.paintLevel = 0;
    this.greenHandsOnly = false;
    this.drillingActive = false;
    this.drillDetached = false;
    this.starsActive = false;
    this.starsTimer = 0;
    this.smoothYaw = true;
    this.levitateOffset = 0;
    this.jumpBounce = 0;
    this.vityaSway = 0;
    this.seed = Math.random() * 100;
    this.time = 0;
    this.mouthTalk = 0;
    this.singing = false;
    this.sneakingPhase = 0;
    this.yaw = opts.rotY || 0;
    this.targetYaw = this.yaw;
    this.extraTorsoTilt = 0;
    this.externalPose = null;

    const { root, bones } = this.factory.buildCharacterRig(type, def, opts);
    this.group = root;
    this.bones = bones;
    this.group.scale.setScalar(def.bodyScale || 1);
    this.group.rotation.y = this.yaw;
    this.group.position.copy(this.basePos);
    this.visual = bones.visual;

    // Позы (сглаженные значения сочленений)
    this.pose = {
      tx: 0, ty: 0, tz: 0, hipDrop: 0, bodyLeanY: 0,
      hx: 0, hy: 0, hz: 0,
      alx: 0, alz: 0.14, elx: -0.15,
      arx: 0, arz: -0.14, erx: -0.15,
      llx: 0, llz: 0.03, klx: 0,
      lrx: 0, lrz: -0.03, krx: 0,
      ry: 0
    };

    // Один проход слияния по иерархии: все суставные группы имеют dynamic, жёсткие подузлы — mergeGroup.
    root.updateMatrixWorld(true);
    optimizeTree(root, this.materials, { castShadow: true, receiveShadow: true });

    if (bones.drillMount) {
      const bt = new THREE.Object3D();
      bt.name = 'bitTip';
      bt.position.set(0, 0.17, 0.845);
      bones.drillMount.add(bt);
      bones.bitTip = bt;
    }

    // Подсветка выбора/взаимодействия (невидимое кольцо на полу под персонажем)
    const ringGeo = this.M.torus(0.55, 0.025, 6, 28);
    ringGeo.userData.sharedGeo = false;
    ringGeo.userData.ownedByMesh = true;
    // Оставим тонкое легкое кольцо из общего кэша:
    const ring = this.M.mesh(this.M.torus(0.6, 0.028, 6, 24), this.materials.emissive(0xffd166, 1.2), [0, 0.03, 0], [1, 1, 1], [Math.PI / 2, 0, 0]);
    ringGeo.dispose();
    ring.visible = false;
    ring.userData.isCharacterRing = true;
    root.add(ring);
    this.highlightRing = ring;

    this.setBehavior(this.behavior, true);
  }

  setBehavior(name, instant = false) {
    this.behavior = name;
    if (name !== this.behavior) return;
    const isDrill = name === 'drill' && !this.drillDetached;
    this.drillingActive = isDrill;
    if (this.bones.drillMount) this.bones.drillMount.visible = isDrill;
    if (this.bones.dumbbellL) {
      this.bones.dumbbellL.visible = name === 'stomp' || name === 'squat';
      this.bones.dumbbellR.visible = this.bones.dumbbellL.visible;
    }
    if (this.bones.stickL) {
      this.bones.stickL.visible = name === 'drum';
      this.bones.stickR.visible = true && name === 'drum';
    }
    this.singing = name === 'sing';
    if (instant) this.applyBehaviorPose(this.time, this.pose, 1);
  }

  setState(state, duration = 2) {
    this.state = state;
    this.stateTime = 0;
    this.stateDuration = duration;
  }

  setEmotion(name, duration = 0) {
    if (!EMOTION_PRESETS[name]) name = 'NORMAL';
    this.emotion = name;
    if (duration > 0) this.emotionTimer = duration;
    else this.baseEmotion = name;
  }

  emote(name, duration = 2) {
    this.setEmotion(name, duration);
  }

  setPaint(level = 1) {
    this.paintLevel = level;
    this.greenHandsOnly = level === 0.5;
    const showHands = level > 0;
    this.bones.paintHandL.visible = showHands;
    this.bones.paintHandR.visible = showHands;
    this.bones.paintTorso.visible = level >= 1;
    this.bones.paintHead.visible = level >= 1;
    if (level >= 1) {
      this.emote('SURPRISED', 1.8);
    }
  }

  hasDrill() {
    return this.type === 'vitya' && this.bones.drillMount && !this.drillDetached;
  }

  detachDrill() {
    if (!this.hasDrill()) return null;
    this.drillDetached = true;
    this.drillingActive = false;
    const mount = this.bones.drillMount;
    mount.updateWorldMatrix(true, true);
    const pos = new THREE.Vector3();
    const quat = new THREE.Quaternion();
    mount.getWorldPosition(pos);
    mount.getWorldQuaternion(quat);
    mount.visible = false;
    return { position: pos, quaternion: quat };
  }

  lookAtWorld(worldPos, weight = 1) {
    this.lookPoint = worldPos ? worldPos.clone() : null;
    this.lookWeight = weight;
  }

  setSleepMask(v) { if (this.bones.sleepMask) this.bones.sleepMask.visible = v; }
  setStars(v) { this.starsActive = v; this.bones.stars.visible = v; }
  setDrillNoiseSway(v) { this.drillingActive = v; }

  update(dt, elapsed, ctx = {}) {
    this.time += dt;
    this.stateTime += dt;
    if (this.ragdollActive) {
      this.updateSecondary(dt, this.time);
      return;
    }
    if (this.starsTimer > 0) {
      this.starsTimer -= dt;
      if (this.starsTimer <= 0) this.starsActive = false;
    }
    const t = this.time + this.seed;
    const p = this._targetPose || (this._targetPose = {});

    if (this.externalPose) {
      Object.assign(p, this.externalPose(t));
    } else {
      this.applyBehaviorPose(t, p, dt);
    }

    // Реакция на конкретное состояние поверх поведения
    this.applyStatePose(t, dt, p, ctx);

    // Плавная интерполяция углов
    const lambda = 14;
    for (const k of Object.keys(this.pose)) {
      const target = p[k] !== undefined ? p[k] : 0;
      this.pose[k] = instantLerp(this.pose[k], target, lambda, dt, this.state === 'ragdoll');
    }

    const b = this.bones;
    b.torso.rotation.set(this.pose.tx, this.pose.ty, this.pose.tz);
    b.torso.position.y = 0.66 - this.pose.hipDrop;
    b.head.rotation.set(this.pose.hx, this.pose.hy, this.pose.hz);
    b.armL.rotation.set(this.pose.alx, 0, this.pose.alz);
    b.armR.rotation.set(this.pose.arx, 0, this.pose.arz);
    b.forearmL.rotation.set(this.pose.elx, 0, 0);
    b.forearmR.rotation.set(this.pose.erx, 0, 0);
    b.legL.rotation.set(this.pose.llx, 0, this.pose.llz);
    b.legR.rotation.set(this.pose.lrx, 0, this.pose.lrz);
    b.shinL.rotation.set(this.pose.klx, 0, 0);
    b.shinR.rotation.set(this.pose.krx, 0, 0);
    this.visual.position.y = this.pose.bounceY || 0;

    // Дрель вращается и вибрирует
    if (b.drillMount && b.drillMount.visible) {
      const bit = b.drillModel?.userData?.bitGroup;
      if (bit && bit !== b.drillModel) bit.rotation.z += dt * 42;
      const vib = this.drillingActive ? 1 : 0.15;
      b.drillMount.position.set(Math.sin(t * 63) * 0.018 * vib, 0.85 + Math.sin(t * 71) * 0.014 * vib, 0.47);
      b.drillMount.rotation.set(Math.sin(t * 53) * 0.03 * vib, 0, Math.cos(t * 49) * 0.04 * vib);
    }

    // Таймеры эмоций и состояний
    if (this.emotionTimer > 0) {
      this.emotionTimer -= dt;
      if (this.emotionTimer <= 0) this.emotion = this.baseEmotion;
    }
    if (this.state !== 'normal' && this.state !== 'sleep' && this.state !== 'levitate' && this.stateDuration > 0 && this.stateTime > this.stateDuration) {
      this.state = 'normal';
      this.stateTime = 0;
      this.setBehavior(this.baseBehavior);
    }

    this.updateFace(dt, t, ctx);
    this.updateHeadLook(dt, ctx);
    this.updateSecondary(dt, t);

    // Направление взгляда (yaw персонажа в миру, сглажено)
    if (this.smoothYaw !== false) {
      let diff = this.targetYaw - this.yaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.yaw += diff * (1 - Math.exp(-8 * dt));
      this.group.rotation.y = this.yaw;
    }
  }

  applyBehaviorPose(t, p, dt) {
    const def = this.def;
    Object.assign(p, {
      tx: 0, ty: 0, tz: 0, hipDrop: 0, bounceY: 0,
      hx: 0, hy: Math.sin(t * 0.9) * 0.12, hz: Math.sin(t * 1.3) * 0.05,
      alx: Math.sin(t * 1.7) * 0.08, alz: 0.16, elx: -0.22,
      arx: Math.sin(t * 1.5 + 1) * 0.08, arz: -0.16, erx: -0.22,
      llx: 0, llz: 0.03, klx: 0,
      lrx: 0, lrz: -0.03, krx: 0
    });
    const beh = this.behavior;
    if (this.state === 'sleep') {
      Object.assign(p, {
        tx: -0.1, hx: 0.35, hz: Math.sin(t * 0.8) * 0.06, tz: 0.08,
        alx: -0.35, alz: 0.35, elx: -1.2,
        arx: -0.35, arz: -0.35, erx: -1.2,
        llx: -0.4, lrx: -0.4, klx: 0.55, krx: 0.55
      });
      this.visual.position.y = 0;
      p.bounceY = Math.sin(t * 2.2) * 0.012;
      this.baseEmotion = 'NORMAL';
      return;
    }

    switch (beh) {
      case 'drill': {
        const shake = this.drillingActive ? 1 : 0;
        const buzz = Math.sin(t * 68) * 0.03 * shake;
        const sway = Math.sin(t * 4.5) * 0.07;
        Object.assign(p, {
          tx: 0.14 + Math.sin(t * 5) * 0.03 * shake, ty: Math.sin(t * 3.2) * 0.1, tz: sway * 0.4,
          bounceY: Math.abs(Math.sin(t * 6)) * 0.025,
          hx: 0.12 + Math.sin(t * 3.5) * 0.06, hy: Math.sin(t * 1.7) * 0.08, hz: -sway,
          alx: -1.32 + buzz, alz: 0.46, elx: -0.42 + Math.sin(t * 6) * 0.05,
          arx: -1.35 + buzz, arz: -0.42, erx: -0.4 - Math.sin(t * 6) * 0.05,
          llx: -0.06, klx: 0.1, lrx: 0.06, krx: 0.08
        });
        break;
      }
      case 'stomp':
      case 'squat': {
        // Цикл: приседание с гантелями -> подъём рук вверх -> мощный топот с кольцами
        const period = 2.4;
        const ph = (t % period) / period;
        const squat = ph < 0.32 ? Math.sin((ph / 0.32) * Math.PI) : ph < 0.62 ? 0.15 : 0;
        const lift = ph > 0.28 && ph < 0.62 ? Math.sin(((ph - 0.28) / 0.34) * Math.PI) : 0;
        const stompL = ph > 0.66 && ph < 0.8 ? Math.sin(((ph - 0.66) / 0.14) * Math.PI) : 0;
        this._stompPulse = ph > 0.79 && ph < 0.82 && !this._stompDone;
        if (this._stompPulse) this._stompDone = true;
        if (ph < 0.7) this._stompDone = false;
        Object.assign(p, {
          tx: 0.24 * squat, hipDrop: 0.24 * squat,
          hx: -0.18 * lift + 0.1 * squat, hy: Math.sin(t * 1.4) * 0.08, hz: 0,
          alx: -0.5 - lift * 2.3, alz: 0.28, elx: -0.8 + lift * 0.55,
          arx: -0.5 - lift * 2.3, arz: -0.28, erx: -0.8 + lift * 0.55,
          llx: -0.85 * squat + stompL * -0.6, klx: 1.3 * squat,
          lrx: -0.85 * squat, krx: 1.3 * squat
        });
        break;
      }
      case 'dance': {
        const beat = t * (7.2);
        const s1 = Math.sin(beat), s2 = Math.sin(beat * 2);
        Object.assign(p, {
          tz: s1 * 0.16, ty: Math.sin(beat * 0.5) * 0.4, tx: 0.06 + s2 * 0.07,
          hipDrop: Math.abs(s1) * -0.05, bounceY: Math.abs(Math.sin(beat)) * 0.12,
          hx: s2 * 0.12, hy: -Math.sin(beat * 0.5) * 0.35, hz: -s1 * 0.2,
          alx: -1.6 + s1 * 0.9, alz: 0.55 + s2 * 0.35, elx: -1.1 + s1 * 0.4,
          arx: -1.6 - s1 * 0.9, arz: -0.55 + s2 * 0.35, erx: -1.1 - s1 * 0.4,
          llx: s1 * 0.35, klx: Math.max(0, s1) * 0.5, lrx: -s1 * 0.35, krx: Math.max(0, -s1) * 0.5
        });
        if (this.emotionTimer <= 0) this.baseEmotion = 'HAPPY';
        break;
      }
      case 'patrol':
      case 'walk': {
        const stride = t * 8.5;
        Object.assign(p, {
          tx: 0.08, tz: Math.sin(stride) * 0.05,
          hx: 0.05, hy: Math.sin(t * 2) * 0.2,
          alx: Math.sin(stride) * 0.55, arx: -Math.sin(stride) * 0.55,
          elx: -0.35, erx: -0.35,
          llx: -Math.sin(stride) * 0.55, klx: Math.max(0, Math.sin(stride)) * 0.6,
          lrx: Math.sin(stride) * 0.55, krx: Math.max(0, -Math.sin(stride)) * 0.6
        });
        break;
      }
      case 'sing': {
        const beat = t * 4.4;
        this.singing = !this._singerMuted;
        Object.assign(p, {
          tz: Math.sin(t * 2.4) * 0.1, tx: -0.05,
          hx: -0.18 - Math.sin(t * 3.1) * 0.12, hy: Math.sin(t * 1.7) * 0.28,
          bounceY: Math.abs(Math.sin(beat)) * 0.04,
          // Правой рукой держит микрофон у рта!
          arx: -2.05 + Math.sin(beat) * 0.12, arz: 0.32, erx: -0.95,
          alx: -0.9 - Math.sin(t * 3.2) * 0.7, alz: 0.65, elx: -0.7,
          llx: -0.12, lrx: 0.08, llz: 0.12, lrz: -0.08
        });
        this.mouthTalk = Math.abs(Math.sin(t * 11)) * 0.9;
        break;
      }
      case 'inspect_wall': {
        const cyc = t % 4;
        Object.assign(p, {
          hy: Math.sin(t * 1.5) * 0.3, hx: 0.1,
          // Скрестив руки или чесая затылок/стуча по стене
          arx: cyc < 2 ? -1.25 + Math.sin(t * 12) * 0.12 : -0.45, arz: -0.25, erx: -1.2,
          alx: cyc < 2 ? -0.55 : -1.1, alz: 0.2, elx: -1.6,
          tz: Math.sin(t * 1.8) * 0.08
        });
        break;
      }
      case 'drum': {
        const beat = t * 15;
        const hitL = Math.sin(beat) * 0.5 + 0.5;
        const hitR = Math.cos(beat * 0.5) * 0.5 + 0.5;
        Object.assign(p, {
          tx: 0.22, hipDrop: 0.34,
          hx: Math.sin(t * 15) * 0.1, hy: Math.sin(t * 1.2) * 0.15,
          alx: -0.85 - hitL * 0.9, alz: 0.32, elx: -0.8 + hitL * 0.4,
          arx: -0.85 - hitR * 0.9, arz: -0.32, erx: -0.8 + hitR * 0.4,
          llx: -0.85, klx: 1.25, lrx: -0.85, krx: 1.25,
          llz: 0.22, lrz: -0.22
        });
        this.mouthTalk = 0.25 + Math.abs(Math.sin(t * 6)) * 0.35;
        break;
      }
      case 'idle_annoyed': {
        const tap = Math.max(0, Math.sin(t * 7)) * 0.18;
        Object.assign(p, {
          tx: -0.05, ty: Math.sin(t * 0.7) * 0.15,
          hx: 0.12, hy: Math.sin(t * 1.1) * 0.35,
          // Скрещённые на груди руки
          alx: -1.05, alz: -0.25, elx: -1.4,
          arx: -1.05, arz: 0.25, erx: -1.4,
          lrx: tap, krx: 0.08
        });
        if (this.emotionTimer <= 0) this.baseEmotion = 'SUSPICIOUS';
        break;
      }
      case 'jump_loop': {
        const ph = (t * 2.2) % 1;
        const air = Math.sin(ph * Math.PI);
        Object.assign(p, {
          bounceY: air * 0.85, tx: 0.06, hx: -0.15 * air,
          alx: -0.4 - air * 2.4, arx: -0.4 - air * 2.4, alz: 0.4, arz: -0.4, elx: -0.3, erx: -0.3,
          llx: -0.3 * air, klx: 0.7 * air, lrx: -0.3 * air, krx: 0.7 * air
        });
        break;
      }
      case 'smug': {
        const s = Math.sin(t * 1.6);
        Object.assign(p, {
          tx: -0.08, ty: s * 0.12, tz: 0.05,
          hx: -0.15, hy: Math.sin(t * 0.9) * 0.25, hz: -0.06,
          // Руки за спиной или чоканье бокалом
          alx: 0.45, alz: 0.3, elx: -0.7,
          arx: Math.sin(t * 0.8) > 0.6 ? -1.9 : -0.25, arz: -0.2, erx: Math.sin(t * 0.8) > 0.6 ? -1.5 : -0.4,
          llx: -0.08, lrx: 0.08
        });
        if (this.emotionTimer <= 0) this.baseEmotion = 'SMUG';
        break;
      }
      default:
        // Спокойное дыхание
        p.bounceY = Math.sin(t * 2.2) * 0.008;
        break;
    }
  }

  applyStatePose(t, dt, p, ctx) {
    if (this.state === 'look_hands') {
      Object.assign(p, {
        tx: 0.1, hx: 0.52, hy: 0.1, hz: 0,
        alx: -1.35, alz: 0.18, elx: -1.25,
        arx: -1.35, arz: -0.18, erx: -1.25,
        llx: 0, lrx: 0, klx: 0, krx: 0
      });
      this.lookPoint = null;
      return;
    }
    if (this.state === 'panic_run' || this.state === 'chase') {
      const r = t * 16;
      Object.assign(p, {
        tx: 0.34, hy: Math.sin(t * 8) * 0.35, hz: Math.sin(r * 0.5) * 0.15,
        bounceY: Math.abs(Math.sin(r)) * 0.16,
        alx: -2.4 + Math.sin(r) * 0.45, alz: 0.35, elx: -0.45,
        arx: -2.4 - Math.sin(r) * 0.45, arz: -0.35, erx: -0.45,
        llx: -Math.sin(r) * 1.0, klx: 1.2, lrx: Math.sin(r) * 1.0, krx: 1.2
      });
      this.starsActive = this.starsActive || this.state === 'chase';
      b_stars(this.bones, this.starsActive || this.state === 'panic_run');
      return;
    }
    if (this.state === 'shocked_idle') {
      Object.assign(p, {
        tx: -0.1, hy: Math.sin(t * 2.5) * 0.2, hz: Math.sin(t * 5) * 0.06,
        alx: -1.8 + Math.sin(t * 9) * 0.2, alz: 0.45, elx: -0.4,
        arx: -1.8 - Math.sin(t * 9) * 0.2, arz: -0.45, erx: -0.4
      });
    }
    if (this.state === 'sleeping_again') {
      this.setSleepMask(true);
      Object.assign(p, {
        hx: 0.38, hz: 0.05, alx: -0.4, alz: 0.3, elx: -1.1, arx: -0.4, arz: -0.3, erx: -1.1
      });
    }
  }

  updateFace(dt, t, ctx) {
    const b = this.bones;
    // Плавный переход параметров мимики
    const target = EMOTION_PRESETS[this.emotion] || EMOTION_PRESETS.NORMAL;
    for (const k of ['mSX', 'mSY', 'eyeY', 'eyeX', 'bLY', 'bRY', 'bLR', 'bRR', 'tilt']) {
      this.curEmo[k] = damp(this.curEmo[k], target[k], 12, dt);
    }
    b.mouth.scale.set(this.curEmo.mSX, this.curEmo.mSY, 1);
    b.teeth.visible = target.teeth && this.curEmo.mSY > 0.3;
    b.mouth.position.y = 0.095 - this.curEmo.mSY * 0.006;
    b.browL.position.y = 0.485 + this.curEmo.bLY;
    b.browR.position.y = 0.485 + this.curEmo.bRY;
    b.browL.rotation.z = this.curEmo.bLR;
    b.browR.rotation.z = this.curEmo.bRR;

    // Моргание (кроме состояния сна — там глаза закрыты постоянно)
    let sleepClosed = this.state === 'sleep' || this.state === 'sleeping_again';
    if (this.blinkProgress >= 0) {
      this.blinkProgress += dt * 11;
      if (this.blinkProgress >= 1) this.blinkProgress = -1;
    } else {
      this.blinkTimer -= dt * (this.emotion === 'SURPRISED' || this.emotion === 'PANIC' ? 0.4 : 1);
      if (this.blinkTimer <= 0) {
        this.blinkTimer = 2.2 + Math.random() * 2.8;
        this.blinkProgress = 0;
      }
    }
    const blinkNow = this.blinkProgress >= 0 ? Math.sin(this.blinkProgress * Math.PI) : 0;
    let openFactor = sleepClosed ? 0.04 : Math.max(0.08, 1 - blinkNow);
    const finalY = Math.min(this.curEmo.eyeY, 1.35) * openFactor;
    b.eyeL.scale.set(this.curEmo.eyeX, Math.max(0.06, finalY), 1);
    b.eyeR.scale.set(this.curEmo.eyeX, Math.max(0.06, finalY), 1);
    b.lashL.visible = openFactor < 0.45 || this.curEmo.eyeY < 0.5;
    b.lashR.visible = b.lashL.visible;

    if (this.mouthTalk > 0 && this.behavior !== 'sing') {
      b.mouth.scale.y = Math.max(b.mouth.scale.y, this.mouthTalk * 0.7);
      this.mouthTalk = Math.max(0, this.mouthTalk - dt * 2.5);
    }
  }

  updateHeadLook(dt, ctx) {
    const b = this.bones;
    // Реалистичное/мультяшное движение глазных яблок в сторону цели (небольшой сдвиг глазного яблока внутри глазницы не делаем — глаза объёмные, сдвигаем чуть-чуть и крутим голову взглядом)
    let hyTargetAdd = 0, hxTargetAdd = 0;
    if (this.lookPoint && (this.state === 'normal' || this.state === 'look_hands' || this.emotionTimer > 0)) {
      b.head.parent.updateWorldMatrix(true, false);
      const headWorld = b.head.getWorldPosition(new THREE.Vector3());
      const local = this.group.worldToLocal(this.lookPoint.clone());
      const dx = local.x, dz = local.z, dy = this.lookPoint.y - headWorld.y;
      const angleTo = Math.atan2(dx, dz) - this.group.rotation.y;
      let wrapped = angleTo;
      while (wrapped > Math.PI) wrapped -= Math.PI * 2;
      while (wrapped < -Math.PI) wrapped += Math.PI * 2;
      hyTargetAdd = THREE.MathUtils.clamp(wrapped, -1.1, 1.1) * 0.75;
      hxTargetAdd = THREE.MathUtils.clamp(-dy * 0.2, -0.45, 0.35);
      b.eyeL.position.x = -0.142 + THREE.MathUtils.clamp(Math.sin(wrapped) * 0.022, -0.022, 0.022);
      b.eyeR.position.x = 0.142 + THREE.MathUtils.clamp(Math.sin(wrapped) * 0.022, -0.022, 0.022);
    } else {
      b.eyeL.position.x = -0.142;
      b.eyeR.position.x = 0.142;
    }
    if (this.emotion === 'SURPRISED' || this.emotion === 'PANIC' || this.state === 'look_hands') {
      // Блики и ширина зрачка уже есть
    }
    b.head.rotation.y += hyTargetAdd * (this.lookPoint ? 1 : 0);
    b.head.rotation.x += hxTargetAdd * (this.lookPoint ? 1 : 0);
  }

  updateSecondary(dt, t) {
    // Вторичная анимация: мягкие потряхивания частей в покое, звёзды вращаются
    if (this.starsActive) {
      this.bones.stars.visible = true;
      this.bones.stars.rotation.y = t * 4.5;
      this.bones.stars.position.y = Math.sin(t * 5) * 0.04;
    } else if (this.bones.stars) {
      this.bones.stars.visible = false;
    }
  }
}

function b_stars(bones, v) {
  bones.stars.visible = v;
}

function instantLerp(cur, target, lambda, dt, immediate) {
  if (immediate) return target;
  return cur + (target - cur) * (1 - Math.exp(-lambda * Math.min(dt, 0.1)));
}
