# Round 19 final report — five-step algorithm

Branch `factory`, one commit per step/item, no push. Free RAM at step 0 **2.27 GB**,
step 1 **1.68 GB**, step 2 **1.61 GB**, step 3 **1.65 GB**, step 4 **1.65 GB**,
step 6 **1.98 GB**. No render was ever started while another ran, and no render was
started below 4 GB.

## Step 0 — audit (read-only, no commit)

| Area | Headline |
|---|---|
| File tree | `out` 2,796 MB, `node_modules` 1,882 MB, `assets-src` 1,109 MB, `.venv` 918 MB, `.venv-depth` 862 MB; source/doc dirs <1 MB each |
| CLI | 21 `film` commands mapped to dispatch targets in `scripts/film.mjs:201-319` |
| Config | `film.config.json` 32 flattened keys; 6 dead fields found (`depth.model`, `paths.music`, `paths.publish`, `resolutions.vertical`, `gpu`, `quality.noAlpha`) |
| Gates | final blocks: manifest missing/incomplete, source <1600 px, upscale unaccepted, duplicates, draft manifest, duration, music; doctor gates: environment, ingest, duplicates, resolution, manual-review, depth, metrics, draft-render |
| Tests | 71 offline files, 470 executed tests; sequential total 328.4 s; slowest `story-film` 44.7 s, `round10-doctor` 42.5 s |
| Deps | 15 npm deps, 2 devDeps, 5 pip deps; `@types/react` / `react-dom` kept as type/peer support, `remotion-subtitle` unused |
| Docs | 15 `docs/*.md`; 3 source-referenced, 5 historical/superseded |
| Scripts | 68 `.mjs`; 2 never referenced (`parallax-sheet.mjs`, `review-sheet.mjs`) |

## Step 1 — requirement verdicts

Full register: `docs/REQUIREMENTS.md`. Verdicts: **KEEP** cost guard 25%, RAM 4 GB
floor, 1600 px source, per-scene review flags, review/licence blocking, voice
fallback policy, two profiles, duplicate/ watermark/ manifest-profile gates.
**RELAX (already applied)**: 16:9 ±2% is NOTE/WARNING, never a block; scene 13 is
user-confirmation only.
**DROP (applied in step 3)**: six dead config fields.

Scene 13 one-line edit is in `docs/REQUIREMENTS.md` and **was not applied**.

## Step 2 — delete plan (NOT APPLIED)

`film clean --plan` real totals: Tier A **1,405,684,368 bytes** (11 paths),
Tier B **868,268,009 bytes** (2 paths, BLOCKED), Tier C 0 bytes.
**Deleted this round: 0 bytes.** No DELETE was typed; `assets-src/backup`,
`inbox/_originals`, `.venv`, unreferenced scripts and historical docs were only
classified in `docs/DELETE_PLAN.md`. Nothing was archived.

## Step 3 — simplify / optimise

| Before | After | Speedup |
|---|---:|---:|
| Ingest 265.0 s | 8.69 s warm | ~30.6x |
| Bundle 15,368 ms cold | 3,624 ms warm | 4.2x |
| 3 scenes rendered | 0 rendered / 3 reused | ∞ on rerun |
| Full 18-scene draft 213.9 ms/frame | fast 157.9 ms/frame, 61.9 MB | 1.35x / 49% smaller |
| Sequential tests 328.4 s | `npm test` parallel ~36 s (this run 149 s under load) | variable |

One config file now; dead fields removed; `docs/COMMANDS.md` defines five canonical
commands, `docs/PROFILES.md` is the single draft/final table, `docs/OPTIMIZATIONS.md`
holds the measured numbers.

## Step 4 — faster cycle

Implemented `film preview --scene N` (3 stills + 5 s 480p clip, per-scene
content-hash cache, `PREVIEW-NOT-RELEASABLE`) and made `film watch` call it per
changed scene. Real preview ms/frame and p50 for depth-1-image are **pending**:
RAM stayed 1.65 GB, below the 4 GB render floor. See `docs/CYCLE_TIME.md`.

## Step 5 — automate

`film next` now also prints `CHECK: film images check` and
`REVIEW: film review wizard` while keeping exactly one `NEXT:` line.
`.github/workflows/ci.yml` runs tsc + offline tests + determinism on push; no
renders, no inbox writes, no secrets. `START_HERE.md` is five lines.

## Step 6 — verification

| Gate | Result |
|---|---|
| `npx tsc --noEmit` | 0 errors |
| `npm test` (offline) | **478 pass, 0 fail** |
| `npm run test:network` | **1 pass** |
| `npm run verify:determinism` | PASS — hash **`ab3e4a33…` unchanged** |
| `npm run qa` | **9/9 gates PASS** |

## Remaining FINAL blockers

`film next --profile final`: **3 blockers — duplicates, resolution, manual-review**.
Specifically: duplicates 9=10, 11–14, 15–17 (regenerate 10, 12, 13, 14, 16, 17);
all 18 sources 1024×559 (<1600 px); watermark/review flags and empty licence URL.
These need **the user's images and typed decisions**, not more code. No review flag
or licence URL was set by this work.

Painted scenes are **2.5D parallax**, not true 3D; painted people are not
limb-animated. Only world3d scenes have limb animation.
