/** Round 17 item 1: npm film shim + active legacy venv warning. */
'use strict';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
import { activeLegacyVenv, probeEnvironment } from '../scripts/lib/film-env.mjs';

test('npm run film -- <args> is wired', () => {
  const pkg = JSON.parse(fs.readFileSync('package.json', 'utf8'));
  assert.equal(pkg.scripts.film, 'node scripts/film.mjs');
  const r = spawnSync('npm', ['run', 'film', '--', '--help'], { encoding: 'utf8', shell: process.platform === 'win32' });
  assert.equal(r.status, 0, (r.stderr || '').slice(-400));
  assert.match(r.stdout, /Film factory commands:/);
});

test('START_HERE documents the PowerShell function and npm shim', () => {
  const md = fs.readFileSync('START_HERE.md', 'utf8');
  assert.match(md, /npm run film -- next --profile final/);
  assert.match(md, /function film \{ node scripts\/film\.mjs @args \}/);
});

test('activeLegacyVenv detects only the legacy .venv, never .venv-depth', () => {
  assert.equal(activeLegacyVenv({ VIRTUAL_ENV: 'D:/repo/.venv' }), true);
  assert.equal(activeLegacyVenv({ VIRTUAL_ENV: 'D:/repo/.venv-depth' }), false);
  assert.equal(activeLegacyVenv({}), false);
});

test('doctor warns loudly when the legacy env is the active one', () => {
  const src = fs.readFileSync('scripts/lib/film-env.mjs', 'utf8');
  assert.match(src, /ACTIVE ENV WARNING: the legacy \.venv is active/);
  assert.match(src, /activeLegacyVenv\(\)/);
  const doctor = fs.readFileSync('scripts/film-doctor.mjs', 'utf8');
  assert.match(doctor, /envProbe\.warnings/);
  const probe = probeEnvironment('.', { refresh: true });
  assert.ok(Array.isArray(probe.warnings));
});
