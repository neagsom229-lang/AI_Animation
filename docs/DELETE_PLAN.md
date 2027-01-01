# Round 19 step 2 — delete plan (NOT APPLIED)

`film clean --plan` was run with **1.61 GB free RAM**, no render process running.
Nothing was deleted. Apply requires the operator to type the word `DELETE` after
seeing this list. Log will be `out/review/clean-log.md`.

## `film clean --plan` exact totals

| Tier | Paths | Bytes | MB | Action |
|---|---:|---:|---:|---|
| A | 11 | 1,405,684,368 | 1,405.68 | delete (regenerable caches) |
| B | 2 | 868,268,009 | 868.27 | **BLOCKED — not actionable** |
| C | 0 | 0 | 0 | none left (old project heavy parts already deleted) |
| **Actionable** | **11** | **1,405,684,368** | **1,405.68** | — |

Tier A: `build/`, 8 drafts beyond the newest 3 (pinned `2026-11-18T02-04-01-751Z`
always kept), `public/voice/`, `public/voice-khmer-empire.json`.
Tier B: `assets-src/backup` (845.90 MB), `assets-src/inbox/_originals` (22.37 MB).

## Classification — directories / top-level files

| Path | MB | Verdict | Reason / proof |
|---|---:|---|---|
| `assets-src/inbox` | 1,109 (parent) | **KEEP** | user's `scene-*.png` — hard rule, never modify |
| `assets-src/illustrations` | in parent | **KEEP** | tool-managed + manifest holds user-typed review flags — hard rule |
| `assets-src/backup` | 845.90 | **BLOCKED** | Tier B: duplicates still 3 groups; sha match 18/18 but gate closed; keep one only after 0 groups |
| `assets-src/inbox/_originals` | 22.37 | **BLOCKED** | Tier B, same gate |
| `assets-src/kenney`, `music`, `clips`, `vrm`, `polyhaven`, `quaternius` | in parent | **KEEP** | protected source assets |
| `public/models`, `textures`, `fonts`, `fixtures` | in parent | **KEEP** | protected; git-tracked |
| `public/illustrated` | in parent | **KEEP** | contains git-tracked fixtures `tiny.png`, `tiny-depth.png` |
| `public/voice`, `public/voice-*.json` | 0.88 | **DELETE (A)** | generated; `film voice` regenerates; user never hand-edits |
| `out/review`, `out/publish` | in parent | **KEEP** | protected review/deliverable outputs |
| `out/drafts/*` | 1,041.6 | **DELETE beyond newest 3 (A)** | pinned draft always kept; exact list in plan |
| `out/.scene-cache`, `out/.illustrated-scene-cache`, storyboards, `out/e9`, `out/voice-test` | already cleaned | **KEEP state** | already deleted/archived in Round 14b; do not re-add |
| `build/` | 30.25 | **DELETE (A)** | regenerable cache, gitignored, no source-of-truth |
| `_archive/` | 9.09 | **KEEP** | user's moved files + MOVED.md; never delete archive |
| `.venv` | 918.31 | **DELETE candidate** | legacy, deprecated; scripts never use it (`film-env.mjs:70-72`, warning only). Requires `DELETE`. |
| `.venv-depth` | 862.25 | **KEEP** | the one env; torch/transformers/PIL/numpy/edge-tts |
| `node_modules` | 1,881.73 | **KEEP** | npm dependencies; `npm ci` regenerable but needed now |
| `angkor-built`, `demo-angkor`, `demo-film` | 0 | **ARCHIVE remnant** | empty dirs after heavy parts deleted; no references (grep 0) |
| `examples`, `references`, `spikes` | 9.75 | **KEEP** | git-tracked, referenced by docs/tests |
| `src`, `scripts`, `tests`, `remotion`, `docs`, `.github`, `.githooks`, `.agents`, `.vscode` | <1 | **KEEP** | protected / referenced by code |
| `film.config.json`, `CREDITS.md`, `THIRD_PARTY_LICENSES.md`, `START_HERE.md`, `STATUS.md`, root media tests | <1 | **KEEP** | config/legal/entry points; `STATUS.md` generated but harmless |

## Scripts

All **68** `.mjs` files were checked for external basename references. Only two have zero:

| Script | Verdict | Proof |
|---|---|---|
| `scripts/parallax-sheet.mjs` | **DELETE candidate** | 0 external references; superseded by `film preview` / contact sheet |
| `scripts/review-sheet.mjs` | **DELETE candidate** | 0 external references; superseded by `film review sheet` |
| all other 66 scripts | **KEEP** | ≥1 reference from film.mjs, tests, docs, CREDITS.md or another script |

Dead code paths checked: `render.mjs`, `storyboard.mjs`, `still.mjs`, `dry-run.mjs`,
`film-render-select.mjs` are still referenced by docs/tests or by `film-draft.mjs:12`
(`film-render-select` is the documented baseline). `StoryFilm` is still needed by
world3d scenes 1/7/13/18 and `verify:determinism` — **do not delete**.

## Docs

| Doc | Verdict | Reason |
|---|---|---|
| `CHARACTER_PIPELINE.md`, `ILLUSTRATION_PROMPTS.md`, `IMAGE_REVIEW_CHECKLIST.md` | **KEEP** | referenced by source/manifest |
| `RUNBOOK.md`, `START_HERE.md`, `REQUIREMENTS.md` | **KEEP** | active entry docs |
| `ROUND15_BLOCKERS.md`, `ROUND15_REPORT.md` | **KEEP** | current blockers/report |
| `QA_REPORT.md`, `VISUAL_AUDIT.md`, `PERFORMANCE_ROUND5.md`, `ILLUSTRATED_QA.md`, `ROUND13_REPORT.md` | **ARCHIVE** into `docs/HISTORY.md` summary | historical snapshots (152/152 pass, placeholders, Round 5/13); no source refs; superseded by Round 15 |
| `INVARIANTS.md`, `ARCHITECTURE.md`, `ART_DIRECTION.md`, `ARCHITECTURE_FACTORY.md` | **KEEP** | no source refs but active design docs; small (<4 KB each) |

## Dependencies

| Dependency | Verdict | Proof |
|---|---|---|
| `@types/react` | **KEEP** | TS type support for React JSX even without direct source import |
| `react-dom` | **KEEP** | Remotion renderer peer; no direct import is expected |
| `remotion-subtitle` | **DELETE candidate** | 0 source use (only package.json); verify no build import before removing |
| `typescript`, `vite` | **KEEP** | CLI/build tools used by `npm run qa` / `vite` scripts |
| all other npm deps | **KEEP** | real imports in `remotion/` or `scripts/` (see step 0 audit) |
| pip `torch`, `transformers`, `pillow`, `numpy`, `edge-tts` in `.venv-depth` | **KEEP** | `depth.py`, `film-env.mjs`, `generate-voice.py` |

## Tests

| Group | Verdict | Reason |
|---|---|---|
| 71 offline test files, 470 executed tests | **KEEP** | all pass; no test guards a deleted path |
| `tests/network/story-voice-network.test.js` | **KEEP** | live network test, explicitly split out |
| tests for `round14b-clean`, `round15-*`, `round16-*`, `round17-*` | **KEEP** | guard active commands; no stale deleted things |

## Not applied

Tier B is blocked by hard rule (duplicates remain). No file was deleted, no archive
was moved, no dependency was removed. Awaiting the operator's single typed `DELETE`.
