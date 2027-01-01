/** Round 16 item 3: review wizard writes only typed answers; quit/resume. */
'use strict';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { loadConfig } from '../scripts/lib/film-config.mjs';
import {
  parseArgs, parseWizardAnswer, wizardSceneText, runWizard,
  readWizardState, writeWizardState,
} from '../scripts/film-review.mjs';

const TMP = path.join('build', 'cache', 'round16-wizard');

function fixture() {
  fs.rmSync(TMP, { recursive: true, force: true });
  fs.mkdirSync(path.join(TMP, 'assets-src/illustrations'), { recursive: true });
  fs.writeFileSync(path.join(TMP, 'film.config.json'), JSON.stringify(loadConfig('.'), null, 2));
  const full = JSON.parse(fs.readFileSync('src/stories/khmer-empire.json', 'utf8'));
  const story = { ...full, scenes: full.scenes.slice(0, 3) };
  const manifest = { scenes: [1, 2, 3].map((n) => ({
    scene: n, file: `assets-src/illustrations/scene-0${n}.png`,
    sourceWidth: 1024, sourceHeight: 559,
    phash: n === 1 ? '0'.repeat(64) : (n === 2 ? '1'.repeat(32) + '0'.repeat(32) : '0'.repeat(32) + '1'.repeat(32)),
    sha256: `hash-${n}`,
  })) };
  fs.writeFileSync(path.join(TMP, 'assets-src/illustrations/manifest.json'), JSON.stringify(manifest, null, 2));
  return { root: TMP, cfg: loadConfig(TMP), story, manifest };
}

test('wizard CLI mode parses', () => {
  assert.equal(parseArgs(['wizard']).mode, 'wizard');
  assert.equal(parseArgs(['wizard', '--reviewer', 'me']).reviewer, 'me');
});

test('typed answers are parsed strictly; nothing is inferred', () => {
  assert.deepEqual(parseWizardAnswer('y clear y'), {
    quit: false, matchesNarration: true, watermarkCheck: true, reviewed: true,
  });
  assert.deepEqual(parseWizardAnswer('n visible n'), {
    quit: false, matchesNarration: false, watermarkCheck: false, reviewed: false,
  });
  assert.deepEqual(parseWizardAnswer('q'), { quit: true });
  assert.throws(() => parseWizardAnswer('y clear'), /Answer as/);
  assert.throws(() => parseWizardAnswer('maybe clear y'), /y or n/);
  assert.throws(() => parseWizardAnswer('y blurry y'), /clear or visible/);
});

test('wizard prompt shows image path, narration, size and duplicate flag', () => {
  const { cfg, story, manifest } = fixture();
  const text = wizardSceneText({ cfg, story, manifest, scene: 2 });
  assert.match(text, /scene 2 \/ 3/);
  assert.match(text, /image: assets-src\/illustrations\/scene-02\.png/);
  assert.match(text, /size: 1024 x 559 px/);
  assert.match(text, /narration \(en\): .*\S/);
  assert.match(text, /duplicate: none/);
});

test('wizard quits and resumes; only typed flags are written', async () => {
  const { root, cfg, story, manifest } = fixture();
  const answers = ['y clear y', 'q'];
  let idx = 0;
  const r1 = await runWizard({ root, cfg, story, manifest, ask: async () => answers[idx++] });
  assert.equal(r1.quit, true);
  assert.equal(r1.completed, 1);
  const state = readWizardState(root);
  assert.deepEqual(state.completed, [1]);
  assert.equal(state.lastScene, 2);
  let man = JSON.parse(fs.readFileSync(path.join(root, 'assets-src/illustrations/manifest.json'), 'utf8'));
  assert.equal(man.scenes[0].reviewed, true);
  assert.equal(man.scenes[1].reviewed, undefined, 'quit wrote nothing for scene 2');
  assert.deepEqual(man.scenes[0].review.changed, ['matchesNarration', 'watermarkCheck', 'reviewed']);

  const r2 = await runWizard({ root, cfg, story, manifest, ask: async () => 'n visible n' });
  assert.equal(r2.quit, false);
  assert.equal(r2.completed, 3, 'resumed and finished scenes 2 and 3');
  man = JSON.parse(fs.readFileSync(path.join(root, 'assets-src/illustrations/manifest.json'), 'utf8'));
  assert.equal(man.scenes[1].reviewed, false);
  assert.equal(man.scenes[1].matchesNarration, false);
  assert.equal(man.scenes[1].watermarkCheck, false);
  assert.equal(man.scenes[2].reviewed, false);
  assert.equal(readWizardState(root).completed.length, 3);
});

test('state file is written only through the wizard path', () => {
  const { root } = fixture();
  writeWizardState(root, { completed: [1], lastScene: 1 });
  const p = path.join(root, 'out/review/wizard-state.json');
  assert.ok(fs.existsSync(p));
  assert.match(fs.readFileSync(p, 'utf8'), /"completed": \[/);
});

test('no code except film-review.mjs may set review flags or licence', () => {
  const dirs = ['scripts', 'scripts/lib'];
  for (const d of dirs) {
    for (const f of fs.readdirSync(d).filter((x) => x.endsWith('.mjs'))) {
      if (f === 'film-review.mjs') continue;
      const src = fs.readFileSync(path.join(d, f), 'utf8');
      assert.ok(!/\.(reviewed|matchesNarration|watermarkCheck)\s*=\s*true/.test(src), `${d}/${f} sets a review flag TRUE`);
      assert.ok(!/intake\.licenseTermsUrl\s*=/.test(src), `${d}/${f} sets the licence`);
    }
  }
});
