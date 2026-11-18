# Cycle time (Round 19 step 4)

Goal: change one image → see it in seconds. Free RAM at this step was **1.65 GB**,
below the 4 GB render floor, so the single-scene preview render was **not started**.
The command and cache path are implemented and unit-tested; real ms/frame is pending
a RAM increase.

| Operation | Real samples | p50 / best | Source |
|---|---|---:|---|
| Ingest (18 unchanged images) | 11.19 s cold, 8.69 s warm, 8.66 s, 8.62 s | **8.69 s** | Round 13/15 `probe cache:` lines |
| Depth for 1 new image | not measured (would require a temp story + protected metrics path) | **pending** | no sample |
| Preview of 1 scene (480p, 5 s) | not rendered (RAM < 4 GB) | **pending** | no sample |
| Full 18-scene draft | 213.9 ms/frame normal; 850.3 s total fast (`--all`) | **~14.2 min** | `out/drafts/2026-11-18T03-58-14-790Z/report.json`, `out/drafts/2026-11-18T05-32-06-193Z/report.json` |

## Implementation ready to measure

- `film preview --scene N` (`scripts/film-preview-scene.mjs`): 3 stills + a 5 s
  480p clip, one scene only, `PREVIEW-NOT-RELEASABLE`, reusing the content-hash
  per-scene cache in `out/drafts/scene-cache/`. It reports bundle time separately,
  `ms/frame`, and cache hit rate (`1/1 hit` on a warm run).
- `film watch` now calls `film preview --scene N` for each changed scene instead of
  rebuilding the whole preview set. It never touches `assets-src/inbox/scene-*.png`.
- Content-hash caches already in place: depth (`depth.py`), probes (`probe-cache.mjs`),
  voice (generated manifest + per-scene audio), per-scene video + stills.

Painted scenes are **2.5D parallax**, not true 3D; only world3d scenes have limb animation.
