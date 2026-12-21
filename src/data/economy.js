export const ECONOMY = {
  startingCoins: 720,
  firstClearBonus: 150,
  replayCoins: 45,
  starBonus: 35,
  dailyRewards: [80, 120, 180, 250, 350, 500, 800],
  adMultipliers: { coins: 2, extraItems: 3, rareTrialDuration: 1 },
  interstitialCooldownSec: 150,
  upgradeCostBase: [0, 1.0, 1.45, 2.0, 2.75]
};

export function getUpgradeCost(item, currentLevel) {
  const lvl = Math.max(1, Math.min(5, currentLevel));
  return Math.round(item.upgradeBase * (ECONOMY.upgradeCostBase[lvl] || lvl + 1));
}

export const ACHIEVEMENTS = [
  { id: 'first_prank', name: 'Наконец-то тишина!', description: 'Пройди первый уровень и останови дрель.', stat: 'levelsCompleted', target: 1, reward: 100 },
  { id: 'green_thumb', name: 'Малярный магнат', description: 'Покрась соседей краской 5 раз.', stat: 'paintHits', target: 5, reward: 150 },
  { id: 'combo5', name: 'Пять в ряд', description: 'Собери комбо x5.', stat: 'maxCombo', target: 5, reward: 130 },
  { id: 'combo10', name: 'Легенда подъезда', description: 'Собери комбо x10.', stat: 'maxCombo', target: 10, reward: 280 },
  { id: 'cat_chain', name: 'Кот в шоке, шкаф в шоке', description: 'Проведи кошачью цепочку до падения вещей со шкафа.', stat: 'catChains', target: 1, reward: 180 },
  { id: 'poultry', name: 'Куриный бунт', description: 'Выпусти из коробок 20 кур.', stat: 'chickensReleased', target: 20, reward: 160 },
  { id: 'springy', name: 'Пружинистое настроение', description: 'Подбрось соседей или предметы на батуте 15 раз.', stat: 'trampolines', target: 15, reward: 140 },
  { id: 'no_drill', name: 'Дрель сдана в утиль', description: 'Отними или выбей дрель у соседа 4 раза.', stat: 'drillsDropped', target: 4, reward: 200 },
  { id: 'collector', name: 'Коллекционер пакостей', description: 'Открой 10 разных инструментов.', stat: 'itemsUnlocked', target: 10, reward: 260 },
  { id: 'mechanic', name: 'Технический гений', description: 'Купи 8 уровней улучшений инструментов.', stat: 'upgradeLevelsBought', target: 8, reward: 240 },
  { id: 'stars30', name: 'Созвездие хаоса', description: 'Собери 30 звёзд на уровнях.', stat: 'totalStars', target: 30, reward: 350 },
  { id: 'perfect10', name: 'Трижды перфекционист', description: 'Пройди 10 уровней на 3 звезды.', stat: 'perfectLevels', target: 10, reward: 320 },
  { id: 'blackhole', name: 'Всасыватель вселенной', description: 'Затяни в чёрную дыру 25 предметов или частей соседей.', stat: 'blackholeCaptures', target: 25, reward: 280 },
  { id: 'alien', name: 'Человек с большой планеты', description: 'Подними соседей в луче НЛО 5 раз.', stat: 'ufoLevitates', target: 5, reward: 250 },
  { id: 'recipes', name: 'Повар цепных реакций', description: 'Открой 12 разных рецептов комбинаций.', stat: 'recipesDiscovered', target: 12, reward: 300 },
  { id: 'all20', name: 'Дом под контролем', description: 'Пройди все 20 уровней.', stat: 'levelsCompleted', target: 20, reward: 1000 }
];
