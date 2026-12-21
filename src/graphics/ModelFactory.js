import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

// Кэш базовых геометрий: до оптимизации меши ссылаются на общие геометрии и не создают мусор.
export class ModelFactory {
  constructor(materials, textures) {
    this.materials = materials;
    this.textures = textures;
    this.geoCache = new Map();
    this.placementMaterial = new THREE.MeshBasicMaterial({ visible: false, side: THREE.DoubleSide });
  }

  geo(key, create) {
    if (!this.geoCache.has(key)) {
      const g = create();
      g.userData.sharedGeo = true;
      this.geoCache.set(key, g);
    }
    return this.geoCache.get(key);
  }

  rbox(w = 1, h = 1, d = 1, radius = 0.08, segments = 1) {
    const r = Math.max(0.008, Math.min(radius, Math.min(w, h, d) * 0.48));
    return this.geo(`rb_${w.toFixed(3)}_${h.toFixed(3)}_${d.toFixed(3)}_${r.toFixed(3)}_${segments}`, () => new RoundedBoxGeometry(w, h, d, segments, r));
  }

  sphere(r = 0.5, w = 14, h = 10) {
    return this.geo(`sp_${r}_${w}_${h}`, () => new THREE.SphereGeometry(r, w, h));
  }

  capsule(radius = 0.15, length = 0.3, capSeg = 3, radSeg = 10) {
    return this.geo(`cap_${radius}_${length}_${capSeg}_${radSeg}`, () => new THREE.CapsuleGeometry(radius, length, capSeg, radSeg));
  }

  cyl(rt = 0.2, rb = 0.2, h = 0.4, seg = 14, open = false) {
    return this.geo(`cy_${rt}_${rb}_${h}_${seg}_${open}`, () => new THREE.CylinderGeometry(rt, rb, h, seg, 1, open));
  }

  cone(r = 0.2, h = 0.4, seg = 12) {
    return this.geo(`co_${r}_${h}_${seg}`, () => new THREE.ConeGeometry(r, h, seg));
  }

  torus(r = 0.3, tube = 0.04, radial = 6, tubular = 18, arc = Math.PI * 2) {
    return this.geo(`to_${r}_${tube}_${radial}_${tubular}_${arc.toFixed(3)}`, () => new THREE.TorusGeometry(r, tube, radial, tubular, arc));
  }

  circle(r = 0.2, seg = 20) {
    return this.geo(`ci_${r}_${seg}`, () => new THREE.CircleGeometry(r, seg));
  }

  plane(w = 1, h = 1) {
    return this.geo(`pl_${w}_${h}`, () => new THREE.PlaneGeometry(w, h));
  }

  tube(points, radius = 0.04, tubularSegments = 28, radialSegments = 8, closed = false) {
    const curve = new THREE.CatmullRomCurve3(points.map((p) => p.isVector3 ? p : new THREE.Vector3(...p)), closed);
    const g = new THREE.TubeGeometry(curve, tubularSegments, radius, Math.min(6, radialSegments), closed);
    g.userData.ownedByMesh = true;
    return g;
  }

  mesh(geometry, material, pos = [0, 0, 0], scale = [1, 1, 1], rot = [0, 0, 0]) {
    const m = new THREE.Mesh(geometry, material);
    m.position.set(pos[0] || 0, pos[1] || 0, pos[2] || 0);
    if (Array.isArray(scale)) m.scale.set(scale[0], scale[1], scale[2]);
    else m.scale.setScalar(scale);
    m.rotation.set(rot[0] || 0, rot[1] || 0, rot[2] || 0);
    m.castShadow = !material.transparent;
    m.receiveShadow = true;
    return m;
  }

  addRBox(parent, w, h, d, colorOrMat, pos = [0, 0, 0], rot = [0, 0, 0], radius = 0.08, kind = 'matte') {
    const mat = typeof colorOrMat === 'number' ? this.materials.color(colorOrMat, kind) : colorOrMat;
    const m = this.mesh(this.rbox(w, h, d, radius), mat, pos, [1, 1, 1], rot);
    parent.add(m);
    return m;
  }

  addSphere(parent, r, colorOrMat, pos = [0, 0, 0], scale = [1, 1, 1], kind = 'matte') {
    const mat = typeof colorOrMat === 'number' ? this.materials.color(colorOrMat, kind) : colorOrMat;
    const m = this.mesh(this.sphere(r), mat, pos, scale);
    parent.add(m);
    return m;
  }

  addCapsule(parent, r, len, colorOrMat, pos = [0, 0, 0], rot = [0, 0, 0], scale = [1, 1, 1], kind = 'matte') {
    const mat = typeof colorOrMat === 'number' ? this.materials.color(colorOrMat, kind) : colorOrMat;
    const m = this.mesh(this.capsule(r, len), mat, pos, scale, rot);
    parent.add(m);
    return m;
  }

