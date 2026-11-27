import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  emptyState, createMemoryStorage, loadState, saveState, clearState,
  addMeal, addCheckin, addInstrument, addBiomarker, addProtocol,
  addProtocolChallenge, mealsOn, checkinOn, STORE_KEY,
} from '../src/store.js';
import { buildDemoState, DEMO_DISCLAIMER, DEMO_PROFILE } from '../src/demo.js';
import { buildCsv, buildResearchPackage, buildVisitHtml, buildVisitPdf, makeSimplePdf, uniqueDates } from '../src/export.js';
import { foodById } from '../src/foods.js';
import { scoreRapid3 } from '../src/scores.js';

test('empty state loads when storage is blank and survives a round trip', () => {
  const mem = createMemoryStorage();
  const a = loadState(mem);
  assert.equal(a.onboardingComplete, false);
  assert.deepEqual(a.meals, []);
  saveState({ ...a, onboardingComplete: true, profile: { ...a.profile, displayName: 'Test' } }, mem);
  const b = loadState(mem);
  assert.equal(b.onboardingComplete, true);
  assert.equal(b.profile.displayName, 'Test');
  const cleared = clearState(mem);
  assert.equal(cleared.onboardingComplete, false);
  assert.equal(mem.getItem(STORE_KEY), null);
});

test('addMeal, addCheckin (upsert by date), instruments, biomarkers, protocols', () => {
  let s = emptyState();
  s = addMeal(s, { date: '2026-11-01', mealType: 'lunch', items: [{ foodId: 'apple', grams: 182 }] });
  s = addCheckin(s, { date: '2026-11-01', pain: 3, fatigue: 4 });
  s = addCheckin(s, { date: '2026-11-01', pain: 5, fatigue: 4 });
  assert.equal(s.checkins.length, 1);
  assert.equal(checkinOn(s, '2026-11-01').pain, 5);
  assert.equal(mealsOn(s, '2026-11-01').length, 1);
  const functionItems = Object.fromEntries(
    ['dress', 'bed', 'cup', 'walk', 'wash', 'bend', 'faucets', 'car', 'twomiles', 'sports'].map((id) => [id, 0]),
  );
  s = addInstrument(s, { date: '2026-11-01', type: 'rapid3', answers: { functionItems, pain: 5, patientGlobal: 4 }, result: scoreRapid3({ functionItems, pain: 5, patientGlobal: 4 }) });
  s = addBiomarker(s, { date: '2026-11-02', kind: 'crp', value: 6.2, unit: 'mg/L' });
  s = addProtocol(s, { id: 'p1', type: 'aip', phase: 'reintroduction', startDate: '2026-11-01' });
  s = addProtocolChallenge(s, 'p1', { foodName: 'Egg', result: 'ok', date: '2026-11-03' });
  assert.equal(s.instruments[0].result.score, 9);
  assert.equal(s.biomarkers[0].value, 6.2);
  assert.equal(s.protocols[0].challenges.length, 1);
});

test('demo profile is clearly synthetic, 42 days, and uses only catalog foods', () => {
  const demo = buildDemoState('2027-01-08', 20270108);
  assert.equal(demo.demoLoaded, true);
  assert.match(demo.demoLabel, /synthetic/i);
  assert.match(DEMO_DISCLAIMER, /not a real person/i);
  assert.equal(demo.profile.displayName, DEMO_PROFILE.displayName);
  assert.ok(demo.checkins.length >= 40);
  assert.ok(demo.meals.length > 80);
  assert.ok(demo.instruments.some((i) => i.type === 'rapid3'));
  assert.ok(demo.instruments.some((i) => i.type === 'medas'));
  assert.ok(demo.biomarkers.some((b) => b.kind === 'crp'));
  for (const meal of demo.meals) {
    for (const item of meal.items) {
      assert.ok(foodById(item.foodId), `missing food ${item.foodId}`);
    }
  }
  assert.ok(uniqueDates(demo).length >= 40);
});

test('CSV, research JSON, visit HTML, and PDF exports', () => {
  const demo = buildDemoState('2027-01-08', 20270108);
  const csv = buildCsv(demo);
  assert.match(csv, /^date,/);
  assert.match(csv, /2026-/);
  assert.ok(csv.split('\n').length > 40);

  const pack = buildResearchPackage(demo);
  assert.equal(pack.deidentified, true);
  assert.equal(pack.syntheticDemo, true);
  assert.equal('displayName' in (pack.profile), false);
  assert.ok(!JSON.stringify(pack).includes('Jordan Hale'));
  assert.ok(pack.days.length >= 40);

  const html = buildVisitHtml(demo, 14);
  assert.match(html, /Flarelantern clinician visit summary/);
  assert.match(html, /Jordan Hale/);
  assert.match(html, /synthetic/i);
  assert.match(html, /does not diagnose/);

  const pdf = buildVisitPdf(demo, 14);
  assert.ok(pdf.startsWith('%PDF-1.4'));
  assert.match(pdf, /%%EOF/);
  assert.match(pdf, /FLARELANTERN/);

  const tiny = makeSimplePdf('Hello Flarelantern\nSecond line', 'Test');
  assert.ok(tiny.startsWith('%PDF-1.4'));
  assert.match(tiny, /Hello Flarelantern/);
});
