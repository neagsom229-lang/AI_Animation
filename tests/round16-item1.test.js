/** Round 16 item 1: image pack and read-only inbox check. */
'use strict';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { loadConfig } from '../scripts/lib/film-config.mjs';
import {
  parseArgs, buildPack, writePack, aspectDeviation, checkImages, formatCheck, eraFor,
} from '../scripts/film-images.mjs';

const story = JSON.parse(fs.readFileSync('src/stories/khmer-empire.json', 'utf8'));
const promptsDoc = fs.readFileSync('docs/ILLUSTRATION_PROMPTS.md', 'utf8');
const cfg = loadConfig('.');

function inboxHashes() {
  const dir = 'assets-src/inbox';
  return fs.readdirSync(dir).filter((f) => /\.png$/i.test(f)).sort().map((f) =>
    `${f}:${crypto.createHash('sha256').update(fs.readFileSync(path.join(dir, f))).digest('hex')}`).join('\n');
}

test('images CLI parses pack/check and --scene', () => {
  assert.deepEqual(parseArgs(['pack']), { mode: 'pack', scene: null, outDir: 'out/images-pack' });
  assert.equal(parseArgs(['check', '--scene', '9']).scene, 9);
  assert.throws(() => parseArgs(['check', '--scene', '0']), /positive scene number/);
  assert.throws(() => parseArgs([]), /Usage/);
});

test('pack has 18 prompts + style header + consistency guide with era fixed per scene', () => {
  const { files, eras } = buildPack({ story, promptsDoc });
  assert.equal(files.length, 20);
  assert.equal(eras.find((e) => e.scene === 2).era.includes('9th-century'), true);
  assert.equal(eras.find((e) => e.scene === 15).era.includes('late 13th-century'), true);
  assert.equal(eras.find((e) => e.scene === 12).era.includes('12th-century'), true);
  const s2 = files.find((f) => f.rel === 'scene-2.txt').text;
  assert.match(s2, /FILENAME: scene-2\.png/);
  assert.match(s2, /TARGET: >= 1920x1080 px, 16:9/);
  assert.match(s2, /NARRATION \(en\): .*\S/);
  assert.match(s2, /NARRATION \(km\): .*\S/);
  const style = files.find((f) => f.rel === 'STYLE.md').text;
  assert.match(style, /12th century ONLY where the narration places it there/);
  const guide = files.find((f) => f.rel === 'CONSISTENCY.md').text;
  assert.match(guide, /SAME tool and SAME session/);
  assert.match(guide, /scene-4\.png.*style reference/);
});

test('eraFor keeps 12th century only where it fits', () => {
  assert.match(eraFor('Detailed painterly historical illustration, 12th-century Angkorian Khmer Empire, ...'), /12th-century/);
  assert.match(eraFor('Detailed painterly historical illustration, 9th-century Angkorian Khmer Empire (802), ...'), /9th-century/);
});

test('pack writes real files without touching the inbox', () => {
  const outDir = path.join('build', 'cache', 'round16-pack');
  fs.rmSync(outDir, { recursive: true, force: true });
  const before = inboxHashes();
  const r = writePack({ root: '.', outDir, story, promptsDoc });
  assert.equal(r.paths.length, 20);
  assert.ok(fs.existsSync(path.join(outDir, 'STYLE.md')));
  assert.ok(fs.existsSync(path.join(outDir, 'scene-18.txt')));
  assert.equal(inboxHashes(), before, 'pack must never touch inbox images');
});

test('aspectDeviation measures exact 16:9 deviation', () => {
  assert.equal(aspectDeviation(1920, 1080), 0);
  assert.ok(Math.abs(aspectDeviation(1024, 559) - 3.042) < 0.01);
  assert.ok(Number.isNaN(aspectDeviation(0, 0)));
});

test('images check is read-only and reports real size, deviation and duplicates', () => {
  const before = inboxHashes();
  const result = checkImages({ root: '.', cfg, story });
  assert.equal(inboxHashes(), before, 'check must never touch inbox images');
  assert.equal(result.rows.length, 18);
  assert.equal(result.groups.length, 3);
  const r9 = result.rows.find((r) => r.scene === 9);
  assert.equal(r9.width, 1024);
  assert.equal(r9.height, 559);
  assert.ok(r9.deviation > 2);
  assert.ok(r9.duplicate.others.includes(10));
  assert.equal(r9.status, 'FAIL');
  assert.match(r9.reasons.join(' '), /duplicate\/near-duplicate/);
  const text = formatCheck(result);
  assert.match(text, /READ-ONLY \(inbox untouched\)/);
  assert.match(text, /FINAL image readiness: 0\/18 PASS/);
});

test('images check --scene filters to one scene', () => {
  const result = checkImages({ root: '.', cfg, story, scene: 9 });
  assert.equal(result.rows.length, 1);
  assert.equal(result.rows[0].scene, 9);
});
