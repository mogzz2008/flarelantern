/**
 * Evidence-based outcome scoring for Flarelantern.
 * Cut-points and formulas follow the cited publications.
 * These scores support self-monitoring and clinician conversations;
 * they do not diagnose, stage, or treat disease.
 */

import { clamp, round } from './util.js';

export const RAPID3_ITEMS = [
  { id: 'dress', label: 'Dress yourself, including tying shoelaces and doing buttons' },
  { id: 'bed', label: 'Get in and out of bed' },
  { id: 'cup', label: 'Lift a full cup or glass to your mouth' },
  { id: 'walk', label: 'Walk outdoors on flat ground' },
  { id: 'wash', label: 'Wash and dry your entire body' },
  { id: 'bend', label: 'Bend down to pick up clothing from the floor' },
  { id: 'faucets', label: 'Turn regular faucets on and off' },
  { id: 'car', label: 'Get in and out of a car, bus, train, or airplane' },
  { id: 'twomiles', label: 'Walk two miles or more' },
  { id: 'sports', label: 'Participate in sports and recreational activity as you would like' },
];

export const FUNCTION_CHOICES = [
  { value: 0, label: 'Without any difficulty' },
  { value: 1, label: 'With some difficulty' },
  { value: 2, label: 'With much difficulty' },
  { value: 3, label: 'Unable to do' },
];

/**
 * RAPID3-structured composite (0–30).
 * Function (0–10) + pain VAS (0–10) + patient global VAS (0–10).
 * Function uses 10 activity items scored 0–3 (raw 0–30), divided by 3.
 * Cut-points follow Pincus et al., J Rheumatol. 2008;35(11):2136–2147. PMID: 18793006.
 * Item wording is original to this prototype (same activity domains, not the copyrighted MDHAQ instrument).
 */
export function scoreRapid3({ functionItems, pain, patientGlobal }) {
  const items = RAPID3_ITEMS.map((item) => clamp(Number(functionItems?.[item.id] ?? 0), 0, 3));
  if (items.length !== 10) {
    throw new Error('RAPID3 function requires 10 items');
  }
  const rawFunction = items.reduce((a, b) => a + b, 0);
  const fn = rawFunction / 3;
  const pn = clamp(Number(pain), 0, 10);
  const ptgl = clamp(Number(patientGlobal), 0, 10);
  const total = round(fn + pn + ptgl, 1);
  return {
    type: 'rapid3',
    score: total,
    max: 30,
    components: { function: round(fn, 2), pain: round(pn, 1), patientGlobal: round(ptgl, 1), rawFunction },
    band: rapid3Band(total),
  };
}

export function rapid3Band(score) {
  if (score <= 3) return { id: 'near-remission', label: 'Near remission', tone: 'calm' };
  if (score <= 6) return { id: 'low', label: 'Low severity', tone: 'ok' };
  if (score <= 12) return { id: 'moderate', label: 'Moderate severity', tone: 'watch' };
  return { id: 'high', label: 'High severity', tone: 'flare' };
}

export const HBI_WELLBEING = [
  { value: 0, label: 'Very well' },
  { value: 1, label: 'Slightly below par' },
  { value: 2, label: 'Poor' },
  { value: 3, label: 'Very poor' },
  { value: 4, label: 'Terrible' },
];

export const HBI_PAIN = [
  { value: 0, label: 'None' },
  { value: 1, label: 'Mild' },
  { value: 2, label: 'Moderate' },
  { value: 3, label: 'Severe' },
];

export const HBI_MASS = [
  { value: 0, label: 'None' },
  { value: 1, label: 'Dubious' },
  { value: 2, label: 'Definite' },
  { value: 3, label: 'Definite and tender' },
];

export const HBI_COMPLICATIONS = [
  { id: 'arthralgia', label: 'Arthralgia (joint pain)' },
  { id: 'uveitis', label: 'Uveitis' },
  { id: 'erythema', label: 'Erythema nodosum' },
  { id: 'aphthous', label: 'Aphthous ulcers' },
  { id: 'pyoderma', label: 'Pyoderma gangrenosum' },
  { id: 'fissure', label: 'Anal fissure' },
  { id: 'fistula', label: 'New fistula' },
  { id: 'abscess', label: 'Abscess' },
];

