import * as THREE from 'three';

export function installFakeCanvas() {
  if (globalThis.__fakeCanvasInstalled) return;
  globalThis.__fakeCanvasInstalled = true;
  globalThis.document = {
    createElement(tag) {
      if (tag !== 'canvas') return { style: {}, appendChild() {}, addEventListener() {} };
      const grad = { addColorStop() {} };
      const ctx = new Proxy({
        measureText: () => ({ width: 40 }),
        createLinearGradient: () => grad,
        createRadialGradient: () => grad,
        createPattern: () => ({}),
        getImageData: (x, y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4) })
      }, {
        get(target, prop) {
          if (prop in target) return target[prop];
          if (prop === 'fillStyle' || prop === 'strokeStyle' || prop === 'lineWidth' || prop === 'globalAlpha' || prop === 'font') return target['_' + prop] ?? 1;
          return () => {};
        },
        set(target, prop, val) { target[prop] = val; return true; }
      });
      return { width: 1, height: 1, style: {}, getContext: () => ctx, toDataURL: () => 'data:image/png;base64,' };
    }
  };
  globalThis.window = globalThis.window || globalThis;
}

export function createTestGraphics() {
  installFakeCanvas();
  return Promise.all([
    import('../../src/graphics/TextureGenerator.js'),
    import('../../src/graphics/MaterialFactory.js'),
    import('../../src/graphics/ModelFactory.js')
  ]).then(([T, M, Mf]) => {
    const textures = new T.TextureGenerator();
    const materials = new M.MaterialFactory(textures);
    const modelFactory = new Mf.ModelFactory(materials, textures);
    return { textures, materials, M: modelFactory };
  });
}

export function countDrawMeshes(root) {
  let meshes = 0, tris = 0;
  const visibleInTree = (obj) => {
    let p = obj;
    while (p) { if (!p.visible) return false; p = p.parent; }
    return true;
  };
  root.traverse((o) => {
    if (o.isMesh && visibleInTree(o)) {
      meshes++;
      const g = o.geometry;
      tris += (g.index ? g.index.count : g.attributes.position?.count || 0) / 3;
    }
  });
  return { meshes, tris: Math.round(tris) };
}
