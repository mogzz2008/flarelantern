/**
 * Nutrient totals, DRI comparison, and dietary-pattern scores.
 * DRI/AI values follow NIH Office of Dietary Supplements fact sheets and
 * the National Academies DRIs (adults). EPA+DHA has no official DRI;
 * the 250–500 mg/day range reflects Dietary Guidelines for Americans
 * seafood advice (~8 oz/week of a variety of seafood).
 * Pattern scores are educational, not a prescription.
 */

import { clamp, round, sum } from './util.js';
import { foodById } from './foods.js';

export const NUTRIENT_KEYS = [
  'kcal', 'protein', 'carb', 'fat', 'fiber', 'satFat', 'mufa', 'pufa',
  'epa', 'dha', 'vitD', 'calcium', 'iron', 'magnesium', 'zinc', 'selenium',
  'folate', 'b12', 'vitA', 'vitC', 'vitE', 'sodium', 'potassium', 'addedSugar',
];

export const RADAR_NUTRIENTS = [
  { id: 'fiber', label: 'Fiber', unit: 'g' },
  { id: 'epaDha', label: 'EPA + DHA', unit: 'mg' },
  { id: 'vitD', label: 'Vitamin D', unit: 'mcg' },
  { id: 'calcium', label: 'Calcium', unit: 'mg' },
  { id: 'magnesium', label: 'Magnesium', unit: 'mg' },
  { id: 'zinc', label: 'Zinc', unit: 'mg' },
  { id: 'selenium', label: 'Selenium', unit: 'mcg' },
  { id: 'iron', label: 'Iron', unit: 'mg' },
  { id: 'folate', label: 'Folate', unit: 'mcg' },
  { id: 'b12', label: 'Vitamin B12', unit: 'mcg' },
];

/** Adult DRIs/AIs. Sex/age variants applied in driFor(). */
export const DRI_BASE = {
  fiber: { female: 25, male: 38, unit: 'g', kind: 'AI' },
  epaDha: { female: 250, male: 250, unit: 'mg', kind: 'guidance' },
  vitD: { female: 15, male: 15, unit: 'mcg', kind: 'RDA', older: 20 },
  calcium: { female: 1000, male: 1000, unit: 'mg', kind: 'RDA', femaleOlder: 1200, maleOlder: 1200 },
  magnesium: { female: 320, male: 420, unit: 'mg', kind: 'RDA' },
  zinc: { female: 8, male: 11, unit: 'mg', kind: 'RDA' },
  selenium: { female: 55, male: 55, unit: 'mcg', kind: 'RDA' },
  iron: { female: 18, male: 8, unit: 'mg', kind: 'RDA', femaleOlder: 8 },
  folate: { female: 400, male: 400, unit: 'mcg', kind: 'RDA' },
  b12: { female: 2.4, male: 2.4, unit: 'mcg', kind: 'RDA' },
  calciumNote: 'Women and men 51+ often need 1,200 mg calcium.',
};

export function driFor(profile = {}) {
  const sex = profile.sex === 'male' ? 'male' : 'female';
  const age = Number(profile.age) || 35;
  const older = age >= 51;
  const out = {};
  for (const [key, spec] of Object.entries(DRI_BASE)) {
    if (!spec || typeof spec !== 'object' || !spec.unit) continue;
    let target = spec[sex];
    if (key === 'vitD' && age >= 71) target = spec.older;
    if (key === 'calcium' && older) target = sex === 'male' ? spec.maleOlder : spec.femaleOlder;
    if (key === 'iron' && sex === 'female' && older) target = spec.femaleOlder;
    out[key] = { target, unit: spec.unit, kind: spec.kind };
  }
  return out;
}

export function emptyNutrients() {
  return Object.fromEntries(NUTRIENT_KEYS.map((k) => [k, 0]));
}

export function nutrientsForItem(item) {
  const food = item.food || (item.foodId ? foodById(item.foodId) : null);
  const grams = Number(item.grams);
  if (!food || !Number.isFinite(grams) || grams <= 0) {
    const custom = item.nutrients || null;
    if (custom) {
      const out = emptyNutrients();
      for (const key of NUTRIENT_KEYS) out[key] = Number(custom[key]) || 0;
      return out;
    }
    return emptyNutrients();
  }
  const out = emptyNutrients();
  const factor = grams / 100;
  for (const key of NUTRIENT_KEYS) {
    out[key] = (Number(food.per100g[key]) || 0) * factor;
  }
  return out;
}

export function addNutrients(a, b) {
  const out = emptyNutrients();
  for (const key of NUTRIENT_KEYS) out[key] = (a[key] || 0) + (b[key] || 0);
  return out;
}

export function scaleNutrients(n, factor) {
  const out = emptyNutrients();
  for (const key of NUTRIENT_KEYS) out[key] = (n[key] || 0) * factor;
  return out;
}

export function mealNutrients(meal) {
  return (meal.items || []).reduce((acc, item) => addNutrients(acc, nutrientsForItem(item)), emptyNutrients());
}

