/** Round 19 step 5: automation after steps 1-4 — next hints + CI, no render. */
'use strict';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';

test('film next adds images check and review wizard without a second NEXT', () => {
  const r = spawnSync(process.execPath, ['scripts/film.mjs', 'next', '--profile', 'final'], { encoding: 'utf8' });
  const out = `${r.stdout || ''}${r.stderr || ''}`;
  assert.equal(r.status, 0, out.slice(-500));
  assert.equal(out.split('\n').filter((l) => l.startsWith('NEXT:')).length, 1);
  assert.match(out, /CHECK: node scripts\/film\.mjs images check/);
  assert.match(out, /REVIEW: node scripts\/film\.mjs review wizard/);
});

test('CI workflow runs tsc, offline tests and determinism only', () => {
  const yml = fs.readFileSync('.github/workflows/ci.yml', 'utf8');
  assert.match(yml, /name: CI/);
  assert.match(yml, /push:/);
  assert.match(yml, /npx tsc --noEmit/);
  assert.match(yml, /npm test/);
  assert.match(yml, /verify-determinism\.mjs/);
  assert.ok(!/film\.mjs draft|film\.mjs render|npm run qa/.test(yml), 'CI must not render');
  assert.ok(!/secrets\./.test(yml), 'CI must not use secrets');
  assert.ok(!/assets-src\/inbox/.test(yml), 'CI must not touch the inbox');
});

test('START_HERE has exactly five lines and keeps the shim', () => {
  const md = fs.readFileSync('START_HERE.md', 'utf8').trimEnd();
  assert.equal(md.split('\n').length, 5);
  assert.match(md, /npm run film -- next --profile final/);
  assert.match(md, /function film \{ node scripts\/film\.mjs @args \}/);
});
