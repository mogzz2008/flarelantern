/**
 * Illustrative synthetic profile used only for demonstration.
 * This is not a real person and not real clinical data.
 */

import { addDays, todayISO } from './util.js';
import { foodById } from './foods.js';
import { scoreRapid3 } from './scores.js';
import { scoreMedas } from './nutrition.js';

export const DEMO_DISCLAIMER = 'Illustrative synthetic profile — not a real person, and not real clinical data.';

export const DEMO_PROFILE = {
  id: 'jordan-hale-synthetic',
  displayName: 'Jordan Hale',
  conditions: ['ra'],
  sex: 'female',
  age: 38,
  clinicianName: 'Dr. Priya Raman (illustrative)',
};

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a += 0x6D2B79F5;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const SERVING = (id, servings = 1) => {
  const food = foodById(id);
  if (!food) throw new Error(`Missing demo food: ${id}`);
  return { foodId: id, grams: Math.round(food.servingG * servings * 10) / 10, name: food.name };
};

function meal(date, mealType, ids, notes = '') {
  return {
    date,
    mealType,
    notes,
    items: ids.map((entry) => {
      if (typeof entry === 'string') return SERVING(entry, 1);
      return SERVING(entry[0], entry[1]);
    }),
    ts: `${date}T12:00:00`,
  };
}

