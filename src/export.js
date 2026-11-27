/**
 * On-device exports: clinician visit summary (HTML + PDF), CSV, and
 * a de-identified research JSON package. Nothing is uploaded.
 */

import { formatDay, formatNumber, todayISO, downloadText, downloadBlob } from './util.js';
import { dayNutrients, withDerived, mediterraneanDayScore, averageRadar, summarizeGaps, driFor } from './nutrition.js';
import { dailyComposite } from './scores.js';
import { mealsOn, checkinOn } from './store.js';
import { INSTRUMENT_META, BIOMARKER_META, conditionById } from './conditions.js';
import { FOODS } from './foods.js';

export const CLINICAL_DISCLAIMER = 'Flarelantern does not diagnose, treat, cure, or prevent any disease. Scores and pattern signals are for self-monitoring and conversation with a clinician or registered dietitian. They are not a substitute for professional medical advice. Pattern associations are exploratory n-of-1 observations, not causal proof.';

export function uniqueDates(state) {
  const set = new Set();
  (state.meals || []).forEach((m) => set.add(m.date));
  (state.checkins || []).forEach((c) => set.add(c.date));
  (state.instruments || []).forEach((i) => set.add(i.date));
  (state.biomarkers || []).forEach((b) => set.add(b.date));
  return [...set].sort();
}

export function dayRollup(state, date) {
  const meals = mealsOn(state, date);
  const checkin = checkinOn(state, date);
  const nutrients = dayNutrients(meals);
  const med = mediterraneanDayScore(meals);
  const instruments = (state.instruments || []).filter((i) => i.date === date);
  return {
    date,
    meals,
    checkin,
    nutrients: withDerived(nutrients),
    med,
    composite: dailyComposite(checkin),
    flare: Boolean(checkin?.flare),
    instruments,
  };
}

export function periodRollup(state, days = 14) {
  const dates = uniqueDates(state).slice(-days);
  const rows = dates.map((d) => dayRollup(state, d));
  const nutrientDays = rows.map((r) => r.nutrients);
  const radar = averageRadar(nutrientDays, state.profile);
  return { dates, rows, radar, gaps: summarizeGaps(radar), dri: driFor(state.profile) };
}

export function buildCsv(state) {
  const dates = uniqueDates(state);
  const header = [
    'date', 'pain', 'fatigue', 'brain_fog', 'gi', 'mood', 'stiffness', 'stress',
    'sleep_quality', 'sleep_hours', 'flare', 'flare_severity', 'cycle_day',
    'daily_composite', 'med_pattern_score', 'kcal', 'fiber_g', 'epa_dha_mg',
    'vitamin_d_mcg', 'calcium_mg', 'magnesium_mg', 'zinc_mg', 'selenium_mcg',
    'iron_mg', 'folate_mcg', 'b12_mcg', 'meal_count', 'instrument_summaries',
  ];
  const lines = [header.join(',')];
  for (const date of dates) {
    const row = dayRollup(state, date);
    const c = row.checkin || {};
    const n = row.nutrients;
    const inst = row.instruments.map((i) => `${i.type}:${i.result?.score ?? ''}`).join('|');
    const vals = [
      date, c.pain, c.fatigue, c.brainFog, c.gi, c.mood, c.stiffness, c.stress,
      c.sleepQuality, c.sleepHours, c.flare ? 1 : 0, c.flareSeverity, c.cycleDay,
      row.composite, row.med.score, round1(n.kcal), round1(n.fiber), round1(n.epaDha),
      round2(n.vitD), round1(n.calcium), round1(n.magnesium), round2(n.zinc), round1(n.selenium),
      round2(n.iron), round1(n.folate), round2(n.b12), row.meals.length, inst,
    ];
    lines.push(vals.map(csvCell).join(','));
  }
  return `${lines.join('\n')}\n`;
}

