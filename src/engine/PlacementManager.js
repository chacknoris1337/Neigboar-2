import * as THREE from 'three';
import { ZONES } from '../config.js';
import { ITEM_BY_ID } from '../data/items.js';

export class PlacementManager {
  constructor(game) {
    this.game = game; // GameEngine (даёт scene, camera, canvas, house, propsFactory, levelState...)
    this.raycaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2();
    this.dragging = false;
    this.selectedItem = null;
    this.activeItem = null; // инструмент, который сейчас тащим или выбрали для клика
    this.previewGroup = null;
    this.previewBuilt = null;
    this.valid = false;
    this.targetPos = new THREE.Vector3();
    this.targetYaw = 0;
    this.targetSurfaceType = 'FLOOR';
    this.pointerType = 'mouse';
    this.client = { x: 0, y: 0 };
    this.suppressClickUntil = 0;

    // Кольцо-подсказка в точке сброса
    const ringMat = new THREE.MeshBasicMaterial({ color: 0x38e86e, transparent: true, opacity: 0.85, depthTest: false });
    ringMat.userData.preserveMaterial = true;
    ringMat.userData.ownedMaterial = true;
    this.ring = new THREE.Mesh(this.game.M.torus(0.62, 0.035, 6, 32), ringMat);
    this.ring.rotation.x = Math.PI / 2;
    this.ring.renderOrder = 500;
    this.ring.visible = false;
    game.scene.add(this.ring);

    // Стрелка направления (для вентиляторов, катапульт, пушек конфетти и магнитов)
    const arrGeo = new THREE.ConeGeometry(0.22, 0.48, 12);
    arrGeo.userData.ownedByMesh = true;
    this.arrowMat = new THREE.MeshBasicMaterial({ color: 0x38e86e, depthTest: false, transparent: true, opacity: 0.9 });
    this.arrowMat.userData.preserveMaterial = true;
    this.arrowMat.userData.ownedMaterial = true;
    this.arrow = new THREE.Mesh(arrGeo, this.arrowMat);
    this.arrow.rotation.x = Math.PI / 2; // смотрит в локальную +Z
    this.arrowHolder = new THREE.Group();
    this.arrowHolder.add(this.arrow);
    this.arrow.position.set(0, 0, 0.95);
    this.arrowHolder.visible = false;
    game.scene.add(this.arrowHolder);
  }

  getAllowedZones() {
    const lvl = this.game.level;
    if (!lvl) return [];
    if (this.game.isSandbox) return ['room0', 'room1', 'room2', 'room3', 'room4', 'room5', 'yard', 'roof'];
    return Array.from(new Set([...(lvl.zones || []), ...(lvl.allowedExtraZones || [])]));
  }

  // Инструменты, которые игроку сейчас доступны в трее (всё бесплатно из loadout уровня или все 16 в песочнице).
  availableCount(itemId) {
    const e = this.game;
    if (e.isSandbox) return 99;
    if (!e.level) return 0;
    const freeInLevel = e.level.loadout && e.level.loadout[itemId] !== undefined;
    const ownedBonus = e.save.isItemOwned(itemId) ? e.bonusOwnedExtra(itemId) : 0;
    const base = freeInLevel ? e.level.loadout[itemId] : ownedBonus;
    const used = e.loadoutUsed[itemId] || 0;
    return Math.max(0, base - used);
  }

  canUseItemInTray(itemId) {
    if (this.game.isSandbox) return true;
    const l = this.game.level;
    if (!l) return false;
    if (l.loadout && l.loadout[itemId]) return true;
    // Купленные инструменты добавляют +1 к базовому loadout (приятная ценность покупки в магазине!)
    return this.availableCount(itemId) > 0;
  }

  beginSelect(itemId, pointerType = 'mouse') {
    if (!this.game.acceptsPlacement()) return false;
    if (this.availableCount(itemId) <= 0) return false;
    this.pointerType = pointerType;
    this.activeItem = itemId;
    this.selectedItem = itemId;
    this.targetYaw = itemId === 'fan' ? Math.PI / 2 : 0;
    this._makePreview(itemId);
    this.game.onPlacementSelectionChange(itemId);
    return true;
  }

