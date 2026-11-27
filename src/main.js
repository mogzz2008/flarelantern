/* Flarelantern application shell. All health data stays on this device. */

import { esc, uid, todayISO, formatDay, formatNumber } from './util.js';
import {
  loadState, saveState, clearState, addMeal, addCheckin,
  addInstrument, addBiomarker, addProtocol, addProtocolChallenge, removeById,
  mealsOn, checkinOn,
} from './store.js';
import { foodById, searchFoods } from './foods.js';
import {
  CONDITIONS, INSTRUMENT_META, BIOMARKER_META, conditionById,
  instrumentsFor, biomarkersFor,
} from './conditions.js';
import {
  RAPID3_ITEMS, FUNCTION_CHOICES, HBI_WELLBEING, HBI_PAIN, HBI_MASS, HBI_COMPLICATIONS,
  SCCAI_DAY_FREQ, SCCAI_NIGHT_FREQ, SCCAI_URGENCY, SCCAI_BLOOD, SCCAI_WELLBEING, SCCAI_EXTRA,
  PDDS_LEVELS, LUPUS_DOMAINS, DAILY_SYMPTOMS, scoreInstrument, dailyComposite,
} from './scores.js';
import {
  MEDAS_ITEMS, scoreMedas,
  mediterraneanDayScore, protocolCompliance, RADAR_NUTRIENTS,
} from './nutrition.js';
import { buildDemoState, DEMO_DISCLAIMER } from './demo.js';
import {
  uniqueDates, dayRollup, periodRollup, downloadCsv, downloadResearch,
  downloadVisitHtml, downloadVisitPdf, CLINICAL_DISCLAIMER,
} from './export.js';
import { computeInsights } from './insights.js';
import { mountLantern, mountTimeline, mountRadar, prefersReduced } from './charts.js';
import { chime, setMuted, toggleMuted, unlockAudio } from './audio.js';

const routes = ['today', 'meals', 'symptoms', 'timeline', 'nutrients', 'protocols', 'care', 'settings'];
const navItems = [
  ['today', 'Today', '✦'],
  ['meals', 'Meals', '🍽'],
  ['symptoms', 'Symptoms', '◎'],
  ['timeline', 'Timeline', '⌇'],
  ['nutrients', 'Nutrients', '◉'],
  ['protocols', 'Protocols', '↻'],
  ['care', 'Care kit', '▤'],
  ['settings', 'Settings', '⚙'],
];

let state = loadState();
let route = 'today';
let welcomeStep = 0;
let mealDraft = blankMeal();
let foodQuery = '';
let instrumentType = '';
let chartCleanups = [];
let toastTimer = 0;
let toastMsg = '';

function blankMeal(date = todayISO()) {
  return { date, mealType: 'lunch', items: [], notes: '' };
}

function persist(next) {
  state = saveState(next);
  return state;
}

function currentRoute() {
  const hash = (location.hash || '#/today').replace(/^#\/?/, '');
  const name = hash.split('?')[0] || 'today';
  return routes.includes(name) ? name : 'today';
}

function navigate(name) {
  if (!routes.includes(name)) name = 'today';
  toastMsg = '';
  if (location.hash !== `#/${name}`) location.hash = `#/${name}`;
  route = name;
  render();
}

function applyChrome() {
  document.body.classList.toggle('hc', Boolean(state.highContrast));
  document.documentElement.style.setProperty('--font-scale', String(state.fontScale || 1));
  setMuted(Boolean(state.audioMuted));
}

function toast(msg, kind = 'save') {
  toastMsg = msg;
  chime(kind);
  render();
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { toastMsg = ''; render(); }, 2800);
}

function cleanupCharts() {
  chartCleanups.forEach((fn) => { try { fn(); } catch { /* ignore */ } });
  chartCleanups = [];
}

function afterRender() {
  const reduced = prefersReduced(state);
  const lantern = document.getElementById('lantern-canvas');
  if (lantern) {
    const latest = [...(state.checkins || [])].sort((a, b) => b.date.localeCompare(a.date))[0];
    const intensity = latest ? Math.min(1, (dailyComposite(latest) || 0) / 10) : 0.35;
    chartCleanups.push(mountLantern(lantern, { intensity, flare: Boolean(latest?.flare), reduced }));
  }
  const timeline = document.getElementById('timeline-canvas');
  if (timeline) {
    const dates = uniqueDates(state);
    const rows = dates.map((d) => dayRollup(state, d));
    const tip = document.getElementById('timeline-hover');
    chartCleanups.push(mountTimeline(timeline, {
      rows,
      reduced,
      onHover(row) {
        if (!tip) return;
        tip.textContent = row
          ? `${row.date}: composite ${row.composite ?? '—'}, Mediterranean-pattern ${row.med.score}/10${row.flare ? ', flare reported' : ''}`
          : 'Hover or tap the chart to inspect a day.';
      },
    }));
  }
  const radar = document.getElementById('radar-canvas');
  if (radar) {
    const { radar: axes } = periodRollup(state, 14);
    chartCleanups.push(mountRadar(radar, { axes, reduced }));
  }
}

function render() {
  cleanupCharts();
  applyChrome();
  if (typeof window !== 'undefined') window.scrollTo(0, 0);
  const root = document.getElementById('app');
  if (!state.privacyAccepted || !state.onboardingComplete) {
    root.innerHTML = renderWelcome();
    return;
  }
  route = currentRoute();
  root.innerHTML = renderShell();
  afterRender();
}

function renderShell() {
  const demo = state.demoLoaded
    ? `<span class="pill demo" data-qa="demo-banner" title="${esc(state.demoLabel || DEMO_DISCLAIMER)}"><span class="pill-full">${esc(state.demoLabel || DEMO_DISCLAIMER)}</span><span class="pill-short">Synthetic profile</span></span>`
    : '';
  const privacy = '<span class="pill privacy" data-qa="privacy-pill">On this device only</span>';
  return `
    <div class="app-shell">
      <header class="topbar">
        <a class="brand" href="#/today" data-route="today">
          <img class="brand-mark" src="./favicon.svg" width="42" height="42" alt="">
          <span class="brand-type"><strong>Flarelantern</strong><span>See the pattern between your plate and your flares</span></span>
        </a>
        <div class="topbar-tools">
          ${privacy}
          ${demo}
          <button class="icon-btn" type="button" data-action="toggle-mute" aria-pressed="${state.audioMuted}" aria-label="${state.audioMuted ? 'Unmute sound' : 'Mute sound'}" title="Sound">${state.audioMuted ? '🔇' : '🔔'}</button>
          <button class="icon-btn" type="button" data-route="settings" aria-label="Settings" title="Settings">⚙</button>
        </div>
      </header>
      <div class="layout">
        <nav class="sidenav" aria-label="Primary">${navButtons()}</nav>
        <main class="main" id="main">${renderRoute()}${toastMsg ? `<div class="banner ok" role="status" data-qa="toast">${esc(toastMsg)}</div>` : ''}</main>
      </div>
      <nav class="bottom-nav" aria-label="Primary mobile">${navButtons()}</nav>
    </div>
  `;
}

