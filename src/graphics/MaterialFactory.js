import * as THREE from 'three';

export class MaterialFactory {
  constructor(textures) {
    this.textures = textures;
    this.cache = new Map();
  }

  standard(key, params = {}, batchKind = null) {
    if (this.cache.has(key)) return this.cache.get(key);
    const mat = new THREE.MeshStandardMaterial(params);
    mat.userData.batchKind = batchKind || (params.transparent ? 'glass' : params.metalness > 0.5 ? 'metal' : params.roughness > 0.9 ? 'fabric' : params.roughness < 0.38 ? 'plastic' : 'matte');
    this.cache.set(key, mat);
    return mat;
  }

  color(hex, kind = 'matte') {
    const props = {
      matte: { roughness: 0.76, metalness: 0.0 },
      fabric: { roughness: 0.95, metalness: 0.0 },
      plastic: { roughness: 0.31, metalness: 0.04 },
      metal: { roughness: 0.3, metalness: 0.72 },
      gloss: { roughness: 0.2, metalness: 0.12 }
    }[kind] || { roughness: 0.76, metalness: 0 };
    const mat = this.standard(`col_${hex}_${kind}`, { color: hex, ...props }, kind === 'fabric' ? 'fabric' : kind === 'gloss' ? 'plastic' : kind);
    if (kind === 'fabric') {
      mat.bumpMap = this.textures.fabricBump();
      mat.bumpScale = 0.012;
    }
    return mat;
  }

  batch(kind = 'matte') {
    return this.color(0xffffff, kind);
  }

  vertexBatch(kind = 'matte') {
    const key = `vbatch_${kind}`;
    if (this.cache.has(key)) return this.cache.get(key);
    let mat;
    if (kind === 'metal') {
      mat = new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.29, metalness: 0.72 });
    } else if (kind === 'fabric') {
      mat = new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.94, metalness: 0, bumpMap: this.textures.fabricBump(), bumpScale: 0.008 });
    } else if (kind === 'plastic') {
      mat = new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.32, metalness: 0.05 });
    } else if (kind === 'glass') {
      mat = new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.12, metalness: 0.08, transparent: true, opacity: 0.52, depthWrite: false });
    } else if (kind === 'emissive') {
      mat = new THREE.MeshBasicMaterial({ color: 0xffffff, vertexColors: true });
    } else {
      mat = new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.76, metalness: 0.01 });
    }
    mat.userData.batchKind = kind;
    this.cache.set(key, mat);
    return mat;
  }

  wallpaper(style) {
    return this.standard(`wallpaper_${style}`, {
      color: 0xffffff, map: this.textures.wallpaper(style), roughness: 0.93, metalness: 0
    }, 'none');
  }

  floorWood() {
    return this.standard('floorWoodTex', {
      color: 0xffffff, map: this.textures.woodPlanks(), roughness: 0.68, metalness: 0.02
    }, 'none');
  }

  woodTex() {
    return this.standard('woodFineTex', {
      color: 0xffffff, map: this.textures.woodFine(), roughness: 0.7, metalness: 0
    }, 'none');
  }

  carpet(key, base, border, accent) {
    return this.standard(`carpetMat_${key}`, {
      color: 0xffffff, map: this.textures.carpet(key, base, border, accent), roughness: 0.96, metalness: 0
    }, 'none');
  }

  tile() {
    return this.standard('tileFloorMat', { color: 0xffffff, map: this.textures.tileFloor(), roughness: 0.2, metalness: 0.06 }, 'none');
  }

  screen(screenObj, mode = 'cartoon') {
    const mat = new THREE.MeshStandardMaterial({
      color: 0xffffff, map: screenObj.texture, emissive: 0xffffff, emissiveMap: screenObj.texture,
      emissiveIntensity: 0.42, roughness: 0.3, metalness: 0.02
    });
    mat.userData.screenMode = mode;
    return mat;
  }

  contactShadow() {
    const key = 'contactShadowMat';
    if (this.cache.has(key)) return this.cache.get(key);
    const mat = new THREE.MeshBasicMaterial({
      color: 0xffffff, map: this.textures.softCircle(), transparent: true, opacity: 0.56, depthWrite: false,
      polygonOffset: true, polygonOffsetFactor: -2
    });
    this.cache.set(key, mat);
    return mat;
  }

  glass(color = 0xb8ecff, opacity = 0.42) {
    const key = `glass_${color}_${opacity}`;
    return this.standard(key, { color, roughness: 0.12, metalness: 0.1, transparent: true, opacity, depthWrite: false }, 'glass');
  }

  emissive(color = 0xffd166, intensity = 1.2) {
    const key = `emissive_${color}_${intensity}`;
    return this.standard(key, { color, emissive: color, emissiveIntensity: intensity, roughness: 0.35, metalness: 0 }, 'emissive');
  }

  transparentColor(color, opacity = 0.35) {
    const key = `tc_${color}_${opacity}`;
    return this.standard(key, { color, transparent: true, opacity, depthWrite: false, roughness: 0.5 }, 'glass');
  }

  createCharacterMaterials(def) {
    const skin = new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.7, metalness: 0.01 });
    const shirt = new THREE.MeshStandardMaterial({
      color: 0xffffff, vertexColors: true, roughness: 0.92, metalness: 0,
      map: def.shirtPattern === 'hawaiian' ? this.textures.hawaiianPattern() : null,
      bumpMap: this.textures.fabricBump(), bumpScale: 0.007
    });
    // Если рубашка с рисунком, UV работает на основной геометрии живота; однотонные тона задаются вершинным цветом.
    if (def.shirtPattern === 'hawaiian') {
      shirt.color.set(0xffffff);
      shirt.bumpMap = null;
    }
    const pants = new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.88, metalness: 0.01 });
    const shoes = new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.36, metalness: 0.05 });
    const hair = new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.62, metalness: 0.02 });
    const mats = { skin, shirt, pants, shoes, hair };
    for (const m of Object.values(mats)) {
      m.userData.preserveMaterial = true;
      m.userData.baseColor = new THREE.Color(0xffffff);
    }
    return mats;
  }

  disposeOwnedOnly() {
    // Общие материалы живут всю сессию; уровневые уникальные материалы удаляются сами их владельцами.
  }
}
