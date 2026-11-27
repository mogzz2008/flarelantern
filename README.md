# Flarelantern

**See the pattern between your plate and your flares.**

Flarelantern is a privacy-first digital health companion for people living with — or at risk for — autoimmune disease. It helps you watch meals, nutrients, daily symptoms, and published disease-activity measures on one device, then take a clean summary to clinic or into a study.

This repository is a Phase 1 prototype for the [NIH NOURISH: Autoimmunity Digital Health Challenge](https://www.nourishchallenge.org/) ($650,000 total prize purse; Phase 1 up to ten awards of $20,000). It does **not** use the HHS, NIH, or OADR logo or official seal and does **not** claim federal government endorsement.

## What it does

- Logs meals from an on-device USDA-style food catalog and estimates nutrients
- Tracks a daily Mediterranean-pattern score and optional AIP protocol phases (educational, not a prescription)
- Records general 0–10 symptoms plus condition-specific published measures (RAPID3-structured, HBI, SCCAI, BASDAI, ESSPRI-structured, PDDS, and others)
- Draws a flare-trigger timeline and a nutrient-gap radar
- Offers honest n-of-1 “pattern whispers” (minimum 14 paired days, not causal claims)
- Exports a clinician visit summary (PDF/HTML) and a de-identified research JSON/CSV
- Keeps all health data on this device (localStorage + IndexedDB). Nothing is uploaded unless you export a file and share it yourself.

An illustrative **synthetic** demonstration profile is included and is clearly labeled as not a real person and not real clinical data.

## Privacy, safety, and medical limits

Flarelantern does not diagnose, treat, cure, or prevent any disease. Nutrient values are approximate. Discuss diet changes with a clinician or registered dietitian. You can delete all on-device data at any time from Settings.

## Run locally

```bash
npm install
npm test          # unit tests
npm run lint      # ESLint, zero warnings
npm run serve     # http://127.0.0.1:4173/
npm run qa:browser
```

Then open the printed URL. There is no account and no backend.

## Phase 1 submission package

- Interactive prototype: this static site (GitHub Pages-ready at a path such as `https://mogzz2008.github.io/flarelantern/`)
- Narrative (≤6 pages, 11-point Calibri-metric type, 1-inch margins): [`narrative/Hoque_Flarelantern.pdf`](narrative/Hoque_Flarelantern.pdf)
- Official video demonstration (3–5 minutes): [`demo-official.mp4`](demo-official.mp4) (3:54.9). Internal review cut: `demo.mp4`. See `SUBMISSION.md`.
- Registration form: completed on [nourishchallenge.org](https://www.nourishchallenge.org/) at submission time

Live prototype: **https://mogzz2008.github.io/flarelantern/**.


## License

MIT. Food-nutrient values are approximate compilations from typical USDA FoodData Central / SR-style profiles for prototype use, not a formal dietary assessment.
