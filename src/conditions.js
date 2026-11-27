/** Condition-adaptive instrument and biomarker maps. */

export const CONDITIONS = [
  {
    id: 'ra',
    name: 'Rheumatoid arthritis',
    short: 'RA',
    instruments: ['rapid3'],
    biomarkers: ['crp', 'esr', 'vitd'],
    note: 'RAPID3-structured patient index (function, pain, and patient global) following Pincus et al., 2008.',
  },
  {
    id: 'psa',
    name: 'Psoriatic arthritis',
    short: 'PsA',
    instruments: ['rapid3', 'skinBurden'],
    biomarkers: ['crp', 'esr', 'vitd'],
    note: 'Uses the same RAPID3-structured composite plus a skin-symptom burden score.',
  },
  {
    id: 'crohn',
    name: "Crohn's disease",
    short: 'CD',
    instruments: ['hbi'],
    biomarkers: ['crp', 'calprotectin', 'vitd'],
    note: 'Harvey-Bradshaw Index (Harvey & Bradshaw, 1980), plus optional fecal calprotectin if you have a lab result.',
  },
  {
    id: 'uc',
    name: 'Ulcerative colitis',
    short: 'UC',
    instruments: ['sccai'],
    biomarkers: ['crp', 'calprotectin', 'vitd'],
    note: 'Simple Clinical Colitis Activity Index (Walmsley et al., 1998).',
  },
  {
    id: 'axspa',
    name: 'Axial spondyloarthritis / ankylosing spondylitis',
    short: 'axSpA',
    instruments: ['basdai'],
    biomarkers: ['crp', 'esr'],
    note: 'BASDAI (Garrett et al., 1994). A score of 4 or higher is a commonly used activity threshold.',
  },
  {
    id: 'sle',
    name: 'Systemic lupus erythematosus',
    short: 'SLE',
    instruments: ['lupusChecklist'],
    biomarkers: ['crp', 'esr', 'vitd'],
    note: 'A domain checklist informed by SLAQ content areas (Karlson et al., 2003)—not the official SLAQ or SLEDAI.',
  },
  {
    id: 'sjogren',
    name: "Sjögren's disease",
    short: 'SjD',
    instruments: ['esspri'],
    biomarkers: ['vitd'],
    note: 'ESSPRI-structured mean of dryness, fatigue, and pain (Seror et al., 2011).',
  },
  {
    id: 'ms',
    name: 'Multiple sclerosis',
    short: 'MS',
    instruments: ['pdds'],
    biomarkers: ['vitd'],
    note: 'Patient-Determined Disease Steps (Learmonth et al., 2013 validation of the PDDS).',
  },
  {
    id: 'celiac',
    name: 'Celiac disease',
    short: 'CeD',
    instruments: ['celiacBurden'],
    biomarkers: [],
    note: 'Symptom-burden score plus a gluten-exposure flag. Not a substitute for serology or dietitian-guided gluten-free care.',
  },
  {
    id: 'hashimoto',
    name: "Hashimoto's thyroiditis",
    short: 'HT',
    instruments: ['thyroidBurden'],
    biomarkers: ['tsh', 'vitd'],
    note: 'Symptom-burden tracking only. Thyroid care depends on laboratories and a clinician, not this score.',
  },
  {
    id: 'graves',
    name: "Graves' disease",
    short: 'GD',
    instruments: ['thyroidBurden'],
    biomarkers: ['tsh'],
    note: 'Symptom-burden tracking only. Thyroid care depends on laboratories and a clinician, not this score.',
  },
  {
    id: 'psoriasis',
    name: 'Psoriasis',
    short: 'PsO',
    instruments: ['skinBurden'],
    biomarkers: ['vitd'],
    note: 'Itch, pain, body-surface, and sleep-interference burden. Not a PASI or PGA substitute.',
  },
  {
    id: 'atrisk',
    name: 'At risk, family history, or another autoimmune condition',
    short: 'Other',
    instruments: [],
    biomarkers: ['vitd'],
    note: 'Daily symptoms, nutrition, and optional vitamin D remain available even without a named diagnosis.',
  },
];

export const INSTRUMENT_META = {
  rapid3: {
    name: 'RAPID3-structured composite',
    short: 'RAPID3-S',
    cadence: 'Weekly, or when you want a clinic-ready snapshot',
  },
  hbi: { name: 'Harvey-Bradshaw Index', short: 'HBI', cadence: 'As symptoms change, or weekly' },
  sccai: { name: 'Simple Clinical Colitis Activity Index', short: 'SCCAI', cadence: 'As symptoms change, or weekly' },
  basdai: { name: 'Bath Ankylosing Spondylitis Disease Activity Index', short: 'BASDAI', cadence: 'Weekly' },
  esspri: { name: 'ESSPRI-structured index', short: 'ESSPRI-S', cadence: 'Every 1–2 weeks' },
  pdds: { name: 'Patient-Determined Disease Steps', short: 'PDDS', cadence: 'Monthly, or when walking ability changes' },
  lupusChecklist: { name: 'Lupus domain checklist', short: 'Lupus domains', cadence: 'Weekly, or during a suspected flare' },
  celiacBurden: { name: 'Celiac symptom burden', short: 'Celiac burden', cadence: 'Daily to weekly, plus gluten-exposure flag' },
  thyroidBurden: { name: 'Thyroid symptom burden', short: 'Thyroid burden', cadence: 'Weekly' },
  skinBurden: { name: 'Skin symptom burden', short: 'Skin burden', cadence: 'Weekly' },
  medas: { name: 'Mediterranean Diet Adherence Screener (MEDAS)', short: 'MEDAS', cadence: 'Every 2–4 weeks' },
};

export const BIOMARKER_META = {
  crp: { name: 'C-reactive protein (CRP)', unit: 'mg/L', hint: 'Enter the number from your lab report. Typical clinical assays report mg/L.' },
  esr: { name: 'Erythrocyte sedimentation rate (ESR)', unit: 'mm/h', hint: 'Enter the number from your lab report.' },
  calprotectin: { name: 'Fecal calprotectin', unit: 'µg/g', hint: 'A stool marker used in IBD care. Enter the number from your lab report.' },
  vitd: { name: '25-hydroxy vitamin D', unit: 'ng/mL', hint: 'Enter the 25(OH)D result from your lab report (often ng/mL in the U.S.).' },
  tsh: { name: 'Thyroid-stimulating hormone (TSH)', unit: 'mIU/L', hint: 'Enter the number from your lab report. Reference ranges vary by lab and trimester.' },
};

export const conditionById = (id) => CONDITIONS.find((c) => c.id === id) || null;

export function instrumentsFor(conditionIds) {
  const ids = new Set();
  for (const id of conditionIds || []) {
    const c = conditionById(id);
    (c?.instruments || []).forEach((i) => ids.add(i));
  }
  return [...ids];
}

export function biomarkersFor(conditionIds) {
  const ids = new Set();
  for (const id of conditionIds || []) {
    const c = conditionById(id);
    (c?.biomarkers || []).forEach((i) => ids.add(i));
  }
  if (!ids.size) ids.add('vitd');
  return [...ids];
}