/**
 * Harvey-Bradshaw Index.
 * Harvey RF, Bradshaw JM. Lancet. 1980;1(8167):514. PMID: 6102236.
 * Common bands: <5 remission, 5–7 mild, 8–16 moderate, ≥17 severe.
 */
export function scoreHbi({ wellbeing, abdominalPain, liquidStools, abdominalMass, complications = [] }) {
  const well = clamp(Number(wellbeing), 0, 4);
  const pain = clamp(Number(abdominalPain), 0, 3);
  const stools = Math.max(0, Math.round(Number(liquidStools) || 0));
  const mass = clamp(Number(abdominalMass), 0, 3);
  const allowed = new Set(HBI_COMPLICATIONS.map((c) => c.id));
  const comps = uniqueIds(complications).filter((id) => allowed.has(id));
  const total = well + pain + stools + mass + comps.length;
  return {
    type: 'hbi',
    score: total,
    components: { wellbeing: well, abdominalPain: pain, liquidStools: stools, abdominalMass: mass, complications: comps.length },
    band: hbiBand(total),
  };
}

export function hbiBand(score) {
  if (score < 5) return { id: 'remission', label: 'Clinical remission range', tone: 'calm' };
  if (score <= 7) return { id: 'mild', label: 'Mild activity range', tone: 'ok' };
  if (score <= 16) return { id: 'moderate', label: 'Moderate activity range', tone: 'watch' };
  return { id: 'severe', label: 'Severe activity range', tone: 'flare' };
}

/**
 * BASDAI. Score = (Q1+Q2+Q3+Q4 + (Q5+Q6)/2) / 5, each item 0–10.
 * Garrett S, et al. J Rheumatol. 1994;21(12):2286–2291. PMID: 7699630.
 * A score ≥4 is commonly used as a threshold for active disease in clinical contexts.
 */
export function scoreBasdai({ fatigue, spinalPain, peripheralPain, enthesitis, stiffnessSeverity, stiffnessDuration }) {
  const q = [fatigue, spinalPain, peripheralPain, enthesitis, stiffnessSeverity, stiffnessDuration]
    .map((v) => clamp(Number(v), 0, 10));
  const total = round((q[0] + q[1] + q[2] + q[3] + (q[4] + q[5]) / 2) / 5, 2);
  return {
    type: 'basdai',
    score: total,
    max: 10,
    components: {
      fatigue: q[0],
      spinalPain: q[1],
      peripheralPain: q[2],
      enthesitis: q[3],
      stiffnessSeverity: q[4],
      stiffnessDuration: q[5],
    },
    band: basdaiBand(total),
  };
}

export function basdaiBand(score) {
  if (score < 4) return { id: 'below', label: 'Below common active-disease threshold (<4)', tone: 'calm' };
  return { id: 'active', label: 'At or above common active-disease threshold (≥4)', tone: 'watch' };
}

export const SCCAI_DAY_FREQ = [
  { value: 0, label: '0–3' },
  { value: 1, label: '4–6' },
  { value: 2, label: '7–9' },
  { value: 3, label: '10 or more' },
];

export const SCCAI_NIGHT_FREQ = [
  { value: 0, label: '0' },
  { value: 1, label: '1' },
  { value: 2, label: '2 or more' },
];

export const SCCAI_URGENCY = [
  { value: 0, label: 'None' },
  { value: 1, label: 'Hurry' },
  { value: 2, label: 'Immediately' },
  { value: 3, label: 'Incontinence' },
];

export const SCCAI_BLOOD = [
  { value: 0, label: 'None' },
  { value: 1, label: 'Trace' },
  { value: 2, label: 'Occasionally frank' },
  { value: 3, label: 'Usually frank' },
];

