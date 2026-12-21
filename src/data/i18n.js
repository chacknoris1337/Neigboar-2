const RU = {
  play: 'ИГРАТЬ!', levels: 'Уровни', shop: 'Магазин', achievements: 'Награды', daily: 'Ежедневно',
  sandbox: 'Песочница', settings: 'Настройки', tagline: 'Он сверлил в 7 утра. Теперь твоя очередь!',
  menuTitle: 'СОСЕД, ТЫ ОФИГЕЛ?!', start: 'Начать игру', continue: 'Продолжить',
  letsGo: 'ПОЕХАЛИ!', placePhase: 'РАССТАНЬ ЛОВУШКИ', goal: 'ЦЕЛЬ', chaos: 'ХАОС', combo: 'КОМБО',
  pause: 'Пауза', resume: 'Продолжить', restart: 'Заново', menu: 'Меню', hint: 'Подсказка',
  rotate: 'Повернуть', clear: 'Убрать', next: 'Следующий уровень', replay: 'Повторить', win: 'ПОБЕДА!',
  timeUp: 'ВРЕМЯ ВЫШЛО!', tryAgain: 'Попробуй ещё раз', coins: 'монет', buy: 'Купить', bought: 'Открыто',
  upgrade: 'Улучшить', level: 'Ур.', allUnlocked: 'Всё открыто!', maxLevel: 'МАКС.',
  qualityLow: 'Низкая', qualityMedium: 'Средняя', qualityHigh: 'Высокая', qualityAuto: 'Авто',
  sound: 'Звук', on: 'Вкл.', off: 'Выкл.', claim: 'Забрать', claimed: 'Получено', back: 'Назад',
  nextReward: 'Следующая серия', readyToday: 'Доступно сегодня!', comeBack: 'Приходи завтра!',
  skip: 'Пропустить', room: 'Комната', neighbor: 'Сосед', resetChaos: 'Сброс хаоса', pickRoom: 'Выбрать комнату',
  adUnavailable: 'Реклама Яндекса доступна только внутри Яндекс Игр. Базовая награда уже начислена!',
  doubleCoins: 'Удвоить', adInYandex: '×2 в Яндекс Играх', switchesButton: 'Щёлкнуть свет',
  shoot: 'Стрелять!', chickensNow: 'Куры!', recipesBook: 'Рецепты комбо', unlockedCount: 'Открыто', stars: 'Звёзды',
  bonus: 'Бонус', toMenu: 'В меню', locked: 'Закрыто', reward: 'Награда', goalList: 'Цель уровня',
  allToolsFree: 'В песочнице все 16 инструментов бесплатны! Выбирай квартиру, двор или крышу и устраивай хаос.',
  placeTapHint: 'Перетащи карточку в комнату или тапни по карточке, а затем по месту',
  tapChickenHint: 'Кликни по коробке с курами, чтобы выпустить пернатых! Или жми кнопку «Куры!»',
  tapRotateHint: 'Нажми «Повернуть» или клавишу R, чтобы направить ветер в соседа',
  tapVacHint: 'Пылесосы сами собирают мелочь. Нажми на пылесос — и он чихнёт всё обратно!',
  tapPaintHint: 'Поставь краску на полку или ведро повыше, или швырни на Витю катапультой',
  pressGo: 'Расставь ловушки и нажми «ПОЕХАЛИ!»',
};

const EN = {
  play: 'PLAY!', levels: 'Levels', shop: 'Shop', achievements: 'Achievements', daily: 'Daily',
  sandbox: 'Sandbox', settings: 'Settings', tagline: 'He drilled at 7 AM. Now it’s your turn!',
  menuTitle: 'HEY, NEIGHBOR?!', start: 'Play now', continue: 'Continue',
  letsGo: "LET'S GO!", placePhase: 'PLACE PRANKS', goal: 'GOAL', chaos: 'CHAOS', combo: 'COMBO',
  pause: 'Paused', resume: 'Resume', restart: 'Restart', menu: 'Menu', hint: 'Hint',
  rotate: 'Rotate', clear: 'Remove', next: 'Next level', replay: 'Replay', win: 'VICTORY!',
  timeUp: 'TIME UP!', tryAgain: 'Try again', coins: 'coins', buy: 'Buy', bought: 'Owned',
  upgrade: 'Upgrade', level: 'Lv.', allUnlocked: 'All unlocked!', maxLevel: 'MAX',
  qualityLow: 'Low', qualityMedium: 'Medium', qualityHigh: 'High', qualityAuto: 'Auto',
  sound: 'Sound', on: 'On', off: 'Off', claim: 'Claim', claimed: 'Claimed', back: 'Back',
  nextReward: 'Next streak', readyToday: 'Available today!', comeBack: 'Come back tomorrow!',
  skip: 'Skip', room: 'Room', neighbor: 'Neighbor', resetChaos: 'Reset chaos', pickRoom: 'Pick room',
  adUnavailable: 'Yandex ads run inside Yandex Games only. Your base reward was already granted!',
  doubleCoins: 'Double', adInYandex: '×2 in Yandex Games', switchesButton: 'Flip switch',
  shoot: 'Fire!', chickensNow: 'Hens!', recipesBook: 'Combo recipes', unlockedCount: 'Found', stars: 'Stars',
  bonus: 'Bonus', toMenu: 'Menu', locked: 'Locked', reward: 'Reward', goalList: 'Level goal',
  allToolsFree: 'All 16 tools are free in Sandbox! Pick an apartment, the yard or the roof and make chaos.',
  placeTapHint: 'Drag a card into the room or tap a card, then tap a spot',
  tapChickenHint: 'Click a chicken box to release the hens! Or press the Hens button',
  tapRotateHint: 'Press Rotate or R to aim the fan wind at the neighbor',
  tapVacHint: 'Vacuums collect small junk themselves. Click a vacuum and it will sneeze!',
  tapPaintHint: 'Place paint on a shelf or up high, or catapult it onto Vitya',
  pressGo: 'Set your traps and press LET’S GO',
};