function csvCell(v) {
  if (v === null || v === undefined || v === '') return '';
  const s = String(v);
  if (/[",\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

function round1(n) { return Number.isFinite(n) ? Math.round(n * 10) / 10 : ''; }
function round2(n) { return Number.isFinite(n) ? Math.round(n * 100) / 100 : ''; }

export function buildResearchPackage(state) {
  const { rows, radar, gaps } = periodRollup(state, uniqueDates(state).length || 1);
  return {
    format: 'flarelantern-research-v1',
    generated: new Date().toISOString(),
    disclaimer: CLINICAL_DISCLAIMER,
    syntheticDemo: Boolean(state.demoLoaded),
    deidentified: true,
    profile: {
      // No display name, no clinician name.
      conditions: state.profile?.conditions || [],
      sex: state.profile?.sex || '',
      ageRange: ageRange(state.profile?.age),
    },
    codebook: {
      dailySymptoms: '0–10 numeric rating scales (higher = more burden, except sleep quality).',
      medPatternScore: 'Prototype daily Mediterranean-pattern score, 0–10, informed by MEDAS/Trichopoulou components.',
      instruments: INSTRUMENT_META,
      biomarkers: BIOMARKER_META,
      nutrients: 'Approximate USDA-derived totals; not a formal dietary recall.',
    },
    days: rows.map((r) => ({
      date: r.date,
      checkin: r.checkin ? {
        pain: r.checkin.pain, fatigue: r.checkin.fatigue, brainFog: r.checkin.brainFog,
        gi: r.checkin.gi, mood: r.checkin.mood, stiffness: r.checkin.stiffness,
        stress: r.checkin.stress, sleepQuality: r.checkin.sleepQuality,
        sleepHours: r.checkin.sleepHours, flare: r.checkin.flare,
        flareSeverity: r.checkin.flareSeverity, cycleDay: r.checkin.cycleDay,
      } : null,
      composite: r.composite,
      medScore: r.med.score,
      nutrients: {
        kcal: round1(r.nutrients.kcal), fiber: round1(r.nutrients.fiber),
        epaDha: round1(r.nutrients.epaDha), vitD: round2(r.nutrients.vitD),
        calcium: round1(r.nutrients.calcium), magnesium: round1(r.nutrients.magnesium),
        zinc: round2(r.nutrients.zinc), selenium: round1(r.nutrients.selenium),
        iron: round2(r.nutrients.iron), folate: round1(r.nutrients.folate),
        b12: round2(r.nutrients.b12),
      },
      instruments: r.instruments.map((i) => ({ type: i.type, score: i.result?.score, band: i.result?.band?.id })),
    })),
    nutrientRadar: radar,
    nutrientGaps: gaps,
    biomarkers: (state.biomarkers || []).map((b) => ({ date: b.date, kind: b.kind, value: b.value, unit: b.unit })),
    foodCatalogVersion: FOODS.length,
  };
}

function ageRange(age) {
  const n = Number(age);
  if (!Number.isFinite(n)) return '';
  if (n < 18) return 'under-18';
  if (n < 30) return '18-29';
  if (n < 40) return '30-39';
  if (n < 50) return '40-49';
  if (n < 65) return '50-64';
  return '65-plus';
}

export function buildVisitHtml(state, days = 14) {
  const { rows, gaps } = periodRollup(state, days);
  const name = state.profile?.displayName || '—';
  const conditions = (state.profile?.conditions || []).map((id) => conditionById(id)?.name || id).join(', ') || '—';
  const latestInst = [...(state.instruments || [])].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 6);
  const labs = [...(state.biomarkers || [])].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 8);
  const flares = rows.filter((r) => r.flare).length;
  const avgComp = average(rows.map((r) => r.composite).filter((n) => n !== null));
  const avgMed = average(rows.map((r) => r.med.score));
  const demo = state.demoLoaded ? `<p class="banner">${esc(state.demoLabel || 'Illustrative synthetic profile — not real clinical data.')}</p>` : '';

  const instRows = latestInst.map((i) => {
    const meta = INSTRUMENT_META[i.type];
    return `<tr><td>${esc(i.date)}</td><td>${esc(meta?.name || i.type)}</td><td>${esc(i.result?.score ?? '—')}</td><td>${esc(i.result?.band?.label || '')}</td></tr>`;
  }).join('');

  const labRows = labs.map((b) => {
    const meta = BIOMARKER_META[b.kind];
    return `<tr><td>${esc(b.date)}</td><td>${esc(meta?.name || b.kind)}</td><td>${esc(b.value)} ${esc(b.unit)}</td></tr>`;
  }).join('');

  const gapRows = gaps.map((g) => `<tr><td>${esc(g.label)}</td><td>${esc(formatNumber(g.value, 1))} / ${esc(g.target)} ${esc(g.unit)}</td><td>${esc(formatNumber(g.percent, 0))}%</td></tr>`).join('');

  const dayRows = rows.slice(-14).map((r) => `<tr>
    <td>${esc(r.date)}</td>
    <td>${r.composite ?? '—'}</td>
    <td>${r.checkin?.pain ?? '—'}</td>
    <td>${r.checkin?.fatigue ?? '—'}</td>
    <td>${r.checkin?.sleepQuality ?? '—'}</td>
    <td>${r.flare ? 'Yes' : 'No'}</td>
    <td>${r.med.score}/10</td>
    <td>${formatNumber(r.nutrients.fiber, 0)}</td>
    <td>${formatNumber(r.nutrients.epaDha, 0)}</td>
  </tr>`).join('');

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>Flarelantern visit summary — ${esc(name)}</title>
<style>
  body { font-family: "Calibri", "Carlito", "Source Sans 3", "Segoe UI", sans-serif; color: #1c1410; margin: 32px; }
  h1 { font-size: 22px; margin: 0 0 4px; }
  h2 { font-size: 15px; margin: 22px 0 8px; border-bottom: 1px solid #d7c4b0; padding-bottom: 4px; }
  p, li { font-size: 12.5px; line-height: 1.45; }
  .sub { color: #5c4c40; margin: 0 0 16px; }
  table { border-collapse: collapse; width: 100%; font-size: 12px; }
  th, td { border: 1px solid #e6d5c4; padding: 5px 7px; text-align: left; }
  th { background: #f6ece1; }
  .banner { background: #fff3c4; border: 1px solid #e0c35a; padding: 8px 10px; font-weight: 600; }
  .fine { font-size: 11px; color: #5c4c40; margin-top: 24px; }
</style>
</head>
<body>
  <h1>Flarelantern clinician visit summary</h1>
  <p class="sub">Generated ${esc(formatDay(todayISO(), { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' }))} · Last ${rows.length} logged days · On-device export</p>
  ${demo}
  <p><strong>Name:</strong> ${esc(name)} &nbsp;·&nbsp; <strong>Conditions (self-reported):</strong> ${esc(conditions)} &nbsp;·&nbsp; <strong>Age:</strong> ${esc(state.profile?.age || '—')} &nbsp;·&nbsp; <strong>Clinician (optional):</strong> ${esc(state.profile?.clinicianName || '—')}</p>
  <h2>Snapshot</h2>
  <ul>
    <li>Average daily symptom composite (0–10): <strong>${fmt(avgComp)}</strong></li>
    <li>Average Mediterranean-pattern day score (0–10): <strong>${fmt(avgMed)}</strong></li>
    <li>Days with a self-reported flare: <strong>${flares}</strong> of ${rows.length}</li>
  </ul>
  <h2>Validated / structured outcome measures</h2>
  <table><thead><tr><th>Date</th><th>Measure</th><th>Score</th><th>Band</th></tr></thead><tbody>${instRows || '<tr><td colspan="4">None logged in this period.</td></tr>'}</tbody></table>
  <h2>User-entered laboratory values</h2>
  <table><thead><tr><th>Date</th><th>Test</th><th>Value</th></tr></thead><tbody>${labRows || '<tr><td colspan="3">None logged.</td></tr>'}</tbody></table>
  <h2>Nutrient-gap highlights (average of logged days vs adult DRI/AI)</h2>
  <table><thead><tr><th>Nutrient</th><th>Average intake / target</th><th>% of target</th></tr></thead><tbody>${gapRows || '<tr><td colspan="3">No gaps under 80% in this window, or no meals logged.</td></tr>'}</tbody></table>
  <h2>Daily log (most recent 14 days in this window)</h2>
  <table>
    <thead><tr><th>Date</th><th>Composite</th><th>Pain</th><th>Fatigue</th><th>Sleep</th><th>Flare</th><th>Med. pattern</th><th>Fiber g</th><th>EPA+DHA mg</th></tr></thead>
    <tbody>${dayRows || '<tr><td colspan="9">No days logged.</td></tr>'}</tbody>
  </table>
  <p class="fine">${esc(CLINICAL_DISCLAIMER)} Nutrient values are approximate USDA-derived totals for logged foods. Official MDHAQ/RAPID3, SLAQ, and other copyrighted instruments should be used under the appropriate license in formal clinical validation.</p>
</body></html>`;
}

function average(arr) {
  const v = arr.filter((n) => Number.isFinite(n));
  if (!v.length) return null;
  return Math.round((v.reduce((a, b) => a + b, 0) / v.length) * 10) / 10;
}

function fmt(n) { return n === null || n === undefined ? '—' : formatNumber(n, 1); }

function esc(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

/** Minimal single-page PDF (text + simple tables) for reliable on-device download. */
export function buildVisitPdf(state, days = 14) {
  const text = visitPlainText(state, days);
  return makeSimplePdf(text, 'Flarelantern visit summary');
}

export function visitPlainText(state, days = 14) {
  const { rows, gaps } = periodRollup(state, days);
  const name = state.profile?.displayName || '—';
  const conditions = (state.profile?.conditions || []).map((id) => conditionById(id)?.name || id).join(', ') || '—';
  const lines = [
    'FLARELANTERN CLINICIAN VISIT SUMMARY',
    state.demoLoaded ? (state.demoLabel || 'Illustrative synthetic profile — not real clinical data.') : '',
    `Generated ${todayISO()}  |  Last ${rows.length} logged days  |  On-device export`,
    `Name: ${name}`,
    `Conditions (self-reported): ${conditions}`,
    `Age: ${state.profile?.age || '—'}    Clinician (optional): ${state.profile?.clinicianName || '—'}`,
    '',
    'STRUCTURED OUTCOME MEASURES',
  ];
  const latestInst = [...(state.instruments || [])].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 8);
  if (!latestInst.length) lines.push('  None logged.');
  latestInst.forEach((i) => {
    lines.push(`  ${i.date}  ${INSTRUMENT_META[i.type]?.name || i.type}: ${i.result?.score ?? '—'} (${i.result?.band?.label || ''})`);
  });
  lines.push('', 'USER-ENTERED LABORATORY VALUES');
  const labs = [...(state.biomarkers || [])].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 8);
  if (!labs.length) lines.push('  None logged.');
  labs.forEach((b) => lines.push(`  ${b.date}  ${BIOMARKER_META[b.kind]?.name || b.kind}: ${b.value} ${b.unit}`));
  lines.push('', 'NUTRIENT GAPS (average vs adult DRI/AI, under 80%)');
  if (!gaps.length) lines.push('  No gaps under 80%, or no meals logged.');
  gaps.forEach((g) => lines.push(`  ${g.label}: ${formatNumber(g.value, 1)} / ${g.target} ${g.unit} (${formatNumber(g.percent, 0)}%)`));
  lines.push('', 'DAILY LOG');
  rows.slice(-14).forEach((r) => {
    lines.push(`  ${r.date}  composite ${r.composite ?? '—'}  pain ${r.checkin?.pain ?? '—'}  fatigue ${r.checkin?.fatigue ?? '—'}  flare ${r.flare ? 'yes' : 'no'}  med ${r.med.score}/10  fiber ${formatNumber(r.nutrients.fiber, 0)} g`);
  });
  lines.push('', CLINICAL_DISCLAIMER);
  return lines.filter((l) => l !== null).join('\n');
}

export function makeSimplePdf(text, title = 'Flarelantern') {
  const lines = [];
  text.split('\n').forEach((line) => {
    const wrapped = wrapLine(line, 92);
    wrapped.forEach((w) => lines.push(w));
  });
  const pageHeight = 792;
  const pageWidth = 612;
  const margin = 54;
  const leading = 11;
  const linesPerPage = Math.floor((pageHeight - margin * 2) / leading);
  const pages = [];
  for (let i = 0; i < lines.length; i += linesPerPage) {
    pages.push(lines.slice(i, i + linesPerPage));
  }
  if (!pages.length) pages.push([' ']);

  const objects = [];
  const add = (s) => { objects.push(s); return objects.length; };

  const fontId = add('<< /Type /Font /Subtype /Type1 /BaseFont /Times-Roman >>');
  const pageIds = [];
  const contentIds = [];

  pages.forEach((pageLines) => {
    const cmds = ['BT', '/F1 10 Tf', `${leading} TL`, `${margin} ${pageHeight - margin} Td`];
    pageLines.forEach((line, idx) => {
      const safe = pdfEscape(line);
      if (idx === 0) cmds.push(`(${safe}) Tj`);
      else cmds.push(`T* (${safe}) Tj`);
    });
    cmds.push('ET');
    const stream = cmds.join('\n');
    const cid = add(`<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`);
    contentIds.push(cid);
  });

  pages.forEach((_, i) => {
    const pid = add(`<< /Type /Page /Parent 0 0 R /MediaBox [0 0 ${pageWidth} ${pageHeight}] /Contents ${contentIds[i]} 0 R /Resources << /Font << /F1 ${fontId} 0 R >> >> >>`);
    pageIds.push(pid);
  });

  const kids = pageIds.map((id) => `${id} 0 R`).join(' ');
  const pagesId = add(`<< /Type /Pages /Kids [${kids}] /Count ${pageIds.length} >>`);
  // patch parent references
  pageIds.forEach((id) => {
    objects[id - 1] = objects[id - 1].replace('/Parent 0 0 R', `/Parent ${pagesId} 0 R`);
  });
  const titleEsc = pdfEscape(title);
  const infoId = add(`<< /Title (${titleEsc}) /Producer (Flarelantern on-device export) >>`);
  const catId = add(`<< /Type /Catalog /Pages ${pagesId} 0 R >>`);

  let out = '%PDF-1.4\n';
  const offsets = [0];
  objects.forEach((body, i) => {
    offsets.push(out.length);
    out += `${i + 1} 0 obj\n${body}\nendobj\n`;
  });
  const xref = out.length;
  out += `xref\n0 ${objects.length + 1}\n`;
  out += '0000000000 65535 f \n';
  offsets.slice(1).forEach((off) => {
    out += `${String(off).padStart(10, '0')} 00000 n \n`;
  });
  out += `trailer\n<< /Size ${objects.length + 1} /Root ${catId} 0 R /Info ${infoId} 0 R >>\n`;
  out += `startxref\n${xref}\n%%EOF\n`;
  return out;
}

function wrapLine(line, width) {
  if (line.length <= width) return [line || ' '];
  const out = [];
  let rest = line;
  while (rest.length > width) {
    let cut = rest.lastIndexOf(' ', width);
    if (cut < 20) cut = width;
    out.push(rest.slice(0, cut));
    rest = rest.slice(cut).trimStart();
  }
  if (rest) out.push(rest);
  return out;
}

function pdfEscape(s) {
  return String(s).replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
}

export function downloadCsv(state) {
  downloadText(`flarelantern-log-${todayISO()}.csv`, buildCsv(state), 'text/csv');
}

export function downloadResearch(state) {
  downloadText(`flarelantern-research-${todayISO()}.json`, `${JSON.stringify(buildResearchPackage(state), null, 2)}\n`, 'application/json');
}

export function downloadVisitHtml(state) {
  downloadText(`flarelantern-visit-${todayISO()}.html`, buildVisitHtml(state), 'text/html');
}

export function downloadVisitPdf(state) {
  const pdf = buildVisitPdf(state);
  downloadBlob(`flarelantern-visit-${todayISO()}.pdf`, new Blob([pdf], { type: 'application/pdf' }));
}

