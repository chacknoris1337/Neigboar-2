export const CHARACTER_DEFS = {
  vitya: {
    name: 'Дядя Витя', title: 'Сверлильщик',
    bodyScale: 1.06, shoulderWidth: 0.52, bellyScale: [0.58, 0.49, 0.50], headScale: 1.02,
    skin: 0xf2b18f, noseColor: 0xe78772, hair: 0x513829, mustache: 0x4a2e20,
    shirt: 0xf6f0df, shirtAccent: 0xe4dccb, pants: 0x3567a8, stripe: 0xeef5ff,
    shoes: 0x7f5d46, shoeAccent: 0xb58b67,
    mass: 12, speed: 2.65, personality: 'smug',
    baseAnim: 'drill', colorTag: 'green'
  },
  zhora: {
    name: 'Жора', title: 'Спортсмен',
    bodyScale: 1.15, shoulderWidth: 0.74, bellyScale: [0.50, 0.48, 0.40], headScale: 0.87, squareHead: true,
    skin: 0xe5a077, noseColor: 0xd98562, hair: 0x302621, mustache: 0,
    shirt: 0xff8f32, shirtAccent: 0xffb064, pants: 0x294f8f, stripe: 0xffffff,
    shoes: 0xffffff, shoeAccent: 0xff9636, headband: 0xef3f4b,
    mass: 22, speed: 2.35, personality: 'tough', muscular: true,
    baseAnim: 'squat', colorTag: 'yellow'
  },
  slavik: {
    name: 'Славик', title: 'Король тусовки',
    bodyScale: 0.96, shoulderWidth: 0.42, bellyScale: [0.34, 0.47, 0.30], headScale: 1.0, slim: true,
    longArms: 1.22, skin: 0xd99b78, noseColor: 0xc97e5e, hair: 0x2b2135, mustache: 0,
    shirt: 0x1ab8a6, shirtAccent: 0xffd166, shirtPattern: 'hawaiian', pants: 0x5b3a8e, stripe: 0xff77b7,
    shoes: 0xff5c8a, shoeAccent: 0x55d6ff, sunglasses: true, headphones: true, necklace: true,
    mass: 9, speed: 3.25, personality: 'party', baseAnim: 'dance', colorTag: 'pink'
  },
  player: {
    name: 'Сосед (ты)', title: 'Хозяин квартиры',
    bodyScale: 0.98, shoulderWidth: 0.44, bellyScale: [0.41, 0.42, 0.35], headScale: 1.02,
    skin: 0xf3be99, noseColor: 0xe59c7c, hair: 0x7b452b, mustache: 0,
    shirt: 0x38b8c8, shirtAccent: 0x55b8ff, pants: 0xf2a65a, stripe: 0xffd166,
    shoes: 0xe85d68, shoeAccent: 0xffffff,
    mass: 10, speed: 2.7, personality: 'sleepy', baseAnim: 'sleep', isPlayer: true
  },
  musician: {
    name: 'Борис', title: 'Музыкант',
    bodyScale: 1.0, shoulderWidth: 0.48, bellyScale: [0.40, 0.45, 0.35], headScale: 0.98,
    skin: 0xefb293, noseColor: 0xdc8b72, hair: 0xd36d2d, mustache: 0xd36d2d,
    shirt: 0x553b78, shirtAccent: 0xffd166, shirtPattern: 'stripes', pants: 0x3b4058, stripe: 0x9c8fb8,
    shoes: 0x4a3128, shoeAccent: 0xb88658, glassesRound: true,
    mass: 11, speed: 2.5, personality: 'rhythm', baseAnim: 'drum'
  },
  singer: {
    name: 'Зина', title: 'Звезда караоке',
    bodyScale: 0.94, shoulderWidth: 0.41, bellyScale: [0.33, 0.46, 0.28], headScale: 1.0,
    skin: 0xf5c3a2, noseColor: 0xe58e85, hair: 0x8e2b53, mustache: 0,
    shirt: 0xe84f9b, shirtAccent: 0xffd166, shirtPattern: 'sparkle', pants: 0xb52b79, stripe: 0xffd166,
    shoes: 0x7a265d, shoeAccent: 0xffd166, bobHair: true, dress: true, earrings: true,
    mass: 9, speed: 2.8, personality: 'diva', baseAnim: 'sing'
  },
  elite: {
    name: 'Барон Златобров', title: 'Элитный сосед',
    bodyScale: 1.02, shoulderWidth: 0.49, bellyScale: [0.44, 0.45, 0.36], headScale: 1.02,
    skin: 0xf1b999, noseColor: 0xe28f7c, hair: 0x27242b, mustache: 0x3b353d,
    shirt: 0xfaf6ec, shirtAccent: 0xd4af37, jacket: 0xf7f3e8, shirtPattern: 'suit',
    pants: 0x3b354d, stripe: 0xd4af37, shoes: 0x2d2530, shoeAccent: 0xd4af37,
    topHat: true, monocle: true, bowTie: true, mustacheThin: true,
    mass: 11, speed: 2.5, personality: 'snob', baseAnim: 'smug'
  },
  guest1: {
    name: 'Гость Макс', title: 'Гость',
    bodyScale: 0.88, shoulderWidth: 0.42, bellyScale: [0.35, 0.41, 0.31], headScale: 1.0,
    skin: 0xe6ab84, noseColor: 0xd88d6f, hair: 0x25344e, mustache: 0,
    shirt: 0xffc857, shirtAccent: 0xffffff, pants: 0x3a6ea5, stripe: 0xffffff,
    shoes: 0x38d9b8, shoeAccent: 0xffffff, simplified: true,
    mass: 8, speed: 2.4, personality: 'party', baseAnim: 'dance'
  },
  guest2: {
    name: 'Гостья Лера', title: 'Гостья',
    bodyScale: 0.86, shoulderWidth: 0.39, bellyScale: [0.32, 0.41, 0.28], headScale: 1.02,
    skin: 0xf0b99b, noseColor: 0xe09681, hair: 0x6d3423, mustache: 0,
    shirt: 0x7dde67, shirtAccent: 0xffd166, pants: 0x8d48a8, stripe: 0xffffff,
    shoes: 0xff6262, shoeAccent: 0xffffff, bobHair: true, dress: true, simplified: true,
    mass: 8, speed: 2.4, personality: 'party', baseAnim: 'dance'
  }
};

export const CAT_PALETTES = [
  { name: 'Рыжик', main: 0xf49a3f, light: 0xffd9a8, stripe: 0xc76527 },
  { name: 'Барсик', main: 0x8d93a6, light: 0xe8e5de, stripe: 0x596070 },
  { name: 'Снежок', main: 0xf4efe5, light: 0xffffff, stripe: 0x34384a }
];
