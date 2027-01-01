/**
 * @fileoverview Tests for optional story metadata and non-mutating story lint.
 */

'use strict';

import test from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import { validateStory, lintStory } from '../src/core/story.js';

function baseStory(overrides = {}) {
  return {
    title: 'Test Story',
    genre: 'historical',
    theme: 'Testing',
    tone: 'epic',
    language: 'en',
    characters: ['reach'],
    scenes: [
      { id: 's1', name: 'Scene 1', dur: 5, dialogue: [{ speaker: 'reach', text: 'Hello', subtitle: 'Hello' }] },
      { id: 's2', name: 'Scene 2', dur: 5, dialogue: [{ speaker: 'reach', text: 'World', subtitle: 'World' }] },
    ],
    ...overrides,
  };
}

test('validateStory accepts optional professional metadata when valid', () => {
  const story = baseStory({
    logline: 'A builder king restores water to an empire.',
    synopsis: 'A short synopsis.',
    targetAudience: 'General audience',
    perspective: 'third-person',
    classification: 'historical-fiction',
    emotionalArc: 'hopeful to triumphant',
    durationSec: 10,
    tags: ['history', 'khmer'],
    storyBeats: ['intro', 'conflict', 'resolution'],
    acts: [{ name: 'Act I', summary: 'Setup' }, { name: 'Act II', summary: 'Resolution' }],
  });
  assert.strictEqual(validateStory(story), true);
});

test('validateStory rejects invalid optional metadata types', () => {
  assert.throws(() => validateStory(baseStory({ logline: '' })), /logline/);
  assert.throws(() => validateStory(baseStory({ durationSec: 0 })), /durationSec/);
  assert.throws(() => validateStory(baseStory({ durationSec: -1 })), /durationSec/);
  assert.throws(() => validateStory(baseStory({ tags: ['ok', ''] })), /tags/);
  assert.throws(() => validateStory(baseStory({ storyBeats: [1] })), /storyBeats/);
  assert.throws(() => validateStory(baseStory({ acts: ['bad'] })), /act/);
  assert.throws(() => validateStory(baseStory({ acts: [{ name: '' }] })), /act/);
});

test('existing shipped stories still validate after metadata enhancement', () => {
  const storiesDir = path.resolve('src', 'stories');
  const files = fs.readdirSync(storiesDir).filter((f) => f.endsWith('.json') && !f.endsWith('.motion.json'));
  for (const f of files) {
    const story = JSON.parse(fs.readFileSync(path.join(storiesDir, f), 'utf8'));
    if (story.style === 'illustrated') continue;
    assert.strictEqual(validateStory(story), true, `${f} should remain valid`);
  }
});

test('lintStory is non-mutating and returns actionable report', () => {
  const story = baseStory({
    durationSec: 120,
    scenes: [
      { id: 's1', name: 'Scene 1', dur: 40, dialogue: [{ speaker: 'reach', text: 'A long line '.repeat(20) }] },
      { id: 's1', name: 'Scene 2', dur: 40, dialogue: [] },
    ],
  });
  const before = JSON.stringify(story);
  const report = lintStory(story);
  assert.deepStrictEqual(JSON.parse(JSON.stringify(story)), JSON.parse(before));
  assert.ok(Array.isArray(report.warnings));
  assert.ok(Array.isArray(report.info));
  assert.ok(report.warnings.some((w) => w.includes('Duplicate scene id')));
  assert.ok(report.warnings.some((w) => w.includes('durationSec')));
  assert.ok(report.warnings.some((w) => w.includes('very long')));
  assert.ok(report.info.some((w) => w.includes('no subtitle field')));
});

test('lintStory reports short/abrupt stories with info for missing planning metadata', () => {
  const report = lintStory(baseStory({ scenes: [{ id: 's1', name: 'Only', dur: 2, dialogue: [{ speaker: 'reach', text: 'Hi', subtitle: 'Hi' }] }] }));
  assert.ok(report.warnings.some((w) => w.includes('fewer than 2 scenes')));
  assert.ok(report.warnings.some((w) => w.includes('too short')));
  assert.ok(report.info.some((w) => w.includes('logline')));
});
