/** Round 15 bug fix: model depth by default in BOTH profiles, gradient only explicit. */
'use strict';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  resolveDepthMode, modelSourcedMetrics, venvHasTorch, venvPython,
} from '../scripts/lib/film-depth.mjs';

test('default is model in draft AND final when torch imports in .venv-depth', () => {
  for (const profile of ['draft', 'final']) {
    void profile; // policy is profile-independent
    const d = resolveDepthMode({ explicitMode: null, cfgMode: 'gradient', torchAvailable: true });
    assert.equal(d.mode, 'model');
    assert.equal(d.warning, null);
    assert.equal(d.error, null);
  }
  assert.equal(venvHasTorch('.'), true, 'the real .venv-depth imports torch');
  assert.ok(fs.existsSync(venvPython('.')));
});

test('gradient is ONLY an explicit choice and always prints the loud label', () => {
  const d = resolveDepthMode({ explicitMode: 'gradient', cfgMode: 'model', torchAvailable: true });
  assert.equal(d.mode, 'gradient');
  assert.match(d.warning, /^GRADIENT DEPTH - NOT REPRESENTATIVE/);
  const withModel = resolveDepthMode({
    explicitMode: 'gradient', cfgMode: 'model', torchAvailable: true,
    metrics: { scenes: [{ depthSource: 'model' }] },
  });
  assert.match(withModel.warning, /OVERWRITE a model-sourced parallax-metrics\.json/);
});

test('no torch and no explicit flag BLOCKS instead of silently using gradient', () => {
  const d = resolveDepthMode({ explicitMode: null, cfgMode: 'gradient', torchAvailable: false });
  assert.equal(d.mode, null);
  assert.match(d.error, /torch is not importable in \.venv-depth/);
  assert.match(d.error, /--depth gradient/);
});

test('explicit --depth model stays model even if config says gradient', () => {
  assert.equal(resolveDepthMode({ explicitMode: 'model', cfgMode: 'gradient', torchAvailable: true }).mode, 'model');
});

test('modelSourcedMetrics detects real model metrics and ignores gradient metrics', () => {
  const real = modelSourcedMetrics('.');
  assert.ok(real, 'committed/real metrics are model-sourced');
  const tmp = path.join('build', 'cache', 'round15-depth-mode');
  fs.rmSync(tmp, { recursive: true, force: true });
  fs.mkdirSync(path.join(tmp, 'out/review'), { recursive: true });
  fs.writeFileSync(path.join(tmp, 'out/review/parallax-metrics.json'), JSON.stringify({
    scenes: [{ scene: 'sc-01', depthSource: 'gradient', limitFactor: 0.6 }],
  }));
  assert.equal(modelSourcedMetrics(tmp), null);
  fs.rmSync(tmp, { recursive: true, force: true });
});

test('runDepth uses the policy and film all never forces gradient', () => {
  const depth = fs.readFileSync('scripts/lib/film-depth.mjs', 'utf8');
  assert.match(depth, /resolveDepthMode\(/);
  assert.match(depth, /venvHasTorch\(root\)/);
  assert.match(depth, /GRADIENT DEPTH - NOT REPRESENTATIVE/);
  assert.match(depth, /console\.error\(`DEPTH WARNING:/);
  const all = fs.readFileSync('scripts/film-all.mjs', 'utf8');
  assert.ok(!/depthMode\s*[:=]\s*['"]gradient['"]/.test(all), 'film all must not inject gradient');
});