export const SCCAI_WELLBEING = [
  { value: 0, label: 'Very well' },
  { value: 1, label: 'Slightly below par' },
  { value: 2, label: 'Poor' },
  { value: 3, label: 'Very poor' },
  { value: 4, label: 'Terrible' },
];

export const SCCAI_EXTRA = [
  { id: 'arthritis', label: 'Arthritis' },
  { id: 'uveitis', label: 'Uveitis' },
  { id: 'erythema', label: 'Erythema nodosum' },
  { id: 'pyoderma', label: 'Pyoderma gangrenosum' },
];

/**
 * Simple Clinical Colitis Activity Index (SCCAI).
 * Walmsley RS, Ayres RC, Pounder RE, Allan RN. Gut. 1998;43(1):29–32. PMID: 9734963.
 * Remission is commonly defined as SCCAI <3.
 */
export function scoreSccai({ dayFreq, nightFreq, urgency, blood, wellbeing, extracolonic = [] }) {
  const day = clamp(Number(dayFreq), 0, 3);
  const night = clamp(Number(nightFreq), 0, 2);
  const urg = clamp(Number(urgency), 0, 3);
  const bld = clamp(Number(blood), 0, 3);
  const well = clamp(Number(wellbeing), 0, 4);
  const allowed = new Set(SCCAI_EXTRA.map((c) => c.id));
  const extras = uniqueIds(extracolonic).filter((id) => allowed.has(id));
  const total = day + night + urg + bld + well + extras.length;
  return {
    type: 'sccai',
    score: total,
    components: { dayFreq: day, nightFreq: night, urgency: urg, blood: bld, wellbeing: well, extracolonic: extras.length },
    band: sccaiBand(total),
  };
}

export function sccaiBand(score) {
  if (score < 3) return { id: 'remission', label: 'Common remission range (<3)', tone: 'calm' };
  if (score <= 5) return { id: 'mild', label: 'Mild activity range', tone: 'ok' };
  if (score <= 11) return { id: 'moderate', label: 'Moderate activity range', tone: 'watch' };
  return { id: 'severe', label: 'Higher activity range', tone: 'flare' };
}

/**
 * ESSPRI-structured mean of dryness, fatigue, and pain (0–10).
 * Seror R, et al. EULAR Sjögren's Syndrome Patient Reported Index (ESSPRI). Ann Rheum Dis. 2011;70(6):968–972. PMID: 21345815.
 * A 1-point change is commonly cited as a minimum clinically important improvement.
 */
export function scoreEsspri({ dryness, fatigue, pain }) {
  const d = clamp(Number(dryness), 0, 10);
  const f = clamp(Number(fatigue), 0, 10);
  const p = clamp(Number(pain), 0, 10);
  const total = round((d + f + p) / 3, 2);
  return {
    type: 'esspri',
    score: total,
    max: 10,
    components: { dryness: d, fatigue: f, pain: p },
    band: esspriBand(total),
  };
}

export function esspriBand(score) {
  if (score < 5) return { id: 'acceptable', label: 'Below common patient-acceptable symptom threshold (<5)', tone: 'calm' };
  return { id: 'unacceptable', label: 'At or above common patient-acceptable symptom threshold (≥5)', tone: 'watch' };
}

export const PDDS_LEVELS = [
  { value: 0, label: 'Normal — mild symptoms, if any, that do not affect activity' },
  { value: 1, label: 'Mild disability — noticeable symptoms that do not limit activity or lifestyle' },
  { value: 2, label: 'Moderate disability — no limitation in walking, but significant problems that limit daily activities' },
  { value: 3, label: 'Gait disability — walks without a cane, but walks with difficulty; may benefit from occasional support' },
  { value: 4, label: 'Early cane — uses a cane or other unilateral support for walking all or part of the time' },
  { value: 5, label: 'Late cane — must use a cane or other unilateral support to walk 25 feet' },
  { value: 6, label: 'Bilateral support — requires bilateral support to walk 25 feet' },
  { value: 7, label: 'Wheelchair / scooter — confined to a wheelchair or scooter most of the time; may take a step or two' },
  { value: 8, label: 'Bedridden — unable to sit in a wheelchair for much of the day' },
];

