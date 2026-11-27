/**
 * Privacy-first on-device store.
 * Health data never leaves this device unless the user exports it.
 * Primary copy: localStorage. Mirror: IndexedDB when available.
 */

import { uid, todayISO } from './util.js';

export const STORE_KEY = 'flarelantern.v1';
export const DB_NAME = 'flarelantern';
export const DB_STORE = 'state';

export const emptyState = () => ({
  version: 1,
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
  onboardingComplete: false,
  privacyAccepted: false,
  demoLoaded: false,
  demoLabel: null,
  audioMuted: false,
  reducedMotion: false,
  highContrast: false,
  fontScale: 1,
  profile: {
    displayName: '',
    conditions: [],
    sex: '',
    age: '',
    clinicianName: '',
  },
  meals: [],
  checkins: [],
  instruments: [],
  biomarkers: [],
  protocols: [],
  medications: [],
  customFoods: [],
});

export function createMemoryStorage(initial = {}) {
  const map = { ...initial };
  return {
    getItem: (k) => (k in map ? map[k] : null),
    setItem: (k, v) => { map[k] = String(v); },
    removeItem: (k) => { delete map[k]; },
  };
}

function browserStorage() {
  try {
    if (typeof localStorage !== 'undefined') return localStorage;
  } catch {
    /* private mode */
  }
  return createMemoryStorage();
}

export function loadState(storage = browserStorage()) {
  const raw = storage.getItem(STORE_KEY);
  if (!raw) return emptyState();
  try {
    const parsed = JSON.parse(raw);
    return migrate(parsed);
  } catch {
    return emptyState();
  }
}

export function saveState(state, storage = browserStorage()) {
  const next = { ...state, updatedAt: new Date().toISOString() };
  storage.setItem(STORE_KEY, JSON.stringify(next));
  queueIndexedDbMirror(next);
  return next;
}

function migrate(parsed) {
  const base = emptyState();
  return {
    ...base,
    ...parsed,
    profile: { ...base.profile, ...(parsed.profile || {}) },
    meals: parsed.meals || [],
    checkins: parsed.checkins || [],
    instruments: parsed.instruments || [],
    biomarkers: parsed.biomarkers || [],
    protocols: parsed.protocols || [],
    medications: parsed.medications || [],
    customFoods: parsed.customFoods || [],
  };
}

export function clearState(storage = browserStorage()) {
  storage.removeItem(STORE_KEY);
  dropIndexedDb();
  return emptyState();
}

export function upsertById(list, record) {
  const i = list.findIndex((row) => row.id === record.id);
  if (i === -1) return [...list, record];
  const next = list.slice();
  next[i] = record;
  return next;
}

export function removeById(list, id) {
  return list.filter((row) => row.id !== id);
}

export function addMeal(state, partial) {
  const meal = {
    id: partial.id || uid('meal'),
    date: partial.date || todayISO(),
    mealType: partial.mealType || 'meal',
    items: partial.items || [],
    notes: partial.notes || '',
    ts: partial.ts || new Date().toISOString(),
  };
  return { ...state, meals: upsertById(state.meals, meal) };
}

export function addCheckin(state, partial) {
  const date = partial.date || todayISO();
  const existing = state.checkins.find((c) => c.date === date && !partial.id);
  const checkin = {
    id: partial.id || existing?.id || uid('check'),
    date,
    pain: numOrNull(partial.pain),
    fatigue: numOrNull(partial.fatigue),
    brainFog: numOrNull(partial.brainFog),
    gi: numOrNull(partial.gi),
    mood: numOrNull(partial.mood),
    stiffness: numOrNull(partial.stiffness),
    stress: numOrNull(partial.stress),
    sleepQuality: numOrNull(partial.sleepQuality),
    sleepHours: numOrNull(partial.sleepHours),
    flare: Boolean(partial.flare),
    flareSeverity: numOrNull(partial.flareSeverity),
    cycleDay: numOrNull(partial.cycleDay),
    notes: partial.notes || '',
    ts: partial.ts || new Date().toISOString(),
  };
  return { ...state, checkins: upsertById(state.checkins, checkin) };
}

export function addInstrument(state, partial) {
  const rec = {
    id: partial.id || uid('inst'),
    date: partial.date || todayISO(),
    type: partial.type,
    answers: partial.answers || {},
    result: partial.result || null,
    ts: partial.ts || new Date().toISOString(),
  };
  return { ...state, instruments: upsertById(state.instruments, rec) };
}

export function addBiomarker(state, partial) {
  const rec = {
    id: partial.id || uid('lab'),
    date: partial.date || todayISO(),
    kind: partial.kind,
    value: Number(partial.value),
    unit: partial.unit || '',
    notes: partial.notes || '',
    ts: partial.ts || new Date().toISOString(),
  };
  return { ...state, biomarkers: upsertById(state.biomarkers, rec) };
}

export function addProtocol(state, partial) {
  const rec = {
    id: partial.id || uid('proto'),
    type: partial.type || 'mediterranean',
    phase: partial.phase || 'active',
    startDate: partial.startDate || todayISO(),
    endDate: partial.endDate || '',
    notes: partial.notes || '',
    challenges: partial.challenges || [],
  };
  return { ...state, protocols: upsertById(state.protocols, rec) };
}

export function addProtocolChallenge(state, protocolId, challenge) {
  const rec = {
    id: challenge.id || uid('chal'),
    date: challenge.date || todayISO(),
    foodName: challenge.foodName || '',
    result: challenge.result || 'pending',
    notes: challenge.notes || '',
  };
  return {
    ...state,
    protocols: state.protocols.map((p) => (
      p.id === protocolId ? { ...p, challenges: upsertById(p.challenges || [], rec) } : p
    )),
  };
}

function numOrNull(v) {
  if (v === '' || v === null || v === undefined) return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

export function mealsOn(state, date) {
  return (state.meals || []).filter((m) => m.date === date);
}

export function checkinOn(state, date) {
  return (state.checkins || []).find((c) => c.date === date) || null;
}

export function instrumentsOn(state, date, type) {
  return (state.instruments || []).filter((i) => i.date === date && (!type || i.type === type));
}

function queueIndexedDbMirror(state) {
  if (typeof indexedDB === 'undefined') return;
  try {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(DB_STORE)) db.createObjectStore(DB_STORE);
    };
    req.onsuccess = () => {
      const db = req.result;
      const tx = db.transaction(DB_STORE, 'readwrite');
      tx.objectStore(DB_STORE).put(state, 'state');
      tx.oncomplete = () => db.close();
      tx.onerror = () => db.close();
    };
    req.onerror = () => {};
  } catch {
    /* ignore mirror failures — localStorage remains source of truth */
  }
}

function dropIndexedDb() {
  if (typeof indexedDB === 'undefined') return;
  try { indexedDB.deleteDatabase(DB_NAME); } catch { /* ignore */ }
}

export { numOrNull };
