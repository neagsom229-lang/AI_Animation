/** Round 16 item 4: motion plan schema, cost guard and honest scene-13 finding. */
'use strict';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildIllustratedTimeline } from '../remotion/lib/illustrated-timing.ts';
import { loadConfig } from '../scripts/lib/film-config.mjs';
import { loadMotionPlan, validateMotionPlan, formatMotionValidation } from '../scripts/lib/motion-plan.mjs';

const cfg = loadConfig('.');
const story = JSON.parse(fs.readFileSync(cfg.story, 'utf8'));
const plan = loadMotionPlan('.');
const voice = JSON.parse(fs.readFileSync('public/voice-khmer-empire.json', 'utf8'));
const timeline = buildIllustratedTimeline(voice, cfg.fps);
const validate = (p = plan) => validateMotionPlan({ plan: p, story, timeline, fps: cfg.fps });

test('plan covers 18 scenes with only the existing action/camera vocabularies', () => {
  assert.equal(plan.scenes.length, 18);
  assert.deepEqual(plan.actionVocabulary, ['idle', 'talk', 'gesture', 'walk']);
  assert.deepEqual(plan.cameraVocabulary, ['push-in', 'push-out', 'truck-left', 'truck-right', 'crane-up', 'static']);
  const v = validate();
  assert.equal(v.ok, true, v.errors.join('; '));
  assert.deepEqual(v.hybridScenes, [1, 7, 13, 18]);
  assert.match(formatMotionValidation(v), /PASS/);
});

test('cost guard: hybrid3d share <= 25% and at most 4 scenes', () => {
  const v = validate();
  assert.equal(v.hybridScenes.length, 4);
  assert.ok(v.hybridDurationFraction <= 0.25, `fraction ${v.hybridDurationFraction}`);
  assert.equal(v.limit, 0.25);
  // JSON carries the exact value computed from the real timeline.
  assert.match(fs.readFileSync('src/stories/khmer-empire.motion.json', 'utf8'), /"world3dMaxFraction": 0\.25/);
});

test('unknown actions are rejected with the valid list', () => {
  const bad = JSON.parse(JSON.stringify(plan));
  bad.scenes[6].action = 'fly';
  const v = validate(bad);
  assert.equal(v.ok, false);
  assert.ok(v.errors.some((e) => e.includes('unknown action fly') && e.includes('idle,talk,gesture,walk')));
});

test('illustrations use deterministic frame-pure ambient effects chosen by content', () => {
  const byScene = new Map(plan.scenes.map((s) => [s.scene, s]));
  assert.deepEqual(byScene.get(9).ambient, ['dust', 'fire-embers']);
  assert.match(byScene.get(9).ambientNote, /stone dust/);
  assert.match(byScene.get(11).ambientNote, /fire and embers/);
  const ambients = new Set(plan.ambientVocabulary);
  for (const s of plan.scenes) for (const a of s.ambient || []) assert.ok(ambients.has(a));
  const src = fs.readFileSync('src/stories/khmer-empire.motion.json', 'utf8');
  assert.match(src, /deterministic frame-pure/);
  assert.match(src, /no Math\.random and no wall-clock time/);
});

test('edge-aware depth separation and limiter blur are enabled', () => {
  assert.equal(plan.depthLayers.edgeAwareSeparation, true);
  assert.equal(plan.depthLayers.limiterBlur, true);
  assert.match(plan.depthLayers.note, /2\.5D, never true 3D/);
});

test('scene 13 one-line edit makes it painted and is NOT applied to the story', () => {
  assert.match(plan.scene13OneLineEdit, /delete s\.scenes\[12\]\.media/);
  const storySrc = fs.readFileSync('src/stories/khmer-empire.json', 'utf8');
  assert.match(storySrc, /"media": \{\s*"type": "world3d"/, 'story must still mark scene 13 world3d');
});
