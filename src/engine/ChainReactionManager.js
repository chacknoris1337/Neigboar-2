import { COMBO_RECIPES } from '../data/items.js';

const RECIPE_NAMES_EN = {
  green_noon: 'Green Noon',
  cat_domino: 'Cat Domino',
  cat_pillow_slap: 'Pillow Slap',
  slip_into_paint: 'Slip Into Paint',
  stairway_to_trampoline: 'Flight School',
  ballet_to_paint: 'Paint Ballet',
  duck_boom: 'Duck Boom',
  poultry_airlines: 'Poultry Airlines',
  chicken_trampoline: 'Chicken Trampoline',
  pizza_avalanche: 'Pizza Avalanche',
  gym_orbital: 'Gym Orbital',
  metal_symphony: 'Metal Symphony',
  glasses_weather: 'Glasses Weather',
  vacuum_burp: 'Big Vacuum Sneeze',
  launch_to_paint: 'Precision Launch',
  confetti_boom: 'Party Is Over',
  pigeon_heist: 'Pigeon Heist',
  gravity_slam: 'Zero-G and Back',
  ufo_return: 'Third Noise Contact',
  singularity_pop: 'Back to Places. Almost.',
  switch_spark: 'Smart Home Cries',
  drum_overdrive: 'Drum Overdrive',
  parking_siren: 'Future Siren',
  elite_finale: 'High Society Down'
};

const RECIPE_HINTS_EN = {
  green_noon: 'Bass shakes the furniture until a bucket drops.',
  cat_domino: 'Wind-up mouse leads the cat from sofa to wardrobe.',
  cat_pillow_slap: 'Send a cat onto the sofa pillows.',
  slip_into_paint: 'A banana, a wet floor, green paint.',
  stairway_to_trampoline: 'Slip on a peel straight onto a trampoline.',
  ballet_to_paint: 'Bounce off a trampoline straight into paint.',
  duck_boom: 'One squeak triggers a whole bass wave.',
  poultry_airlines: 'Released hens scatter the furniture.',
  chicken_trampoline: 'Hens love a good bounce.',
  pizza_avalanche: 'Bass shakes snacks off the shelf.',
  gym_orbital: 'Balls, dumbbells and the punching bag join in.',
  metal_symphony: 'Magnet pulls every piece of metal.',
  glasses_weather: 'Strong wind scatters light things.',
  vacuum_burp: 'Swallow too much and press click.',
  launch_to_paint: 'Aimed shot drops a paint bucket.',
  confetti_boom: 'Confetti blast clears a pyramid.',
  pigeon_heist: 'Pigeons drop stolen loot from above.',
  gravity_slam: 'Lift everything up and slam it down.',
  ufo_return: 'Alien beam lifts a neighbor and drops them back.',
  singularity_pop: 'Swallow everything and spit it back out.',
  switch_spark: 'One switch too many for the smart home.',
  drum_overdrive: 'Drums, cymbals, bass and flying junk.',
  parking_siren: 'Trigger a car alarm near an angry neighbor.',
  elite_finale: 'Champagne, surprise and zero gravity for the Baron.'
};

export class ChainReactionManager {
  constructor(options = {}) {
    this.recipes = options.recipes || COMBO_RECIPES;
    this.windowSec = options.windowSec || 12; // окно продолжения цепочки рецепта
    this.chainWindow = options.chainWindow || 9; // окно общего комбо-счётчика
    this.onRecipeComplete = options.onRecipeComplete || null;
    this.onChainUpdate = options.onChainUpdate || null;
    this.onProgress = options.onProgress || null;

    this.allStepEvents = new Set();
    for (const r of this.recipes) for (const s of r.sequence) this.allStepEvents.add(s);
    // Дополнительные шумные события, которые подогревают общий счётчик КОМБО
    for (const e of ['paint_on_face', 'neighbor_startle', 'item_dropped_from_sky', 'bottle_domino', 'champagne_crash']) this.allStepEvents.add(e);

    this.reset();
  }

  reset(now = 0) {
    this.time = now;
    this.progress = new Map();
    for (const r of this.recipes) this.progress.set(r.id, { step: 0, lastTime: -999 });
    this.chainLen = 0;
    this.lastChainTime = -999;
    this.lastChainIncAt = -999;
    this.chainPeak = 0;
    this.completedIds = [];
    this.totalScoreAwarded = 0;
    this.history = [];
  }

  tick(now) {
    this.time = now;
    if (this.chainLen > 0 && now - this.lastChainTime > this.chainWindow) {
      this.chainLen = 0;
      if (this.onChainUpdate) this.onChainUpdate(0, this.chainPeak);
    }
  }

  nameOf(recipe, lang = 'ru') {
    return lang === 'en' ? (RECIPE_NAMES_EN[recipe.id] || recipe.name) : recipe.name;
  }

  hintOf(recipe, lang = 'ru') {
    return lang === 'en' ? (RECIPE_HINTS_EN[recipe.id] || recipe.hint) : recipe.hint;
  }

  // Возвращает { advanced: boolean, completed: [] , points: number, chainLen: number }
  emit(event, now = this.time, meta = null) {
    this.time = now;
    this.history.push({ event, t: now });
    if (this.history.length > 200) this.history.shift();

    let anyAdvanced = false;
    const completed = [];
    let points = 0;

    for (const r of this.recipes) {
      const st = this.progress.get(r.id);
      if (st.step > 0 && now - st.lastTime > this.windowSec) {
        st.step = 0; // цепочка этого рецепта остыла — начинаем заново с нуля (не мешая чужим)
      }
      const expected = r.sequence[st.step];
      if (expected === event) {
        st.step += 1;
        st.lastTime = now;
        anyAdvanced = true;
        if (st.step >= r.sequence.length) {
          completed.push(r);
          st.step = 0;
          st.lastTime = now;
          this.completedIds.push(r.id);
          points += r.points;
          if (this.onRecipeComplete) this.onRecipeComplete(r, meta);
        }
      }
    }

    // Общий счётчик комбо xN — растёт от любого нового события цепочек с минимальным антиспамом
    if (this.allStepEvents.has(event) && now - this.lastChainIncAt >= 0.05) {
      if (now - this.lastChainTime <= this.chainWindow) this.chainLen += 1;
      else this.chainLen = 1;
      this.lastChainTime = now;
      this.lastChainIncAt = now;
      if (this.chainLen > this.chainPeak) this.chainPeak = this.chainLen;
      if (this.onChainUpdate) this.onChainUpdate(this.chainLen, this.chainPeak);
    } else if (this.chainLen === 0 && now - this.lastChainTime > this.chainWindow) {
      this.chainLen = 0;
    }

    if (anyAdvanced && this.onProgress) this.onProgress(event);
    return { advanced: anyAdvanced, completed, points, chainLen: this.chainLen };
  }

  // Частичный прогресс рецептов для интерфейса или тестов
  getProgress(recipeId) {
    return this.progress.get(recipeId)?.step || 0;
  }
}
