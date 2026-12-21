export const COLORS = {
  yellow: 0xffd166,
  orange: 0xff9636,
  coral: 0xff6262,
  sky: 0x55b8ff,
  turquoise: 0x38d9b8,
  purple: 0xa78bfa,
  green: 0x7dde67,
  cream: 0xfff1d6,
  ink: 0x293247,
  wood: 0xd79b62,
  woodDark: 0x9c643d,
  wallWarm: 0xf2dfc6,
  blueDeep: 0x3a78c2,
  red: 0xee4c55,
  pink: 0xff85bb,
  white: 0xfffaf0
};

export const PHYSICS = {
  gravity: -16.5,
  fixedDt: 1 / 60,
  maxSubSteps: 4
};

export const CAMERA_MODES = {
  HOUSE_VIEW: 'HOUSE_VIEW',
  ROOM_VIEW: 'ROOM_VIEW',
  ACTION_VIEW: 'ACTION_VIEW',
  RESULT_VIEW: 'RESULT_VIEW',
  CAMERA_TRANSITION: 'CAMERA_TRANSITION'
};

export const EMOTIONS = [
  'NORMAL', 'HAPPY', 'SMUG', 'ANGRY', 'SURPRISED',
  'SCARED', 'CONFUSED', 'PANIC', 'DIZZY', 'SUSPICIOUS'
];

export const PLACEMENT_SURFACES = [
  'FLOOR', 'WALL', 'TABLE', 'SHELF', 'SOFA', 'CEILING', 'SPECIAL_SOCKET'
];

export const BAY_WIDTH = 8.2;
export const ROOM_DEPTH = 4.5;
export const ROOM_CLEAR_HEIGHT = 3.33;
export const STORY_PITCH = 3.65;
export const FLOOR_Y = [0.35, 4.0, 7.65];
export const COLUMN_X = [-4.1, 4.1];
export const ROOF_Y = FLOOR_Y[2] + STORY_PITCH; // 11.3

export const ROOMS = [
  {
    id: 0, key: 'player', zoneId: 'room0', name: 'Квартира игрока', shortName: 'Игрок',
    owner: 'Ты и кот Рыжик', col: 0, row: 0, x: COLUMN_X[0], floorY: FLOOR_Y[0],
    wallpaper: 'player', wallColor: 0xf7e7cd, accent: 0x38d9b8
  },
  {
    id: 1, key: 'vitya', zoneId: 'room1', name: 'Сверлильщик', shortName: 'Дядя Витя',
    owner: 'Дядя Витя', col: 1, row: 0, x: COLUMN_X[1], floorY: FLOOR_Y[0],
    wallpaper: 'vitya', wallColor: 0xe8d4b8, accent: 0x7dde67
  },
  {
    id: 2, key: 'party', zoneId: 'room2', name: 'Вечеринка', shortName: 'Славик',
    owner: 'Славик и гости', col: 0, row: 1, x: COLUMN_X[0], floorY: FLOOR_Y[1],
    wallpaper: 'party', wallColor: 0x8d72cc, accent: 0xff6bb5
  },
  {
    id: 3, key: 'gym', zoneId: 'room3', name: 'Квартира спортсмена', shortName: 'Жора',
    owner: 'Жора-спортсмен', col: 1, row: 1, x: COLUMN_X[1], floorY: FLOOR_Y[1],
    wallpaper: 'gym', wallColor: 0xaad9f5, accent: 0xff9636
  },
  {
    id: 4, key: 'music', zoneId: 'room4', name: 'Квартира музыканта', shortName: 'Музыкант',
    owner: 'Борис на барабанах', col: 0, row: 2, x: COLUMN_X[0], floorY: FLOOR_Y[2],
    wallpaper: 'music', wallColor: 0xc7e3d2, accent: 0xffd166
  },
  {
    id: 5, key: 'karaoke', zoneId: 'room5', name: 'Караоке', shortName: 'Караоке',
    owner: 'Зина и микрофон', col: 1, row: 2, x: COLUMN_X[1], floorY: FLOOR_Y[2],
    wallpaper: 'karaoke', wallColor: 0xf4b6c4, accent: 0xa78bfa
  }
].map((r) => ({
  ...r,
  minX: r.x - 3.88,
  maxX: r.x + 3.88,
  minZ: -1.85,
  maxZ: 1.65,
  centerZ: 0
}));

export const ZONES = {
  ...Object.fromEntries(ROOMS.map((r) => [r.zoneId, {
    ...r,
    type: 'room',
    roomIndex: r.id,
    centerX: r.x,
    centerZ: 0,
    halfHeight: ROOM_CLEAR_HEIGHT
  }])),
  yard: {
    id: 'yard', zoneId: 'yard', type: 'yard', roomIndex: -1,
    name: 'Двор и парковка', shortName: 'Двор', label: 'Двор',
    centerX: 0, floorY: 0, centerZ: 6.6,
    minX: -12.5, maxX: 12.5, minZ: 2.7, maxZ: 11.2,
    accent: 0x7dde67
  },
  roof: {
    id: 'roof', zoneId: 'roof', type: 'roof', roomIndex: -1,
    name: 'Крыша и антенны', shortName: 'Крыша', label: 'Крыша',
    centerX: 0, floorY: ROOF_Y, centerZ: 0,
    minX: -7.7, maxX: 7.7, minZ: -1.85, maxZ: 1.75,
    accent: 0xff9636
  }
};

export const QUALITY_PRESETS = {
  low: { label: 'Низкая', maxPixelRatio: 1, shadows: false, shadowSize: 512, particleFactor: 0.38, pointLights: 0, lod: 1 },
  medium: { label: 'Средняя', maxPixelRatio: 1.5, shadows: true, shadowSize: 1024, particleFactor: 0.72, pointLights: 1, lod: 1 },
  high: { label: 'Высокая', maxPixelRatio: 2, shadows: true, shadowSize: 2048, particleFactor: 1, pointLights: 2, lod: 0 }
};
