// Компактный конструктор позиций: offset = [смещение X от центра зоны, высота центра над полом, мировой/относительный Z].
const P = (kind, zone, dx, dz, dy = 0.3, extra = {}) => ({
  kind, zone, offset: [dx, dy, dz], ...extra
});
const N = (type, zone, dx, dz, behavior, rotY = 0, dy = 0) => ({
  type, zone, offset: [dx, dy, dz], behavior, rotY
});

const repairProps = (zone = 'room1') => [
  P('toolbox', zone, -2.25, 0.62, 0.24, { metal: true }), P('wrench', zone, -1.72, 0.82, 0.08, { metal: true }),
  P('paint_can', zone, -2.2, -0.15, 0.22, { metal: true }), P('hammer', zone, -0.15, 0.98, 0.09, { metal: true }),
  P('box', zone, 2.9, 1.08, 0.28), P('box', zone, 3.32, 0.74, 0.28, { rotationY: 0.3 }),
  P('box', zone, 3.1, 0.92, 0.82, { rotationY: -0.15 }), P('book', zone, 1.95, 0.55, 0.09),
  P('book', zone, 2.18, 0.72, 0.12), P('mug', zone, 0.55, 0.45, 0.15)
];

const gymProps = (zone = 'room3') => [
  P('fitball', zone, -1.35, 0.55, 0.46), P('fitball', zone, 2.75, 0.55, 0.38, { small: true }),
  P('dumbbell', zone, -1.8, 0.9, 0.14, { metal: true }), P('dumbbell', zone, -1.25, 1.12, 0.14, { metal: true }),
  P('dumbbell', zone, 0.65, 0.95, 0.14, { metal: true }), P('barbell', zone, 1.55, 0.85, 0.16, { metal: true }),
  P('bottle', zone, -2.05, 0.2, 0.25), P('bottle', zone, -0.55, 0.82, 0.25),
  P('bottle', zone, 0.2, 1.2, 0.25), P('pillow', zone, -2.5, 0.4, 0.2)
];

const partyProps = (zone = 'room2') => [
  P('pizza', zone, -0.7, 0.55, 0.08), P('pizza', zone, -0.45, 0.72, 0.17), P('pizza', zone, -0.62, 0.62, 0.26),
  P('pizza', zone, 0.55, 1.05, 0.08), P('bottle', zone, -1.1, 0.45, 0.26), P('bottle', zone, -1.3, 0.75, 0.26),
  P('bottle', zone, 0.15, 0.92, 0.26), P('bottle', zone, 1.1, 0.8, 0.26), P('mug', zone, 0.9, 1.22, 0.14),
  P('mug', zone, -0.05, 1.3, 0.14), P('pillow', zone, 1.8, 0.45, 0.18), P('box', zone, 2.75, 1.05, 0.26, { small: true })
];

const dominoRow = (zone, startX, count, dz = 0.35, step = 0.68, kind = 'box') =>
  Array.from({ length: count }, (_, i) => P(kind, zone, startX + i * step, dz + Math.sin(i * 1.7) * 0.08, kind === 'bottle' ? 0.25 : 0.26, { rotationY: (i % 2 ? 0.15 : -0.12) }));

