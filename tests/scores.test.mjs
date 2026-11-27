import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  scoreRapid3, rapid3Band, scoreHbi, hbiBand, scoreBasdai, scoreSccai,
  scoreEsspri, scorePdds, scoreLupusChecklist, scoreCeliacBurden,
  scoreThyroidBurden, scoreSkinBurden, dailyComposite, scoreInstrument,
} from '../src/scores.js';
import { scoreMedas } from '../src/nutrition.js';

test('RAPID3 near-remission: zeros sum to 0', () => {
  const functionItems = Object.fromEntries(
    ['dress', 'bed', 'cup', 'walk', 'wash', 'bend', 'faucets', 'car', 'twomiles', 'sports'].map((id) => [id, 0]),
  );
  const r = scoreRapid3({ functionItems, pain: 0, patientGlobal: 0 });
  assert.equal(r.score, 0);
  assert.equal(r.band.id, 'near-remission');
});

test('RAPID3 example: function 2.0 + pain 4 + global 5 = 11, moderate', () => {
  // raw function 6 / 3 = 2.0 (six items at 1, or two items at 3)
  const functionItems = Object.fromEntries(
    ['dress', 'bed', 'cup', 'walk', 'wash', 'bend', 'faucets', 'car', 'twomiles', 'sports'].map((id, i) => [id, i < 6 ? 1 : 0]),
  );
  const r = scoreRapid3({ functionItems, pain: 4, patientGlobal: 5 });
  assert.equal(r.components.function, 2);
  assert.equal(r.score, 11);
  assert.equal(rapid3Band(11).id, 'moderate');
});

test('RAPID3 high severity cut-point is above 12', () => {
  const functionItems = Object.fromEntries(
    ['dress', 'bed', 'cup', 'walk', 'wash', 'bend', 'faucets', 'car', 'twomiles', 'sports'].map((id) => [id, 3]),
  );
  const r = scoreRapid3({ functionItems, pain: 10, patientGlobal: 10 });
  assert.equal(r.components.rawFunction, 30);
  assert.equal(r.components.function, 10);
  assert.equal(r.score, 30);
  assert.equal(r.band.id, 'high');
  assert.equal(rapid3Band(12).id, 'moderate');
  assert.equal(rapid3Band(12.1).id, 'high');
  assert.equal(rapid3Band(3).id, 'near-remission');
  assert.equal(rapid3Band(3.1).id, 'low');
});

test('HBI remission vs mild vs severe', () => {
  const rem = scoreHbi({ wellbeing: 0, abdominalPain: 0, liquidStools: 1, abdominalMass: 0, complications: [] });
  assert.equal(rem.score, 1);
  assert.equal(hbiBand(1).id, 'remission');
  const mild = scoreHbi({ wellbeing: 1, abdominalPain: 1, liquidStools: 3, abdominalMass: 0, complications: ['arthralgia'] });
  assert.equal(mild.score, 6);
  assert.equal(mild.band.id, 'mild');
  const severe = scoreHbi({
    wellbeing: 4, abdominalPain: 3, liquidStools: 10, abdominalMass: 3,
    complications: ['arthralgia', 'uveitis', 'fistula', 'abscess'],
  });
  assert.ok(severe.score >= 17);
  assert.equal(severe.band.id, 'severe');
});

test('HBI ignores unknown complication ids and does not double-count', () => {
  const r = scoreHbi({
    wellbeing: 0, abdominalPain: 0, liquidStools: 0, abdominalMass: 0,
    complications: ['arthralgia', 'arthralgia', 'not-a-real-complication'],
  });
  assert.equal(r.score, 1);
});

test('BASDAI formula averages first four plus mean of stiffness pair', () => {
  const r = scoreBasdai({
    fatigue: 4, spinalPain: 4, peripheralPain: 4, enthesitis: 4,
    stiffnessSeverity: 6, stiffnessDuration: 2,
  });
  // (4+4+4+4 + (6+2)/2) / 5 = (16+4)/5 = 4
  assert.equal(r.score, 4);
  assert.equal(r.band.id, 'active');
  const low = scoreBasdai({
    fatigue: 2, spinalPain: 2, peripheralPain: 2, enthesitis: 2,
    stiffnessSeverity: 2, stiffnessDuration: 2,
  });
  assert.equal(low.score, 2);
  assert.equal(low.band.id, 'below');
});

test('SCCAI remission < 3', () => {
  const rem = scoreSccai({ dayFreq: 0, nightFreq: 0, urgency: 0, blood: 0, wellbeing: 1, extracolonic: [] });
  assert.equal(rem.score, 1);
  assert.equal(rem.band.id, 'remission');
  const mid = scoreSccai({
    dayFreq: 2, nightFreq: 1, urgency: 2, blood: 1, wellbeing: 2, extracolonic: ['arthritis', 'uveitis'],
  });
  assert.equal(mid.score, 10);
  assert.equal(mid.band.id, 'moderate');
});

test('ESSPRI is the mean of three 0-10 items', () => {
  const r = scoreEsspri({ dryness: 6, fatigue: 5, pain: 4 });
  assert.equal(r.score, 5);
  assert.equal(r.band.id, 'unacceptable');
  const ok = scoreEsspri({ dryness: 3, fatigue: 3, pain: 3 });
  assert.equal(ok.band.id, 'acceptable');
});

test('PDDS clamps to 0-8', () => {
  assert.equal(scorePdds({ level: -2 }).score, 0);
  assert.equal(scorePdds({ level: 9 }).score, 8);
  assert.equal(scorePdds({ level: 2 }).band.id, 'moderate');
});

test('lupus domain checklist is 0-12 and ignores unknown ids', () => {
  const r = scoreLupusChecklist({ domains: ['fatigue', 'rash', 'fatigue', 'made-up'], patientGlobal: 4 });
  assert.equal(r.score, 2);
  assert.equal(r.band.id, 'few');
});

test('burden scores average their items', () => {
  assert.equal(scoreCeliacBurden({ pain: 2, bloating: 2, diarrhea: 2, fatigue: 2, brainFog: 2 }).score, 2);
  assert.equal(scoreThyroidBurden({ energy: 10, temperatureTolerance: 10, palpitations: 10, swelling: 10, mood: 10, brainFog: 10 }).band.id, 'high');
  assert.equal(scoreSkinBurden({ itch: 0, pain: 0, bodySurface: 0, sleepInterference: 0 }).band.id, 'low');
});

test('daily composite averages available burden items and ignores sleep quality', () => {
  const c = dailyComposite({ pain: 2, fatigue: 4, brainFog: 6, gi: 0, mood: 0, stiffness: 0, stress: 2, sleepQuality: 10 });
  assert.equal(c, 2);
  assert.equal(dailyComposite({}), null);
});

test('scoreInstrument dispatches and rejects unknown types', () => {
  const r = scoreInstrument('esspri', { dryness: 1, fatigue: 1, pain: 1 });
  assert.equal(r.type, 'esspri');
  assert.throws(() => scoreInstrument('not-real', {}));
});

test('MEDAS sums 14 yes/no items', () => {
  const none = scoreMedas({});
  assert.equal(none.score, 0);
  const all = scoreMedas(Object.fromEntries([
    'oliveMain', 'olive4tbsp', 'veg2', 'fruit3', 'redMeat', 'butter', 'sweetDrinks',
    'wine', 'legumes', 'fish', 'sweets', 'nuts', 'poultry', 'sofrito',
  ].map((id) => [id, true])));
  assert.equal(all.score, 14);
  assert.equal(all.band.id, 'high');
});