function navButtons() {
  return navItems.map(([id, label, ico]) => `
    <button class="nav-btn" type="button" data-route="${id}" aria-current="${route === id ? 'page' : 'false'}">
      <span class="nav-ico" aria-hidden="true">${ico}</span>${esc(label)}
    </button>
  `).join('');
}

function renderRoute() {
  switch (route) {
    case 'meals': return viewMeals();
    case 'symptoms': return viewSymptoms();
    case 'timeline': return viewTimeline();
    case 'nutrients': return viewNutrients();
    case 'protocols': return viewProtocols();
    case 'care': return viewCare();
    case 'settings': return viewSettings();
    default: return viewToday();
  }
}

function viewToday() {
  const date = todayISO();
  const checkin = checkinOn(state, date);
  const meals = mealsOn(state, date);
  const med = mediterraneanDayScore(meals);
  const insights = computeInsights(state);
  const glance = insights.cards[0];
  const whisper = insights.cards.find((c) => c.kind === 'signal') || insights.cards[1];
  const comp = dailyComposite(checkin);
  const name = state.profile.displayName || 'there';
  return `
    <p class="kicker">${esc(formatDay(date, { weekday: 'long', month: 'long', day: 'numeric' }))}</p>
    <div class="hero">
      <div>
        <h1>Good to see you, ${esc(name)}.</h1>
        <p class="lede">A short check-in and a plate you can remember is enough to keep the lantern lit. Nothing here is uploaded. Pattern signals are exploratory, not a diagnosis.</p>
        <div class="grid-3" style="margin:18px 0 16px">
          <div class="stat"><b data-qa="today-composite">${comp === null || comp === undefined ? '—' : esc(formatNumber(comp, 1))}</b><span>Today’s symptom composite</span></div>
          <div class="stat"><b data-qa="today-med">${meals.length ? `${med.score}/10` : '—'}</b><span>Mediterranean-pattern day</span></div>
          <div class="stat"><b>${checkin?.flare ? 'Flare' : 'Steady'}</b><span>Self-reported flare flag</span></div>
        </div>
        <div class="btn-row">
          <button class="btn primary" type="button" data-route="symptoms" data-qa="checkin-cta">${checkin ? 'Update today’s check-in' : 'Log today’s check-in'}</button>
          <button class="btn" type="button" data-route="meals" data-qa="meal-cta">Add a meal</button>
        </div>
        <div class="card" style="margin-top:18px">
          <h2>Pattern whisper</h2>
          <p>${esc(whisper?.body || glance?.body || '')}</p>
          <p class="fine">These signals use simple correlations with a minimum of 14 paired days. They are not causal and are not medical advice.</p>
        </div>
      </div>
      <div class="lantern-card">
        <canvas id="lantern-canvas" data-qa="lantern" aria-label="Animated lantern whose glow reflects recent symptom burden"></canvas>
        <div class="lantern-caption">The lantern warms as symptom burden rises and pulses on self-reported flare days. Reduced motion is respected in Settings.</div>
      </div>
    </div>
    <div class="grid-2">
      <section class="card">
        <h2>Today’s plate</h2>
        ${meals.length ? mealList(meals) : '<p class="fine">No meals logged yet today.</p>'}
      </section>
      <section class="card">
        <h2>This week</h2>
        <p>${esc(glance?.body || '')}</p>
        ${conditionSummary()}
      </section>
    </div>
    <p class="fine" style="margin-top:22px">${esc(CLINICAL_DISCLAIMER)}</p>
  `;
}

function conditionSummary() {
  const ids = state.profile.conditions || [];
  if (!ids.length) return '<p class="fine">Add a condition in Settings to unlock disease-specific measures.</p>';
  const inst = instrumentsFor(ids);
  return `<ul>${ids.map((id) => {
    const c = conditionById(id);
    const latest = [...(state.instruments || [])].filter((i) => inst.includes(i.type)).sort((a, b) => b.date.localeCompare(a.date))[0];
    return `<li><strong>${esc(c?.name || id)}</strong> — latest ${esc(latest ? `${INSTRUMENT_META[latest.type]?.short || latest.type} ${latest.result?.score ?? ''}` : 'measure not yet logged')}</li>`;
  }).join('')}</ul>`;
}

function mealList(meals, withDelete = false) {
  return `<div class="meal-list">${meals.map((m) => `
    <article class="meal-card">
      <span class="tag">${esc(m.mealType)}</span>
      <div>
        <b>${esc((m.items || []).map((it) => it.name || foodById(it.foodId)?.name || 'Food').join(', ') || 'Meal')}</b>
        <div class="fine">${esc(m.notes || formatDay(m.date))}</div>
      </div>
      ${withDelete ? `<button class="icon-btn" type="button" data-action="delete-meal" data-id="${esc(m.id)}" aria-label="Delete meal">✕</button>` : '<span></span>'}
    </article>
  `).join('')}</div>`;
}

