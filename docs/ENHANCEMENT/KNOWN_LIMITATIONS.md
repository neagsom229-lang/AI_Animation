# Known Limitations - Kuanimation Studio (Enhancement Session)

## Resolved in closure pass

- **round13-status flake/failure:** fixed by making test fixture mtimes deterministic (no assertion weakening).
- **Vite build failure (`node:url` externalized):** fixed by browser-safe library-core split; `npm run build` passes.

## Remaining limitations

- **No render/determinism smoke executed:** `scripts/verify-determinism.mjs` was inspected but not run (resource-heavy; writes to `out/`). Visual/audio review not performed.
- **Earlier in-session baseline log missing:** the first "475 tests" number could not be reconciled from saved evidence; reproducible baseline is 478 without story-quality, 483 with it.
- **UI is demo-level:** `src/ui/app.js` remains a single-file demo; no full production workflow UI.
- **SKILL Canvas2D assets missing locally:** `SKILL.md` references `assets/` template files not present in this working copy.
- **Audio/SFX/music production pipeline not implemented** in Remotion film path (narration exists).
- **Story lint is a function only:** `lintStory()` exists but is not yet wired into a CLI/status report.
- **Hardware constraints:** 4GB free RAM / Intel UHD means full renders should use preflight/concurrency controls.

## Safety/preservation

- Pre-existing untracked workspace artifacts preserved: `KamVox-Setup-win-x64.exe`, `_archive/`, `blender-5.3.1-windows-x64/`, `three.js-dev/`.
- No destructive git commands. No secrets read/exposed. No story JSON/assets/render outputs modified.
