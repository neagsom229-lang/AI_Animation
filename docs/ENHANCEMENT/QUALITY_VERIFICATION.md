# Quality Verification - Kuanimation Studio Enhancement

## Reproducible baseline (closure pass)

- Command (without new story-quality tests): `node --test (all tests/*.test.js except story-quality.test.js)` (same discovery pattern as npm test)
- Result: **478 tests, 477 pass, 1 fail** (~331s) - the 1 fail was `tests/round13-status.test.js` date/mtime brittleness (see below). Log not saved as a file; summary captured in session.
- Command (full npm test, captured): see closure run below.

## Closure run (after fixes)

| Check | Command | Result | Notes |
|---|---|---|---|
| Focused status test (fixed) | `node --test tests/round13-status.test.js` | **PASS** - 14/14 | After deterministic mtime fix. |
| Focused story-quality | `node --test tests/story-quality.test.js` | **PASS** - 5/5 | Optional metadata + lint behavior. |
| Core tests | `node --test tests/core.test.js` | **PASS** - 16/16 | No regression. |
| Character library tests | `node --test tests/character-library.test.js` | **PASS** - 6/6 (file) / included in suite | Confirms library split preserved behavior. |
| Full suite (captured) | `$stamp=Get-Date -Format "yyyyMMdd-HHmmss"; $log=Join-Path $env:TEMP "kuanimation-r1-0-closure-$stamp.log"; npm test 2>&1 | Tee-Object -FilePath $log; $testExitCode=$LASTEXITCODE` | **PASS** - 483 tests, 483 pass, 0 fail, 0 skipped (~31.3s). Exit code 0. Log: `C:\Users\chhea\AppData\Local\Temp\kuanimation-r1-0-closure-20270101-201818.log` |
| TypeScript | `npx tsc --noEmit` | **PASS** - exit code 0 | No TS errors. |
| Production build | `npm run build` | **PASS** - exit code 0 | Vite build succeeded (`dist/index.html`, `dist/assets/index-D2socQBE.js`, 24 modules). Chunk-size warning only (not an error). |
| Git diff check | `git diff --check` | **PASS** | No whitespace/error output. |
| Determinism | `scripts/verify-determinism.mjs` inspected | **NOT RUN (expensive/resource-heavy)** | Renders full video twice + sampled stills (SwiftShader reference), writes `out/determinism-run1/2.mp4` and frame PNGs. Safe to run only with isolated output review; not executed. |
| Render smoke | - | **NOT RUN** |  |
| Visual review | - | **NOT REVIEWED** |  |
| Audio review | - | **NOT REVIEWED** |  |

## Test-count reconciliation (evidence-backed)

- `npm test` discovery: `node --test tests/*.test.js` (74 `*.test.js` files under `tests/`; `tests/network/` not matched).
- Static `test(` count across those 74 files: 481 top-level `test()` calls.
- Actual TAP count (current full run): 483 tests. (Small 2-test difference vs static regex is due counting method; TAP is authoritative.)
- Verified reproducible baseline without new file: **478 TAP tests** (`node --test` over all `tests/*.test.js` except `story-quality.test.js` => 478/477 pass/1 fail).
- Verified with new file: **483 TAP tests** (`npm test` => 483/483 pass/0 fail).
- Delta = +5 tests, exactly matching `tests/story-quality.test.js` (5 top-level tests, all passing).
- Earlier in-session figure "475 tests / 471 pass / 4 fail" was observed from a tail-only command and its full log was not saved. It does **not** reconcile with the reproducible 478-test baseline; because the original log is missing, that 3-test gap cannot be fully explained from preserved evidence. **Reproducible baseline for this tree is 478 (without story-quality).**

## Issues found and resolved

| Issue | Root cause | Fix | Safety |
|---|---|---|---|
| `tests/round13-status.test.js` failure | Test created cache files with real mtimes, then asserted `lastRender.startsWith('2026-11-18')` (tied to fixture `fixedNow`). On environments where current date != 2026-11-18, mtime formatting failed the assertion. | Set cache file mtimes deterministically with `fs.utimesSync` to the same fixed fixture timestamp. Assertion unchanged. | Preserves test intent (lastRender reflects cache file mtime formatting); makes fixture deterministic. |
| Vite production build failure | `src/core/story.js` (browser-bundled) statically imported `../characters/library.js`, which has top-level `node:fs/path/url` imports. Vite/Rollup could not externalize `node:url` for browser build. | Added `src/characters/library-core.js` (pure/browser-safe: constants + `indexCharacters` + pure helpers). `library.js` now re-exports core (Node API preserved). `story.js` imports `indexCharacters` from core and loads `characters.json` in Node via `process.getBuiltinModule()` (no static node:* imports). | Minimal; no character data/behavior changes; Node consumers unchanged; browser graph no longer includes node builtins. |

## Git/inspection evidence

- `git diff --check`: clean.
- Modified tracked file: `src/core/story.js`.
- Modified tracked test file: `tests/round13-status.test.js` (deterministic mtime fixture fix).
- New untracked files: `src/characters/library-core.js`, `tests/story-quality.test.js`, `docs/ENHANCEMENT/*`.
- Pre-existing untracked workspace artifacts preserved: `KamVox-Setup-win-x64.exe`, `_archive/`, `blender-5.3.1-windows-x64/`, `three.js-dev/`.
- No story JSON files, assets, render outputs, or unrelated production scripts modified.

## Evidence policy

Only executed commands are marked PASS/FAIL. Unrun checks are NOT RUN / NOT REVIEWED.