function viewMeals() {
  const suggestions = searchFoods(foodQuery, 8);
  const items = mealDraft.items.map((it, idx) => {
    const food = foodById(it.foodId);
    return `<li class="meal-card">
      <span class="tag">${esc(food?.servingLabel || '')}</span>
      <div><b>${esc(it.name || food?.name)}</b><div class="fine">${esc(formatNumber(it.grams, 0))} g</div></div>
      <button class="icon-btn" type="button" data-action="remove-draft-item" data-idx="${idx}" aria-label="Remove">✕</button>
    </li>`;
  }).join('');
  const recent = [...(state.meals || [])].sort((a, b) => b.date.localeCompare(a.date) || (b.ts || '').localeCompare(a.ts || '')).slice(0, 8);
  return `
    <p class="kicker">Nutrition log</p>
    <h1>What was on the plate?</h1>
    <p class="lede">Search the on-device USDA-style catalog, or keep it simple — a few foods is enough for a pattern. Portions are approximate.</p>
    <div class="grid-2">
      <form class="card" data-form="meal" data-qa="meal-form">
        <div class="grid-2">
          <div><label for="meal-date">Date</label><input id="meal-date" name="date" type="date" value="${esc(mealDraft.date)}"></div>
          <div><label for="meal-type">Meal</label>
            <select id="meal-type" name="mealType">
              ${['breakfast', 'lunch', 'dinner', 'snack', 'supplement'].map((t) => `<option value="${t}" ${mealDraft.mealType === t ? 'selected' : ''}>${t}</option>`).join('')}
            </select>
          </div>
        </div>
        <div class="search-pop" style="margin-top:12px">
          <label for="food-search">Add a food</label>
          <input id="food-search" type="search" placeholder="Salmon, oats, olive oil…" value="${esc(foodQuery)}" data-action="food-query" autocomplete="off" data-qa="food-search">
          <div class="search-results" role="listbox" data-qa="food-results" ${suggestions.length ? '' : 'hidden'}>
            ${suggestions.map((f) => `<button type="button" data-action="add-food" data-id="${esc(f.id)}">${esc(f.name)} <span class="fine">· ${esc(f.servingLabel)}</span></button>`).join('')}
          </div>
        </div>
        <ul class="meal-list" style="margin-top:12px;padding:0;list-style:none" data-qa="draft-items">${items || '<li class="fine">No foods in this meal yet.</li>'}</ul>
        <label for="meal-notes">Note (optional)</label>
        <textarea id="meal-notes" name="notes">${esc(mealDraft.notes)}</textarea>
        <div class="btn-row" style="margin-top:12px">
          <button class="btn primary" type="submit" data-qa="save-meal">Save meal</button>
        </div>
      </form>
      <section class="card">
        <h2>Recent meals</h2>
        ${recent.length ? mealList(recent, true) : '<p class="fine">Your meals will land here.</p>'}
      </section>
    </div>
  `;
}

function viewSymptoms() {
  const date = todayISO();
  const checkin = checkinOn(state, date) || {};
  const sliders = DAILY_SYMPTOMS.map((s) => `
    <div class="slider-row">
      <header><label for="sym-${s.id}">${esc(s.label)}</label><span data-live="${s.id}">${checkin[s.id] ?? 0}</span></header>
      <input id="sym-${s.id}" name="${s.id}" type="range" min="0" max="10" step="0.5" value="${checkin[s.id] ?? 0}" data-live-source="${s.id}">
      <div class="fine">${esc(s.hint)}</div>
    </div>
  `).join('');
  const instIds = instrumentsFor(state.profile.conditions || []);
  if (instIds.length && !instrumentType) instrumentType = instIds[0];
  return `
    <p class="kicker">Symptoms &amp; outcomes</p>
    <h1>How is the body today?</h1>
    <p class="lede">Daily 0–10 ratings capture general symptoms. Condition-specific measures sit underneath, using published scoring rules.</p>
    <div class="grid-2">
      <form class="card" data-form="checkin" data-qa="checkin-form">
        <label for="checkin-date">Date</label>
        <input id="checkin-date" name="date" type="date" value="${esc(checkin.date || date)}">
        ${sliders}
        <div class="slider-row">
          <header><label for="sleep-hours">Sleep hours</label><span data-live="sleepHours">${checkin.sleepHours ?? 7}</span></header>
          <input id="sleep-hours" name="sleepHours" type="range" min="0" max="12" step="0.5" value="${checkin.sleepHours ?? 7}" data-live-source="sleepHours">
        </div>
        <label class="chip" style="display:inline-flex;margin:8px 0"><input type="checkbox" name="flare" ${checkin.flare ? 'checked' : ''}> I would call this a flare day</label>
        <label for="cycle-day">Cycle day (optional)</label>
        <input id="cycle-day" name="cycleDay" type="number" min="1" max="45" value="${esc(checkin.cycleDay ?? '')}">
        <label for="checkin-notes">Note</label>
        <textarea id="checkin-notes" name="notes">${esc(checkin.notes || '')}</textarea>
        <div class="btn-row" style="margin-top:12px"><button class="btn primary" type="submit" data-qa="save-checkin">Save check-in</button></div>
      </form>
      <section class="stack">
        <div class="card">
          <h2>Condition-specific measures</h2>
          <p class="fine">Pick a measure. Scores follow published formulas and are for monitoring, not diagnosis.</p>
          <div class="chips" style="margin:10px 0 14px">
            ${instIds.map((id) => `<button type="button" class="chip ${instrumentType === id ? 'selected' : ''}" data-action="pick-instrument" data-id="${id}" aria-pressed="${instrumentType === id}">${esc(INSTRUMENT_META[id]?.short || id)}</button>`).join('') || '<span class="fine">Add a condition in Settings to unlock these.</span>'}
            <button type="button" class="chip ${instrumentType === 'medas' ? 'selected' : ''}" data-action="pick-instrument" data-id="medas" aria-pressed="${instrumentType === 'medas'}">MEDAS</button>
          </div>
          ${instrumentForm(instrumentType)}
        </div>
        <div class="card">
          <h2>Laboratory values you already have</h2>
          <p class="fine">Flarelantern does not run labs. If you have a result, you can park it next to your days.</p>
          <form data-form="biomarker" class="stack">
            <label for="lab-date">Date</label><input id="lab-date" name="date" type="date" value="${esc(date)}">
            <label for="lab-kind">Test</label>
            <select id="lab-kind" name="kind">
              ${biomarkersFor(state.profile.conditions || []).map((id) => `<option value="${id}">${esc(BIOMARKER_META[id].name)}</option>`).join('')}
            </select>
            <label for="lab-value">Value</label><input id="lab-value" name="value" type="number" step="0.01">
            <button class="btn" type="submit">Save lab value</button>
          </form>
          <ul>${(state.biomarkers || []).slice().sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5).map((b) => `<li>${esc(b.date)} · ${esc(BIOMARKER_META[b.kind]?.name || b.kind)}: ${esc(b.value)} ${esc(b.unit)}</li>`).join('')}</ul>
        </div>
      </section>
    </div>
  `;
}

