/** Round 19 step 4: fast one-scene preview + watch re-runs only changed scenes. */
'use strict';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { parseArgs, previewKey, formatTiming, PREVIEW_FRAMES, PREVIEW_LABEL } from '../scripts/film-preview-scene.mjs';

const FIX = path.join('build', 'cache', 'round19-preview');

test('preview args require one scene and accept scene=N', () => {
  assert.deepEqual(parseArgs(['--scene', '7']), { scene: 7, help: false });
  assert.equal(parseArgs(['--scene', 'scene=9']).scene, 9);
  assert.throws(() => parseArgs([]), /--scene N is required/);
  assert.equal(PREVIEW_FRAMES, 150);
  assert.match(PREVIEW_LABEL, /PREVIEW-NOT-RELEASABLE/);
});

test('previewKey is content-hash based; changing one image changes only that key', () => {
  fs.rmSync(FIX, { recursive: true, force: true });
  fs.mkdirSync(FIX, { recursive: true });
  const image = path.join(FIX, 'scene-2.png');
  fs.writeFileSync(image, 'A');
  const spec = { id: 'sc-02', image, media: { type: 'illustration' } };
  const t = { id: 'sc-02', durationInFrames: 300 };
  const opt = { sceneNo: 2, spec, t, voiceId: 'km-KH-PisethNeural', limitFactor: 0.9, metric: 0.001 };
  const k1 = previewKey(opt);
  assert.equal(previewKey(opt), k1);
  assert.equal(previewKey({ ...opt, sceneNo: 3 }), previewKey({ ...opt, sceneNo: 3 }));
  fs.writeFileSync(image, 'B');
  assert.notEqual(previewKey(opt), k1, 'changed image must invalidate the preview cache');
  assert.match(k1, /-preview5s$/);
});

test('timing report states cache hit/miss and ms/frame', () => {
  assert.match(formatTiming({ ms: 1500, frames: 150, cached: false, outFile: 'x.mp4', hitRate: '0/1 miss' }), /150f in 1\.5s = 10\.0 ms\/frame/);
  assert.match(formatTiming({ ms: 0, frames: 150, cached: true, outFile: 'x.mp4', hitRate: '1/1 hit' }), /CACHED \(0 rendered\)/);
});

test('bad scene number fails before any render starts', () => {
  const r = spawnSync(process.execPath, ['scripts/film.mjs', 'preview', '--scene', '99'], { encoding: 'utf8' });
  const out = `${r.stdout || ''}${r.stderr || ''}`;
  assert.equal(r.status, 1, out.slice(-500));
  assert.match(out, /not in timeline/);
  assert.ok(!/bundle/.test(out), 'must fail before bundling/rendering');
});

test('watch re-runs preview per changed scene, not the whole film', () => {
  const src = fs.readFileSync('scripts/lib/film-watch-loop.mjs', 'utf8');
  assert.match(src, /for \(const s of scenes\)/);
  assert.match(src, /\['preview', '--story', cfg\.story, '--scene', `scene=\$\{s\}`\]/);
  assert.ok(!/preview', '--story', cfg\.story, '--force'/.test(src));
});