  beginDrag(itemId, ev) {
    if (!this.beginSelect(itemId, ev.pointerType || 'mouse')) return false;
    this.dragging = true;
    this.updateFromPointer(ev.clientX, ev.clientY, ev.pointerType || 'mouse');
    return true;
  }

  _makePreview(itemId) {
    this.clearPreview();
    const built = this.game.propFactory.createItem(itemId);
    // Делаем предпросмотр лёгким полупрозрачным неоновым силуэтом (перекрашиваем меши на простой материал — 1 draw call!)
    const ghostMat = new THREE.MeshBasicMaterial({ color: 0x9fffc2, transparent: true, opacity: 0.56, depthWrite: false });
    ghostMat.userData.ownedMaterial = true;
    this._ghostMat = ghostMat;
    for (const child of [...built.group.children]) {
      if (!child.isMesh) {
        // пройдёмся по мешам внутри групп (после optimizeTree это в основном плоские merged меши)
      }
    }
    built.group.traverse((o) => {
      if (o.isMesh && !o.userData.isPlacementSurface) {
        // Клонирование group делит геометрию; материал заменяем только на мешах-потомках нашего ghost-инстанса (geometria общая остаётся цела!).
      }
    });
    // Чтобы не трогать общие материалы `optimizeTree` (они общие для всех слитых предметов!), клонируем группу напрямую
    // или просто используем настоящую модель инструмента БЕЗ изменения материалов + яркое зелёное кольцо и стрелку!
    ghostMat.dispose();
    this._ghostMat = null;
    this.previewBuilt = built;
    this.previewGroup = built.group;
    this.previewGroup.visible = false;
    this.previewGroup.traverse((o) => { if (o.userData.ownedMaterial && o.material?.dispose) { /* owned clones копируются лишь в UFO — очистим при удалении */ } });
    this.game.scene.add(this.previewGroup);
  }

  clearPreview() {
    if (this.previewGroup) {
      this.game.scene.remove(this.previewGroup);
      // Геометрии моделей предпросмотра: слитые (ownedMergedGeometry) можно освободить; шареные `geoCache` не трогаем!
      this.previewGroup.traverse((o) => {
        if (o.isMesh && o.geometry) {
          if (o.geometry.userData?.ownedMergedGeometry || o.geometry.userData?.ownedByMesh) o.geometry.dispose();
        }
        if (o.isMesh && o.material?.userData?.ownedMaterial && o.material !== this.game.M.placementMaterial) {
          // UFO создаёт собственные клонированные материалы — у них `preserveMaterial` и уникальный uuid, но безопаснее не трогать общие;
          // помеченные ownedMaterial клоны создаются только нашим PropFactory на каждый вызов createItem, поэтому освобождаем.
          try { o.material.dispose(); } catch (_) {}
        }
      });
      this.previewGroup = null;
      this.previewBuilt = null;
    }
    this.ring.visible = false;
    this.arrowHolder.visible = false;
  }

  cancel() {
    this.dragging = false;
    this.activeItem = null;
    this.selectedItem = null;
    this.valid = false;
    this.clearPreview();
    this.game.onPlacementSelectionChange(null);
  }

