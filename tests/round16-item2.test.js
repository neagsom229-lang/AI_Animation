/** Round 16 item 2: optional Real-ESRGAN upscale, explicit acceptance, honest compare. */
'use strict';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { loadConfig } from '../scripts/lib/film-config.mjs';
import {
  detectUpscaler, upscaleInstallSteps, buildUpscaleCompare, upscaleScene, inboxSource,
} from '../scripts/lib/film-upscale.mjs';
import { parseArgs as reviewArgs, reviewScene } from '../scripts/film-review.mjs';

const TMP = path.join('build', 'cache', 'round16-upscale');

function fixture() {
  fs.rmSync(TMP, { recursive: true, force: true });
  fs.mkdirSync(path.join(TMP, 'assets-src/inbox'), { recursive: true });
  fs.mkdirSync(path.join(TMP, 'assets-src/illustrations'), { recursive: true });
  fs.writeFileSync(path.join(TMP, 'assets-src/inbox/scene-2.png'), 'inbox-bytes');
  fs.writeFileSync(path.join(TMP, 'assets-src/illustrations/scene-02.png'), 'old-normalized');
  fs.writeFileSync(path.join(TMP, 'film.config.json'), JSON.stringify(loadConfig('.'), null, 2));
  fs.writeFileSync(path.join(TMP, 'assets-src/illustrations/manifest.json'), JSON.stringify({
    scenes: [{ scene: 2, file: 'assets-src/illustrations/scene-02.png', sourceWidth: 1024, upscaled: false }],
  }, null, 2));
  return { root: TMP, cfg: loadConfig(TMP), data: { storyName: 'khmer-empire', story: { scenes: [ {}, {} ] } } };
}

test('Real-ESRGAN is NOT installed here; license text is verified, never invented', () => {
  assert.equal(detectUpscaler().found, false);
  const steps = upscaleInstallSteps().join('\n');
  assert.match(steps, /BSD-3-Clause/);
  assert.match(steps, /https:\/\/raw\.githubusercontent\.com\/xinntao\/Real-ESRGAN\/master\/LICENSE/);
  assert.match(steps, /realesrgan-ncnn-vulkan --version/);
});

test('inboxSource finds the user file without renaming it', () => {
  const { root, cfg } = fixture();
  const src = inboxSource(root, cfg, 2);
  assert.ok(src.endsWith(path.join('inbox', 'scene-2.png')));
  assert.equal(fs.readFileSync(src, 'utf8'), 'inbox-bytes');
  assert.equal(inboxSource(root, cfg, 3), null);
});

test('upscale reads inbox, writes ONLY illustrations and marks pending acceptance', async () => {
  const { root, cfg, data } = fixture();
  const logs = [];
  const graph = { log: (m) => logs.push(m) };
  const r = await upscaleScene({
    cfg, data, graph, root, sceneNo: 2,
    detect: () => ({ found: true, exe: 'fake-esrgan' }),
    runner: (exe, argv) => {
      assert.equal(exe, 'fake-esrgan');
      fs.writeFileSync(argv[argv.indexOf('-o') + 1], 'UPSCALED-BYTES');
      return { status: 0 };
    },
  });
  assert.equal(r.target, 'assets-src/illustrations/scene-02.png');
  assert.equal(fs.readFileSync(path.join(root, 'assets-src/inbox/scene-2.png'), 'utf8'), 'inbox-bytes', 'inbox untouched');
  assert.equal(fs.readFileSync(path.join(root, 'assets-src/illustrations/scene-02.png'), 'utf8'), 'UPSCALED-BYTES');
  const man = JSON.parse(fs.readFileSync(path.join(root, 'assets-src/illustrations/manifest.json'), 'utf8'));
  assert.equal(man.scenes[0].upscaled, true);
  assert.equal(man.scenes[0].upscaleAccepted, false);
  assert.match(logs.join('\n'), /BSD-3-Clause/);
  assert.ok(fs.existsSync(path.join(root, 'out/review/upscale-compare.html')));
});

test('compare sheet labels invented detail and pending acceptance', () => {
  const { root } = fixture();
  const rel = buildUpscaleCompare({ root, manifest: { scenes: [{ scene: 2, upscaled: true, upscaler: 'realesrgan-x4plus', upscaleAccepted: false }] } });
  assert.equal(rel, 'out/review/upscale-compare.html');
  const html = fs.readFileSync(path.join(root, rel), 'utf8');
  assert.match(html, /INVENTED DETAIL POSSIBLE/);
  assert.match(html, /AWAITING film review --accept-upscale yes/);
});

test('only film review --accept-upscale sets upscaleAccepted', () => {
  const a = reviewArgs(['--scene', '2', '--accept-upscale', 'yes']);
  assert.equal(a.acceptUpscale, true);
  assert.throws(() => reviewArgs(['--accept-upscale', 'maybe']), /must be yes or no/);
  const { root } = fixture();
  const r = reviewScene({ root, scene: 2, acceptUpscale: true, reviewer: 'tester' });
  assert.deepEqual(r.changed, ['upscaleAccepted']);
  const man = JSON.parse(fs.readFileSync(path.join(root, 'assets-src/illustrations/manifest.json'), 'utf8'));
  assert.equal(man.scenes[0].upscaleAccepted, true);
  assert.equal(man.scenes[0].reviewed, undefined, 'no other flag was set');
});

test('final render blocks an unaccepted upscale; draft does not', () => {
  const src = fs.readFileSync('scripts/make-illustrated.mjs', 'utf8');
  assert.match(src, /e\.upscaled === true && e\.upscaleAccepted !== true/);
  assert.match(src, /FINAL RENDER BLOCKED: \$\{pending\.length\} upscaled scene/);
  assert.match(src, /if \(!args\.draft\) \{[\s\S]*upscaleAccepted/);
});
