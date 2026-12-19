# North Star review — guideline alignment (2026-12-19)

Direction: Welcome Desk Handoff (`DESIGN.md`, `.impeccable/quality-bar.md`, source run `031c135a`).
Policy: Northstar Impeccable adapter 4.6.0, surface mode **Operate**. Command Deck pin before this work: `c5c0cf4` (`recovery/local-source-2026-12-13`).

## Passes (Northstar execution contract)

1. **Inspection** — desktop 1440px and mobile 390px together, administrator and usher roles, every care route except `/crm` (its own `CRM_DESIGN.md`).
2. **Repair batch** — joined Attendance register; Administrator Center metric register, ruled role counts, neutral table header, ruled data strip; priority as wording plus dot; compact directory pager; filled fact rows; literal history labels; flat Birthdays; legible Import. Detector batch: type sizes snapped to the `DESIGN.md` ramp and the sidebar role-card side stripe removed.
3. **Confirmation** — one pass: 18 role/route/viewport screenshots, horizontal overflow 0, page errors 0. Shots in this folder.

## Impeccable static detector

Command: `impeccable detect --json --no-inline-ignores src/` (npm `impeccable@4.6.0`, telemetry off).

| | Primary | Advisory |
|---|---|---|
| Before (`c5c0cf4`) | 8 | 334 |
| After | 3 | 334 |

Sanctioned exceptions in `.impeccable/config.json`, each with its `DESIGN.md` reason: Plus Jakarta Sans (Workhorse Rule), and the 8px evergreen directory boundary at 900px and below.

Remaining primary findings are outside this surface: `src/crm.css` lines 5 and 16, and `src/sanctuary.css` line 6, which belong to the local `/crm` mode governed by `CRM_DESIGN.md`.

## Not verified here

- Static detection is not visual approval.
- Authenticated staging journeys (`visitor-followup`, `care-roles` in Command Deck website workflows) need isolated staging identities and data.
- Assistive-technology behaviour was not tested.

## Data

Synthetic fictional records only, intercepted in the browser. No production visitor data was read. No write was accepted, and no migration was applied.

## Checks

`tsc -b`, `npm run build`, `npm run build:cloudflare`, `npm run test:cloudflare` (36/36) pass.
