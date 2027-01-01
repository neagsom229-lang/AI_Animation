# One entry point: `film`

Canonical short set — learn these five:

| Command | Purpose |
|---|---|
| `film setup` | create/repair `.venv-depth` once |
| `film all [--draft]` | environment → ingest → depth → ONE next action; `--draft` renders only if clear and RAM >= 4 GB |
| `film next [--profile final]` | the single next action + blocker count |
| `film review wizard` | the only interactive way to record review flags / licence |
| `film clean --plan` | safe, explicit cleanup (`--apply` needs typed `DELETE`) |

Entry points: `npm run film -- <args>` or the PowerShell function
`function film { node scripts/film.mjs @args }` (documented in `START_HERE.md`).

## Legacy aliases (kept so existing tests/scripts do not break)

`status`, `doctor`, `estimate`, `ingest`, `images`, `review`, `narration`, `upscale`,
`depth`, `voice`, `preview`, `draft`, `render`, `final`, `publish`, `qa`, `watch`.
They remain as thin dispatches; new work should use the five canonical commands above.
No command loops or forces; `film all` is the only chain.

Direct scripts retained for verification/docs: `verify-determinism`, `qa`,
`generate-prompts`, `film-scene-audit`, `test-network`.
