# Flarelantern — NOURISH Phase 1 Submission Package

**App name:** Flarelantern
**One-liner:** A privacy-first digital health companion that helps people living with autoimmune disease see the pattern between meals, nutrients, and flares — with published outcome measures and a clinician-ready visit summary, all on this device.

**Participant:** Mohammad Hoque (Individual)
**Challenge:** NIH NOURISH: Autoimmunity Digital Health Challenge
**Deadline:** Friday, January 8, 2027, 8:00 PM ET
**Portal:** https://www.nourishchallenge.org/
**Official rules:** https://www.nih.gov/challenges/nourish-autoimmunity-digital-health-challenge
**Live prototype:** https://mogzz2008.github.io/flarelantern/
**Source:** https://github.com/mogzz2008/flarelantern

Mohammad has confirmed U.S. citizen or permanent-resident eligibility. The public GitHub repo and GitHub Pages site may be published for review. **Do not upload `demo-official.mp4` or submit on nourishchallenge.org until `videoReview` of the official cut is complete.**

## Deliverables checklist

| Required item | Location | Status |
| --- | --- | --- |
| Interactive Phase 1 prototype | `index.html`, `styles.css`, `src/` | Built. Live at https://mogzz2008.github.io/flarelantern/ (after Pages deploy) |
| Registration form | Completed on nourishchallenge.org at submit time; a PDF copy of the completed form is also uploaded with the package | Not submitted |
| Narrative PDF (≤6 pages, 11-pt Calibri or metric-compatible Carlito, 1-inch margins, English) | `narrative/Hoque_Flarelantern.pdf` (5 pages). Suggested filename: `Hoque_Flarelantern.pdf` | Built. Source: `narrative/Hoque_Flarelantern.html` |
| Official video demonstration (3–5 minutes) | `demo-official.mp4` — 234.37 s (3:54.4), 1280×720, 30 fps (crisp CFR, no frame blending), H.264 High yuv420p + AAC LC 48 kHz stereo. Covers Welcome, Privacy, Today, Meals, Symptoms, Timeline (“honest, single-person associations”), Nutrients, Protocols, Care Kit, Settings (AI disclosure and accessibility), and a Phase 2 close with a solid opaque end card held through the last frame | Built for `videoReview`; not yet uploaded to the portal |
| Internal review cut | `demo.mp4` — 105.40 s (1:45), same encode profile | Built earlier; not the official upload |
| No HHS / NIH / OADR logos or endorsement claims | App, narrative, video end card | Observed |

## Official video

NIH official rules require a **3–5-minute** video that names the participant and application, states the problem, demonstrates the workflow (diet, general symptoms, disease-specific measures, immune-related or outcome measures as applicable), describes intended users, and explains impact, feasibility, and innovation. Narration is encouraged.

`demo-official.mp4` is the official-length cut (3:54.4, inside both the 3–5-minute NIH window and a 3:30–4:00 review target). Decode check: `ffmpeg -v error -i demo-official.mp4 -f null -` exits 0. Loudness is about −16.1 LUFS integrated, true peak −1.1 dBFS. The former “n-of-1” line is now spoken as “honest, single-person associations.” The Protocols view is shown in full (intention, Mediterranean / AIP flags, phase tracking, and reintroduction challenges). The opaque end card is frozen and held through the last frame, with no fade-to-black.

## Portal submission fields and files (do not submit yet)

Submit at https://www.nourishchallenge.org/ after registering and logging in. Official rules: open the **Submission** tab, then:

1. **Title** — suggested: `Flarelantern`
2. **Brief Description** — suggested: the one-liner above
3. Check **Acknowledgement of Rules, Terms & Conditions**
4. Upload the package when prompted:
   - PDF copy of the completed registration form
   - PDF narrative: `narrative/Hoque_Flarelantern.pdf`
   - Video: `demo-official.mp4` (only after official `videoReview`)
5. Confirm the package is complete, then **Submit**

Registration (https://www.nourishchallenge.org/challenge-registration/), as an **INDIVIDUAL**:

- Section 1: Registrant name; confirm no federal funds were used; register as Individual
- Section 2: First / Middle / Last name; phone; email; account password; address (line 1, city, state, postal code, country); optional affiliation
- Certifications: has read the official rules; is eligible to win a cash prize; this is the only NOURISH submission with his participation

## Judging rubric (each criterion weighted equally)

1. **Understanding of the problem, scientific rationale, and scope** — diet and nutrition tracked beside general and disease-specific symptoms; published measures with citations; optional user-entered labs.
2. **Engagement** — Phase 1 design is literature-informed; formal patient co-design and beta testing are planned for Phase 2 and are not invented here.
3. **Potential impact** — monitoring, self-management, research export, clinic visit summary; heuristic and automated testing documented; beta testing is Phase 2.
4. **Feasibility** — working static prototype; PWA / iOS+Android wrapper, FHIR export, and advisory group in Phase 2; on-device privacy; accessibility settings; no backend to operate.
5. **Innovation** — condition-adaptive published indices + nutrient radar + honest n-of-1 correlations + privacy-first architecture in one warm, low-burden tool.

Proposals must also address privacy and data security, accessibility, interoperability, and long-term sustainability (these sit primarily under Feasibility).

## Eligibility

- U.S. citizen or permanent resident: **confirmed by Mohammad**
- This must remain the only NOURISH submission he participates in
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

Screenshots from the headless audit are in `docs/screenshots/`. Official rules notes are in `docs/rules/official-phase1-notes.md`. Rebuild the official video with `npm run video:official`.