function instrumentForm(type) {
  if (!type) return '';
  const meta = INSTRUMENT_META[type];
  const date = todayISO();
  if (type === 'rapid3') {
    const items = RAPID3_ITEMS.map((it) => `
      <label for="fn-${it.id}">${esc(it.label)}</label>
      <select id="fn-${it.id}" name="fn-${it.id}">${FUNCTION_CHOICES.map((c) => `<option value="${c.value}">${esc(c.label)}</option>`).join('')}</select>
    `).join('');
    return `<form data-form="instrument" data-type="rapid3" data-qa="rapid3-form">
      <p><strong>${esc(meta.name)}</strong> · ${esc(meta.cadence)}</p>
      <label for="r3-date">Date</label><input id="r3-date" name="date" type="date" value="${esc(date)}">
      ${items}
      <label for="r3-pain">Pain (0–10)</label><input id="r3-pain" name="pain" type="number" min="0" max="10" step="0.5" value="0">
      <label for="r3-global">Patient global (0–10)</label><input id="r3-global" name="patientGlobal" type="number" min="0" max="10" step="0.5" value="0">
      <button class="btn primary" type="submit" style="margin-top:12px" data-qa="save-rapid3">Save RAPID3-structured score</button>
    </form>`;
  }
  if (type === 'hbi') {
    return `<form data-form="instrument" data-type="hbi">
      <p><strong>${esc(meta.name)}</strong></p>
      <label>Date</label><input name="date" type="date" value="${esc(date)}">
      ${selectField('wellbeing', 'General well-being', HBI_WELLBEING)}
      ${selectField('abdominalPain', 'Abdominal pain', HBI_PAIN)}
      <label>Liquid or soft stools today</label><input name="liquidStools" type="number" min="0" value="0">
      ${selectField('abdominalMass', 'Abdominal mass', HBI_MASS)}
      ${HBI_COMPLICATIONS.map((c) => `<label class="chip"><input type="checkbox" name="comp-${c.id}"> ${esc(c.label)}</label>`).join('')}
      <button class="btn primary" type="submit" style="margin-top:12px">Save HBI</button>
    </form>`;
  }
  if (type === 'sccai') {
    return `<form data-form="instrument" data-type="sccai">
      <p><strong>${esc(meta.name)}</strong></p>
      <label>Date</label><input name="date" type="date" value="${esc(date)}">
      ${selectField('dayFreq', 'Daytime bowel frequency', SCCAI_DAY_FREQ)}
      ${selectField('nightFreq', 'Night-time bowel frequency', SCCAI_NIGHT_FREQ)}
      ${selectField('urgency', 'Urgency', SCCAI_URGENCY)}
      ${selectField('blood', 'Blood in stool', SCCAI_BLOOD)}
      ${selectField('wellbeing', 'General well-being', SCCAI_WELLBEING)}
      ${SCCAI_EXTRA.map((c) => `<label class="chip"><input type="checkbox" name="comp-${c.id}"> ${esc(c.label)}</label>`).join('')}
      <button class="btn primary" type="submit" style="margin-top:12px">Save SCCAI</button>
    </form>`;
  }
  if (type === 'basdai') {
    const keys = [['fatigue', 'Fatigue'], ['spinalPain', 'Spinal pain'], ['peripheralPain', 'Peripheral joint pain or swelling'], ['enthesitis', 'Tenderness where tendons or ligaments meet bone'], ['stiffnessSeverity', 'Morning stiffness severity'], ['stiffnessDuration', 'Morning stiffness duration (0 = none, 10 = 2 hours or more)']];
    return `<form data-form="instrument" data-type="basdai">
      <p><strong>${esc(meta.name)}</strong></p>
      <label>Date</label><input name="date" type="date" value="${esc(date)}">
      ${keys.map(([id, label]) => `<label>${esc(label)}</label><input name="${id}" type="number" min="0" max="10" step="0.5" value="0">`).join('')}
      <button class="btn primary" type="submit" style="margin-top:12px">Save BASDAI</button>
    </form>`;
  }
  if (type === 'esspri') {
    return `<form data-form="instrument" data-type="esspri">
      <p><strong>${esc(meta.name)}</strong></p>
      <label>Date</label><input name="date" type="date" value="${esc(date)}">
      <label>Dryness (0–10)</label><input name="dryness" type="number" min="0" max="10" step="0.5" value="0">
      <label>Fatigue (0–10)</label><input name="fatigue" type="number" min="0" max="10" step="0.5" value="0">
      <label>Pain (0–10)</label><input name="pain" type="number" min="0" max="10" step="0.5" value="0">
      <button class="btn primary" type="submit" style="margin-top:12px">Save ESSPRI-structured score</button>
    </form>`;
  }
  if (type === 'pdds') {
    return `<form data-form="instrument" data-type="pdds">
      <p><strong>${esc(meta.name)}</strong></p>
      <label>Date</label><input name="date" type="date" value="${esc(date)}">
      ${selectField('level', 'Current step', PDDS_LEVELS)}
      <button class="btn primary" type="submit" style="margin-top:12px">Save PDDS</button>
    </form>`;
  }
  if (type === 'lupusChecklist') {
    return `<form data-form="instrument" data-type="lupusChecklist">
      <p><strong>${esc(meta.name)}</strong></p>
      <label>Date</label><input name="date" type="date" value="${esc(date)}">
      ${LUPUS_DOMAINS.map((d) => `<label class="chip"><input type="checkbox" name="dom-${d.id}"> ${esc(d.label)}</label>`).join('')}
      <label>Patient global (0–10)</label><input name="patientGlobal" type="number" min="0" max="10" step="0.5" value="0">
      <button class="btn primary" type="submit" style="margin-top:12px">Save domain checklist</button>
    </form>`;
  }
  if (type === 'medas') {
    return `<form data-form="instrument" data-type="medas" data-qa="medas-form">
      <p><strong>${esc(INSTRUMENT_META.medas.name)}</strong></p>
      <label>Date</label><input name="date" type="date" value="${esc(date)}">
      ${MEDAS_ITEMS.map((it) => `<label class="chip"><input type="checkbox" name="medas-${it.id}"> ${esc(it.label)}</label>`).join('')}
      <button class="btn primary" type="submit" style="margin-top:12px">Save MEDAS</button>
    </form>`;
  }
  if (['celiacBurden', 'thyroidBurden', 'skinBurden'].includes(type)) {
    const fields = type === 'celiacBurden'
      ? [['pain', 'Pain'], ['bloating', 'Bloating'], ['diarrhea', 'Diarrhea'], ['fatigue', 'Fatigue'], ['brainFog', 'Brain fog']]
      : type === 'thyroidBurden'
        ? [['energy', 'Low energy'], ['temperatureTolerance', 'Temperature intolerance'], ['palpitations', 'Palpitations'], ['swelling', 'Swelling'], ['mood', 'Mood strain'], ['brainFog', 'Brain fog']]
        : [['itch', 'Itch'], ['pain', 'Pain'], ['bodySurface', 'How much skin is involved'], ['sleepInterference', 'Sleep interference']];
    return `<form data-form="instrument" data-type="${type}">
      <p><strong>${esc(meta.name)}</strong></p>
      <label>Date</label><input name="date" type="date" value="${esc(date)}">
      ${fields.map(([id, label]) => `<label>${esc(label)} (0–10)</label><input name="${id}" type="number" min="0" max="10" step="0.5" value="0">`).join('')}
      ${type === 'celiacBurden' ? '<label class="chip"><input type="checkbox" name="glutenExposure"> Possible gluten exposure</label>' : ''}
      <button class="btn primary" type="submit" style="margin-top:12px">Save score</button>
    </form>`;
  }
  return '';
}

