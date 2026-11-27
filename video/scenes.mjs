export const VOICE = 'en-US-JennyNeural';
export const RATE = '+5%';

export const scenes = [
  {
    id: 'hook',
    segs: [
      {
        text: 'Flarelantern, by Mohammad Hoque, for the N.I.H. NOURISH Autoimmunity Digital Health Challenge.',
        act: async (h) => {
          await h.eval(() => {
            window.__flarelantern.clearAll();
            history.replaceState(null, '', '#/today');
          });
        },
      },
      {
        text: 'Autoimmune disease touches more than eight percent of people in the United States. This companion keeps diet, symptoms, and flares in one private view.',
        act: async (h) => {
          if (await h.exists('[data-qa="welcome-next"]')) {
            await h.click('[data-qa="welcome-next"]');
          }
        },
      },
    ],
  },
  {
    id: 'today',
    segs: [
      {
        text: 'All health data stays on this device. Nothing is uploaded.',
        act: async (h) => {
          await h.eval(() => window.__flarelantern.loadDemo());
          await h.sleep(400);
        },
      },
      {
        text: 'This is an illustrative synthetic profile — not a real person.',
        act: async (h) => {
          await h.hover('[data-qa="lantern"]');
        },
      },
      {
        text: 'The lantern warms with symptom burden, and pulses on flare days.',
        act: async (h) => {
          await h.hover('[data-qa="today-composite"]');
        },
      },
    ],
  },
  {
    id: 'meals',
    segs: [
      {
        text: 'Meals are logged from an on-device U.S.D.A.-style catalog.',
        act: async (h) => {
          await h.eval(() => { location.hash = '#/meals'; });
          await h.sleep(250);
          await h.hover('[data-qa="food-search"]');
        },
      },
      {
        text: 'We add salmon. Flarelantern estimates nutrients and a Mediterranean-pattern score, and never prescribes a diet.',
        act: async (h) => {
          await h.click('[data-qa="food-search"]');
          await h.typeFood('salmon');
        },
      },
    ],
  },
  {
    id: 'symptoms',
    segs: [
      {
        text: 'A short check-in captures pain, fatigue, brain fog, gut, mood, stiffness, stress, and sleep.',
        act: async (h) => {
          await h.eval(() => { location.hash = '#/symptoms'; });
          await h.sleep(250);
        },
      },
      {
        text: 'Condition-specific scores use published formulas, including a RAPID-3 structured composite for rheumatoid arthritis.',
        act: async (h) => {
          if (await h.exists('[data-qa="rapid3-form"]')) {
            await h.scrollTo('[data-qa="rapid3-form"]', -130, 900);
          }
        },
      },
    ],
  },
  {
    id: 'timeline',
    segs: [
      {
        text: 'The flare-trigger timeline lines symptoms up against Mediterranean-pattern scores and flare days.',
        act: async (h) => {
          await h.eval(() => { location.hash = '#/timeline'; });
          await h.sleep(400);
        },
      },
      {
        text: 'Pattern whispers are honest, single-person associations, not causal claims, and need at least fourteen paired days.',
        act: async (h) => {
          await h.scrubTimeline();
        },
      },
    ],
  },
  {
    id: 'nutrients',
    segs: [
      {
        text: 'A nutrient-gap radar compares two-week averages with adult Dietary Reference Intakes, so a clinician or dietitian can discuss the gaps.',
        act: async (h) => {
          await h.eval(() => { location.hash = '#/nutrients'; });
          await h.sleep(500);
          if (await h.exists('#radar-canvas')) await h.hover('#radar-canvas');
        },
      },
    ],
  },
  {
    id: 'care',
    segs: [
      {
        text: 'The care kit exports a clinician visit summary as P.D.F. or H.T.M.L., plus a de-identified research package and C.S.V.',
        act: async (h) => {
          await h.eval(() => { location.hash = '#/care'; });
          await h.sleep(300);
          await h.hover('[data-qa="export-pdf"]');
        },
      },
      {
        text: 'Intended users are people living with autoimmune disease, caregivers, clinicians, and researchers.',
        act: async (h) => {
          await h.hover('[data-qa="export-research"]');
        },
      },
    ],
  },
  {
    id: 'end',
    extra: 0.7,
    segs: [
      {
        text: 'Flarelantern is private, adaptable, and ready for Phase 2 co-design. Mohammad Hoque. Flarelantern.',
        act: async (h) => {
          await h.endCard();
        },
      },
    ],
  },
];