  // Обновляет положение призрака по клиентским координатам экрана.
  updateFromPointer(clientX, clientY, pointerType = this.pointerType) {
    this.pointerType = pointerType;
    this.client.x = clientX; this.client.y = clientY;
    if (!this.activeItem) return false;
    if (!this.game.acceptsPlacement()) {
      this.valid = false;
      if (this.previewGroup) this.previewGroup.visible = false;
      this.ring.visible = false;
      this.arrowHolder.visible = false;
      return false;
    }

    const activeZone = this.game.activeZone;
    const Z = ZONES[activeZone];
    if (!Z) return false;

    const rect = this.game.canvas.getBoundingClientRect();
    // Портрет или тач: поднимаем точку прицеливания над пальцем, чтобы предмет был виден и не закрывался пальцем и нижней панелью.
    const isPortrait = rect.height > rect.width * 1.05;
    const liftPx = (pointerType === 'touch') ? (isPortrait ? 96 : 62) : 0;
    const sx = clientX - rect.left;
    const sy = clientY - liftPx - rect.top;
    const ndcX = (sx / rect.width) * 2 - 1;
    const ndcY = -(sy / rect.height) * 2 + 1;

    this.pointer.set(ndcX, ndcY);
    this.raycaster.setFromCamera(this.pointer, this.game.camera);

    const spec = ITEM_BY_ID[this.activeItem];
    const surfacesAllowed = spec.surfaces || ['FLOOR'];
    const allowedZoneSet = new Set(this.getAllowedZones());

    const candidates = [];
    const zoneSurf = this.game.house.surfacesByZone[activeZone] || [];
    for (const m of zoneSurf) {
      const st = m.userData.surfaceType;
      if (!surfacesAllowed.includes(st)) continue;
      if (!allowedZoneSet.has(m.userData.zoneKey)) continue;
      // Смарт-розетки участвуют как площадки только когда они активны на уровне:
      if (m.userData.isSmartSocket && !m.userData.smartSocketActive) continue;
      candidates.push(m);
    }

    this.game.roomGroupUpdateMatrix(activeZone);
    const hits = this.raycaster.intersectObjects(candidates, false);
    let point = null, surfaceType = 'FLOOR', worldNormal = new THREE.Vector3(0, 1, 0), hitObj = null;
    if (hits.length) {
      const h = hits[0];
      point = h.point.clone();
      surfaceType = h.object.userData.surfaceType || 'FLOOR';
      hitObj = h.object;
      if (h.face) worldNormal = h.face.normal.clone().transformDirection(h.object.matrixWorld).normalize();
      // У стен нормаль всегда внутрь комнаты (по оси Z или X с направлением к центру зоны):
      if (surfaceType === 'WALL') {
        if (Math.abs(worldNormal.x) < 0.4) worldNormal.set(0, 0, 1);
        else worldNormal.set(worldNormal.x > 0 ? 1 : -1, 0, 0);
        worldNormal.y = 0;
      }
    } else if (surfacesAllowed.includes('FLOOR')) {
      // Fallback на невидимый пол активной зоны — игрок может перетащить утку просто в квартиру!
      const fp = new THREE.Plane(new THREE.Vector3(0, 1, 0), -Z.floorY);
      const out = new THREE.Vector3();
      if (this.raycaster.ray.intersectPlane(fp, out)) point = out;
    }

    if (!point) {
      this.valid = false;
      if (this.previewGroup) this.previewGroup.visible = false;
      this.ring.visible = false;
      this.arrowHolder.visible = false;
      return false;
    }

    // Ограничиваем точку игровыми пределами зоны (не даём улетать в стену или за фасад)
    const inset = surfaceType === 'WALL' ? 0 : 0.42;
    point.x = THREE.MathUtils.clamp(point.x, Z.minX + inset, Z.maxX - inset);
    point.z = THREE.MathUtils.clamp(point.z, Z.minZ + (surfaceType === 'WALL' ? 0 : inset), Z.maxZ - (surfaceType === 'WALL' ? 0 : 0.3));

    // Примагничивание на умную розетку (L8)
    if (surfaceType === 'SPECIAL_SOCKET' && this.game.house.smartSocketPads) {
      for (const pad of this.game.house.smartSocketPads) {
        if (!pad.active || pad.zoneKey !== activeZone) continue;
        if (Math.hypot(point.x - pad.x, point.z - pad.z) < pad.radius * 1.3) {
          point.set(pad.x, Z.floorY + 0.025, pad.z);
          surfaceType = 'FLOOR'; // технику ставим стоя на площадку устойчиво
          break;
        }
      }
    }

    const bottomOffset = this.previewBuilt ? this.previewBuilt.bottomOffset : (spec.half ? spec.half[1] : 0.3);
    const pos = point.clone();
    if (surfaceType === 'WALL') {
      pos.copy(point).addScaledVector(worldNormal, Math.max(0.16, (this.previewBuilt?.collider.hz || 0.15)));
      // Для подковы магнита и скворечника лицом внутрь комнаты:
      this.targetYaw = Math.atan2(worldNormal.x, worldNormal.z);
    } else {
      pos.y = point.y + bottomOffset;
      // Проверка, что предмет не пересекается с массивной мебелью в старте (плавно поднимаем над мебелью или разрешаем — физика растолкает):
      if (pos.y < Z.floorY + bottomOffset) pos.y = Z.floorY + bottomOffset;
    }

    this.targetPos.copy(pos);
    this.targetSurfaceType = surfaceType;
    this.valid = allowedZoneSet.has(activeZone);

    if (this.previewGroup) {
      this.previewGroup.visible = true;
      this.previewGroup.position.copy(pos);
      if (this.activeItem === 'fan') {
        this.previewGroup.rotation.set(0, this.targetYaw, 0);
      } else {
        this.previewGroup.rotation.set(0, this.targetYaw, 0);
      }
      this.previewGroup.scale.setScalar(1 + Math.sin(performance.now() * 0.008) * 0.03);
    }

    const ringR = this.activeItem === 'trampoline' ? 1.25 : (this.activeItem === 'speaker' ? 0.85 : 0.75);
    this.ring.scale.set(ringR, ringR, 1);
    this.ring.position.set(pos.x, (surfaceType === 'WALL' ? Z.floorY + 0.03 : pos.y - bottomOffset + 0.03), pos.z);
    this.ring.material.color.set(this.valid ? 0x38e86e : 0xff5a5a);
    this.ring.visible = this.valid && surfaceType !== 'WALL';

    const directional = ['fan', 'catapult', 'gravity_gun', 'confetti', 'magnet'].includes(this.activeItem);
    this.arrowHolder.visible = this.valid && directional && surfaceType !== 'WALL';
    if (this.arrowHolder.visible) {
      this.arrowHolder.position.set(pos.x, Z.floorY + 0.18, pos.z);
      this.arrowHolder.rotation.set(0, this.targetYaw, 0);
      this.arrow.material.color.set(0xffd166);
    }
    return this.valid;
  }

