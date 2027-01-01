# Requirements register — Round 19 step 1

Ordered by the five-step algorithm: **questions → delete → simplify → faster cycle → automate**.
This file only QUESTIONS requirements. Final-release protections (duplicates, source
resolution, review flags, watermark, licence, upscale acceptance) remain blocking.

| # | Requirement / threshold | What it protects | Owner (who asked) | Breaks if removed | Verdict |
|--:|---|---|---|---|---|
| 1 | Cost guard `world3d <= 25%` of duration | Render budget / OOM from 3D scenes | User (hard rule) | 3D scenes could dominate; current motion plan is 23.6% | **KEEP** |
| 2 | RAM >= 4 GB for renders | Chromium tabs dying mid-render / OOM | User (hard rule) | `preflight.mjs:35-40` only lowers concurrency to 2 below 4 GB and STILL renders — weaker than the rule | **KEEP** |
| 3 | Source width >= 1600 px for final | Final image quality; gate measures SOURCE, never the 1920 output | User (final blocker) | 1024 px images would pass final invisibly | **KEEP** |
| 4 | 16:9 ±2% | Framing consistency | Round 13 decision | Nothing breaks: already NOTE at 2–5%, WARNING beyond, never a block | **RELAX (already applied)** |
| 5 | Draft profile requirements | A fast iteration path that is never releasable | Round 13 decision | Draft would either block like final or become releasable | **KEEP** |
| 6 | Per-scene `reviewed` / `matchesNarration` / `watermarkCheck` | A human decision for every image; nothing auto-set | User (hard rule) | Silent review; final loses its human gate | **KEEP** |
| 7 | Licence URL per scene | Per-image provenance in the manifest | User (hard rule) | Final could release unlicensed art. Entry is already ONCE via `film review --license-url`; ingest copies that typed URL into each scene for audit | **KEEP (entered once, stored per scene)** |
| 8 | Scene 13 rendered as world3d | Honesty about the 572 ms/frame anomaly | Round 15 finding | Nothing breaks in code; the user must confirm visually before editing the story | **RELAX → user confirmation only** |
| 9 | Voice fallback policy (3 retries, explicit `--allow-fallback`) | No silent narrator gender switch | User (bug report) | `km-KH-PisethNeural` could silently fall back to Sreymom again | **KEEP** |
| 10 | Number of profiles = 2 (draft/final) | Simple mental model; no --force on final | Round 13 decision | More profiles add state without adding protection | **KEEP** |
| 11 | Duplicate groups block final | Distinct images per scene | User (final blocker) | Scenes 9=10, 11–14, 15–17 would ship as duplicates | **KEEP** |
| 12 | Manifest profile gate (`manifestCanSatisfyFinal`) | A provisional draft ingest can never satisfy final | Round 13 decision | Draft manifest would silently become a final manifest | **KEEP** |
| 13 | Upscale acceptance (`film review --accept-upscale yes`) | Upscalers invent detail; human must compare crops | Round 16 decision | Invented detail would pass final unreviewed | **KEEP** |
| 14 | `depth.model` config field | None — `depth.py:44` hardcodes the model id | Dead field | Nothing; removing it changes no behaviour | **DROP (config cleanup in step 3)** |
| 15 | Config fields `paths.music`, `paths.publish`, `resolutions.vertical`, `gpu`, `quality.noAlpha` | None — validation-only, no functional reader | Dead fields | Nothing; dead config misleads operators | **DROP (config cleanup in step 3)** |
| 16 | `scripts/parallax-sheet.mjs`, `scripts/review-sheet.mjs` | None — zero external references | Dead scripts | Nothing; superseded by `film-preview` / `film review sheet` | **DELETE (step 2, after confirmation)** |
| 17 | Historical round reports (`QA_REPORT.md`, `VISUAL_AUDIT.md`, `PERFORMANCE_ROUND5.md`, `ILLUSTRATED_QA.md`, `ROUND13_REPORT.md`) | History only | Prior rounds | Nothing functional; keep one `docs/HISTORY.md` summary instead | **ARCHIVE (step 2, after confirmation)** |
| 18 | Duplicate backup folders (8 byte-identical copies, 706,519,200 bytes) | Recovery history | Round 15 leak | Nothing — but Tier B stays blocked until 0 duplicate groups AND all 18 sha256 match | **BLOCKED, not actioned** |

## Scene 13 — one-line edit (NOT applied)

Scene 13 is currently `media.type: "world3d"` in `src/stories/khmer-empire.json`, but
it rendered at 572 ms/frame like its painted duplicates (11=61.9, 12=57.4, 14=69.2).
The user must confirm visually. If confirmed painted:

```bash
node -e "const fs=require('fs');const p='src/stories/khmer-empire.json';const s=JSON.parse(fs.readFileSync(p));delete s.scenes[12].media;fs.writeFileSync(p,JSON.stringify(s,null,2)+'\n')"
```

Painted scenes are **2.5D parallax** (depth-based camera movement), not true 3D;
painted people are not limb-animated. Only world3d scenes have limb animation.

## Applied in this step

Only this requirements register was added. No config, code, story image, review flag
or licence URL was changed. Steps 2–5 follow in order.
