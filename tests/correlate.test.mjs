import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pearson, pearsonCI, associate, meanContrast, MIN_PAIRS, alignSeries, formatR, bestSignal } from '../src/correlate.js';

test('Pearson r of a series with itself is 1', () => {
  const xs = [1, 2, 3, 4, 5, 6];
  assert.equal(pearson(xs, xs), 1);
});

test('Pearson r of a perfect inverse is -1', () => {
  const xs = [1, 2, 3, 4, 5, 6];
  const ys = [6, 5, 4, 3, 2, 1];
  assert.equal(pearson(xs, ys), -1);
});

test('Pearson r returns null for a constant series', () => {
  assert.equal(pearson([2, 2, 2, 2], [1, 3, 5, 7]), null);
});

test('known textbook-style Pearson value', () => {
  // xs = 1..5, ys = 2,3,2,5,6
  const xs = [1, 2, 3, 4, 5];
  const ys = [2, 3, 2, 5, 6];
  const r = pearson(xs, ys);
  assert.ok(Math.abs(r - 0.8703882798) < 0.0001);
});

test('associate requires MIN_PAIRS and honors lag', () => {
  const dates = [];
  const x = [];
  const y = [];
  for (let i = 1; i <= 20; i += 1) {
    dates.push(`2026-11-${String(i).padStart(2, '0')}`);
    x.push(i);
    y.push(i === 1 ? 0 : i - 1); // y is x lagged by 1 (yesterday's x)
  }
  // If y_t = x_{t-1}, then corr(x_t, y_{t+1}) i.e. lag 1 should be ~1
  const results = associate(dates, x, y, [0, 1]);
  const lag1 = results.find((r) => r.lag === 1);
  assert.equal(lag1.n >= MIN_PAIRS, true);
  assert.ok(Math.abs(lag1.r - 1) < 0.001);
});

test('associate returns a reason when n is small', () => {
  const r = associate(['2026-01-01', '2026-01-02'], [1, 2], [2, 3], [0]);
  assert.equal(r[0].r, null);
  assert.match(r[0].reason, /Need at least/);
});

test('meanContrast compares exposed vs unexposed after lag', () => {
  const dates = [];
  const exposed = [];
  const outcome = [];
  for (let i = 1; i <= 20; i += 1) {
    dates.push(`2026-11-${String(i).padStart(2, '0')}`);
    const on = i % 2 === 0 ? 1 : 0;
    exposed.push(on);
    outcome.push(on ? 6 : 2); // same-day contrast, use lag 0
  }
  const c = meanContrast(dates, exposed, outcome, 0);
  assert.equal(c.diff, 4);
  assert.ok(c.nWith >= 4 && c.nWithout >= 4);
});

test('alignSeries drops days without a lagged partner', () => {
  const a = alignSeries(['2026-01-01', '2026-01-02'], [1, 2], [3, 4], 1);
  assert.equal(a.xs.length, 1);
  assert.equal(a.xs[0], 1);
  assert.equal(a.ys[0], 4);
});

test('formatR and CI helpers', () => {
  assert.equal(formatR(null), '—');
  assert.equal(formatR(0.42), '+0.42');
  const ci = pearsonCI(0.5, 30);
  assert.ok(ci.lo < 0.5 && ci.hi > 0.5);
  assert.equal(bestSignal([{ r: 0.2, lag: 0 }, { r: -0.7, lag: 1 }]).lag, 1);
  assert.equal(bestSignal([{ r: null }]), null);
});
