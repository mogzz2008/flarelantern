# Flarelantern — NOURISH Phase 1 Submission Package

**App name:** Flarelantern
**One-liner:** A privacy-first digital health companion that helps people living with autoimmune disease see the pattern between meals, nutrients, and flares — with published outcome measures and a clinician-ready visit summary, all on this device.

**Participant:** Mohammad Hoque (Individual)
**Challenge:** NIH NOURISH: Autoimmunity Digital Health Challenge
**Deadline:** Friday, January 8, 2027, 8:00 PM ET
**Portal:** https://www.nourishchallenge.org/
**Official rules:** https://www.nih.gov/challenges/nourish-autoimmunity-digital-health-challenge
**Suggested GitHub Pages slug:** `flarelantern` → `https://mogzz2008.github.io/flarelantern/`

This package is ready for local review. **Do not push, upload, or submit** until video review is complete and Mohammad has confirmed U.S. citizen or permanent-resident eligibility and publish approval.

## Deliverables checklist

| Required item | Location | Status |
| --- | --- | --- |
| Interactive Phase 1 prototype | `index.html`, `styles.css`, `src/` | Built (static, GitHub Pages–ready) |
| Registration form | Completed on nourishchallenge.org at submit time | Not submitted |
| Narrative PDF (≤6 pages, 11-pt Calibri or metric-compatible Carlito, 1-inch margins, English) | `narrative/Hoque_Flarelantern.pdf` (5 pages) | Built. Source: `narrative/Hoque_Flarelantern.html` |
| Video demonstration | `demo.mp4` | Review cut built: 105.4 s (1:45), 1280×720, 60 fps H.264 yuv420p + AAC 48 kHz stereo. Official portal upload must be 3–5 minutes. |
| No HHS / NIH / OADR logos or endorsement claims | App, narrative, video end card | Observed |

## Official video-length note

NIH official rules require a **3–5-minute** video that names the participant and application, states the problem, demonstrates the workflow (diet, general symptoms, disease-specific measures, immune-related or outcome measures as applicable), describes intended users, and explains impact, feasibility, and innovation. Narration is encouraged. The current `demo.mp4` is a 105.4-second (1:45) high-craft walkthrough for internal `videoReview`. A separate 3–5-minute cut must be produced before the official portal upload.

## Judging rubric (each criterion weighted equally)

1. **Understanding of the problem, scientific rationale, and scope** — diet and nutrition tracked beside general and disease-specific symptoms; published measures with citations; optional user-entered labs.
2. **Engagement** — Phase 1 design is literature-informed; formal patient co-design and beta testing are planned for Phase 2 and are not invented here.
3. **Potential impact** — monitoring, self-management, research export, clinic visit summary; heuristic and automated testing documented; beta testing is Phase 2.
4. **Feasibility** — working static prototype; PWA / iOS+Android wrapper, FHIR export, and advisory group in Phase 2; on-device privacy; accessibility settings; no backend to operate.
5. **Innovation** — condition-adaptive published indices + nutrient radar + honest n-of-1 correlations + privacy-first architecture in one warm, low-burden tool.

Proposals must also address privacy and data security, accessibility, interoperability, and long-term sustainability (these sit primarily under Feasibility).

## Eligibility to confirm with Mohammad before submit

- U.S. citizen or permanent resident (required to win a monetary prize as an individual)
- This is the only NOURISH submission he participates in
- No federal grant, cooperative-agreement, or contract funds were used
- AI assistance in software implementation is disclosed in the narrative and in Settings
- If under 18 (not expected): parental consent would be required

## AI disclosure

AI coding assistance was used to implement the software under the direction of Mohammad Hoque, who scoped the scientific measures, product decisions, privacy stance, and testing. This disclosure is also present in the narrative and in the in-app Settings page.

## How to run and review

```bash
npm install
npm test
npm run lint
npm run serve
npm run qa:browser
```

Screenshots from the headless audit are in `docs/screenshots/`. Official rules notes are in `docs/rules/official-phase1-notes.md`.