export function dayNutrients(meals) {
  return (meals || []).reduce((acc, meal) => addNutrients(acc, mealNutrients(meal)), emptyNutrients());
}

export function withDerived(n) {
  return { ...n, epaDha: ((n.epa || 0) + (n.dha || 0)) * 1000 };
}

export function radarPercents(dayTotals, profile) {
  const dri = driFor(profile);
  const derived = withDerived(dayTotals);
  return RADAR_NUTRIENTS.map((nutrient) => {
    const target = dri[nutrient.id]?.target || 0;
    const value = derived[nutrient.id] || 0;
    const pct = target ? (value / target) * 100 : 0;
    return {
      ...nutrient,
      value: round(value, nutrient.id === 'b12' || nutrient.id === 'vitD' ? 2 : 1),
      target,
      percent: round(pct, 1),
      capped: clamp(pct, 0, 150),
      kind: dri[nutrient.id]?.kind,
    };
  });
}

export function averageRadar(days, profile) {
  if (!days.length) return radarPercents(emptyNutrients(), profile);
  const totals = days.reduce((acc, n) => addNutrients(acc, n), emptyNutrients());
  return radarPercents(scaleNutrients(totals, 1 / days.length), profile);
}

/**
 * A practical daily Mediterranean-pattern checklist informed by MEDAS / PREDIMED
 * (Schröder H, et al. J Nutr. 2011;141(6):1140–1145. PMID: 21508208)
 * and the Trichopoulou Mediterranean diet score components
 * (Trichopoulou A, et al. N Engl J Med. 2003;348(26):2599–2608. PMID: 12826634).
 * Daily points are a prototype pattern score (0–10), not the official 14-item MEDAS interview.
 */
export const MED_COMPONENTS = [
  { id: 'oliveOil', label: 'Olive oil as the main added fat', points: 1 },
  { id: 'vegetables', label: 'At least 2 servings of vegetables', points: 1 },
  { id: 'fruit', label: 'At least 2 servings of fruit', points: 1 },
  { id: 'legumes', label: 'Legumes (beans, lentils, chickpeas)', points: 1 },
  { id: 'fish', label: 'Fish or seafood', points: 1 },
  { id: 'nuts', label: 'Nuts or seeds', points: 1 },
  { id: 'wholeGrains', label: 'Whole grains', points: 1 },
  { id: 'poultryOverRed', label: 'Poultry or plant protein rather than red/processed meat', points: 1 },
  { id: 'lowSweets', label: 'No sugary drinks or sweets', points: 1 },
  { id: 'lowProcessed', label: 'No ultra-processed packaged entrees or processed meats', points: 1 },
];

export function mediterraneanDayScore(meals) {
  const flags = mediterraneanFlags(meals);
  const points = MED_COMPONENTS.filter((c) => flags[c.id]).length;
  return { type: 'med-daily', score: points, max: 10, flags, band: medBand(points) };
}

export function mediterraneanFlags(meals) {
  const items = (meals || []).flatMap((m) => m.items || []);
  const tags = new Set();
  const cats = new Set();
  for (const item of items) {
    const food = item.food || foodById(item.foodId);
    if (!food) continue;
    (food.tags || []).forEach((t) => tags.add(t));
    cats.add(food.category);
  }
  const has = (...list) => list.some((t) => tags.has(t) || cats.has(t));
  const redOrProcessed = has('red-meat', 'processed-meat');
  const poultryOrPlant = has('poultry', 'legume', 'fish', 'seafood', 'tofu');
  return {
    oliveOil: has('olive-oil'),
    vegetables: has('vegetable', 'leafy-green'),
    fruit: has('fruit'),
    legumes: has('legume'),
    fish: has('fish', 'seafood'),
    nuts: has('nut', 'seed'),
    wholeGrains: has('whole-grain'),
    poultryOverRed: poultryOrPlant && !redOrProcessed,
    lowSweets: !has('sweet', 'sugary-drink'),
    lowProcessed: !has('processed-meat', 'ultra-processed'),
  };
}

export function medBand(score) {
  if (score >= 8) return { id: 'high', label: 'Higher Mediterranean-pattern day', tone: 'calm' };
  if (score >= 5) return { id: 'moderate', label: 'Mixed Mediterranean-pattern day', tone: 'ok' };
  return { id: 'low', label: 'Lower Mediterranean-pattern day', tone: 'watch' };
}

/**
 * Official-style 14-item MEDAS screener (weekly / habitual).
 * Schröder et al., J Nutr. 2011;141(6):1140–1145. PMID: 21508208.
 * Items are reproduced in short form for educational self-scoring.
 */
