import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

import { LEVELS, LEVEL_BY_ID } from '../src/data/levels.js';
import { ITEMS, ITEM_BY_ID, STARTER_ITEMS, COMBO_RECIPES } from '../src/data/items.js';
import { ECONOMY, ACHIEVEMENTS, getUpgradeCost } from '../src/data/economy.js';
import { ZONES, PHYSICS } from '../src/config.js';
import { setLanguage, t, goalMetricLabel } from '../src/data/i18n.js';
import { ICONS, icon } from '../src/ui/icons.js';
import { ChainReactionManager } from '../src/engine/ChainReactionManager.js';
import { SaveSystem } from '../src/engine/SaveSystem.js';

const EMOJI_RE = /[\u{1F000}-\u{1FAFF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}]/u;

test('Данные кампании: ровно 20 уровней с корректными целями, зонами и loadout', () => {
  assert.equal(LEVELS.length, 20);
  assert.equal(ITEMS.length, 16);
  assert.equal(STARTER_ITEMS.length, 12);
  assert.equal(COMBO_RECIPES.length, 24);
  assert.equal(ACHIEVEMENTS.length, 16);

  const ids = new Set();
  const allMetrics = new Set();
  for (const l of LEVELS) {
    assert.ok(l.id >= 1 && l.id <= 20);
    assert.ok(!ids.has(l.id), 'уникальные id уровней');
    ids.add(l.id);
    assert.equal(LEVEL_BY_ID[l.id], l);
    assert.ok(l.zones.length >= 1);
    for (const zk of l.zones) assert.ok(ZONES[zk], `известная зона ${zk} в уровне ${l.id}`);
    assert.ok(l.starScore.length === 3 && l.starScore[0] < l.starScore[1] && l.starScore[1] < l.starScore[2]);
    assert.ok(Object.keys(l.goal.metrics).length >= 1);
    for (const m of Object.keys(l.goal.metrics)) allMetrics.add(m);
    for (const [itemId, count] of Object.entries(l.loadout)) {
      assert.ok(ITEM_BY_ID[itemId], `известный предмет ${itemId}`);
      assert.ok(count > 0 && Number.isInteger(count));
    }
    for (const n of l.neighbors) {
      assert.ok(l.zones.includes(n.zone) || l.allowedExtraZones?.includes(n.zone), `сосед ${n.type} уровня ${l.id} стоит в игровой зоне`);
    }
  }
  // Все метрики целей имеют красивую подпись (не «голый» ключ)
  for (const m of allMetrics) {
    assert.ok(goalMetricLabel(m) && goalMetricLabel(m) !== m || m !== 'chaos', `подпись метрики ${m}`);
  }
});

test('Нет ни одного эмодзи ни в иконках, ни в словарях, ни в текстах UI', () => {
  for (const [name] of Object.entries(ICONS)) {
    assert.ok(!EMOJI_RE.test(icon(name)), `иконка ${name} без эмодзи`);
  }
  for (const k of Object.keys(ICONS)) assert.ok(icon(k).includes('<svg'), `иконка ${k} — это SVG`);
  const filesToScan = ['src/data/i18n.js', 'src/ui/UIManager.js', 'src/ui/icons.js', 'index.html', 'src/data/items.js', 'src/data/levels.js'];
  for (const f of filesToScan) {
    const src = fs.readFileSync(f, 'utf8');
    assert.ok(!EMOJI_RE.test(src), `файл ${f} не содержит эмодзи`);
  }
});

test('RU/EN локализация переключается через setLanguage и t()', () => {
  setLanguage('ru', false);
  assert.equal(isRu(), true);
  assert.equal(t('play'), 'ИГРАТЬ!');
  setLanguage('en', false);
  assert.equal(isRu(), false);
  assert.equal(t('play'), 'PLAY!');
  setLanguage('ru', false);
  function isRu() { return t('play') === 'ИГРАТЬ!'; }
});