const LEVEL_NAMES_EN = {
  1: 'Good Morning!', 2: 'Elephant Ballet', 3: 'Chicken Disco', 4: 'My Parking Spot',
  5: 'Voice of the Block', 6: 'Cat Revenge', 7: 'Green Neighbor', 8: 'Smart Home',
  9: 'Slippery Business', 10: 'Drum King', 11: 'Pigeon Coup', 12: 'Wind of Change',
  13: 'Never-Ending Renovation', 14: 'Vacuum Champion', 15: 'The Incredible Jump',
  16: 'Neighbors’ Concert', 17: 'Fluffy Catastrophe', 18: 'Three Apartments',
  19: 'Absolute Chaos', 20: 'The Elite Neighbor'
};

let lang = 'ru';
let langExplicit = false;

export function setLanguage(next, explicit = true) {
  lang = next === 'ru' || next === 'be' || next === 'uk' || next === 'kk' ? 'ru' : 'en';
  if (explicit) {
    langExplicit = true;
    try { localStorage.setItem('sosed_lang_explicit', '1'); localStorage.setItem('sosed_lang', lang); } catch (_) { /* ignore */ }
  }
  if (typeof document !== 'undefined' && document.documentElement) document.documentElement.lang = lang;
}

export function hasExplicitLanguage() {
  return langExplicit || (() => { try { return localStorage.getItem('sosed_lang_explicit') === '1'; } catch (_) { return false; } })();
}

export function getLanguage() { return lang; }
export function isRussian() { return lang === 'ru'; }
export function t(key) { return (lang === 'en' ? EN[key] : RU[key]) || RU[key] || key; }
export function levelName(level) { return isRussian() ? level.name : (LEVEL_NAMES_EN[level.id] || level.name); }
export function goalText(level) {
  if (isRussian()) return level.goalTitle || level.goal?.hint || level.name;
  return levelName(level).toUpperCase();
}

const METRIC_LABELS = {
  drillsStopped: ['Дрель', 'Drill'],
  knockdowns: ['Падения', 'Knockdowns'],
  chickensReleased: ['Куры', 'Hens'],
  chaos: ['Хаос', 'Chaos'],
  carAlarms: ['Сирены', 'Alarms'],
  noise: ['Шум', 'Noise'],
  catChain: ['Кот-цепочка', 'Cat chain'],
  paint: ['Краска', 'Paint'],
  switches: ['Щелчки', 'Switches'],
  electricHits: ['Удар током', 'Zaps'],
  slips: ['Скользко', 'Slips'],
  drumHits: ['Барабаны', 'Drums'],
  pigeonSteals: ['Кражи голубей', 'Pigeon steals'],
  windHits: ['Попадания ветром', 'Wind hits'],
  comboPeak: ['Макс. комбо', 'Best combo'],
  vacuumItems: ['В пылесосе', 'Vacuumed'],
  stuntRings: ['Кольца', 'Rings'],
  partyStarsShocked: ['Артисты в шоке', 'Stars shocked'],
  catMayhem: ['Котохаос', 'Cat mayhem'],
  recentShocked3: ['Трое в шоке', '3 in shock'],
  eliteStyles: ['Стыд Барону', 'Baron pranks']
};
export function goalMetricLabel(key) {
  const pair = METRIC_LABELS[key];
  return pair ? (lang === 'en' ? pair[1] : pair[0]) : key;
}
