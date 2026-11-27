/**
 * Honest n-of-1 association helpers.
 * These are exploratory pattern signals, not causal claims.
 * We require a minimum sample, report a simple Pearson r with an
 * approximate 95% interval, and refuse to score constant series.
 */

import { mean, round } from './util.js';

export const MIN_PAIRS = 14;

export function pearson(xs, ys) {
  if (!xs || !ys || xs.length !== ys.length || xs.length < 3) return null;
  const n = xs.length;
  const mx = mean(xs);
  const my = mean(ys);
  let num = 0;
  let dx = 0;
  let dy = 0;
  for (let i = 0; i < n; i += 1) {
    const a = xs[i] - mx;
    const b = ys[i] - my;
    num += a * b;
    dx += a * a;
    dy += b * b;
  }
  if (dx === 0 || dy === 0) return null;
  const r = num / Math.sqrt(dx * dy);
  return clampR(r);
}

function clampR(r) {
  if (!Number.isFinite(r)) return null;
  return Math.max(-1, Math.min(1, r));
}

/** Fisher z approximate 95% CI. Returns null if |r|==1 or n is small. */
export function pearsonCI(r, n, z = 1.96) {
  if (r === null || n < 4 || Math.abs(r) >= 0.9999) return null;
  const fisher = 0.5 * Math.log((1 + r) / (1 - r));
  const se = 1 / Math.sqrt(n - 3);
  const loZ = fisher - z * se;
  const hiZ = fisher + z * se;
  const lo = (Math.exp(2 * loZ) - 1) / (Math.exp(2 * loZ) + 1);
  const hi = (Math.exp(2 * hiZ) - 1) / (Math.exp(2 * hiZ) + 1);
  return { lo: clampR(lo), hi: clampR(hi) };
}

export function strengthLabel(r) {
  if (r === null) return { id: 'none', label: 'Not enough information' };
  const a = Math.abs(r);
  if (a < 0.2) return { id: 'weak', label: 'Very weak association' };
  if (a < 0.4) return { id: 'modest', label: 'Modest association' };
  if (a < 0.6) return { id: 'moderate', label: 'Moderate association' };
  return { id: 'strong', label: 'Stronger association (still not proof of cause)' };
}

export function lagAlign(dates, values, lag = 0) {
  const map = new Map();
  dates.forEach((d, i) => map.set(d, values[i]));
  const xs = [];
  const ys = [];
  const used = [];
  for (const date of dates) {
    const x = map.get(date);
    const yDate = shiftDate(date, lag);
    if (!map.has(yDate)) continue;
    const y = map.get(yDate);
    if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
    xs.push(x);
    ys.push(y);
    used.push({ date, yDate, x, y });
  }
  return { xs, ys, used };
}

function shiftDate(iso, days) {
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + days);
  const yy = dt.getFullYear();
  const mm = String(dt.getMonth() + 1).padStart(2, '0');
  const dd = String(dt.getDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

export function associate(dates, predictors, outcomes, lags = [0, 1, 2]) {
  const results = [];
  for (const lag of lags) {
    const aligned = alignSeries(dates, predictors, outcomes, lag);
    if (aligned.xs.length < MIN_PAIRS) {
      results.push({
        lag,
        n: aligned.xs.length,
        r: null,
        ci: null,
        strength: strengthLabel(null),
        reason: `Need at least ${MIN_PAIRS} paired days (have ${aligned.xs.length})`,
      });
      continue;
    }
    const r = pearson(aligned.xs, aligned.ys);
    const ci = r === null ? null : pearsonCI(r, aligned.xs.length);
    results.push({
      lag,
      n: aligned.xs.length,
      r: r === null ? null : round(r, 3),
      ci: ci ? { lo: round(ci.lo, 3), hi: round(ci.hi, 3) } : null,
      strength: strengthLabel(r),
      means: { x: round(mean(aligned.xs), 2), y: round(mean(aligned.ys), 2) },
    });
  }
  return results;
}

export function alignSeries(dates, predictors, outcomes, lag) {
  const xMap = new Map();
  const yMap = new Map();
  dates.forEach((d, i) => {
    xMap.set(d, predictors[i]);
    yMap.set(d, outcomes[i]);
  });
  const xs = [];
  const ys = [];
  const used = [];
  for (const date of dates) {
    const x = xMap.get(date);
    const yDate = shiftDate(date, lag);
    const y = yMap.get(yDate);
    if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
    xs.push(x);
    ys.push(y);
    used.push({ date, yDate, x, y });
  }
  return { xs, ys, used };
}

export function meanContrast(dates, binary, outcomes, lag = 1) {
  const aligned = alignSeries(dates, binary, outcomes, lag);
  const withX = [];
  const withoutX = [];
  aligned.used.forEach((row) => {
    if (row.x >= 0.5) withX.push(row.y);
    else withoutX.push(row.y);
  });
  if (withX.length < 4 || withoutX.length < 4) {
    return {
      lag,
      nWith: withX.length,
      nWithout: withoutX.length,
      diff: null,
      reason: 'Need at least 4 days in each group after the lag',
    };
  }
  const m1 = mean(withX);
  const m0 = mean(withoutX);
  return {
    lag,
    nWith: withX.length,
    nWithout: withoutX.length,
    meanWith: round(m1, 2),
    meanWithout: round(m0, 2),
    diff: round(m1 - m0, 2),
  };
}

export function bestSignal(results) {
  const scored = results.filter((r) => r.r !== null);
  if (!scored.length) return null;
  return scored.slice().sort((a, b) => Math.abs(b.r) - Math.abs(a.r))[0];
}

export function formatR(r) {
  if (r === null || r === undefined) return '—';
  const sign = r > 0 ? '+' : '';
  return `${sign}${r.toFixed(2)}`;
}