export const MEDAS_ITEMS = [
  { id: 'oliveMain', label: 'Is olive oil the main culinary fat you use?', yes: 1 },
  { id: 'olive4tbsp', label: 'Do you use 4 or more tablespoons of olive oil per day (including cooking)?', yes: 1 },
  { id: 'veg2', label: 'Do you eat 2 or more servings of vegetables a day?', yes: 1 },
  { id: 'fruit3', label: 'Do you eat 3 or more servings of fruit a day?', yes: 1 },
  { id: 'redMeat', label: 'Do you eat less than 1 serving of red or processed meat a day?', yes: 1 },
  { id: 'butter', label: 'Do you eat less than 1 serving of butter, margarine, or cream a day?', yes: 1 },
  { id: 'sweetDrinks', label: 'Do you drink less than 1 sugary beverage a day?', yes: 1 },
  { id: 'wine', label: 'Do you drink 7 or more glasses of wine a week? (choose No if you do not drink alcohol; this item is optional and not required for health)', yes: 1, optional: true },
  { id: 'legumes', label: 'Do you eat 3 or more servings of legumes a week?', yes: 1 },
  { id: 'fish', label: 'Do you eat 3 or more servings of fish or seafood a week?', yes: 1 },
  { id: 'sweets', label: 'Do you eat fewer than 3 servings of commercial sweets or pastries a week?', yes: 1 },
  { id: 'nuts', label: 'Do you eat 3 or more servings of nuts a week?', yes: 1 },
  { id: 'poultry', label: 'Do you prefer poultry or plant proteins over red meat?', yes: 1 },
  { id: 'sofrito', label: 'Do you eat dishes cooked with tomato, onion, garlic, and olive oil (sofrito-style) 2 or more times a week?', yes: 1 },
];

export function scoreMedas(answers = {}) {
  let score = 0;
  const detail = {};
  for (const item of MEDAS_ITEMS) {
    const yes = Boolean(answers[item.id]);
    detail[item.id] = yes;
    if (yes) score += item.yes;
  }
  return {
    type: 'medas',
    score,
    max: 14,
    components: detail,
    band: score >= 10 ? { id: 'high', label: 'Higher habitual Mediterranean adherence (≥10)', tone: 'calm' }
      : score >= 6 ? { id: 'moderate', label: 'Moderate habitual Mediterranean adherence', tone: 'ok' }
        : { id: 'low', label: 'Lower habitual Mediterranean adherence', tone: 'watch' },
  };
}

/** AIP elimination allowances, informed by published AIP IBD protocol descriptions (Konijeti et al. 2017), not a prescription. */
export function aipStatus(food) {
  if (!food) return { allowed: false, reason: 'Unknown food' };
  if (food.aip === true) return { allowed: true, reason: food.aipNote || 'Typically included during AIP elimination in published protocols' };
  if (food.aip === false) return { allowed: false, reason: food.aipNote || 'Typically removed during AIP elimination in published protocols' };
  return { allowed: false, reason: 'Not classified' };
}

export function protocolCompliance(meals, protocol = 'aip-elimination') {
  const items = (meals || []).flatMap((m) => (m.items || []).map((item) => {
    const food = item.food || foodById(item.foodId);
    return { item, food };
  }));
  if (protocol !== 'aip-elimination') {
    return { protocol, total: items.length, allowed: items.length, flagged: [] };
  }
  const flagged = items.filter(({ food }) => food && food.aip === false);
  return {
    protocol,
    total: items.length,
    allowed: items.length - flagged.length,
    flagged: flagged.map(({ food, item }) => ({
      name: food?.name || item.name || 'Food',
      reason: food?.aipNote || 'Typically removed during AIP elimination',
    })),
  };
}

export function gramsFromServings(food, servings) {
  const g = Number(food?.servingG) || 100;
  return round((Number(servings) || 0) * g, 1);
}

export function summarizeGaps(radar) {
  return radar
    .filter((n) => n.percent < 80)
    .sort((a, b) => a.percent - b.percent)
    .map((n) => ({
      id: n.id,
      label: n.label,
      percent: n.percent,
      value: n.value,
      target: n.target,
      unit: n.unit,
    }));
}

export function antiInflammatoryDayNotes(flags, nutrients) {
  const notes = [];
  if (flags.fish) notes.push('Fish or seafood logged — a Mediterranean-pattern source of long-chain omega-3 fats.');
  if (flags.oliveOil) notes.push('Olive oil used as an added fat — a core Mediterranean-pattern component.');
  if (flags.vegetables && flags.fruit) notes.push('Fruit and vegetables both present, supporting fiber and polyphenol intake.');
  if (flags.lowSweets && flags.lowProcessed) notes.push('No sugary drinks, sweets, or processed meats logged today.');
  if (!flags.fish && withDerived(nutrients).epaDha < 100) {
    notes.push('EPA + DHA looks low today. Fatty fish, fortified foods, or a clinician-guided supplement are common ways people close this gap.');
  }
  if ((nutrients.fiber || 0) < 15) {
    notes.push('Fiber is on the low side today. Vegetables, fruit, legumes, and whole grains are typical ways to raise it.');
  }
  return notes;
}

export { sum };