function selectField(name, label, options) {
  return `<label>${esc(label)}</label><select name="${name}">${options.map((o) => `<option value="${o.value}">${esc(o.label)}</option>`).join('')}</select>`;
}

function viewTimeline() {
  const insights = computeInsights(state);
  const dates = uniqueDates(state);
  return `
    <p class="kicker">Flare-trigger timeline</p>
    <h1>Where the days line up</h1>
    <p class="lede">The terracotta area is your daily symptom composite. Gold dots are the Mediterranean-pattern score. Red spines mark self-reported flares. Brown ticks at the baseline flag ultra-processed or processed-meat days.</p>
    <div class="timeline-wrap"><canvas id="timeline-canvas" data-qa="timeline" aria-label="Interactive flare and nutrition timeline"></canvas></div>
    <p class="fine" id="timeline-hover">Hover or tap the chart to inspect a day.</p>
    <div class="legend"><span><i class="comp"></i>Symptom composite</span><span><i class="med"></i>Mediterranean-pattern score</span><span><i class="flare"></i>Flare day</span><span><i class="proc"></i>Processed-food day</span></div>
    <div class="stack" style="margin-top:22px">
      ${insights.cards.map((c) => `<article class="card"><h2>${esc(c.title)}</h2><p>${esc(c.body)}</p></article>`).join('')}
    </div>
    <p class="fine">Logged days in this device: ${dates.length}. Associations require at least 14 paired observations and are not causal.</p>
  `;
}

function viewNutrients() {
  const { gaps, rows } = periodRollup(state, 14);
  const latest = rows[rows.length - 1];
  return `
    <p class="kicker">Nutrient-gap radar</p>
    <h1>What the plate has been adding up to</h1>
    <p class="lede">Fourteen-day averages compared with adult Dietary Reference Intakes from the National Academies / NIH Office of Dietary Supplements. EPA + DHA uses Dietary Guidelines seafood guidance (about 250–500 mg/day), not an official DRI. These are pattern estimates, not a dietitian assessment.</p>
    <div class="grid-2">
      <div class="radar-wrap"><canvas id="radar-canvas" data-qa="radar" aria-label="Nutrient gap radar chart"></canvas></div>
      <section class="card">
        <h2>Gaps under 80% of target</h2>
        ${gaps.length ? `<table class="data"><thead><tr><th>Nutrient</th><th>Average</th><th>% target</th></tr></thead><tbody>${gaps.map((g) => `<tr><td>${esc(g.label)}</td><td>${esc(formatNumber(g.value, 1))} ${esc(g.unit)}</td><td>${esc(formatNumber(g.percent, 0))}%</td></tr>`).join('')}</tbody></table>` : '<p>No gaps under 80% in this window, or no meals logged yet.</p>'}
        ${latest ? `<p class="fine" style="margin-top:12px">Most recent day (${esc(latest.date)}): ${esc(formatNumber(latest.nutrients.kcal, 0))} kcal, ${esc(formatNumber(latest.nutrients.fiber, 0))} g fiber, ${esc(formatNumber(latest.nutrients.epaDha, 0))} mg EPA+DHA, ${esc(formatNumber(latest.nutrients.vitD, 1))} mcg vitamin D.</p>` : ''}
      </section>
    </div>
    <p class="fine" style="margin-top:16px">Radar axes: ${RADAR_NUTRIENTS.map((n) => n.label).join(', ')}.</p>
  `;
}

function viewProtocols() {
  const date = todayISO();
  const meals = mealsOn(state, date);
  const aip = protocolCompliance(meals, 'aip-elimination');
  const med = mediterraneanDayScore(meals);
  return `
    <p class="kicker">Nutrition protocols</p>
    <h1 data-qa="protocols-heading">Intention, then honest tracking</h1>
    <p class="lede">Flarelantern will not tell you to start an elimination diet. If you and your clinician already chose a pattern, you can track it — including the messy middle.</p>
    <div class="grid-2">
      <section class="card" data-qa="aip-card">
        <h2>Today against two common patterns</h2>
        <p>Mediterranean-pattern score: <strong>${med.score}/10</strong> — ${esc(med.band.label)}</p>
        <p>AIP elimination flags today: <strong>${aip.flagged.length}</strong> of ${aip.total} logged foods.</p>
        ${aip.flagged.length ? `<ul>${aip.flagged.map((f) => `<li>${esc(f.name)} — ${esc(f.reason)}</li>`).join('')}</ul>` : '<p class="fine">No AIP-flagged foods in today’s log, or nothing logged yet.</p>'}
        <p class="fine">AIP allowances follow published protocol descriptions (including Konijeti et al., 2017) and are educational, not a prescription. DINE-CD found the Specific Carbohydrate Diet was not superior to a Mediterranean diet for mild-to-moderate Crohn’s disease (Lewis et al., 2021).</p>
      </section>
      <section class="card">
        <h2>Start or update a protocol</h2>
        <form data-form="protocol" data-qa="protocol-form">
          <label>Pattern</label>
          <select name="type"><option value="mediterranean">Mediterranean pattern</option><option value="aip">Autoimmune protocol (AIP)</option><option value="custom">Custom / clinician-guided</option></select>
          <label>Phase</label>
          <select name="phase"><option value="baseline">Baseline</option><option value="elimination">Elimination</option><option value="reintroduction">Reintroduction</option><option value="active" selected>Active / maintenance</option></select>
          <label>Start date</label><input name="startDate" type="date" value="${esc(date)}">
          <label>Notes</label><textarea name="notes"></textarea>
          <button class="btn primary" type="submit" style="margin-top:12px" data-qa="save-protocol">Save protocol</button>
        </form>
      </section>
    </div>
    <section class="card" style="margin-top:18px">
      <h2>Reintroduction challenges</h2>
      <form data-form="challenge" class="grid-2" data-qa="challenge-form">
        <div>
          <label>Protocol</label>
          <select name="protocolId">${(state.protocols || []).map((p) => `<option value="${esc(p.id)}">${esc(p.type)} · ${esc(p.phase)} · ${esc(p.startDate)}</option>`).join('') || '<option value="">Save a protocol first</option>'}</select>
        </div>
        <div><label>Date</label><input name="date" type="date" value="${esc(date)}"></div>
        <div><label>Food reintroduced</label><input name="foodName" type="text" placeholder="Egg, tomato, almond…"></div>
        <div><label>What happened?</label>
          <select name="result"><option value="ok">No clear change</option><option value="symptom">Symptoms increased</option><option value="unsure">Unsure / too soon</option></select>
        </div>
        <div style="grid-column:1/-1"><label>Note</label><textarea name="notes"></textarea>
        <button class="btn" type="submit">Log challenge</button></div>
      </form>
      <div style="margin-top:16px" data-qa="protocol-list">${(state.protocols || []).map((p) => `
        <article class="log-card">
          <span class="tag">${esc(p.phase)}</span>
          <div><b>${esc(p.type)}</b> from ${esc(p.startDate)}${p.endDate ? ` to ${esc(p.endDate)}` : ''}
            <div class="fine">${esc(p.notes || '')}</div>
            ${(p.challenges || []).map((c) => `<div class="fine">${esc(c.date)} · ${esc(c.foodName)} · ${esc(c.result)} — ${esc(c.notes || '')}</div>`).join('')}
          </div>
          <span></span>
        </article>
      `).join('') || '<p class="fine">No protocols yet.</p>'}</div>
    </section>
  `;
}

