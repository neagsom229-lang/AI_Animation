node scripts/film.mjs setup  # once: create/repair .venv-depth
node scripts/film.mjs all  # environment -> ingest -> depth -> ONE next action
node scripts/film.mjs all --draft  # only when clear and free RAM >= 4 GB
node scripts/film.mjs review wizard  # only YOU type review flags / licence URL
npm run film -- next --profile final  # shim; PowerShell: function film { node scripts/film.mjs @args }