  setYaw(yaw) {
    this.targetYaw = yaw;
    if (this.previewGroup) this.previewGroup.rotation.y = yaw;
    if (this.arrowHolder) this.arrowHolder.rotation.y = yaw;
  }

  rotatePreview() {
    this.targetYaw += Math.PI / 4;
    this.setYaw(this.targetYaw);
  }

  // Сбросить текущий выбранный инструмент в текущую точку `targetPos`.
  placeCurrent() {
    if (!this.activeItem || !this.valid || !this.game.acceptsPlacement()) return false;
    if (this.availableCount(this.activeItem) <= 0) {
      this.cancel();
      return false;
    }
    const placed = this.game.placeTool(this.activeItem, this.targetPos.clone(), this.targetYaw, this.targetSurfaceType, this.activeZone);
    if (placed) {
      this.suppressClickUntil = performance.now() + 260;
      if (this.availableCount(this.activeItem) <= 0 && !this.game.isSandbox) {
        this.cancel();
      } else {
        // Остаёмся в выбранном инструменте, пока у игрока есть штуки (удобно расставлять бананы!).
        this.targetYaw = placed.yaw;
      }
      this.game.hooks?.onToolbarRefresh?.();
    }
    return placed;
  }

  dispose() {
    this.cancel();
    try { this.ring.material.dispose(); this.arrow.material.dispose(); } catch (_) {}
  }
}
