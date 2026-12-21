import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const _m = new THREE.Matrix4();
const _c = new THREE.Color();

function normalizeGeometry(source, matrix, colorHex = 0xffffff) {
  let g = source.index ? source.toNonIndexed() : source.clone();
  for (const name of Object.keys(g.attributes)) {
    if (!['position', 'normal', 'uv', 'color'].includes(name)) g.deleteAttribute(name);
  }
  if (!g.attributes.normal) g.computeVertexNormals();
  if (!g.attributes.uv) {
    const count = g.attributes.position.count;
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
  }
  g.morphAttributes = {};
  g.applyMatrix4(matrix);
  // Если у геометрии УЖЕ есть покомпонентные цвета (модель уже проходила оптимизацию) — сохраняем их!
  // Иначе заливаем цветом исходного материала.
  if (!g.attributes.color || g.attributes.color.itemSize !== 3) {
    const count = g.attributes.position.count;
    const colors = new Float32Array(count * 3);
    _c.set(colorHex);
    for (let i = 0; i < count; i++) {
      colors[i * 3] = _c.r;
      colors[i * 3 + 1] = _c.g;
      colors[i * 3 + 2] = _c.b;
    }
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  }
  g.clearGroups();
  return g;
}

/**
 * Собирает статические детали поддерева по материалам, сохраняя отдельные подгруппы с флагами
 * dynamic / mergeGroup / keepSeparate и невидимые плоскости размещения.
 */
export function optimizeTree(root, materialFactory, options = {}) {
  const ownedMeshes = [];
  const force = options.force === true;

  function visit(node) {
    const subs = [];
    const items = [];
    const walk = (obj) => {
      if (obj !== root && obj !== node && (obj.userData.keepSeparate || obj.userData.dynamic || obj.userData.mergeGroup || (!obj.visible && !obj.isMesh) || obj.isLight)) {
        subs.push(obj);
        return;
      }
      if (obj.isInstancedMesh) {
        obj.userData.dynamic = true;
        return;
      }
      if (obj.isMesh) {
        if (obj.userData.isPlacementSurface || obj.userData.isContactShadow || obj.userData.neverMerge || (obj.userData.keepSeparate && !force)) {
          if (obj.userData.keepSeparate && force) items.push(obj);
          return;
        }
        items.push(obj);
      }
      for (const child of [...obj.children]) walk(child);
    };
    for (const child of [...node.children]) walk(child);

    // Группы с собственным контекстом оптимизируем отдельно и в исходном месте иерархии.
    for (const sub of subs) optimizeTree(sub, materialFactory, { force: sub.userData.mergeGroup === true });

    if (items.length < 2) return;

    root.updateWorldMatrix(true, false);
    const invRoot = new THREE.Matrix4().copy(root.matrixWorld).invert();
    const buckets = new Map();

    for (const mesh of items) {
      if (!mesh.parent || !mesh.geometry) continue;
      // Не объединяем видимое с невидимыми вариантами мимики.
      const material = mesh.material;
      if (Array.isArray(material)) continue;
      mesh.updateWorldMatrix(true, false);
      const matrix = new THREE.Matrix4().multiplyMatrices(invRoot, mesh.matrixWorld);
      const matColor = material.color ? material.color.getHex() : 0xffffff;
      const colorOverride = mesh.userData.vertexColor;
      let key, outMaterial, vertexColors = true;
      if (material.userData.preserveMaterial) {
        key = `own_${material.uuid}_${mesh.userData.charCategory || 'x'}`;
        outMaterial = material;
      } else if (material.map || material.userData.batchKind === 'none') {
        key = `map_${material.uuid}`;
        outMaterial = material;
        vertexColors = false;
      } else if (mesh.userData.batchMaterial) {
        key = `given_${mesh.userData.batchMaterial.uuid}`;
        outMaterial = mesh.userData.batchMaterial;
      } else {
        const kind = mesh.userData.batchKind || material.userData.batchKind ||
          (material.transparent ? 'glass' : material.emissive && material.emissiveIntensity > 0.8 ? 'emissive' : material.metalness > 0.5 ? 'metal' : material.roughness > 0.9 ? 'fabric' : material.roughness < 0.4 ? 'plastic' : 'matte');
        key = `batch_${kind}`;
        outMaterial = materialFactory ? materialFactory.vertexBatch(kind) : material;
      }

      if (!buckets.has(key)) buckets.set(key, { material: outMaterial, vertexColors: vertexColors || !!outMaterial?.vertexColors, geometries: [] });
      const hex = colorOverride !== undefined ? colorOverride : (outMaterial.vertexColors ? matColor : 0xffffff);
      const g = normalizeGeometry(mesh.geometry, matrix, hex);
      buckets.get(key).geometries.push(g);
      mesh.parent.remove(mesh);
      if (mesh.geometry?.userData?.ownedByMesh) mesh.geometry.dispose();
    }

    for (const bucket of buckets.values()) {
      if (!bucket.geometries.length) continue;
      let merged;
      try {
        merged = mergeGeometries(bucket.geometries, false);
      } catch (e) {
        console.warn('Geometry merge skipped', e);
      }
      for (const g of bucket.geometries) g.dispose();
      if (!merged) continue;
      merged.computeBoundingSphere();
      merged.computeBoundingBox();
      const m = new THREE.Mesh(merged, bucket.material);
      m.castShadow = options.castShadow !== false && !bucket.material.transparent;
      m.receiveShadow = options.receiveShadow !== false;
      m.userData.ownedMergedGeometry = true;
      root.add(m);
      ownedMeshes.push(m);
    }
  }

  visit(root);
  return ownedMeshes;
}

export function disposeOwnedGeometries(object3D) {
  const disposed = new Set();
  object3D.traverse((o) => {
    if (o.isMesh && o.userData.ownedMergedGeometry && o.geometry && !disposed.has(o.geometry)) {
      disposed.add(o.geometry);
      o.geometry.dispose();
    }
  });
}
