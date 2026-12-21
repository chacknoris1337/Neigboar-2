export const ITEMS = [
  {
    id: 'duck', name: 'Резиновая утка', shortName: 'Утка',
    description: 'Пищит при ударе на весь подъезд. Длинные падения создают «кря-колебания» и будят кота.',
    price: 0, upgradeBase: 70, color: 0xffd166,
    size: [0.62, 0.62, 0.62], shape: 'sphere', radius: 0.3, mass: 2.2,
    restitution: 0.78, friction: 0.35, light: true, metal: false,
    tags: ['squeak', 'light', 'bounce'], surfaces: ['FLOOR', 'TABLE', 'SHELF', 'SOFA'],
    hint: 'Урони со шкафа или подбрось батутом — громкое «КРЯ!» пугает соседей.'
  },
  {
    id: 'mouse', name: 'Игрушечная мышь', shortName: 'Мышь',
    description: 'Заводная мышка с ключиком. Мчится по полу и доводит любого кота до спортивного азарта.',
    price: 0, upgradeBase: 80, color: 0x8d96aa,
    size: [0.68, 0.36, 0.38], shape: 'box', half: [0.32, 0.16, 0.18], mass: 1.1,
    restitution: 0.38, friction: 0.5, light: true, metal: false,
    tags: ['mouse', 'cat_bait'], surfaces: ['FLOOR', 'TABLE', 'SOFA'],
    hint: 'Поставь недалеко от дивана: кот прыгнет на него, а оттуда — на высокий шкаф.'
  },
  {
    id: 'banana', name: 'Банановая кожура', shortName: 'Банан',
    description: 'Классика жанра с мягкой посадкой. Срабатывает при шаге или касании соседа.',
    price: 0, upgradeBase: 90, color: 0xffe14d,
    size: [0.75, 0.18, 0.62], shape: 'box', half: [0.35, 0.08, 0.3], mass: 0.6,
    restitution: 0.2, friction: 0.2, light: true, metal: false, sensor: true,
    tags: ['slippery', 'trap'], surfaces: ['FLOOR', 'TABLE', 'SHELF'],
    hint: 'Клади прямо на маршрут соседа. Если рядом батут — падение станет акробатическим.'
  },
  {
    id: 'paint', name: 'Ведро краски', shortName: 'Краска',
    description: 'Тяжёлое ведро с нестойкой зелёной краской. Падает, вращается и оставляет пятна везде.',
    price: 140, upgradeBase: 110, color: 0x62dc58,
    size: [0.68, 0.76, 0.68], shape: 'cylinder', radius: 0.32, halfHeight: 0.34, mass: 6.5,
    restitution: 0.24, friction: 0.62, light: false, metal: true,
    tags: ['paint', 'metal', 'heavy'], surfaces: ['FLOOR', 'TABLE', 'SHELF'],
    hint: 'Ставь на полку или верх шкафа. Звук колонки или удар мяча сбросит его вниз.'
  },
  {
    id: 'speaker', name: 'Огромная колонка', shortName: 'Колонка',
    description: 'Бас, от которого подпрыгивают шкафы. Излучает объёмные звуковые кольца и толкает мебель.',
    price: 180, upgradeBase: 130, color: 0x55b8ff,
    size: [1.3, 1.62, 0.9], shape: 'box', half: [0.62, 0.8, 0.43], mass: 38,
    restitution: 0.18, friction: 0.8, light: false, metal: false, anchored: true,
    tags: ['sound', 'speaker'], surfaces: ['FLOOR', 'TABLE', 'SPECIAL_SOCKET'],
    hint: 'Ставь в квартиру Вити справа от шкафа: бас раскачивает шкаф, и ведро с краской слетает вниз.'
  },
  {
    id: 'trampoline', name: 'Батут', shortName: 'Батут',
    description: 'Пружинит любые предметы, куриц, соседей и особенно упрямых котов.',
    price: 220, upgradeBase: 125, color: 0x38d9b8,
    size: [1.9, 0.5, 1.9], shape: 'cylinder', radius: 0.92, halfHeight: 0.22, mass: 18,
    restitution: 0.5, friction: 0.8, light: false, metal: true, anchored: true,
    tags: ['spring', 'bounce'], surfaces: ['FLOOR', 'SPECIAL_SOCKET'],
    hint: 'Размести под местом падения или на пути бегущего соседа.'
  },
  {
    id: 'vacuum', name: 'Робот-пылесос', shortName: 'Пылесос',
    description: 'Самоедный трудяга: объезжает комнату, всасывает мелочь и смешно чихает ею обратно.',
    price: 260, upgradeBase: 120, color: 0x59677f,
    size: [1.0, 0.34, 1.0], shape: 'cylinder', radius: 0.48, halfHeight: 0.16, mass: 8,
    restitution: 0.32, friction: 0.5, light: false, metal: true, kinematicMotion: true,
    tags: ['vacuum', 'robot'], surfaces: ['FLOOR'],
    hint: 'Пускай поработает в загромождённой комнате — потом жми по пылесосу, чтобы он чихнул!'
  },
  {
    id: 'fan', name: 'Мощный вентилятор', shortName: 'Вентилятор',
    description: 'Сдувает газеты, очки, лёгкие коробки и разносит брызги краски на несколько метров.',
    price: 300, upgradeBase: 135, color: 0x55b8ff,
    size: [0.95, 1.45, 0.75], shape: 'box', half: [0.42, 0.72, 0.34], mass: 12,
    restitution: 0.2, friction: 0.7, light: false, metal: true, anchored: true,
    tags: ['wind', 'fan'], surfaces: ['FLOOR', 'TABLE', 'SHELF', 'SPECIAL_SOCKET'],
    hint: 'Крути карточкой или клавишей R, чтобы направить обдув в нужную сторону.'
  },
  {
    id: 'chicken_box', name: 'Коробка с курицами', shortName: 'Куры!',
    description: 'В дырявом картоне пять крайне активных пернатых с собственным мнением.',
    price: 360, upgradeBase: 140, color: 0xff9636,
    size: [1.15, 0.85, 1.0], shape: 'box', half: [0.56, 0.42, 0.48], mass: 5,
    restitution: 0.3, friction: 0.7, light: false, metal: false, anchored: true,
    tags: ['chickens', 'box'], surfaces: ['FLOOR', 'TABLE', 'SPECIAL_SOCKET'],
    hint: 'Курицы пугают соседей, разбивают пирамидки и обожают батуты.'
  },
  {
    id: 'catapult', name: 'Игрушечная катапульта', shortName: 'Катапульта',
    description: 'Показывает дугу полёта и швыряет ближайшую лёгкую мелочь точно в источник шума.',
    price: 420, upgradeBase: 155, color: 0xd79b62,
    size: [1.55, 1.05, 1.35], shape: 'box', half: [0.72, 0.5, 0.62], mass: 24,
    restitution: 0.2, friction: 0.85, light: false, metal: false, anchored: true,
    tags: ['launcher', 'projectiles'], surfaces: ['FLOOR', 'SPECIAL_SOCKET'],
    hint: 'Ставь недалеко от разбросанных предметов. Клик по модели стреляет повторно.'
  },
  {
    id: 'confetti', name: 'Пушка конфетти', shortName: 'Конфетти',
    description: 'Стреляет шариками-сюрпризами и облаком яркого конфетти с ударной волной.',
    price: 480, upgradeBase: 145, color: 0xff6262,
    size: [1.0, 1.35, 1.0], shape: 'cylinder', radius: 0.43, halfHeight: 0.6, mass: 16,
    restitution: 0.25, friction: 0.7, light: false, metal: true, anchored: true,
    tags: ['confetti', 'blast'], surfaces: ['FLOOR', 'TABLE', 'SPECIAL_SOCKET'],
    hint: 'Отлично сбивает пирамидки из коробок, бутылок и ваз.'
  },
  {
    id: 'pigeons', name: 'Армия голубей', shortName: 'Голуби',
    description: 'Шесть уличных диверсантов: крадут инструменты, сбивают предметы и обожают блестяшки.',
    price: 650, upgradeBase: 170, color: 0x9db4d6,
    size: [1.15, 1.25, 1.0], shape: 'box', half: [0.55, 0.6, 0.45], mass: 4,
    restitution: 0.3, friction: 0.65, light: false, metal: false, anchored: true,
    tags: ['pigeons', 'thieves'], surfaces: ['FLOOR', 'WALL', 'TABLE', 'SPECIAL_SOCKET'],
    hint: 'Голуби могут унести дрель прямо из рук дяди Вити!'
  },
  {
    id: 'magnet', name: 'Супермагнит', shortName: 'Магнит',
    description: 'Притягивает гантели, инструменты, ведра и громкую жёлтую дрель. Нравится электрикам.',
    price: 700, upgradeBase: 165, color: 0xff4f58,
    size: [0.85, 0.9, 0.38], shape: 'box', half: [0.4, 0.43, 0.18], mass: 7,
    restitution: 0.2, friction: 0.7, light: false, metal: true, anchored: true,
    tags: ['magnet', 'electric'], surfaces: ['FLOOR', 'WALL', 'TABLE', 'SHELF', 'SPECIAL_SOCKET'],
    hint: 'Повесь ближе к соседу с металлом или поставь между ним и гантелями.'
  },
  {
    id: 'gravity_gun', name: 'Гравитационная пушка', shortName: 'Гравипушка',
    description: 'Поднимает предметы и соседей в невесомость, а затем по команде швыряет их обратно.',
    price: 950, upgradeBase: 200, color: 0xa78bfa,
    size: [1.1, 1.1, 1.3], shape: 'box', half: [0.52, 0.53, 0.62], mass: 14,
    restitution: 0.2, friction: 0.7, light: false, metal: true, anchored: true,
    tags: ['gravity', 'beam'], surfaces: ['FLOOR', 'TABLE', 'SHELF', 'SPECIAL_SOCKET'],
    hint: 'Наводи ствол стороной стрелки. Повторный клик меняет притяжение на толчок.'
  },
  {
    id: 'ufo', name: 'Летающая тарелка НЛО', shortName: 'НЛО',
    description: 'Луч похищения планирует над комнатой, вращает соседа и роняет его обратно на мягкую мебель.',
    price: 1250, upgradeBase: 230, color: 0x38d9b8,
    size: [2.2, 0.78, 2.2], shape: 'cylinder', radius: 1.05, halfHeight: 0.35, mass: 10,
    restitution: 0.4, friction: 0.3, light: false, metal: true, hover: true,
    tags: ['ufo', 'alien'], surfaces: ['FLOOR', 'CEILING', 'SPECIAL_SOCKET'],
    hint: 'Ставь под центр комнаты — НЛО само взлетит под потолок. Клик роняет добычу!'
  },
  {
    id: 'black_hole', name: 'Карманная чёрная дыра', shortName: 'Дыра',
    description: 'Сжимает вещи в фиолетовый вихрь, а потом выплёвывает их обратно с огромным «ЧПОК!».',
    price: 1600, upgradeBase: 260, color: 0x9c6bff,
    size: [0.95, 0.95, 0.95], shape: 'sphere', radius: 0.46, mass: 5,
    restitution: 0.2, friction: 0.5, light: false, metal: false, anchored: true,
    tags: ['blackhole', 'super'], surfaces: ['FLOOR', 'TABLE', 'SHELF', 'SPECIAL_SOCKET'],
    hint: 'Действует на всё в радиусе комнаты. Клик активирует воронку немедленно.'
  }
];