function viewCare() {
  return `
    <p class="kicker">Care kit</p>
    <h1>Take a clean summary to clinic — or into a study</h1>
    <p class="lede">Exports stay on this device until you choose to share them. The research package is de-identified (no name, no clinician name).</p>
    <div class="grid-2">
      <section class="card">
        <h2>Clinician visit summary</h2>
        <p>A two-week snapshot with structured scores, user-entered labs, nutrient gaps, and daily logs. Available as a print-ready HTML page or a simple PDF.</p>
        <div class="btn-row">
          <button class="btn primary" type="button" data-action="export-visit-pdf" data-qa="export-pdf">Download PDF</button>
          <button class="btn" type="button" data-action="export-visit-html" data-qa="export-html">Download HTML</button>
        </div>
      </section>
      <section class="card">
        <h2>Researcher-facing package</h2>
        <p>De-identified JSON with a codebook, daily scores, nutrient totals, and biomarkers. Designed so a study team could, with consent, receive structured n-of-1 data.</p>
        <div class="btn-row">
          <button class="btn" type="button" data-action="export-research" data-qa="export-research">Download research JSON</button>
          <button class="btn" type="button" data-action="export-csv" data-qa="export-csv">Download CSV</button>
        </div>
      </section>
    </div>
    <p class="fine" style="margin-top:18px">${esc(CLINICAL_DISCLAIMER)}</p>
  `;
}

function viewSettings() {
  const condChips = CONDITIONS.map((c) => {
    const on = (state.profile.conditions || []).includes(c.id);
    return `<button type="button" class="chip ${on ? 'selected' : ''}" data-action="toggle-condition" data-id="${c.id}" aria-pressed="${on}">${esc(c.name)}</button>`;
  }).join('');
  return `
    <p class="kicker">Settings &amp; privacy</p>
    <h1>Your data, your device</h1>
    <div class="grid-2">
      <section class="card">
        <h2>Profile</h2>
        <form data-form="profile">
          <label>Name (stays on this device)</label><input name="displayName" type="text" value="${esc(state.profile.displayName || '')}">
          <label>Age (used only to pick a DRI)</label><input name="age" type="number" min="1" max="120" value="${esc(state.profile.age || '')}">
          <label>Sex (used only to pick a DRI)</label>
          <select name="sex">
            <option value="">Prefer not to say</option>
            <option value="female" ${state.profile.sex === 'female' ? 'selected' : ''}>Female</option>
            <option value="male" ${state.profile.sex === 'male' ? 'selected' : ''}>Male</option>
          </select>
          <label>Clinician name (optional, for visit summaries)</label><input name="clinicianName" type="text" value="${esc(state.profile.clinicianName || '')}">
          <button class="btn primary" type="submit" style="margin-top:12px">Save profile</button>
        </form>
        <h3 style="margin-top:18px">Conditions</h3>
        <div class="chips">${condChips}</div>
      </section>
      <section class="stack">
        <div class="card" data-qa="access-card">
          <h2>Comfort &amp; access</h2>
          <label class="chip"><input type="checkbox" data-action="toggle-motion" ${state.reducedMotion ? 'checked' : ''}> Reduce motion</label>
          <label class="chip"><input type="checkbox" data-action="toggle-contrast" ${state.highContrast ? 'checked' : ''}> Higher contrast</label>
          <label>Text size</label>
          <input type="range" min="0.9" max="1.3" step="0.05" value="${state.fontScale || 1}" data-action="font-scale">
        </div>
        <div class="card">
          <h2>Data</h2>
          <div class="btn-row">
            <button class="btn" type="button" data-action="load-demo" data-qa="load-demo">Load illustrative synthetic profile</button>
            <button class="btn danger" type="button" data-action="delete-all" data-qa="delete-all">Delete all on-device data</button>
          </div>
          <p class="fine">${esc(DEMO_DISCLAIMER)}</p>
        </div>
        <div class="card" data-qa="ai-disclosure">
          <h2>About this prototype</h2>
          <p>Flarelantern is a Phase 1 prototype for the NIH NOURISH: Autoimmunity Digital Health Challenge. It does not use the HHS, NIH, or OADR logos and does not claim federal endorsement.</p>
          <p class="fine">AI assistance was used in software implementation under the direction of Mohammad Hoque, who scoped the scientific measures, product decisions, and testing. Source code can be provided to NIH for validation and will not be publicly released by NIH under the official rules.</p>
        </div>
      </section>
    </div>
  `;
}

function renderWelcome() {
  const steps = ['Welcome', 'Privacy', 'Conditions', 'Begin'];
  const body = welcomeBody();
  return `
    <div class="welcome">
      <p class="kicker">Flarelantern</p>
      <div class="hero-type">
        <h1>See the pattern between your plate and your flares.</h1>
        <p class="lede">A privacy-first companion for people living with — or at risk for — autoimmune disease. Diet, symptoms, and published outcome measures, kept on this device.</p>
      </div>
      <div class="step-dots" aria-hidden="true">${steps.map((_, i) => `<span class="${i <= welcomeStep ? 'on' : ''}"></span>`).join('')}</div>
      <section class="card">${body}</section>
    </div>
  `;
}

