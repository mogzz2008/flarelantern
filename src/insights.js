/**
 * Pattern whispers — exploratory n-of-1 signals with honest caveats.
 */

import { uniqueDates, dayRollup } from './export.js';
import { associate, meanContrast, bestSignal, formatR } from './correlate.js';

export function buildSeries(state) {
  const dates = uniqueDates(state);
  const rows = dates.map((d) => dayRollup(state, d));
  const composite = rows.map((r) => r.composite);
  const pain = rows.map((r) => num(r.checkin?.pain));
  const fatigue = rows.map((r) => num(r.checkin?.fatigue));
  const gi = rows.map((r) => num(r.checkin?.gi));
  const sleep = rows.map((r) => num(r.checkin?.sleepQuality));
  const sleepHours = rows.map((r) => num(r.checkin?.sleepHours));
  const stress = rows.map((r) => num(r.checkin?.stress));
  const fiber = rows.map((r) => num(r.nutrients.fiber));
  const epaDha = rows.map((r) => num(r.nutrients.epaDha));
  const med = rows.map((r) => num(r.med.score));
  const flare = rows.map((r) => (r.flare ? 1 : 0));
  const cycle = rows.map((r) => num(r.checkin?.cycleDay));
  const peri = rows.map((r) => {
    const d = r.checkin?.cycleDay;
    if (!Number.isFinite(d)) return null;
    return (d <= 3 || d >= 27) ? 1 : 0;
  });
  const processed = rows.map((r) => (r.med.flags.lowProcessed ? 0 : 1));
  const sweets = rows.map((r) => (r.med.flags.lowSweets ? 0 : 1));
  const fish = rows.map((r) => (r.med.flags.fish ? 1 : 0));
  return {
    dates, rows, composite, pain, fatigue, gi, sleep, sleepHours, stress,
    fiber, epaDha, med, flare, cycle, peri, processed, sweets, fish,
  };
}

function num(v) { return Number.isFinite(Number(v)) ? Number(v) : null; }

export function computeInsights(state) {
  const s = buildSeries(state);
  const cards = [];
  const addAssoc = (title, predictor, outcome, unitNote, invertGood = false) => {
    const res = associate(s.dates, predictor, outcome, [0, 1, 2]);
    const best = bestSignal(res);
    if (!best || best.r === null) {
      cards.push({
        title,
        body: res[0]?.reason || 'Need more paired days before a pattern can be estimated.',
        kind: 'insufficient',
        results: res,
      });
      return;
    }
    const direction = best.r > 0
      ? (invertGood ? 'tends to move together (higher predictor, higher burden)' : 'tends to move together')
      : 'tends to move in opposite directions';
    const ci = best.ci ? ` Approximate 95% interval: ${formatR(best.ci.lo)} to ${formatR(best.ci.hi)}.` : '';
    cards.push({
      title,
      body: `Over ${best.n} paired days, the strongest signal was at a ${best.lag}-day lag (r = ${formatR(best.r)}, ${best.strength.label}). That ${direction}.${ci} ${unitNote} This is an exploratory n-of-1 association, not proof that one thing caused the other.`,
      kind: Math.abs(best.r) >= 0.35 ? 'signal' : 'weak',
      lag: best.lag,
      r: best.r,
      results: res,
    });
  };

  addAssoc('Mediterranean-pattern days and next-day symptoms', s.med, s.composite, 'The predictor is the daily Mediterranean-pattern score (0–10).', false);
  addAssoc('Fiber and gut symptoms', s.fiber, s.gi, 'Fiber is estimated from logged foods (grams).', false);
  addAssoc('Sleep quality and fatigue', s.sleep, s.fatigue, 'Sleep quality is a 0–10 rating (higher is better).', true);
  addAssoc('Ultra-processed meals and pain', s.processed, s.pain, 'A day is flagged if a processed meat or ultra-processed item was logged.', false);

  const peri = meanContrast(s.dates, s.peri, s.pain, 0);
  if (peri.diff !== null) {
    cards.push({
      title: 'Perimenstrual window and pain',
      body: `On ${peri.nWith} perimenstrual days (cycle days 1–3 or 27+), mean pain was ${peri.meanWith}, versus ${peri.meanWithout} on ${peri.nWithout} other days (difference ${peri.diff > 0 ? '+' : ''}${peri.diff}). Hormonal timing can coincide with autoimmune symptom changes for some people; this is a descriptive contrast, not a diagnosis.`,
      kind: Math.abs(peri.diff) >= 0.8 ? 'signal' : 'weak',
      contrast: peri,
    });
  }

  const fishC = meanContrast(s.dates, s.fish, s.composite, 1);
  if (fishC.diff !== null) {
    cards.push({
      title: 'Fish or seafood and next-day symptom composite',
      body: `After days with fish or seafood (n=${fishC.nWith}), the next-day symptom composite averaged ${fishC.meanWith}, versus ${fishC.meanWithout} after days without (difference ${fishC.diff > 0 ? '+' : ''}${fishC.diff}). Fatty fish are a Mediterranean-pattern source of EPA and DHA; this contrast is not a treatment effect.`,
      kind: 'weak',
      contrast: fishC,
    });
  }

  const recent = s.rows.slice(-7);
  const flares = recent.filter((r) => r.flare).length;
  const avg = average(recent.map((r) => r.composite));
  cards.unshift({
    title: 'This week at a glance',
    body: recent.length
      ? `You have ${recent.length} logged days in the last week of data. Average daily symptom composite: ${avg ?? '—'}. Self-reported flare days: ${flares}.`
      : 'Log meals and a short evening check-in to light the lantern. Patterns appear after about two weeks of regular use.',
    kind: 'glance',
  });

  return { series: s, cards };
}

function average(arr) {
  const v = arr.filter((n) => Number.isFinite(n));
  if (!v.length) return null;
  return Math.round((v.reduce((a, b) => a + b, 0) / v.length) * 10) / 10;
}