export const ITEM_BY_ID = Object.fromEntries(ITEMS.map((item) => [item.id, item]));

export const STARTER_ITEMS = [
  'duck', 'mouse', 'banana', 'paint', 'speaker', 'trampoline',
  'vacuum', 'fan', 'chicken_box', 'catapult', 'confetti', 'pigeons'
];

// Каждая цепочка распознаётся по реальным событиям физики, сенсоров и поведения персонажей.
export const COMBO_RECIPES = [
  { id: 'green_noon', name: 'Зелёный полдень', points: 600, sequence: ['speaker_on', 'sound_wave', 'wardrobe_shake', 'bucket_fall', 'paint_hit'], hint: 'Бас раскачивает мебель, пока сверху лежит ведро.' },
  { id: 'cat_domino', name: 'Кошачье домино', points: 850, sequence: ['mouse_run', 'cat_notice_mouse', 'cat_lands_sofa', 'cat_jumps_wardrobe', 'paint_fall'], hint: 'Пусти мышку к дивану в комнате с высоким шкафом.' },
  { id: 'cat_pillow_slap', name: 'Подушечный удар', points: 420, sequence: ['mouse_run', 'cat_lands_sofa', 'pillow_jump'], hint: 'Кот и мягкая мебель — двигатель цепных реакций.' },
  { id: 'slip_into_paint', name: 'Соскальзывание в малярку', points: 650, sequence: ['banana_slip', 'puddle_splash', 'paint_on_face'], hint: 'После банана сосед может встретиться с краской.' },
  { id: 'stairway_to_trampoline', name: 'Полёт нормальный', points: 500, sequence: ['banana_slip', 'trampoline_bounce'], hint: 'Поставь батут туда, куда скользит сосед.' },
  { id: 'ballet_to_paint', name: 'Балет с брызгами', points: 720, sequence: ['trampoline_bounce', 'neighbor_air_hit', 'paint_burst'], hint: 'Подброшенный сосед — лучшее средство против ведра.' },
  { id: 'duck_boom', name: 'Утиный бас', points: 380, sequence: ['duck_squeak', 'duck_shockwave', 'furniture_hit'], hint: 'Покатай утку с высоты или подбрось на батуте.' },
  { id: 'poultry_airlines', name: 'Птичьи авиалинии', points: 620, sequence: ['chickens_release', 'chicken_peck', 'neighbor_panic_run', 'furniture_hit'], hint: 'Выпусти кур рядом с разбегающимся соседом.' },
  { id: 'chicken_trampoline', name: 'Куриный батут', points: 480, sequence: ['chickens_release', 'trampoline_bounce', 'chicken_flight'], hint: 'Батут и пернатые созданы друг для друга.' },
  { id: 'pizza_avalanche', name: 'Пицца-лавина', points: 420, sequence: ['sound_wave', 'pizza_hit', 'bottle_domino'], hint: 'Бас у вечеринки любит раскладывать закуски.' },
  { id: 'gym_orbital', name: 'Спортивная орбита', points: 560, sequence: ['fitball_hit', 'dumbbell_hit', 'punchbag_swing', 'neighbor_knockdown'], hint: 'В зале много тяжёлого — используй фитбол и магнит.' },
  { id: 'metal_symphony', name: 'Металлическая симфония', points: 700, sequence: ['magnet_on', 'magnet_pull_metal', 'drill_stolen', 'metal_crash'], hint: 'Поставь магнит ближе к дрели и гантелям.' },
  { id: 'glasses_weather', name: 'Очковый ветер', points: 520, sequence: ['fan_on', 'glasses_fly', 'slavik_chases_glasses'], hint: 'Направь вентилятор в причёску Славика.' },
  { id: 'vacuum_burp', name: 'Большой чих', points: 540, sequence: ['vacuum_start', 'vacuum_swallow', 'vacuum_burp', 'prop_hit_neighbor'], hint: 'Дай пылесосу собрать хлам и кликни по нему.' },
  { id: 'launch_to_paint', name: 'Меткий запуск', points: 620, sequence: ['catapult_fire', 'projectile_flight', 'paint_fall', 'paint_hit'], hint: 'Стреляй катапультой в сторону верхнего шкафа.' },
  { id: 'confetti_boom', name: 'Праздник окончен', points: 480, sequence: ['confetti_fire', 'confetti_blast', 'party_prop_hit'], hint: 'Одним залпом пушка сбивает праздничные башни.' },
  { id: 'pigeon_heist', name: 'Голубиный налёт', points: 760, sequence: ['pigeons_launch', 'pigeon_steal', 'item_dropped_from_sky', 'neighbor_hit'], hint: 'Голуби приносят подарки. Обычно сверху.' },
  { id: 'gravity_slam', name: 'Невесомость и обратно', points: 680, sequence: ['gravity_on', 'gravity_float', 'gravity_slam', 'neighbor_knockdown'], hint: 'Сначала подними соседа, потом верни гравитацию.' },
  { id: 'ufo_return', name: 'Контакт третьего шума', points: 800, sequence: ['ufo_on', 'ufo_tractor', 'ufo_drop', 'neighbor_knockdown'], hint: 'НЛО любит поднимать шумных соседей.' },
  { id: 'singularity_pop', name: 'Всё по местам. Почти.', points: 950, sequence: ['blackhole_open', 'blackhole_suck', 'blackhole_pop', 'prop_hit_neighbor'], hint: 'Дай чёрной дыре собрать всё — и дождись хлопка.' },
  { id: 'switch_spark', name: 'Умный дом заплакал', points: 460, sequence: ['switch_flip', 'electric_spark', 'overload_pop'], hint: 'Щёлкай по выключателям на стене, когда комната наполнена техникой.' },
  { id: 'drum_overdrive', name: 'Барабанная перегрузка', points: 620, sequence: ['drum_hit', 'cymbal_ring', 'sound_wave', 'prop_hit_neighbor'], hint: 'Ударяй по тарелкам и барабанам летящими предметами.' },
  { id: 'parking_siren', name: 'Сигнализация будущего', points: 520, sequence: ['car_alarm', 'neighbor_startle', 'puddle_splash'], hint: 'Разбуди машину на парковке рядом с шумным соседом.' },
  { id: 'elite_finale', name: 'Высший свет вниз головой', points: 1200, sequence: ['champagne_crash', 'elite_surprise', 'gravity_slam'], hint: 'Для самого элитного соседа нужен совсем не элитный каскад.' }
];