function welcomeBody() {
  if (welcomeStep === 0) {
    return `
      <h2>A lantern, not a lecture</h2>
      <p>Autoimmune diseases affect more than 8% of people in the United States, yet practical tools for watching diet and symptoms together remain scarce. Flarelantern is designed so a tired evening still has a short path: a plate, a 0–10 check-in, and — when you have the energy — a published disease activity measure.</p>
      <div class="btn-row"><button class="btn primary" type="button" data-action="welcome-next" data-qa="welcome-next">Continue</button></div>
    `;
  }
  if (welcomeStep === 1) {
    return `
      <h2>Your health data stays on this device</h2>
      <p>Meals, symptoms, scores, and labs are stored in this browser (localStorage, with an IndexedDB mirror). Nothing is uploaded unless you export a file and share it yourself. You can delete everything at any time.</p>
      <p class="fine">${esc(CLINICAL_DISCLAIMER)}</p>
      <div class="btn-row"><button class="btn primary" type="button" data-action="accept-privacy" data-qa="accept-privacy">I understand — keep my data on this device</button></div>
    `;
  }
  if (welcomeStep === 2) {
    const chips = CONDITIONS.map((c) => {
      const on = (state.profile.conditions || []).includes(c.id);
      return `<button type="button" class="chip ${on ? 'selected' : ''}" data-action="toggle-condition" data-id="${c.id}" aria-pressed="${on}">${esc(c.name)}</button>`;
    }).join('');
    return `
      <h2>Which conditions should the lantern watch?</h2>
      <p>You can choose more than one, or simply “at risk / other.” This only decides which published measures appear.</p>
      <div class="chips" data-qa="condition-chips">${chips}</div>
      <div class="btn-row" style="margin-top:16px"><button class="btn primary" type="button" data-action="welcome-next" data-qa="welcome-conditions">Continue</button></div>
    `;
  }
  return `
    <h2>Start empty, or light the lantern with a synthetic story</h2>
    <p>The illustrative profile is clearly labeled and is <strong>not a real person</strong>. It is here so judges and clinicians can see a month of meals, RAPID3-structured scores, flares, and nutrient gaps immediately.</p>
    <div class="btn-row">
      <button class="btn" type="button" data-action="start-empty" data-qa="start-empty">Start with a blank journal</button>
      <button class="btn primary" type="button" data-action="load-demo" data-qa="welcome-demo">Load illustrative synthetic profile</button>
    </div>
  `;
}

function formData(form) {
  return new FormData(form);
}

function handleInstrument(form) {
  const type = form.dataset.type;
  const fd = formData(form);
  const date = String(fd.get('date') || todayISO());
  let answers = {};
  if (type === 'rapid3') {
    const functionItems = {};
    RAPID3_ITEMS.forEach((it) => { functionItems[it.id] = Number(fd.get(`fn-${it.id}`) || 0); });
    answers = { functionItems, pain: Number(fd.get('pain') || 0), patientGlobal: Number(fd.get('patientGlobal') || 0) };
  } else if (type === 'hbi') {
    answers = {
      wellbeing: Number(fd.get('wellbeing') || 0),
      abdominalPain: Number(fd.get('abdominalPain') || 0),
      liquidStools: Number(fd.get('liquidStools') || 0),
      abdominalMass: Number(fd.get('abdominalMass') || 0),
      complications: HBI_COMPLICATIONS.filter((c) => fd.get(`comp-${c.id}`)).map((c) => c.id),
    };
  } else if (type === 'sccai') {
    answers = {
      dayFreq: Number(fd.get('dayFreq') || 0),
      nightFreq: Number(fd.get('nightFreq') || 0),
      urgency: Number(fd.get('urgency') || 0),
      blood: Number(fd.get('blood') || 0),
      wellbeing: Number(fd.get('wellbeing') || 0),
      extracolonic: SCCAI_EXTRA.filter((c) => fd.get(`comp-${c.id}`)).map((c) => c.id),
    };
  } else if (type === 'basdai') {
    answers = Object.fromEntries(['fatigue', 'spinalPain', 'peripheralPain', 'enthesitis', 'stiffnessSeverity', 'stiffnessDuration'].map((k) => [k, Number(fd.get(k) || 0)]));
  } else if (type === 'esspri') {
    answers = { dryness: Number(fd.get('dryness') || 0), fatigue: Number(fd.get('fatigue') || 0), pain: Number(fd.get('pain') || 0) };
  } else if (type === 'pdds') {
    answers = { level: Number(fd.get('level') || 0) };
  } else if (type === 'lupusChecklist') {
    answers = { domains: LUPUS_DOMAINS.filter((d) => fd.get(`dom-${d.id}`)).map((d) => d.id), patientGlobal: Number(fd.get('patientGlobal') || 0) };
  } else if (type === 'medas') {
    answers = Object.fromEntries(MEDAS_ITEMS.map((it) => [it.id, Boolean(fd.get(`medas-${it.id}`))]));
    const result = scoreMedas(answers);
    persist(addInstrument(state, { date, type, answers, result }));
    toast(`MEDAS saved: ${result.score}/14 (${result.band.label})`);
    return;
  } else if (type === 'celiacBurden') {
    answers = { pain: Number(fd.get('pain') || 0), bloating: Number(fd.get('bloating') || 0), diarrhea: Number(fd.get('diarrhea') || 0), fatigue: Number(fd.get('fatigue') || 0), brainFog: Number(fd.get('brainFog') || 0), glutenExposure: Boolean(fd.get('glutenExposure')) };
  } else if (type === 'thyroidBurden') {
    answers = Object.fromEntries(['energy', 'temperatureTolerance', 'palpitations', 'swelling', 'mood', 'brainFog'].map((k) => [k, Number(fd.get(k) || 0)]));
  } else if (type === 'skinBurden') {
    answers = Object.fromEntries(['itch', 'pain', 'bodySurface', 'sleepInterference'].map((k) => [k, Number(fd.get(k) || 0)]));
  }
  const result = scoreInstrument(type, answers);
  persist(addInstrument(state, { date, type, answers, result }));
  toast(`${INSTRUMENT_META[type]?.short || type} saved: ${result.score}${result.band ? ` (${result.band.label})` : ''}`);
}

