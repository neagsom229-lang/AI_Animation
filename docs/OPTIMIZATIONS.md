# Measured hot spots (Round 19 step 3)

All numbers are real observations already captured in this repo; none are invented.

| Hot spot | Before | After (implemented) | Speedup |
|---|---:|---:|---:|
| Ingest probes | 265.0 s (per-image `npx remotion`) | 8.69 s warm / 11.19 s cold (bundled binaries + sha/mtime cache) | ~30.6x warm |
| Remotion bundle (draft cold start) | 15,368 ms cold | 3,624 ms warm (same session, unchanged inputs) | 4.2x |
| 3 scenes, selected draft | 3 scenes rendered (2/7/15) | 0 rendered / 3 reused on unchanged rerun | ∞ for rerun |
| One changed image (temp fixture) | would re-render all 3 | 1 rendered / 1 reused (only scene 2 re-rendered) | 3x fewer |
| Full 18-scene draft | 213.9 ms/frame, 120.9 MB | `--fast` 157.9 ms/frame, 61.9 MB (854×480) | 1.35x / 49% smaller |
| Test suite (offline) | 328.4 s if run file-by-file sequentially | ~36 s via `npm test` (Node test runner parallel) | ~9x |

## Hot spots still open (not faked)

- **3D scenes dominate**: scenes 1, 7, 13, 18 = 77% of render time in the older full
  draft; cost guard is 23.6% of *duration* (limit 25%). Step 4 adds
  `film preview --scene N` so one scene can be checked in seconds instead of
  waiting for a full draft.
- **Cold bundle**: persistent across processes is not available; warm bundling is
  already cached. The remaining cold cost is reported separately and never charged
  to scene 1.
- **Test suite**: sequential per-file timing is 328.4 s; `npm test` parallelises it.
  Slowest files are `story-film` 44.7 s, `round10-doctor` 42.5 s,
  `round12-doctorbug` 33.3 s, `round13-status` 28.7 s, `round16-item5` 27.3 s.
  No further change was made here; any future change must preserve determinism hash
  `ab3e4a33…`.

Painted scenes are 2.5D parallax, not true 3D; only world3d scenes have limb animation.
