# Sabbath Bulletin redesign — review record (2026-12-19)

Code-led North Star / Impeccable 4.6.0 redesign of the care workspace (Operate). Supersedes Welcome Desk Handoff. Features, routes, roles, data and copy unchanged; the only markup change is the order-of-service rendering of visit history and care notes in `PeoplePage.tsx`.

Evidence is synthetic only: the local harness serves fictional people and blocks every write and every external host. No visitor record, migration or production data was touched.

## Process
1. Direction contract: `.impeccable/direction-contract.md`, `seed: none (unavailable)`. The concept-seed roll was not run in this session: the session's permission layer refused the downloaded script. The form comes from the direction the user chose ("Sabbath bulletin"). This is a disclosed deviation from the roll step, not a roll that printed "unavailable".
2. Inspection: desktop 1440 and mobile 390 together, administrator and usher, every care route except `/crm`; one fix batch, one confirmation round.
3. Detector (`detect --json --no-inline-ignores src/`): 0 primary findings on the care workspace. 3 remaining primary findings are in `src/crm.css` (lines 5, 16) and `src/sanctuary.css` (line 6), the local `/crm` mode governed by `CRM_DESIGN.md`, unchanged. Advisories measure older layers against the new DESIGN.md and are legacy drift beneath `sabbath-bulletin.css`.
4. Finish review: run inline from `reference/degraded/finish-reviewer.md` because this harness does not spawn subagents. It is a self-review, not independent eyes. Disposition: **ship**. Open notes: the seed deviation above; the mobile directory remains a fixed-height scroll list as before.
5. Documenter (inline, `reference/degraded/documenter.md`): `DESIGN.md` and `.impeccable/design.json` rewritten from the build.

## Checks
`npx tsc -b`, `npm run build`, `npm run build:cloudflare`, `npm run test:cloudflare` (36/36 pass).

## Captures
`../desktop.png` and `../mobile.png` (usher, Visitor care), plus the per-route captures in this folder.
