# Production Workflow Design — Kuanimation Studio

## Goal
A clear, deterministic, creator-friendly film production flow that turns a story concept into a reviewed, reproducible cinematic MP4 (3D or illustrated 2.5D) with narration, subtitles, and publish artifacts.

## Workflow stages

| # | Stage | Purpose | Inputs | Outputs | Gate / owner |
|---|---|---|---|---|---|
| 1 | Project Creation | Select story, style, language, profile | `film.config.json`, story path | configured project | config validates |
| 2 | Creative Development | Define logline/synopsis/theme/audience/tone | story metadata | story brief | human review |
| 3 | Story Writing | Draft acts/beats/scenes/dialogue | story JSON | validated story | `validateStory` / `validateIllustratedStory` |
| 4 | Character Development | Select/create characters, roles, voice/style | character library | cast mapping | unknown IDs fail loudly |
| 5 | Visual World Development | Choose world/mood/palette/assets | world/mood/assets | scene visual plan | asset/manifest checks |
| 6 | Scene Planning | Camera, shot, actions, pacing, transitions | scene specs | shot plan | vocab/continuity lint |
| 7 | Storyboarding | Preview composition before expensive render | story+assets | storyboard/contact sheets | human review |
| 8 | Asset Preparation | Intake/normalize/review illustrations/depth | inbox images/prompts | reviewed manifest/assets | reviewed=true, license fields, size gates |
| 9 | Voice & Narration | Generate/record real narration | dialogue text, voice config | audio + `voice.json` envelopes/durations | real TTS measured; no silent mock |
| 10 | Animation Direction | Motion/camera/acting/blocking | scene actions/camera/shot | deterministic composition | frame-pure invariants |
| 11 | Cinematic Preview | Draft/scene preview | draft profile | draft MP4/stills/contact sheet | draft labeled not releasable |
| 12 | Draft Rendering | Fast iteration render | draft settings | draft outputs | RAM/concurrency preflight |
| 13 | Film Review | Human QA of visuals/audio/subtitles/pacing | draft + review sheets | approval/notes | review checklist |
| 14 | Final Rendering | Full-quality deterministic render | approved inputs | final MP4/SRT/contact sheet | final gates pass |
| 15 | Publishing | Package deliverables | final outputs | publish pack + manifest/checksums | publish validation |
| 16 | Quality Assurance | Automated + human verification | tests/render/artifacts | QA report | tests/determinism/visual/audio signoff |

## User-facing status model (to implement progressively)

Every stage should report:
- **State:** not started / in progress / blocked / ready for review / approved / done / failed.
- **Why blocked:** exact missing input (file, field, review flag, license, voice, asset).
- **Next action:** one command or UI action.
- **Artifact:** path to output.

## Stage mapping to existing commands

- Setup/health: `node scripts/film.mjs setup|doctor|status|next`
- Story/assets: `ingest|images|review|depth|upscale`
- Voice: `narration|voice` (recorded/edge/azure as configured)
- Preview/render: `preview|draft|render|final|all`
- QA/publish: `qa|publish|verify:determinism`

## Design principles

- **Deterministic by default:** same inputs + frame => same output.
- **Fail loudly, actionable:** no silent fallbacks for missing real assets/voice.
- **Draft fast, final strict:** draft is for iteration; final is gated.
- **Backward compatible:** existing stories and commands continue to work.
- **Human review gates:** cultural/visual/audio quality requires explicit review.
- **Resource-aware:** preflight, concurrency caps, cache reuse for 4GB/Intel UHD.

## Near-term UX improvements

1. Add `story lint`/quality report (non-mutating) for pacing/continuity/subtitle coverage.
2. Expose stage status in one dashboard (CLI first, UI later) using existing `status/next` data.
3. Add per-scene preview/render selection in UI; keep timeline consistency.
4. Make story metadata richer (optional) so creators can plan before rendering.
5. Keep SKILL (Canvas2D template) documented as separate workflow until assets/integration are real.
