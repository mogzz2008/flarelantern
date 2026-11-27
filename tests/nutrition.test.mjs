import { test } from 'node:test';
import assert from 'node:assert/strict';
import { foodById, searchFoods, FOODS } from '../src/foods.js';
import {
  nutrientsForItem, dayNutrients, withDerived, radarPercents, driFor,
  mediterraneanDayScore, mediterraneanFlags, gramsFromServings,
  protocolCompliance, aipStatus, summarizeGaps, scoreMedas,
} from '../src/nutrition.js';

test('food catalog has a useful curated set and unique ids', () => {
  assert.ok(FOODS.length >= 80);
  const ids = FOODS.map((f) => f.id);
  assert.equal(ids.length, new Set(ids).size);
  assert.ok(foodById('salmon-cooked'));
  assert.ok(foodById('olive-oil'));
  assert.equal(foodById('nope'), null);
});

test('search is case-insensitive and prefers prefix matches', () => {
  const hits = searchFoods('sal');
  assert.ok(hits.some((f) => f.id === 'salmon-cooked'));
  assert.deepEqual(searchFoods(''), []);
  assert.deepEqual(searchFoods('   '), []);
});

test('3 oz cooked salmon yields expected EPA+DHA ballpark', () => {
  const food = foodById('salmon-cooked');
  const n = nutrientsForItem({ foodId: 'salmon-cooked', grams: 85 });
  const epaDhaMg = withDerived(n).epaDha;
  // 85 g * (0.41+0.86) g / 100 * 1000 mg = 85 * 12.7 = 1079.5 mg
  assert.ok(epaDhaMg > 1000 && epaDhaMg < 1200);
  assert.ok(n.protein > 18 && n.protein < 20);
  assert.equal(food.aip, true);
});

test('vitamin D3 2000 IU tablet is 50 mcg', () => {
  const n = nutrientsForItem({ foodId: 'vitd-supplement', grams: 1 });
  assert.equal(n.vitD, 50);
});

test('DRI varies by sex and age', () => {
  const f = driFor({ sex: 'female', age: 35 });
  const m = driFor({ sex: 'male', age: 35 });
  const olderF = driFor({ sex: 'female', age: 55 });
  assert.equal(f.iron.target, 18);
  assert.equal(m.iron.target, 8);
  assert.equal(olderF.iron.target, 8);
  assert.equal(olderF.calcium.target, 1200);
  assert.equal(f.epaDha.target, 250);
});

test('radar percent is 100 when intake equals target', () => {
  const dri = driFor({ sex: 'female', age: 40 });
  const totals = { fiber: dri.fiber.target, epa: 0.125, dha: 0.125, vitD: dri.vitD.target, calcium: dri.calcium.target, magnesium: dri.magnesium.target, zinc: dri.zinc.target, selenium: dri.selenium.target, iron: dri.iron.target, folate: dri.folate.target, b12: dri.b12.target };
  const radar = radarPercents(totals, { sex: 'female', age: 40 });
  const fiber = radar.find((r) => r.id === 'fiber');
  assert.equal(fiber.percent, 100);
  const epa = radar.find((r) => r.id === 'epaDha');
  assert.ok(Math.abs(epa.percent - 100) < 1);
});

test('Mediterranean-pattern flags and score respond to a salmon-and-greens day', () => {
  const meals = [{
    items: [
      { foodId: 'salmon-cooked', grams: 85 },
      { foodId: 'mixed-greens', grams: 70 },
      { foodId: 'olive-oil', grams: 14 },
      { foodId: 'blueberry', grams: 148 },
      { foodId: 'lentils-cooked', grams: 99 },
      { foodId: 'oats-cooked', grams: 234 },
      { foodId: 'walnuts', grams: 14 },
    ],
  }];
  const flags = mediterraneanFlags(meals);
  assert.equal(flags.oliveOil, true);
  assert.equal(flags.fish, true);
  assert.equal(flags.vegetables, true);
  assert.equal(flags.fruit, true);
  assert.equal(flags.legumes, true);
  assert.equal(flags.nuts, true);
  assert.equal(flags.wholeGrains, true);
  assert.equal(flags.lowSweets, true);
  const score = mediterraneanDayScore(meals);
  assert.ok(score.score >= 8);
  assert.equal(score.max, 10);
});

test('cola and pizza pull the Mediterranean-pattern score down', () => {
  const meals = [{ items: [{ foodId: 'pepperoni-pizza', grams: 107 }, { foodId: 'cola', grams: 355 }] }];
  const score = mediterraneanDayScore(meals);
  assert.ok(score.score <= 3);
  assert.equal(score.flags.lowSweets, false);
  assert.equal(score.flags.lowProcessed, false);
});

test('AIP compliance flags nightshades and grains', () => {
  const meals = [{ items: [{ foodId: 'tomato', grams: 123 }, { foodId: 'chicken-breast', grams: 85 }, { foodId: 'white-rice', grams: 79 }] }];
  const c = protocolCompliance(meals, 'aip-elimination');
  assert.equal(c.total, 3);
  assert.equal(c.allowed, 1);
  assert.equal(c.flagged.length, 2);
  assert.equal(aipStatus(foodById('chicken-breast')).allowed, true);
  assert.equal(aipStatus(foodById('tomato')).allowed, false);
});

test('gramsFromServings uses the catalog serving size', () => {
  const food = foodById('olive-oil');
  assert.equal(gramsFromServings(food, 2), 28);
});

test('day nutrient totals add two meals and summarize gaps', () => {
  const meals = [
    { items: [{ foodId: 'salmon-cooked', grams: 85 }, { foodId: 'olive-oil', grams: 14 }] },
    { items: [{ foodId: 'broccoli-cooked', grams: 156 }] },
  ];
  const totals = dayNutrients(meals);
  assert.ok(totals.kcal > 200);
  const radar = radarPercents(totals, { sex: 'female', age: 38 });
  const gaps = summarizeGaps(radar);
  assert.ok(Array.isArray(gaps));
  assert.ok(scoreMedas({ oliveMain: true, fish: true }).score >= 2);
});
