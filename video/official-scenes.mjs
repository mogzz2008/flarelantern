export const VOICE = 'en-US-JennyNeural';
export const RATE = '-3%';

// Official 3:30–4:00 walkthrough for the NOURISH Phase 1 portal.
// Pronunciation note: say "single-person" rather than "n-of-1" so TTS cannot say "and of one".

export const scenes = [
  {
    id: 'hook',
    segs: [
      {
        text: 'Flarelantern, a Phase 1 prototype by Mohammad Hoque, for the N.I.H. NOURISH Autoimmunity Digital Health Challenge.',
        act: async (h) => {
          await h.eval(() => {
            window.__flarelantern.clearAll();
            history.replaceState(null, '', '#/today');
          });
        },
      },
      {
        text: 'Autoimmune diseases affect more than eight percent of people in the United States. Patients still lack a practical, private way to watch diet, symptoms, and flares together.',
        act: async (h) => { await h.sleep(200); },
      },
    ],
  },
  {
    id: 'privacy',
    segs: [
      {
        text: 'It is designed so a tired evening still has a short path: a plate, a zero-to-ten check-in, and, when there is energy, a published disease activity measure.',
        act: async (h) => {
          if (await h.exists('[data-qa="welcome-next"]')) {
            await h.click('[data-qa="welcome-next"]');
          }
        },
      },
      {
        text: 'All health data stays on this device, in local storage, with an Indexed D.B. mirror. Nothing is uploaded unless you export a file yourself.',
        act: async (h) => {
          if (await h.exists('[data-qa="accept-privacy"]')) {
            await h.hover('[data-qa="accept-privacy"]');
          }
        },
      },
    ],
  },
  {
    id: 'today',
    segs: [
      {
        text: 'Here is an illustrative synthetic profile — not a real person, and not real clinical data — so you can see a month of meals and scores at once.',
        act: async (h) => {
          await h.eval(() => window.__flarelantern.loadDemo());
          await h.sleep(500);
        },
      },
      {
        text: 'The lantern warms with symptom burden, and pulses on self-reported flare days. Pattern signals are exploratory, not a diagnosis.',
        act: async (h) => {
          await h.hover('[data-qa="lantern"]');
          await h.sleep(400);
          await h.hover('[data-qa="today-composite"]');
        },
      },
    ],
  },
  {
    id: 'meals',
    segs: [
      {
        text: 'Users log meals from an on-device U.S.D.A.-style catalog. Portions are approximate, and a few foods are enough for a pattern.',
        act: async (h) => {
          await h.eval(() => { location.hash = '#/meals'; });
          await h.sleep(300);
          await h.hover('[data-qa="food-search"]');
        },
      },
      {
        text: 'We add salmon to the plate. Flarelantern estimates nutrients and a Mediterranean-pattern score, and never prescribes a diet.',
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
        text: 'A short check-in captures general symptoms: pain, fatigue, brain fog, gut, mood, stiffness, stress, and sleep.',
        act: async (h) => {
          await h.eval(() => { location.hash = '#/symptoms'; });
          await h.sleep(350);
        },
      },
      {
        text: 'Condition-specific measures use published formulas, including a RAPID-3 structured composite for rheumatoid arthritis, with original item wording.',
        act: async (h) => {
          if (await h.exists('[data-qa="rapid3-form"]')) {
            await h.scrollTo('[data-qa="rapid3-form"]', -130, 1000);
          }
        },
      },
    ],
  },
  {
    id: 'timeline',
    segs: [
      {
        text: 'The flare-trigger timeline lines symptom composites up against Mediterranean-pattern scores, flare days, and ultra-processed meals.',
        act: async (h) => {
          await h.eval(() => { location.hash = '#/timeline'; });
          await h.sleep(500);
        },
      },
      {
        text: 'Pattern whispers are honest, single-person associations, with a minimum of fourteen paired days. They are not causal claims, and they are not medical advice.',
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
        text: 'A nutrient-gap radar compares two-week averages with adult Dietary Reference Intakes, highlighting fiber, E.P.A. and D.H.A., and vitamin D, so a clinician or dietitian can discuss the gaps.',
        act: async (h) => {
          await h.eval(() => { location.hash = '#/nutrients'; });
          await h.sleep(600);
          if (await h.exists('#radar-canvas')) await h.hover('#radar-canvas');
        },
      },
    ],
  },
  {
    id: 'protocols',
    segs: [
      {
        text: 'Protocols is where intention meets honest tracking. Flarelantern will not tell you to start an elimination diet. If you and your clinician already chose a pattern, you can track it.',
        act: async (h) => {
          await h.eval(() => { location.hash = '#/protocols'; });
          await h.sleep(400);
          if (await h.exists('[data-qa="protocols-heading"]')) {
            await h.hover('[data-qa="protocols-heading"]');
          }
        },
      },
      {
        text: 'Today’s plate is scored against a Mediterranean pattern, and foods can be flagged against a published autoimmune protocol — as educational labels only, not a prescription.',
        act: async (h) => {
          if (await h.exists('[data-qa="aip-card"]')) await h.hover('[data-qa="aip-card"]');
        },
      },
      {
        text: 'You can record a phase — baseline, elimination, reintroduction, or maintenance — and log a reintroduction challenge, such as egg or tomato, with what happened the next day.',
        act: async (h) => {
          if (await h.exists('[data-qa="protocol-form"]')) {
            await h.hover('[data-qa="protocol-form"]');
            await h.sleep(300);
          }
          if (await h.exists('[data-qa="challenge-form"]')) {
            await h.scrollTo('[data-qa="challenge-form"]', -120, 900);
            await h.sleep(200);
          }
          if (await h.exists('[data-qa="protocol-list"]')) {
            await h.hover('[data-qa="protocol-list"]');
          }
        },
      },
    ],
  },
  {
    id: 'care',
    segs: [
      {
        text: 'The care kit exports a clinician visit summary as P.D.F. or H.T.M.L., with structured scores, nutrient gaps, and daily logs.',
        act: async (h) => {
          await h.eval(() => { location.hash = '#/care'; });
          await h.sleep(350);
          await h.hover('[data-qa="export-pdf"]');
        },
      },
      {
        text: 'A de-identified research package and C.S.V. are ready if a person consents to share. Intended users are people living with autoimmune disease, caregivers, clinicians, and researchers.',
        act: async (h) => {
          await h.hover('[data-qa="export-research"]');
        },
      },
    ],
  },
  {
    id: 'settings',
    segs: [
      {
        text: 'Settings keeps comfort close: text size, higher contrast, reduced motion, and a mute toggle for optional sound cues.',
        act: async (h) => {
          await h.eval(() => { location.hash = '#/settings'; });
          await h.sleep(350);
          if (await h.exists('[data-qa="access-card"]')) await h.hover('[data-qa="access-card"]');
        },
      },
      {
        text: 'It discloses A.I. assistance in implementation, under the direction of Mohammad Hoque. It does not use N.I.H. or H.H.S. logos, and it does not claim federal endorsement.',
        act: async (h) => {
          if (await h.exists('[data-qa="ai-disclosure"]')) {
            await h.scrollTo('[data-qa="ai-disclosure"]', -120, 800);
            await h.hover('[data-qa="ai-disclosure"]');
          }
        },
      },
    ],
  },
  {
    id: 'end',
    extra: 1.8,
    segs: [
      {
        text: 'Phase 2 will bring co-design with people living with autoimmune disease, a formal beta, and optional F.H.I.R. export. Flarelantern is private, adaptable, and ready for that next step. Mohammad Hoque. Flarelantern.',
        act: async (h) => {
          await h.endCard();
        },
      },
    ],
  },
];
