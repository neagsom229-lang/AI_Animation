# Draft vs final — one table

| Aspect | DRAFT (default) | FINAL (`--profile final`) |
|---|---|---|
| Output label | `DRAFT-NOT-RELEASABLE` (or `DRAFT-FAST-NOT-RELEASABLE` for `--fast`) | unlabelled release file |
| Resolution | 1280×720 (fast 854×480) | 1920×1080 |
| Duplicates | warning only (SKIP) | **BLOCK** |
| Source < 1600 px | warning only (SKIP) | **BLOCK** |
| Aspect 2–5% off 16:9 | NOTE | NOTE (never a block) |
| >5% off 16:9 | WARNING + crop % | WARNING + crop % |
| Empty `licenseTermsUrl` | warning only | **BLOCK** |
| Review flags false / missing prompt | warning only (SKIP) | **BLOCK** |
| Draft-profile manifest | accepted | **BLOCK** (`manifestCanSatisfyFinal`) |
| Upscaled source without acceptance | allowed in draft | **BLOCK** until `film review --scene N --accept-upscale yes` |
| `--force` | allowed for provisional ingest | **NOT ALLOWED** |
| Reviewer | no human decision required | every scene needs `reviewed`, `matchesNarration`, `watermarkCheck` typed by the user |

Painted scenes are **2.5D parallax** (depth-based camera movement), not true 3D;
painted people are not limb-animated. Only world3d scenes have limb animation.
