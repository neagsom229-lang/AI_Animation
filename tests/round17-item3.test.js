/** Round 17 item 3: narration readability report, no story edits. */
'use strict';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { sentences, wordMetrics, narrationRow, formatReport, HARD_TO_SPEAK_WORDS } from '../scripts/film-narration.mjs';

const storyPath = 'src/stories/khmer-empire.json';
const story = JSON.parse(fs.readFileSync(storyPath, 'utf8'));
const sha = () => crypto.createHash('sha256').update(fs.readFileSync(storyPath)).digest('hex');

test('sentences handles western and Khmer enders', () => {
  assert.deepEqual(sentences('One. Two! Three?'), ['One.', 'Two!', 'Three?']);
  assert.deepEqual(sentences('មួយ។ ពីរ។'), ['មួយ។', 'ពីរ។']);
});

test('wordMetrics counts whitespace words and Khmer script runs', () => {
  assert.equal(wordMetrics('one two three').words, 3);
  assert.equal(wordMetrics('one two three').effectiveWords, 3);
  const km = wordMetrics('ក្រុមហ៊ុនធំ តូច');
  assert.equal(km.words, 2);
  assert.equal(km.khmerRuns, 2);
});

test('narrationRow reports chars, estimated seconds, longest sentence and flag', () => {
  const r = narrationRow(story.scenes[1], 1);
  assert.equal(r.scene, 2);
  assert.equal(r.chars, [...(story.scenes[1].narration.en || '')].length);
  assert.ok(r.estimatedSeconds > 0);
  assert.ok(r.longestSentence.length > 0);
  assert.equal(typeof r.hardToSpeak, 'boolean');
  const long = narrationRow({ id: 'x', narration: { en: `${'word '.repeat(30)}. short.` } }, 0);
  assert.equal(long.hardToSpeak, true);
  assert.equal(HARD_TO_SPEAK_WORDS, 25);
});

test('formatReport marks HARD TO SPEAK and says report only', () => {
  const rows = story.scenes.map(narrationRow);
  const text = formatReport(rows);
  assert.match(text, /REPORT ONLY/);
  assert.match(text, /chars/);
  assert.match(text, /est\.s/);
  assert.match(text, /longest sentence/);
  assert.match(text, /hard-to-speak \(>25 words\)/);
  assert.match(text, /Nothing was rewritten or reviewed/);
  assert.equal((text.match(/^scene\s+id/gm) || []).length, 1);
});

test('real film narration check is read-only', () => {
  const before = sha();
  const r = spawnSync(process.execPath, ['scripts/film.mjs', 'narration', 'check'], { encoding: 'utf8' });
  assert.equal(r.status, 0, (r.stderr || '').slice(-400));
  assert.match(r.stdout, /NARRATION READABILITY/);
  assert.equal(sha(), before, 'report must not change the story');
});