export function buildDemoState(anchorDate = todayISO(), seed = 20270108) {
  const rand = mulberry32(seed);
  const start = addDays(anchorDate, -41);
  const meals = [];
  const checkins = [];
  const instruments = [];
  const biomarkers = [];

  const jitter = (n, amt) => {
    const v = n + (rand() - 0.5) * amt;
    return Math.max(0, Math.min(10, Math.round(v * 10) / 10));
  };

  for (let i = 0; i < 42; i += 1) {
    const date = addDays(start, i);
    const dow = new Date(`${date}T12:00:00`).getDay();
    const cycleDay = ((i + 8) % 28) + 1;
    const perimenstrual = cycleDay <= 3 || cycleDay >= 27;
    const roughNight = rand() < 0.18 || i === 11 || i === 24 || i === 33;
    const treatMeal = dow === 5 || dow === 6 && rand() < 0.55 || i === 10 || i === 23 || i === 32;
    const lowFiber = treatMeal;

    // Meals
    if (!treatMeal) {
      meals.push(meal(date, 'breakfast', [
        ['oats-cooked', 1],
        'blueberry',
        ['walnuts', 0.5],
        'green-tea',
      ]));
      meals.push(meal(date, 'lunch', [
        ['salmon-cooked', 1],
        ['mixed-greens', 1],
        'olive-oil',
        'avocado',
        'lemon',
      ].concat(i % 3 === 0 ? ['quinoa-cooked'] : ['sweet-potato'])));
      meals.push(meal(date, 'dinner', [
        i % 2 === 0 ? 'chicken-breast' : 'lentils-cooked',
        'broccoli-cooked',
        'olive-oil',
        'carrot',
        dow === 0 ? 'red-wine' : 'green-tea',
      ]));
      if (rand() < 0.4) meals.push(meal(date, 'snack', ['apple', ['almonds', 0.7]]));
    } else {
      meals.push(meal(date, 'breakfast', ['white-bread', 'butter', 'coffee-black', 'orange-juice']));
      if (rand() < 0.5) {
        meals.push(meal(date, 'lunch', ['fast-burger', 'french-fries', 'cola']));
        meals.push(meal(date, 'dinner', ['pepperoni-pizza', 'cola', ['cookie-chip', 2]]));
      } else {
        meals.push(meal(date, 'lunch', ['pepperoni-pizza', 'cola']));
        meals.push(meal(date, 'dinner', ['fast-burger', 'french-fries', 'ice-cream']));
      }
    }
    // Most days: VITAL-style supplements (illustrative only)
    if (i % 7 !== 6) {
      meals.push(meal(date, 'supplement', ['vitd-supplement', 'omega3-supplement']));
    }

    const sleepHours = roughNight ? jitter(5.2, 1.2) : jitter(7.4, 0.8);
    const sleepQuality = roughNight ? jitter(3.4, 1.5) : jitter(7.6, 1.4);
    const stress = treatMeal || roughNight ? jitter(6.4, 1.6) : jitter(3.2, 1.8);
    let pain = treatMeal ? jitter(5.8, 1.4) : jitter(3.1, 1.3);
    if (perimenstrual) pain += 0.8;
    // Next-day echo of treat meals / rough nights
    if (i > 0) {
      const prevTreat = [10, 23, 32].includes(i - 1) || (new Date(`${addDays(start, i - 1)}T12:00:00`).getDay() === 5);
      if (prevTreat || roughNight) pain += 1.1;
    }
    pain = Math.max(0, Math.min(10, Math.round(pain * 10) / 10));
    const fatigue = Math.max(0, Math.min(10, Math.round((pain * 0.7 + (10 - sleepQuality) * 0.4 + (perimenstrual ? 0.8 : 0) + jitter(0, 1)) * 10) / 10));
    const stiffness = Math.max(0, Math.min(10, Math.round((pain * 0.8 + jitter(0, 1)) * 10) / 10));
    const brainFog = Math.max(0, Math.min(10, Math.round(((10 - sleepQuality) * 0.5 + fatigue * 0.3 + jitter(0, 1)) * 10) / 10));
    const gi = lowFiber ? jitter(5.2, 1.6) : jitter(1.6, 1.4);
    const mood = Math.max(0, Math.min(10, Math.round((stress * 0.5 + fatigue * 0.3 + jitter(0, 1)) * 10) / 10));
    const flare = pain >= 6.5 && fatigue >= 6;
    checkins.push({
      id: `demo_check_${date}`,
      date,
      pain, fatigue, brainFog, gi, mood, stiffness, stress,
      sleepQuality, sleepHours,
      flare,
      flareSeverity: flare ? Math.max(1, Math.round((pain - 4) * 10) / 10) : null,
      cycleDay,
      notes: flare ? 'Synthetic flare-day note: stiff morning, low energy, protected the afternoon.' : '',
      ts: `${date}T21:00:00`,
    });

    if (i % 7 === 6 || flare) {
      const fnLevel = Math.min(3, Math.max(0, Math.round(pain / 4)));
      const functionItems = Object.fromEntries([
        'dress', 'bed', 'cup', 'walk', 'wash', 'bend', 'faucets', 'car', 'twomiles', 'sports',
      ].map((id, idx) => {
        let v = fnLevel;
        if (id === 'twomiles' || id === 'sports') v = Math.min(3, fnLevel + 1);
        if (id === 'cup' || id === 'faucets') v = Math.max(0, fnLevel - 1);
        if (idx === 0) v = Math.min(3, v);
        return [id, v];
      }));
      const result = scoreRapid3({ functionItems, pain, patientGlobal: Math.max(0, Math.min(10, Math.round((pain + fatigue) / 2 * 10) / 10)) });
      instruments.push({
        id: `demo_rapid3_${date}`,
        date,
        type: 'rapid3',
        answers: { functionItems, pain, patientGlobal: result.components.patientGlobal },
        result,
        ts: `${date}T20:00:00`,
      });
    }
  }

  instruments.push({
    id: 'demo_medas',
    date: addDays(start, 40),
    type: 'medas',
    answers: {
      oliveMain: true, olive4tbsp: true, veg2: true, fruit3: false, redMeat: true,
      butter: true, sweetDrinks: false, wine: false, legumes: true, fish: true,
      sweets: false, nuts: true, poultry: true, sofrito: true,
    },
    result: scoreMedas({
      oliveMain: true, olive4tbsp: true, veg2: true, fruit3: false, redMeat: true,
      butter: true, sweetDrinks: false, wine: false, legumes: true, fish: true,
      sweets: false, nuts: true, poultry: true, sofrito: true,
    }),
    ts: `${addDays(start, 40)}T18:00:00`,
  });

  biomarkers.push(
    { id: 'demo_crp1', date: addDays(start, 5), kind: 'crp', value: 8.4, unit: 'mg/L', notes: 'Synthetic lab value', ts: `${addDays(start, 5)}T10:00:00` },
    { id: 'demo_crp2', date: addDays(start, 26), kind: 'crp', value: 4.1, unit: 'mg/L', notes: 'Synthetic lab value', ts: `${addDays(start, 26)}T10:00:00` },
    { id: 'demo_vitd1', date: addDays(start, 2), kind: 'vitd', value: 24, unit: 'ng/mL', notes: 'Synthetic lab value', ts: `${addDays(start, 2)}T10:00:00` },
    { id: 'demo_vitd2', date: addDays(start, 30), kind: 'vitd', value: 32, unit: 'ng/mL', notes: 'Synthetic lab value', ts: `${addDays(start, 30)}T10:00:00` },
    { id: 'demo_esr1', date: addDays(start, 5), kind: 'esr', value: 28, unit: 'mm/h', notes: 'Synthetic lab value', ts: `${addDays(start, 5)}T10:00:00` },
  );

  const protocols = [{
    id: 'demo_med_protocol',
    type: 'mediterranean',
    phase: 'active',
    startDate: start,
    endDate: '',
    notes: 'Synthetic Mediterranean-pattern intention, with clearly visible weekend drift.',
    challenges: [],
  }, {
    id: 'demo_aip_explore',
    type: 'aip',
    phase: 'reintroduction',
    startDate: addDays(start, 18),
    endDate: addDays(start, 28),
    notes: 'Short illustrative reintroduction window — not a real protocol history.',
    challenges: [
      { id: 'demo_chal_egg', date: addDays(start, 22), foodName: 'Egg, whole, hard-boiled', result: 'symptom', notes: 'Synthetic: more stiffness the next morning (illustrative only).' },
      { id: 'demo_chal_tomato', date: addDays(start, 26), foodName: 'Tomato, raw', result: 'ok', notes: 'Synthetic: no clear change logged.' },
    ],
  }];

  return {
    version: 1,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    onboardingComplete: true,
    privacyAccepted: true,
    demoLoaded: true,
    demoLabel: DEMO_DISCLAIMER,
    audioMuted: false,
    reducedMotion: false,
    highContrast: false,
    fontScale: 1,
    profile: { ...DEMO_PROFILE },
    meals,
    checkins,
    instruments,
    biomarkers,
    protocols,
    medications: [
      { id: 'demo_med_mtx', name: 'Methotrexate (illustrative)', dose: 'As prescribed — not a real prescription', schedule: 'Weekly' },
    ],
    customFoods: [],
  };
}