  addCyl(parent, rt, rb, h, colorOrMat, pos = [0, 0, 0], rot = [0, 0, 0], kind = 'matte', seg = 18, open = false) {
    const mat = typeof colorOrMat === 'number' ? this.materials.color(colorOrMat, kind) : colorOrMat;
    const m = this.mesh(this.cyl(rt, rb, h, seg, open), mat, pos, [1, 1, 1], rot);
    parent.add(m);
    return m;
  }

  addTorus(parent, R, tube, colorOrMat, pos = [0, 0, 0], rot = [0, 0, 0], kind = 'metal', arc = Math.PI * 2) {
    const mat = typeof colorOrMat === 'number' ? this.materials.color(colorOrMat, kind) : colorOrMat;
    const m = this.mesh(this.torus(R, tube, 6, 18, arc), mat, pos, [1, 1, 1], rot);
    parent.add(m);
    return m;
  }

  addCone(parent, r, h, colorOrMat, pos = [0, 0, 0], rot = [0, 0, 0], kind = 'matte', seg = 12) {
    const mat = typeof colorOrMat === 'number' ? this.materials.color(colorOrMat, kind) : colorOrMat;
    const m = this.mesh(this.cone(r, h, seg), mat, pos, [1, 1, 1], rot);
    parent.add(m);
    return m;
  }

  addTube(parent, points, radius, colorOrMat, closed = false, kind = 'matte', tubular = 28) {
    const mat = typeof colorOrMat === 'number' ? this.materials.color(colorOrMat, kind) : colorOrMat;
    const m = this.mesh(this.tube(points, radius, tubular, 8, closed), mat, [0, 0, 0]);
    parent.add(m);
    return m;
  }

  contactShadow(width = 1.5, depth = 1.2, opacityScale = 1) {
    const mat = this.materials.contactShadow().clone();
    mat.opacity *= opacityScale;
    mat.userData.ownedMaterial = true;
    const m = this.mesh(this.plane(1, 1), mat, [0, 0.012, 0], [width, depth, 1], [-Math.PI / 2, 0, 0]);
    m.userData.isContactShadow = true;
    m.castShadow = false;
    m.receiveShadow = false;
    m.renderOrder = 1;
    return m;
  }

  surfacePlane(width, depth, surfaceType, pos = [0, 0, 0], normal = [0, 1, 0], extra = {}) {
    const geo = surfaceType === 'WALL' || surfaceType === 'CEILING' ? this.plane(width, depth) : this.plane(width, depth);
    const m = new THREE.Mesh(geo, this.placementMaterial);
    m.position.set(pos[0], pos[1], pos[2]);
    if (surfaceType === 'WALL') {
      m.rotation.y = extra.rotationY || 0;
    } else if (surfaceType === 'CEILING') {
      m.rotation.x = Math.PI / 2;
    } else {
      m.rotation.x = -Math.PI / 2;
    }
    m.userData.isPlacementSurface = true;
    m.userData.surfaceType = surfaceType;
    m.userData.surfaceNormal = normal.slice();
    m.userData.surfaceWidth = width;
    m.userData.surfaceDepth = surfaceType === 'WALL' ? depth : depth;
    Object.assign(m.userData, extra);
    return m;
  }

  starGeometry(outerR = 0.32, innerR = 0.15, depth = 0.09) {
    return this.geo(`star_${outerR}_${innerR}_${depth}`, () => {
      const s = new THREE.Shape();
      for (let i = 0; i < 10; i++) {
        const a = Math.PI / 2 + i * Math.PI / 5;
        const r = i % 2 === 0 ? outerR : innerR;
        const x = Math.cos(a) * r, y = Math.sin(a) * r;
        if (i === 0) s.moveTo(x, y); else s.lineTo(x, y);
      }
      s.closePath();
      const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelThickness: depth * 0.25, bevelSize: outerR * 0.05, bevelSegments: 2, curveSegments: 4 });
      g.center();
      return g;
    });
  }

  star(parent, outerR, color, pos = [0, 0, 0], scale = 1) {
    return this.mesh(this.starGeometry(outerR, outerR * 0.47, outerR * 0.32), this.materials.color(color, 'plastic'), pos, scale);
  }

  lathe(profilePoints, color, scale = [1, 1, 1], segments = 24) {
    const key = `lathe_${JSON.stringify(profilePoints)}`;
    const g = this.geo(key, () => new THREE.LatheGeometry(profilePoints.map(([x, y]) => new THREE.Vector2(x, y)), segments));
    return this.mesh(g, this.materials.color(color, 'matte'), [0, 0, 0], scale);
  }

  dispose() {
    for (const g of this.geoCache.values()) g.dispose();
    this.geoCache.clear();
    this.placementMaterial.dispose();
  }
}
