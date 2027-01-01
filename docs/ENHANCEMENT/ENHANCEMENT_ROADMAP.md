# Enhancement Roadmap — Kuanimation Studio

## Prioritization
- **P0** Critical reliability/correctness/production blockers.
- **P1** High-impact storytelling/animation improvements.
- **P2** Major creative/workflow improvements.
- **P3** Additional professional features/refinements.

## Tasks

| ID | P | Problem | Existing implementation | Proposed solution | Affected files | Deps | Regression risk | Acceptance criteria | Verification |
|---|---|---|---|---|---|---|---|---|---|
| R0-1 | P0 | Baseline not recorded | tests/scripts exist | Record git/test/build baseline; keep evidence | `docs/ENHANCEMENT/*` | none | none | baseline documented with real results | doc review + command output |
| R0-2 | P0 | 4 baseline test failures | 471/475 pass | Identify/fix only if proven safe and owned; do not mask | `tests/*`, related source | R0-1 | medium | failures explained/fixed without weakening tests | `npm test` |
| R1-1 | P1 | Story schema lacks professional planning metadata | `validateStory` requires minimal fields | Add optional backward-compatible metadata fields (logline/synopsis/audience/durationSec/perspective/tags/acts/beats/emotionalArc/continuity notes) with strict type checks when present | `src/core/story.js`, tests | none | low | old stories validate unchanged; invalid metadata fails loudly | unit tests + existing tests |
| R1-2 | P1 | No story quality lint | validation only structural | Add non-mutating `lintStory()` returning actionable warnings (pacing, missing subtitles, empty dialogue, speaker continuity, abrupt mood/camera changes, missing ending/resolution metadata when acts provided) | `src/core/story.js` or new `src/core/story-lint.js`, tests | R1-1 | low | lint returns warnings, no mutation, no false hard-fail on valid old stories | unit tests |
| R1-3 | P1 | Limited offline story templates | historical/science only | Add template blueprints for adventure/fantasy/folklore/mythology/documentary/children/inspirational/educational (data-only) | `src/core/story.js` or `src/stories/templates/*` | R1-1 | low | templates validate and generate | unit tests |
| R1-4 | P1 | Scene pacing/coverage not surfaced | manual review | CLI/script report (`story-doctor`) summarizing duration, dialogue density, subtitle coverage, shot/camera variety | `scripts/*`, docs | R1-2 | low | actionable report for sample stories | run script on real stories |
| R2-1 | P2 | Camera/transition authoring limited | fixed rigs/shots/transitions | Add deterministic transition presets metadata + validation; keep existing names | `remotion/lib/*`, `src/core/*` | tests | medium | no frame-regression in determinism tests | determinism verifier + tests |
| R2-2 | P2 | Character acting limited | idle/walk/talk/turn/gesture/react | Add optional emotion/pose-intent metadata mapped to existing actions deterministically | schema + `remotion/lib/character-anim.ts` | R2-1 | medium | backward compatible; deterministic | unit/render tests |
| R2-3 | P2 | Audio production lacks mix plan | narration only in film path | Add optional music/SFX/ambience metadata schema and licensed asset registry (no bundled unlicensed media) | schema/docs/scripts | legal review | medium | missing licensed assets fail loudly; no secrets | tests + docs |
| R2-4 | P2 | UI is demo-only | `src/ui/app.js` single file | Incremental UI: project stages, story lint panel, scene list, preview controls; preserve old demo route if needed | `src/ui/*`, `index.html` | R1-2 | medium | build passes; no backend assumptions | build + manual smoke |
| R2-5 | P2 | Bilingual QA weak | subtitle layout/font exists | Add lint for Khmer/English subtitle parity, missing caption language, long-line overflow risk | story lint/tests | R1-2 | low | warnings on bad cases | unit tests |
| R3-1 | P3 | Visual style presets not formalized | moods/camera exist | Define art-direction presets (data) mapped to mood/camera/grade defaults | docs + `src/render/moods.js`/lib | R2-1 | low | presets selectable, deterministic | tests |
| R3-2 | P3 | SKILL Canvas2D workflow disconnected | SKILL docs reference missing assets | Document status honestly; only integrate if assets present and verified | `SKILL.md`/docs | audit | low | no false claims | doc review |

## Recommended next implementation (this session)

1. R0-1 record baseline (done).  
2. R1-1 + R1-2: backward-compatible story metadata + lint with tests (safe, high value).  
3. R1-4 small CLI report if time permits.  
4. Update docs/verification log with real test results.

## Out of scope / unsafe now

- Rewriting UI into full app.  
- Deleting workspace artifacts or cleaning repo.  
- Bundling media/fonts/music without license proof.  
- Changing Remotion determinism model or swapping major deps.  
- Modifying existing story JSON content to satisfy new lint rules.