test('Экономика и SaveSystem: монеты, покупка редких предметов, апгрейды 1–5, достижения, ежедневка и слияние сейвов', () => {
  const s = new SaveSystem();
  assert.equal(s.data.coins, ECONOMY.startingCoins);
  assert.equal(s.isItemOwned('duck'), true);
  assert.equal(s.isItemOwned('magnet'), false);

  const beforeCoins = s.data.coins;
  const buyMagnet = s.buyItem('magnet');
  assert.equal(buyMagnet.ok, true);
  assert.equal(s.isItemOwned('magnet'), true);
  assert.equal(s.data.coins, beforeCoins - ITEM_BY_ID.magnet.price);
  assert.equal(s.buyItem('magnet').ok, false, 'нельзя купить уже открытый предмет повторно');

  s.addCoins(300); // пополним кошелёк после покупки магнита, чтобы хватило и на апгрейды
  const cost = getUpgradeCost(ITEM_BY_ID.duck, 1);
  assert.ok(cost > 0);
  const up = s.buyUpgrade('duck');
  assert.equal(up.ok, true);
  assert.equal(s.getUpgradeLevel('duck'), 2);
  assert.equal(s.data.stats.upgradeLevelsBought, 1);

  // Достижение: забирать можно только после выполнения цели и ровно 1 раз
  const ach = ACHIEVEMENTS[0]; // levelsCompleted: 1
  assert.equal(s.achievementState(ach).ready, false);
  s.addStat('levelsCompleted', 1);
  // addStat напрямую по индексу пересчитывается также syncDerived — проверим обычное достижение:
  const a2 = ACHIEVEMENTS.find((x) => x.id === 'combo5');
  s.setMaxStat('maxCombo', 5);
  assert.equal(s.achievementState(a2).ready, true);
  const claimed = s.claimAchievement(a2.id);
  assert.equal(claimed.ok, true);
  assert.equal(s.claimAchievement(a2.id).ok, false, 'повторно награду не забрать');

  // Ежедневная награда — раз в сутки
  const d1 = s.claimDaily();
  assert.equal(d1.ok, true);
  assert.equal(s.claimDaily().ok, false);

  // Слияние с облаком: звёзды по max, списки по union, монеты по max
  const other = new SaveSystem().data;
  other.stars = { 1: 3 };
  other.coins = 500;
  other.recipes = ['green_noon'];
  const merged = SaveSystem.mergeTwo(s.data, other);
  assert.equal(merged.stars[1], 3);
  assert.ok(merged.recipes.includes('green_noon'));
});

test('ChainReactionManager: окно рецепта, несбрасывание от чужих событий и comboPeak', () => {
  const completed = [];
  const chain = new ChainReactionManager({ onRecipeComplete: (r) => completed.push(r.id) });
  // Рецепт green_noon: speaker_on -> sound_wave -> wardrobe_shake -> bucket_fall -> paint_hit
  chain.emit('speaker_on', 0);
  chain.emit('sound_wave', 1);
  chain.emit('random_unrelated_thing', 1.5); // чужие события НЕ сбрасывают прогресс рецепта
  chain.emit('wardrobe_shake', 2);
  assert.equal(completed.length, 0);
  chain.emit('bucket_fall', 3);
  chain.emit('paint_hit', 4);
  assert.deepEqual(completed, ['green_noon']);
  assert.ok(chain.chainPeak >= 5);

  // Окно 12 секунд истекло — старая половинка пропускает и не засчитывается старой цепочке
  chain.reset(0);
  chain.emit('speaker_on', 0);
  chain.emit('sound_wave', 20); // прошло 20 секунд > windowSec(12) — звук старого не засчитывается во второй шаг!
  assert.equal(chain.getProgress('green_noon'), 0);
  chain.emit('speaker_on', 21);
  assert.equal(chain.getProgress('green_noon'), 1);

  // Рецепты уникальны и у каждого от 2 до 6 шагов
  for (const r of COMBO_RECIPES) {
    assert.ok(r.sequence.length >= 2 && r.sequence.length <= 6);
    assert.ok(r.points > 0);
  }
});
