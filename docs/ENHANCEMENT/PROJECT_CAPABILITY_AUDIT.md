# Project Capability Audit — Kuanimation Studio

**Date:** 2026-05-13  
**Scope:** Phase 0/1 baseline audit (read-only inspection + baseline checks). No source code modified during audit.  
**Repo:** `D:\General\Animation\kuanimation-skill` (git `factory...origin/factory`, ahead 16, untracked: `KamVox-Setup-win-x64.exe`, `_archive/`, `blender-5.3.1-windows-x64/`, `three.js-dev/`)

## 1. Baseline (evidence)

- **Git state:** dirty only by untracked workspace artifacts (see above). No staged/modified tracked files at audit start. Existing uncommitted work preserved.
- **Runtime:** Node `v22.23.3`, Python `3.14.7` (Windows 11 / PowerShell).
- **Baseline tests (`npm test` = `node --test tests/*.test.js`):** 475 tests, **471 pass, 4 fail, 0 skipped** (duration ~74s). Failure names captured from a re-run: `not ok 263 - STATUS.md table: image, size, duplicate group, depth source, flags, limit, last render` (additional failing names from the first run were not fully captured before an interrupted re-run; treat baseline as "4 known failures, 1 confirmed name"). **No fixes applied during audit.**
- **Build/TS:** not executed during audit (to avoid artifact churn); `npm run build` = `vite build`, TS present (`typescript` dep, `tsconfig.json`). Follow-up verification required in Phase C.
- **Determinism verifier / render:** not executed during audit (resource-heavy; 4GB RAM / Intel UHD constraint).

## 2. Architecture (what actually exists)

Two related but distinct workflows coexist:

### A. Remotion cinematic production workflow (primary, operational codebase)
- **Entry:** `remotion/index.ts` registers `remotion/Root.tsx`.
- **Compositions:** `StoryFilm` (3D, data-driven from story+voice props, `calculateStoryMetadata`), `IllustratedFilm` (2.5D illustrated, `calculateIllustratedMetadata`), `KuanimationScene`, `Scene10s`, `DeterminismTest` (90f/3s, 1920x1080@30).
- **Data/validation:** `src/core/story.js` (3D schema validation, `validateStory`, offline fallback `generateStory`; known actions/cameras/shots/languages/moods; character IDs resolved via library), `src/core/illustrated-story.js` (illustrated schema, `style:"illustrated"`, `language:"km"`, narration-first).
- **Timing/voice contract:** `public/voice.json` (generated) carries per-line audio file, measured `dur`, 20Hz RMS `env`, text/subtitle; `remotion/lib/story-timing.ts` builds frame timeline. `scripts/generate-voice.py` supports edge-tts/azure/mock.
- **Rendering:** `scripts/make.mjs` (validate story+library -> generate voice -> bundle/cache -> `selectComposition`+`renderMedia` -> SRT -> contact sheet). GPU/ANGLE default with browser auto-detect; `--software` for determinism reference; draft/final modes; preflight/RAM/concurrency/browser reaping; per-scene cache for illustrated path. `scripts/make-illustrated.mjs` for illustrated style.
- **Factory wizard:** `scripts/film.mjs` stage orchestrator (`setup/status/next/doctor/estimate/ingest/images/review/narration/upscale/depth/voice/preview/draft/render/final/publish/qa/all/watch/clean`) with `film.config.json` validation, build-state/graph, draft/final profiles.
- **Supporting libs:** camera rigs/shots (`remotion/lib/camera.ts`), randomness (`randomness.ts`), subtitles (`subtitles.ts`), illustrated timing/motion/depth/assets, cast/character anim/VRM/GLB/anima/relief/set-dressing/angkor world, moods (`src/render/moods.js`).

### B. Kuanimation pencil-sketch Canvas2D workflow (skill-defined, partially present)
- **Skill:** `SKILL.md` defines the 2D pencil-sketch Canvas2D template workflow (assets like `film-template.html`, `brush.js`, `stage.js`, `cast.js`, `props.js`, `action.js`, `director.js`, `render.mjs`, `mix.mjs`, `tts_gemini.py`, `tts_edge.py`).
- **Reality in working copy:** `assets/` referenced by SKILL.md is **not present**. `examples/angkor` and `examples/sunflower` exist. The skill workflow is **not operational as-documented in this working copy** without the template assets.

## 3. Capability matrix