export const LEVELS = [
  {
    id: 1, name: 'Доброе утро!', subtitle: '07:00 утра. Воскресенье. И этот опять за своё!',
    goalTitle: 'ОСТАНОВИ СВЕРЛЕНИЕ!', zones: ['room1'], focusZone: 'room1', allowedExtraZones: ['room0'],
    timeOfDay: 'morning', intro: 'morning', guidedItem: 'speaker',
    placementTarget: { zone: 'room1', x: 5.05, z: 0.5, radius: 1.35 },
    loadout: { speaker: 2 },
    neighbors: [N('vitya', 'room1', -2.55, -1.12, 'drill', -1.28)],
    cat: { zone: 'room0', offset: [-2.32, 0.79, -1.58], sleeping: true, onPillow: true },
    guests: [], props: [
      P('wrench', 'room1', -2.25, 0.62, 0.08, { metal: true }), P('paint_can', 'room1', -1.65, 0.95, 0.22, { metal: true }),
      P('book', 'room1', 0.75, 0.35, 0.1), P('book', 'room1', 0.98, 0.46, 0.13), P('mug', 'room1', 0.25, -1.15, 0.14),
      P('paper', 'room1', 2.3, 1.18, 0.04), P('paper', 'room1', 2.6, 1.25, 0.05), P('paper', 'room1', 1.92, 1.28, 0.04)
    ],
    goal: { metrics: { drillsStopped: 1 }, hint: 'Перетащи огромную колонку в квартиру Вити справа от зелёного шкафа и нажми «ПОЕХАЛИ!». Бас раскачивает шкаф, ведро падает — и наступает тишина.' },
    starScore: [350, 800, 1200], coins: 150
  },
  {
    id: 2, name: 'Слоновий балет', subtitle: 'Жора прыгает так, будто пол — площадка для сумо.',
    goalTitle: 'УРОНИ СЛОНА НА МЯГКОЕ!', zones: ['room3'], focusZone: 'room3',
    timeOfDay: 'morning', loadout: { banana: 4, trampoline: 2, duck: 2 },
    neighbors: [N('zhora', 'room3', -0.55, 0.2, 'stomp', 0.15)], cat: { zone: 'room3', offset: [-2.6, 0.05, 1.25] }, guests: [],
    props: gymProps('room3'),
    goal: { metrics: { knockdowns: 2 }, hint: 'Разбрасывай кожуры на маршруте топота Жоры. Батут подбросит его высоко, а мягкая мебель смягчит приземление.' },
    starScore: [350, 750, 1250], coins: 120
  },
  {
    id: 3, name: 'Куриная дискотека', subtitle: 'Вечеринка в разгаре, но пернатый спецназ уже в пути.',
    goalTitle: 'ПЕРЕРВИ ВЕЧЕРИНКУ!', zones: ['room2'], focusZone: 'room2',
    timeOfDay: 'night_party', loadout: { chicken_box: 2, trampoline: 1, confetti: 2 },
    neighbors: [N('slavik', 'room2', -0.45, 0.35, 'dance', 0.2)], cat: { zone: 'room0', offset: [3.0, 0.66, -1.3] }, guests: [{ zone: 'room2', dx: -1.85, dz: 0.4 }, { zone: 'room2', dx: 1.35, dz: 0.6 }],
    props: partyProps('room2'),
    goal: { metrics: { chickensReleased: 5, chaos: 700 }, hint: 'Поставь коробки с курицами у танцпола. Кликай по коробке, чтобы вскрыть её мгновенно, и лови кур на батуте.' },
    starScore: [400, 850, 1400], coins: 125
  },
  {
    id: 4, name: 'Моя парковка', subtitle: 'Кто-то снова припарковался поперёк твоей судьбы.',
    goalTitle: 'ЗАВЕДИ СИГНАЛИЗАЦИЮ!', zones: ['yard'], focusZone: 'yard',
    timeOfDay: 'noon', loadout: { catapult: 2, magnet: 1, trampoline: 1, duck: 3 },
    neighbors: [N('vitya', 'yard', -2.2, 0.1, 'patrol', 1.2), N('zhora', 'yard', 3.2, -0.4, 'patrol', -1.1)],
    cat: { zone: 'room0', offset: [3.0, 0.66, -1.3] }, guests: [], props: [
      ...dominoRow('yard', -4.5, 6, -0.9, 0.8, 'box'),
      P('wrench', 'yard', 0.5, 1.6, 0.09, { metal: true }), P('dumbbell', 'yard', 1.3, 1.4, 0.14, { metal: true }),
      P('toolbox', 'yard', 2.2, 1.3, 0.25, { metal: true }), P('paint_can', 'yard', -1.2, 1.8, 0.22, { metal: true })
    ],
    goal: { metrics: { carAlarms: 2 }, hint: 'На парковке три машины с чувствительной сигнализацией. Попади в них катапультой, магнитом с притяжённым металлом или пушечным предметом.' },
    starScore: [350, 800, 1350], coins: 135
  },
  {
    id: 5, name: 'Голос района', subtitle: 'Зина решила взять ноту выше шума вашей улицы.',
    goalTitle: 'ПЕРЕКРИЧИ КАРАОКЕ!', zones: ['room5'], focusZone: 'room5',
    timeOfDay: 'evening', loadout: { speaker: 2, duck: 4, fan: 1, confetti: 1 },
    neighbors: [N('singer', 'room5', 0, -0.85, 'sing', 0, 0.28)], cat: { zone: 'room5', offset: [-2.5, 0.05, 1.1] }, guests: [],
    props: [
      P('bottle', 'room5', -1.3, 0.55, 0.25), P('bottle', 'room5', -1.0, 0.8, 0.25), P('bottle', 'room5', 1.4, 0.65, 0.25),
      P('mug', 'room5', 0.9, 1.1, 0.14), P('mug', 'room5', 1.2, 1.15, 0.14), P('mic_stand', 'room5', 0.2, -0.1, 0.5, { metal: true }),
      P('pizza', 'room5', 2.2, 0.85, 0.08), P('box', 'room5', -2.5, 0.9, 0.27, { small: true })
    ],
    goal: { metrics: { noise: 100 }, hint: 'Колонки и резиновые утки создают шум, а падение микрофона сбивает с голоса Зину. Набери 100 единиц перекрики!' },
    starScore: [600, 1100, 1750], coins: 135
  },
  {
    id: 6, name: 'Кошачья месть', subtitle: 'Рыжик увидел мышь. Шкаф этого ещё не знает.',
    goalTitle: 'ПРОВЕДИ КОШКУ ПО ПУТИ МЕСТИ!', zones: ['room1'], focusZone: 'room1',
    timeOfDay: 'day', loadout: { mouse: 2, duck: 2, trampoline: 1 },
    neighbors: [N('vitya', 'room1', -2.55, -1.12, 'drill', -1.28)],
    cat: { zone: 'room1', offset: [2.1, 0.02, 0.85], sleeping: false }, guests: [], props: [
      ...repairProps('room1').slice(0, 8),
      P('pillow', 'room1', 2.1, -1.18, 0.68, { onSofa: true }), P('pillow', 'room1', 2.55, -1.28, 0.72, { onSofa: true }),
      P('bottle', 'room1', 0.2, -0.25, 0.25), P('book', 'room1', -1.2, -1.45, 2.62, { onCabinet: true })
    ],
    goal: { metrics: { catChain: 3 }, hint: 'Поставь игрушечную мышь впереди зелёного дивана (ближе к правой стороне комнаты). Кот заметит её, прыгнет на диван, а оттуда — на шкаф с ведром.' },
    starScore: [500, 1050, 1700], coins: 150
  },
  {
    id: 7, name: 'Зелёный сосед', subtitle: 'Ремонт бывает разным. Этот будет ярким.',
    goalTitle: 'ПОКРАСЬ ВИТЮ ДВАЖДЫ!', zones: ['room1'], focusZone: 'room1',
    timeOfDay: 'day', loadout: { paint: 3, speaker: 1, catapult: 2, fan: 1 },
    neighbors: [N('vitya', 'room1', -2.4, -0.4, 'inspect_wall', 0.4)],
    cat: { zone: 'room0', offset: [3.0, 0.66, -1.3] }, guests: [],
    props: [
      ...repairProps('room1'),
      P('paint_bucket_static', 'room1', -1.45, -1.55, 1.35, { shelfSpot: true }),
      P('paint_bucket_static', 'room1', -0.1, -1.45, 1.15, { shelfSpot: true })
    ],
    goal: { metrics: { paint: 2 }, hint: 'У тебя есть свои вёдра, катапульта и соседское ведро на шкафу. Используй разные пути попадания краски — повторный облив засчитывается после перерыва.' },
    starScore: [800, 1450, 2200], coins: 145
  },
  {
    id: 8, name: 'Умный дом', subtitle: 'Голосовой помощник уже плачет в розетку.',
    goalTitle: 'УСТРОЙ ПЕРЕГРУЗКУ!', zones: ['room0', 'room1'], focusZone: 'room1',
    timeOfDay: 'day', loadout: { speaker: 1, fan: 1, vacuum: 1, magnet: 1 },
    neighbors: [N('vitya', 'room1', -0.7, 0.35, 'patrol', 0.8)], cat: { zone: 'room0', offset: [3.0, 0.66, -1.3] }, guests: [],
    props: [
      P('toaster', 'room0', 1.2, 0.9, 0.22, { metal: true }), P('phone', 'room0', -0.3, 1.2, 0.07, { metal: true }),
      P('clock', 'room1', 0.5, 1.0, 0.22, { metal: true }), P('lamp_prop', 'room1', 1.6, 0.85, 0.4, { metal: true }),
      ...repairProps('room1').slice(0, 6)
    ],
    smartSockets: [
      { zone: 'room1', x: 4.8, z: 0.55, radius: 0.78 }, { zone: 'room1', x: 6.4, z: 0.45, radius: 0.78 },
      { zone: 'room0', x: -2.3, z: 0.75, radius: 0.78 }
    ],
    goal: { metrics: { switches: 3, electricHits: 3 }, hint: 'Поставь технику на светящиеся бирюзовые площадки «УМНОЕ ГНЁЗДО». Затем нажми на настенные выключатели — соседние розетки подадут импульс, а электрические дуги бьют соседа.' },
    starScore: [700, 1300, 2000], coins: 155
  },
  {
    id: 9, name: 'Скользкий вопрос', subtitle: 'Полы помыты. Правила гравитации остаются в силе.',
    goalTitle: 'ТРИ ЭФФЕКТНЫХ ПАДЕНИЯ!', zones: ['room1'], focusZone: 'room1',
    timeOfDay: 'day', floorFriction: 0.08, floorTile: true,
    loadout: { banana: 4, trampoline: 1, paint: 1, duck: 2 },
    neighbors: [N('vitya', 'room1', 0, 0.4, 'patrol', 1.2)], cat: { zone: 'room0', offset: [3.0, 0.66, -1.3] }, guests: [],
    props: [P('mug', 'room1', -1.5, 0.8, 0.14), P('mug', 'room1', 1.4, 0.6, 0.14), P('paint_can', 'room1', 2.2, -0.3, 0.22, { metal: true }), P('pillow', 'room1', 0, -0.5, 0.2)],
    goal: { metrics: { slips: 3 }, hint: 'Витя идёт взад-вперёд по блестящей плитке. Расставь бананы вдоль его маршрута — одна кожура успевает сработать снова после паузы.' },
    starScore: [650, 1250, 1900], coins: 150
  },
  {
    id: 10, name: 'Король барабанов', subtitle: 'Борис считает барабаны лучшей звукоизоляцией.',
    goalTitle: 'СБЕЙ БАРАБАННЫЙ РИТМ!', zones: ['room4'], focusZone: 'room4',
    timeOfDay: 'day', loadout: { catapult: 2, speaker: 1, confetti: 1, duck: 3 },
    neighbors: [N('musician', 'room4', -0.7, -1.35, 'drum', 0, 0.18)],
    cat: { zone: 'room4', offset: [2.4, 0.05, 1.05] }, guests: [],
    props: [
      P('drum', 'room4', -1.45, -0.15, 0.3), P('drum', 'room4', 0.05, -0.2, 0.3), P('drum', 'room4', -0.7, 0.2, 0.25),
      P('cymbal', 'room4', -1.85, -0.45, 1.15, { metal: true }), P('cymbal', 'room4', 0.45, -0.45, 1.2, { metal: true }),
      ...partyProps('room4').slice(0, 6)
    ],
    goal: { metrics: { drumHits: 6 }, hint: 'Метай снаряды катапульты или струю конфетти в физические барабаны и тарелки. Громкий бас колонки тоже раскачивает их до звона!' },
    starScore: [700, 1350, 2100], coins: 155
  },
  {
    id: 11, name: 'Голубиный переворот', subtitle: 'На крыше пикник. Голуби пригласили друзей.',
    goalTitle: 'ОРГАНИЗУЙ ПТИЧИЙ РЕЙД!', zones: ['roof'], focusZone: 'roof',
    timeOfDay: 'sunset', loadout: { pigeons: 2, duck: 2, fan: 1, catapult: 1 },
    neighbors: [N('vitya', 'roof', -2.6, 0.15, 'patrol', 0.6), N('slavik', 'roof', 2.4, 0.25, 'dance', -0.3)],
    cat: { zone: 'room0', offset: [3.0, 0.66, -1.3] }, guests: [],
    roofDecor: true,
    props: [
      ...Array.from({ length: 10 }, (_, i) => P(i % 2 ? 'can' : 'mug', 'roof', -2.7 + (i % 5) * 1.35, -0.85 + Math.floor(i / 5) * 1.5, 0.2, { small: true })),
      P('box', 'roof', 0.2, 1.2, 0.27), P('pillow', 'roof', -0.6, 1.25, 0.18)
    ],
    goal: { metrics: { pigeonSteals: 3 }, hint: 'Поставь скворечник с голубями на крышу. Птицы по очереди стащат мелочи с крыши и сбросят их сверху на отдыхающих соседей!' },
    starScore: [650, 1300, 2100], coins: 165
  },
  {
    id: 12, name: 'Ветер перемен', subtitle: 'Кто открыл форточку на скорости сто узлов?',
    goalTitle: 'РАЗНЕСИ ХЛАМ ВЕТРОМ!', zones: ['room2'], focusZone: 'room2',
    timeOfDay: 'day_wind', floorFriction: 0.3,
    loadout: { fan: 3, confetti: 1, duck: 2, magnet: 1 },
    neighbors: [N('slavik', 'room2', 1.5, 0.35, 'dance', -0.4)],
    cat: { zone: 'room2', offset: [-2.2, 0.05, 1.0] }, guests: [{ zone: 'room2', dx: 0.2, dz: 0.8 }],
    props: [
      ...Array.from({ length: 14 }, (_, i) => P(i % 3 === 0 ? 'book' : 'paper', 'room2', -3.0 + (i % 4) * 0.45, -0.2 + Math.floor(i / 4) * 0.42, 0.12 + Math.floor(i / 8) * 0.15)),
      ...partyProps('room2').slice(0, 6)
    ],
    goal: { metrics: { windHits: 7 }, hint: 'Ставь вентиляторы слева и разворачивай их кнопкой «Повернуть» (или R). Лёгкие книги и газеты разнесёт в соседа и мебель.' },
    starScore: [650, 1250, 1950], coins: 160
  },
  {
    id: 13, name: 'Ремонт длиною в жизнь', subtitle: 'Дядя Витя начал ремонт в 1998-м. Финал близок!',
    goalTitle: 'ЗАПУСТИ СТРОЙКУ ДОМИНО!', zones: ['room1'], focusZone: 'room1',
    timeOfDay: 'evening', loadout: { speaker: 1, magnet: 1, fan: 1, catapult: 2 },
    neighbors: [N('vitya', 'room1', -2.2, 0.45, 'inspect_wall', 0.7)], cat: { zone: 'room1', offset: [-3.3, 0.02, 1.3] }, guests: [],
    props: [
      ...dominoRow('room1', 2.75, 6, 0.75, -0.58, 'box'),
      ...repairProps('room1'), P('paint_bucket_static', 'room1', -0.25, -1.55, 1.55, { shelfSpot: true }),
      P('toolbox', 'room1', 1.3, -0.2, 0.25, { metal: true }), P('wrench', 'room1', 0.95, -0.05, 0.08, { metal: true })
    ],
    goal: { metrics: { comboPeak: 5, paint: 1 }, hint: 'Собери пять звеньев комбо и залей Витю. Запусти домино из коробок катапультой или магнитом с металлом.' },
    starScore: [1000, 1750, 2600], coins: 165
  },
  {
    id: 14, name: 'Пылесос-чемпион', subtitle: 'Кот прячет носки. Пылесос знает, где они лежат.',
    goalTitle: 'ПЫЛЕСОСЬ ВСЁ ПОДРЯД!', zones: ['room0'], focusZone: 'room0',
    timeOfDay: 'day', loadout: { vacuum: 2, fan: 1, mouse: 1, duck: 2 },
    neighbors: [N('vitya', 'room0', 2.1, 0.75, 'idle_annoyed', -0.7)],
    cat: { zone: 'room0', offset: [-1.8, 0.03, 1.1] }, guests: [],
    props: [
      ...Array.from({ length: 24 }, (_, i) => P(['sock', 'mug', 'paper', 'book', 'yarn'][i % 5], 'room0', -2.6 + (i % 8) * 0.72, 0.15 + Math.floor(i / 8) * 0.48, 0.12)),
      P('toolbox', 'room0', -2.7, -0.25, 0.24, { metal: true }), P('dumbbell', 'room0', 2.7, 0.9, 0.14, { metal: true })
    ],
    goal: { metrics: { vacuumItems: 12 }, hint: 'Ставь роботов-пылесосов на широкую переднюю дорожку комнаты — они сами высосут мелочь. Кликни по полному пылесосу, чтобы выплюнуть собранное!' },
    starScore: [700, 1300, 2100], coins: 165
  },
  {
    id: 15, name: 'Невероятный прыжок', subtitle: 'Пять золотых колец над крышей. Земное притяжение не в курсе.',
    goalTitle: 'ПРОЛЕТИ СКВОЗЬ КОЛЬЦА!', zones: ['roof'], focusZone: 'roof',
    timeOfDay: 'sunset', loadout: { trampoline: 3, catapult: 2, gravity_gun: 1, duck: 2 },
    neighbors: [N('zhora', 'roof', -2.3, 0.5, 'jump_loop', 0.4), N('vitya', 'roof', 2.5, 0.5, 'patrol', -0.5)],
    cat: { zone: 'room0', offset: [3.0, 0.66, -1.3] }, guests: [], stuntRings: true,
    props: [P('pillow', 'roof', -2.2, 0.95, 0.18), P('pillow', 'roof', 2.1, 0.9, 0.18), P('box', 'roof', 0, 1.25, 0.27), ...gymProps('roof').slice(0, 4)],
    goal: { metrics: { stuntRings: 3 }, hint: 'Золотые кольца засчитываются, когда сквозь них проходит сосед ИЛИ любой физический предмет. Подбрасывай батутами или запускай катапультой!' },
    starScore: [750, 1500, 2400], coins: 175
  },
  {
    id: 16, name: 'Соседский концерт', subtitle: 'Два этажа — одна сцена. Зрители уже жалеют, что пришли.',
    goalTitle: 'ШОКИРУЙ ОБОИХ АРТИСТОВ!', zones: ['room2', 'room5'], focusZone: 'room2',
    timeOfDay: 'night_party', loadout: { speaker: 2, confetti: 2, paint: 2, pigeons: 1 },
    neighbors: [N('slavik', 'room2', -0.4, 0.35, 'dance', 0.2), N('singer', 'room5', 0.1, -0.85, 'sing', 0, 0.28)],
    cat: { zone: 'room2', offset: [1.8, 0.05, 1.1] }, guests: [{ zone: 'room2', dx: -1.7, dz: 0.5 }, { zone: 'room2', dx: 1.5, dz: 0.65 }],
    props: [...partyProps('room2'), ...partyProps('room5').slice(0, 7)],
    goal: { metrics: { partyStarsShocked: 2 }, hint: 'Шокировать нужно и Славика, и Зину! Переключайся между их комнатами кнопками комнат в верхней панели.' },
    starScore: [1100, 1950, 2900], coins: 180
  },
  {
    id: 17, name: 'Пушистая катастрофа', subtitle: 'Три кота, два клубка и абсолютное отсутствие совести.',
    goalTitle: 'УСТРОЙ КОШАЧИЙ МАРАФОН!', zones: ['room1'], focusZone: 'room1',
    timeOfDay: 'day', loadout: { mouse: 3, duck: 3, trampoline: 1 },
    neighbors: [N('vitya', 'room1', -2.35, -0.2, 'patrol', 0.8)],
    cat: { zone: 'room1', offset: [2.0, 0.03, 0.55] },
    extraCats: [{ zone: 'room1', offset: [-0.9, 0.03, 1.05], palette: 1 }, { zone: 'room1', offset: [0.45, 0.03, 0.95], palette: 2 }],
    guests: [],
    props: [
      ...Array.from({ length: 7 }, (_, i) => P('yarn', 'room1', -1.2 + i * 0.58, 0.85 - (i % 2) * 0.45, 0.22)),
      ...repairProps('room1').slice(0, 7), P('pillow', 'room1', 2.1, -1.18, 0.68, { onSofa: true })
    ],
    goal: { metrics: { catMayhem: 8 }, hint: 'Мышки и утки привлекают всех троих пушистых хулиганов. Каждый прыжок кота, сдвинутый предмет и подброшенная подушка добавляют пушистый хаос.' },
    starScore: [800, 1500, 2300], coins: 175
  },
  {
    id: 18, name: 'Три квартиры', subtitle: 'Витя, Жора и Славик встретились одновременно. Почти.',
    goalTitle: 'ТРИ СОСЕДА В ШОКЕ СРАЗУ!', zones: ['room1', 'room3', 'room2'], focusZone: 'room1',
    timeOfDay: 'sunset', loadout: { speaker: 2, chicken_box: 2, banana: 4, paint: 2 },
    neighbors: [
      N('vitya', 'room1', -2.7, -0.7, 'drill', -1.2), N('zhora', 'room3', -0.3, 0.3, 'stomp', 0.1), N('slavik', 'room2', -0.3, 0.3, 'dance', 0)
    ],
    cat: { zone: 'room1', offset: [1.5, 0.03, 0.9] }, guests: [{ zone: 'room2', dx: 1.5, dz: 0.6 }], props: [
      ...repairProps('room1').slice(0, 5), ...gymProps('room3').slice(0, 5), ...partyProps('room2').slice(0, 6)
    ],
    goal: { metrics: { recentShocked3: 3 }, windowSec: 8, hint: 'Испуг, паника, падение или краска на Вите, Жоре и Славике должны совпасть в окне 8 секунд! Расставь заранее ловушки во всех трёх квартирах.' },
    starScore: [1200, 2100, 3100], coins: 200
  },
  {
    id: 19, name: 'Абсолютный хаос', subtitle: 'Пять шумных квартир и лаборатория безумия.',
    goalTitle: 'ПОЛНЫЙ КАЛЕЙДОСКОП ХАОСА!', zones: ['room1', 'room2', 'room3', 'room4', 'room5'], focusZone: 'room2',
    timeOfDay: 'sunset', loadout: { ufo: 1, black_hole: 1, gravity_gun: 1, pigeons: 1, confetti: 2, speaker: 1 },
    neighbors: [
      N('vitya', 'room1', -2.4, -0.5, 'drill', -1.2), N('zhora', 'room3', -0.4, 0.3, 'stomp', 0), N('slavik', 'room2', -0.3, 0.35, 'dance', 0),
      N('musician', 'room4', -0.7, -1.35, 'drum', 0, 0.18), N('singer', 'room5', 0, -0.85, 'sing', 0, 0.28)
    ],
    cat: { zone: 'room1', offset: [1.8, 0.03, 0.8] }, guests: [{ zone: 'room2', dx: 1.4, dz: 0.5 }], props: [
      ...repairProps('room1'), ...gymProps('room3'), ...partyProps('room2'), ...partyProps('room5').slice(0, 7),
      ...Array.from({ length: 10 }, (_, i) => P(['can', 'mug', 'book', 'yarn'][i % 4], 'room4', -2.4 + i * 0.5, 0.75 + (i % 2) * 0.35, 0.2))
    ],
    goal: { metrics: { chaos: 3200, comboPeak: 8 }, hint: 'Редкие приборы уже выданы бесплатно на этот уровень! Кидай их в разные квартиры, переключай камеру и не давай комбо остыть.' },
    starScore: [1800, 3200, 4800], coins: 240
  },
  {
    id: 20, name: 'Элитный сосед', subtitle: 'Барон Златобров ненавидит шум, но обожает шампанское.',
    goalTitle: 'УРОНИ ЕГО ВЫСОКОМЕРИЕ!', zones: ['room5'], focusZone: 'room5',
    timeOfDay: 'penthouse', themeOverride: 'elite', loadout: { paint: 1, catapult: 2, gravity_gun: 1, trampoline: 1, confetti: 1 },
    neighbors: [N('elite', 'room5', -0.65, -0.2, 'smug', 0.35, 0)], cat: { zone: 'room5', offset: [2.6, 0.03, 1.05] }, guests: [],
    props: [
      ...Array.from({ length: 12 }, (_, i) => P('champagne', 'room5', 1.5 + (i % 4) * 0.32, -0.55 + Math.floor(i / 4) * 0.18, 0.18 + Math.floor(i / 4) * 0.22, { champagnePyramid: true })),
      P('pillow', 'room5', -1.8, -0.9, 0.45), P('box', 'room5', 2.9, 0.85, 0.28), P('mug', 'room5', -0.2, 0.8, 0.14)
    ],
    goal: { metrics: { eliteStyles: 3 }, hint: 'Барона нужно унизить тремя разными способами: пролить пирамиду шампанского, запачкать его краской и отправить в мультяшный полёт (батут, гравитация или банан)!' },
    starScore: [1400, 2500, 3800], coins: 350
  }
];

export const LEVEL_BY_ID = Object.fromEntries(LEVELS.map((l) => [l.id, l]));