function onClick(ev) {
  unlockAudio();
  const routeBtn = ev.target.closest('[data-route]');
  if (routeBtn) {
    ev.preventDefault();
    chime('nav');
    navigate(routeBtn.getAttribute('data-route'));
    return;
  }
  const actionBtn = ev.target.closest('[data-action]');
  if (!actionBtn) return;
  const action = actionBtn.getAttribute('data-action');
  if (action === 'toggle-mute') {
    const next = toggleMuted();
    persist({ ...state, audioMuted: next });
    render();
    return;
  }
  if (action === 'welcome-next') { welcomeStep += 1; render(); return; }
  if (action === 'accept-privacy') { persist({ ...state, privacyAccepted: true }); welcomeStep = 2; render(); return; }
  if (action === 'toggle-condition') {
    const id = actionBtn.getAttribute('data-id');
    const set = new Set(state.profile.conditions || []);
    if (set.has(id)) set.delete(id); else set.add(id);
    persist({ ...state, profile: { ...state.profile, conditions: [...set] } });
    render();
    return;
  }
  if (action === 'start-empty') {
    persist({ ...state, privacyAccepted: true, onboardingComplete: true });
    navigate('today');
    toast('Your private journal is ready.');
    return;
  }
  if (action === 'load-demo') {
    const demo = buildDemoState(todayISO());
    demo.privacyAccepted = true;
    demo.onboardingComplete = true;
    persist(demo);
    navigate('today');
    toast('Loaded an illustrative synthetic profile.');
    return;
  }
  if (action === 'add-food') {
    const food = foodById(actionBtn.getAttribute('data-id'));
    if (!food) return;
    mealDraft.items.push({ foodId: food.id, name: food.name, grams: food.servingG });
    foodQuery = '';
    render();
    return;
  }
  if (action === 'remove-draft-item') {
    mealDraft.items.splice(Number(actionBtn.getAttribute('data-idx')), 1);
    render();
    return;
  }
  if (action === 'delete-meal') {
    persist({ ...state, meals: removeById(state.meals, actionBtn.getAttribute('data-id')) });
    toast('Meal removed.', 'nav');
    return;
  }
  if (action === 'pick-instrument') {
    instrumentType = actionBtn.getAttribute('data-id');
    render();
    return;
  }
  if (action === 'export-visit-pdf') { downloadVisitPdf(state); toast('Visit PDF downloaded.', 'export'); return; }
  if (action === 'export-visit-html') { downloadVisitHtml(state); toast('Visit HTML downloaded.', 'export'); return; }
  if (action === 'export-research') { downloadResearch(state); toast('Research JSON downloaded.', 'export'); return; }
  if (action === 'export-csv') { downloadCsv(state); toast('CSV downloaded.', 'export'); return; }
  if (action === 'toggle-motion') {
    persist({ ...state, reducedMotion: !state.reducedMotion });
    render();
    return;
  }
  if (action === 'toggle-contrast') {
    persist({ ...state, highContrast: !state.highContrast });
    render();
    return;
  }
  if (action === 'delete-all') {
    if (!confirm('Delete all Flarelantern data stored on this device? This cannot be undone.')) return;
    state = clearState();
    welcomeStep = 0;
    mealDraft = blankMeal();
    navigate('today');
    toast('All on-device data deleted.', 'error');
  }
}

function onInput(ev) {
  const t = ev.target;
  if (t.matches('[data-action="food-query"]')) {
    foodQuery = t.value;
    const box = document.querySelector('[data-qa="food-results"]');
    if (box) {
      const suggestions = searchFoods(foodQuery, 8);
      box.hidden = suggestions.length === 0;
      box.innerHTML = suggestions.map((f) => `<button type="button" data-action="add-food" data-id="${esc(f.id)}">${esc(f.name)} <span class="fine">· ${esc(f.servingLabel)}</span></button>`).join('');
    }
    return;
  }
  if (t.matches('[data-live-source]')) {
    const id = t.getAttribute('data-live-source');
    const live = document.querySelector(`[data-live="${id}"]`);
    if (live) live.textContent = t.value;
    return;
  }
  if (t.matches('[data-action="font-scale"]')) {
    persist({ ...state, fontScale: Number(t.value) });
    applyChrome();
  }
}

function onSubmit(ev) {
  const form = ev.target;
  if (!(form instanceof HTMLFormElement)) return;
  ev.preventDefault();
  unlockAudio();
  const kind = form.dataset.form;
  const fd = formData(form);
  if (kind === 'meal') {
    mealDraft.date = String(fd.get('date') || todayISO());
    mealDraft.mealType = String(fd.get('mealType') || 'meal');
    mealDraft.notes = String(fd.get('notes') || '');
    if (!mealDraft.items.length) { toast('Add at least one food first.', 'error'); return; }
    persist(addMeal(state, { ...mealDraft, id: uid('meal') }));
    mealDraft = blankMeal(mealDraft.date);
    toast('Meal saved.');
    return;
  }
  if (kind === 'checkin') {
    persist(addCheckin(state, {
      date: String(fd.get('date') || todayISO()),
      pain: fd.get('pain'), fatigue: fd.get('fatigue'), brainFog: fd.get('brainFog'),
      gi: fd.get('gi'), mood: fd.get('mood'), stiffness: fd.get('stiffness'),
      stress: fd.get('stress'), sleepQuality: fd.get('sleepQuality'),
      sleepHours: fd.get('sleepHours'), flare: Boolean(fd.get('flare')),
      cycleDay: fd.get('cycleDay'), notes: String(fd.get('notes') || ''),
    }));
    toast('Check-in saved.');
    return;
  }
  if (kind === 'instrument') { handleInstrument(form); return; }
  if (kind === 'biomarker') {
    const kindId = String(fd.get('kind'));
    persist(addBiomarker(state, {
      date: String(fd.get('date') || todayISO()),
      kind: kindId,
      value: fd.get('value'),
      unit: BIOMARKER_META[kindId]?.unit || '',
    }));
    toast('Lab value saved.');
    return;
  }
  if (kind === 'protocol') {
    persist(addProtocol(state, {
      type: String(fd.get('type')),
      phase: String(fd.get('phase')),
      startDate: String(fd.get('startDate') || todayISO()),
      notes: String(fd.get('notes') || ''),
    }));
    toast('Protocol saved.');
    return;
  }
  if (kind === 'challenge') {
    const id = String(fd.get('protocolId') || '');
    if (!id) { toast('Save a protocol first.', 'error'); return; }
    persist(addProtocolChallenge(state, id, {
      date: String(fd.get('date') || todayISO()),
      foodName: String(fd.get('foodName') || ''),
      result: String(fd.get('result') || 'pending'),
      notes: String(fd.get('notes') || ''),
    }));
    toast('Challenge logged.');
    return;
  }
  if (kind === 'profile') {
    persist({
      ...state,
      profile: {
        ...state.profile,
        displayName: String(fd.get('displayName') || ''),
        age: fd.get('age') ? Number(fd.get('age')) : '',
        sex: String(fd.get('sex') || ''),
        clinicianName: String(fd.get('clinicianName') || ''),
      },
    });
    toast('Profile saved.');
  }
}

function boot() {
  applyChrome();
  setMuted(Boolean(state.audioMuted));
  route = currentRoute();
  window.addEventListener('hashchange', () => { route = currentRoute(); render(); });
  document.addEventListener('click', onClick);
  document.addEventListener('input', onInput);
  document.addEventListener('submit', onSubmit);
  window.__flarelantern = {
    ready: true,
    getState: () => state,
    setState: (next) => { persist(next); render(); },
    loadDemo: () => {
      const demo = buildDemoState(todayISO());
      demo.privacyAccepted = true;
      demo.onboardingComplete = true;
      persist(demo);
      navigate('today');
      return state;
    },
    clearAll: () => { state = clearState(); welcomeStep = 0; render(); return state; },
    navigate,
    currentRoute: () => route,
    todayISO,
    buildDemoState,
  };
  render();
}

boot();