| Area | Status | Evidence / notes |
|---|---|---|
| 3D story schema + validation | Fully implemented | `src/core/story.js`: required fields, vocab enforcement (actions/cameras/shots/languages/moods), speaker/character ref checks, over-shoulder 3D-cast rule, library resolution. |
| Illustrated story schema + validation | Fully implemented | `src/core/illustrated-story.js`: style/language/narration/media/camera/fx/transition validation. |
| Character library | Implemented (small) | `src/characters/characters.json` 8 entries (reach/minea Khmer VRM, jaya/zhou/narrator/flora/helios none/GLB mix); library validation in scripts. |
| Story generation (offline fallback) | Partially implemented | `generateStory` has historical/science templates + optional aiProvider; limited genre coverage, no rich beat/act structure. |
| Voice generation (real TTS) | Implemented | `generate-voice.py`, edge/azure/mock modes; make.mjs asserts mp3/mock naming/duration/existence; no silent mock fallback in real path. |
| Timing/subtitles | Implemented | `story-timing.ts`/`illustrated-timing.ts`, `srt.mjs`, subtitle font/layout (`Hanuman`), language-aware caption selection. |
| 3D rendering (StoryFilm) | Implemented | ThreeCanvas, camera rigs+shots, world/Angkor set, GLB/VRM/anima dispatch, lip-sync via RMS env/mouth cues, dust/DoF/vignette, draft scaling. |
| Illustrated rendering | Implemented | `IllustratedFilm.tsx` + illustrated motion/depth/assets; intake/manifest/depth/review gates. |
| Camera/cinematography | Partially implemented | 6 rigs + 4 shots + shot FOV; deterministic simplex handheld; blocking constants; limited cinematic grammar (no shot sequencing rules, no transition library beyond basic). |
| Character acting/animation | Partially implemented | action vocab (idle/walk/talk/turn/gesture/react), GLB clipMap, VRM expressions/gaze, jaw/viseme paths; no rich state machine, no emotion profiles, no body-language system beyond actions. |
| Audio/music/SFX | Partially implemented | narration audio sequencing works; no music/SFX mixing pipeline evident in Remotion compositions; `src/audio/audio.js` exists for UI preview only. |
| Visual effects/transitions | Partially implemented | vignette, dust, soft DoF emulation, mood presets, illustrated transitions vocab; limited cinematic transition system. |
| Storyboard/preview | Implemented (ops-oriented) | storyboard/preview/draft scripts, contact sheets, dry-run/review sheets; not a rich interactive editorial UI. |
| Production UI | Prototype/minimal | `src/ui/app.js` (~13KB) single-file demo UI (generate/import/export JSON, play/scrub, basic 2D/3D preview, 5s WebM record). Not a production workflow app. |
| Asset management | Implemented for illustrated pipeline | intake/manifest/review/depth/upscale, cache, wrong-folder detection, publish pack. 3D assets are library/file based. |
| Publishing | Implemented | publish-pack, masters/subs/cover/chapters/checksums/manifest (per README/scripts). |
| QA/doctor/preflight | Implemented | doctor/qa/preflight/setup scripts, network-offline test separation, determinism verifier. |
| Determinism invariants | Implemented + tested | AGENTS/INVARIANTS enforced; tests include remotion/determinism-related coverage. |
| Performance controls | Implemented | preflight RAM check, concurrency cap, browser reuse/reap, bundle cache, draft profile, scene cache for illustrated. |

## 4. Missing / weak professional capabilities (high-value)

- **Story model depth:** no first-class logline/synopsis/acts/beats/audience/perspective/emotional arc/character arc fields; no story-lint for pacing/motivation/ending/continuity (only structural validation).
- **Templates:** only 2 offline genres; no reusable structure for folklore/mythology/documentary/adventure/fantasy/children's/inspirational.
- **Character development:** library is small/static; no relationships/arc/emotion/voice-style metadata model beyond basic fields; no casting workflow.
- **Cinematography direction:** no scene-level shot-plan validation, no transition planner, no pacing/coverage warnings.
- **Animation quality:** limited action set and no reusable motion profiles/state transitions/easing policy layer exposed as authoring primitives.
- **Audio production:** no licensed music/SFX asset registry/mix plan, no ducking/mix metadata model, no per-scene ambience pipeline in Remotion film path.
- **Preview/editorial:** UI is demo-level; no project dashboard/stage tracking/storyboard editor/review approvals.
- **Bilingual workflow:** language support exists structurally, but no lint for missing subtitle parity, font/render checks beyond existing subtitle tests, or translation-review workflow.
- **Visual QA automation:** no rendered-frame visual regression gallery/checklist artifact generated per run.

## 5. Architectural risks

- **Large working tree artifacts** (`blender-5.3.1-windows-x64/`, `three.js-dev/`, `out/`, `node_modules/`, `.venv*`, demo dirs) increase accidental-change risk; must not clean up.
- **Untracked files present** (`KamVox-Setup-win-x64.exe`, `_archive/`, blender/three.js dirs) — preserve.
- **Two workflow identities** (Remotion studio vs SKILL Canvas2D template) can confuse operators; SKILL assets missing locally.
- **Python version drift:** system Python is 3.14.7 but docs mention `.venv-depth` Python 3.11/3.12 for torch/depth stack; commands must use project env where required.
- **Resource constraints:** 4GB free RAM / Intel UHD means render/concurrency changes are risky.
- **Baseline test failures (4)** exist before enhancement; must not be masked.

## 6. Highest-value safe opportunities (recommended)

1. **P0:** Establish enhancement docs + baseline record; keep gates intact.
2. **P1 (safe, high value):** Extend story schema with *optional* professional metadata (logline/synopsis/audience/duration target/perspective/acts/beats/tags/character notes) + validation + story-lint report (non-mutating) + tests. Backward compatible.
3. **P1:** Add story templates/blueprints for missing genres as data (no runtime behavior break).
4. **P1:** Add a CLI "story doctor/lint" report for pacing/continuity/subtitle coverage issues.
5. **P2:** Improve camera/transition authoring metadata and preview/reporting (no deterministic math changes without tests).
6. **P2:** Production UI redesign (large; defer until core model stable).
7. **P3:** Audio mix/SFX registry and richer character animation systems (needs careful design/assets/licensing).

## 7. Audit conclusion

The Remotion pipeline is the real, test-backed production core. The project already has strong determinism/validation discipline and a capable illustrated/3D render pipeline. The biggest professional gaps are **creative planning/metadata, editorial workflow, animation/audio richness, and UI**. The safest next implementation is a backward-compatible story-metadata + story-lint enhancement with tests, then incremental pipeline/UI improvements.