/**
 * Patient-Determined Disease Steps (PDDS), a single-item patient-reported ordinal scale used in MS.
 * Hohol MJ, Orav EJ, Weiner HL. Disease steps in multiple sclerosis. Neurology. 1995 / later PDDS validation:
 * Learmonth YC, et al. Validation of Patient Determined Disease Steps (PDDS) scale. BMC Neurol. 2013;13:37. PMID: 23594765.
 */
export function scorePdds({ level }) {
  const v = clamp(Math.round(Number(level) || 0), 0, 8);
  return {
    type: 'pdds',
    score: v,
    max: 8,
    band: v <= 1 ? { id: 'mild', label: 'Mild range', tone: 'calm' }
      : v <= 3 ? { id: 'moderate', label: 'Moderate walking/activity impact', tone: 'watch' }
        : { id: 'higher', label: 'Higher disability range', tone: 'flare' },
  };
}

export const LUPUS_DOMAINS = [
  { id: 'fatigue', label: 'Fatigue that limits usual activities' },
  { id: 'fever', label: 'Fever without a known infection' },
  { id: 'rash', label: 'Malar or other lupus-related rash' },
  { id: 'alopecia', label: 'Unusual hair loss' },
  { id: 'ulcers', label: 'Mouth or nose sores' },
  { id: 'arthritis', label: 'Pain or swelling in several joints' },
  { id: 'pleurisy', label: 'Chest pain with a deep breath' },
  { id: 'raynaud', label: 'Fingers or toes that change color in the cold' },
  { id: 'neuro', label: 'Seizures, unusual confusion, or new marked forgetfulness' },
  { id: 'edema', label: 'New swelling in the legs or around the eyes' },
  { id: 'photosensitivity', label: 'Unusual reaction to sun or bright light' },
  { id: 'cytopeniasNoted', label: 'A clinician told you about low blood counts' },
];

/**
 * Lupus symptom-domain checklist (0–12). Domain list is informed by SLAQ content areas
 * (Karlson EW, et al. Lupus. 2003;12(4):280–286. PMID: 12729051) with original wording.
 * This is not the official SLAQ instrument and is not a substitute for SLEDAI or clinical assessment.
 */
export function scoreLupusChecklist({ domains = [], patientGlobal = 0 }) {
  const allowed = new Set(LUPUS_DOMAINS.map((d) => d.id));
  const present = uniqueIds(domains).filter((id) => allowed.has(id));
  const global = clamp(Number(patientGlobal), 0, 10);
  return {
    type: 'lupusChecklist',
    score: present.length,
    max: 12,
    components: { domains: present.length, patientGlobal: global, domainIds: present },
    band: present.length <= 2 ? { id: 'few', label: 'Few domains reported', tone: 'calm' }
      : present.length <= 5 ? { id: 'several', label: 'Several domains reported', tone: 'watch' }
        : { id: 'many', label: 'Many domains reported', tone: 'flare' },
  };
}

export function scoreCeliacBurden({ pain, bloating, diarrhea, fatigue, brainFog, glutenExposure }) {
  const vals = [pain, bloating, diarrhea, fatigue, brainFog].map((v) => clamp(Number(v), 0, 10));
  const total = round(vals.reduce((a, b) => a + b, 0) / vals.length, 2);
  return {
    type: 'celiacBurden',
    score: total,
    max: 10,
    components: {
      pain: vals[0], bloating: vals[1], diarrhea: vals[2], fatigue: vals[3], brainFog: vals[4],
      glutenExposure: Boolean(glutenExposure),
    },
    band: total < 3 ? { id: 'low', label: 'Lower symptom burden', tone: 'calm' }
      : total < 6 ? { id: 'moderate', label: 'Moderate symptom burden', tone: 'watch' }
        : { id: 'high', label: 'Higher symptom burden', tone: 'flare' },
  };
}

export function scoreThyroidBurden({ energy, temperatureTolerance, palpitations, swelling, mood, brainFog }) {
  const vals = [energy, temperatureTolerance, palpitations, swelling, mood, brainFog].map((v) => clamp(Number(v), 0, 10));
  const total = round(vals.reduce((a, b) => a + b, 0) / vals.length, 2);
  return {
    type: 'thyroidBurden',
    score: total,
    max: 10,
    components: {
      energy: vals[0],
      temperatureTolerance: vals[1],
      palpitations: vals[2],
      swelling: vals[3],
      mood: vals[4],
      brainFog: vals[5],
    },
    band: total < 3 ? { id: 'low', label: 'Lower symptom burden', tone: 'calm' }
      : total < 6 ? { id: 'moderate', label: 'Moderate symptom burden', tone: 'watch' }
        : { id: 'high', label: 'Higher symptom burden', tone: 'flare' },
  };
}

export function scoreSkinBurden({ itch, pain, bodySurface, sleepInterference }) {
  const vals = [itch, pain, bodySurface, sleepInterference].map((v) => clamp(Number(v), 0, 10));
  const total = round(vals.reduce((a, b) => a + b, 0) / vals.length, 2);
  return {
    type: 'skinBurden',
    score: total,
    max: 10,
    components: { itch: vals[0], pain: vals[1], bodySurface: vals[2], sleepInterference: vals[3] },
    band: total < 3 ? { id: 'low', label: 'Lower skin symptom burden', tone: 'calm' }
      : total < 6 ? { id: 'moderate', label: 'Moderate skin symptom burden', tone: 'watch' }
        : { id: 'high', label: 'Higher skin symptom burden', tone: 'flare' },
  };
}

export const DAILY_SYMPTOMS = [
  { id: 'pain', label: 'Pain', hint: '0 = no pain, 10 = worst imaginable' },
  { id: 'fatigue', label: 'Fatigue', hint: '0 = no fatigue, 10 = completely exhausted' },
  { id: 'brainFog', label: 'Brain fog', hint: '0 = clear thinking, 10 = unable to concentrate' },
  { id: 'gi', label: 'Gut symptoms', hint: '0 = comfortable, 10 = severe abdominal or bowel symptoms' },
  { id: 'mood', label: 'Mood strain', hint: '0 = steady mood, 10 = very low or anxious' },
  { id: 'stiffness', label: 'Stiffness', hint: '0 = none, 10 = barely able to move in the morning' },
  { id: 'stress', label: 'Stress load', hint: '0 = calm day, 10 = overwhelming stress' },
  { id: 'sleepQuality', label: 'Sleep quality', hint: '0 = terrible sleep, 10 = fully rested', invert: true },
];

export function dailyComposite(checkin) {
  if (!checkin) return null;
  const keys = ['pain', 'fatigue', 'brainFog', 'gi', 'mood', 'stiffness', 'stress'];
  const vals = keys.map((k) => Number(checkin[k])).filter((n) => Number.isFinite(n));
  if (!vals.length) return null;
  return round(vals.reduce((a, b) => a + b, 0) / vals.length, 2);
}

export function sleepBurden(sleepQuality) {
  if (!Number.isFinite(Number(sleepQuality))) return null;
  return round(10 - clamp(Number(sleepQuality), 0, 10), 1);
}

const INSTRUMENTS = {
  rapid3: scoreRapid3,
  hbi: scoreHbi,
  basdai: scoreBasdai,
  sccai: scoreSccai,
  esspri: scoreEsspri,
  pdds: scorePdds,
  lupusChecklist: scoreLupusChecklist,
  celiacBurden: scoreCeliacBurden,
  thyroidBurden: scoreThyroidBurden,
  skinBurden: scoreSkinBurden,
};

export function scoreInstrument(type, answers) {
  const fn = INSTRUMENTS[type];
  if (!fn) throw new Error(`Unknown instrument: ${type}`);
  return fn(answers);
}

function uniqueIds(list) {
  return [...new Set((list || []).map(String))];
}
