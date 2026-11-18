/** Round 16 item 5: film final refuses while blockers exist; checks are real. */
'use strict';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
import { loadConfig } from '../scripts/lib/film-config.mjs';
import { finalDecision, verifyOutput, probeOutput } from '../scripts/film-final.mjs';

const cfg = loadConfig('.');
const story = JSON.parse(fs.readFileSync(cfg.story, 'utf8'));

test('finalDecision never runs with blockers', () => {
  const gates = [{ name: 'duplicates', status: 'BLOCK' }, { name: 'resolution', status: 'BLOCK' }];
  const r = finalDecision({ blockers: 2, gates });
  assert.equal(r.run, false);
  assert.match(r.reason, /duplicates, resolution/);
  const ok = finalDecision({ blockers: 0, gates: [] });
  assert.equal(ok.run, true);
});

test('verifyOutput checks resolution, codec, duration, loudness and silence', () => {
  const fakeTimeline = { durationInFrames: 300, scenes: [] };
  const r = verifyOutput({
    root: '.', cfg, story, voiceData: { scenes: [] }, fps: 30, fpsTimeline: fakeTimeline,
    outFile: 'out/khmer-empire.mp4', loudnessI: '{"input_i":"-16.0"}', silences: 'none',
    probe: () => ({ ok: true, width: 1920, height: 1080, codec: 'h264', frames: 300, duration: 10 }),
  });
  assert.equal(r.ok, true);
  assert.deepEqual(r.checks.map((c) => c.name), [
    'resolution 1920x1080', 'codec h264', 'duration vs timeline', 'loudness -16 LUFS', 'no long silence gap',
  ]);
  assert.equal(r.stamp.checks.length, 5);
  assert.equal(r.stamp.scenes.length, 18);
  assert.ok(r.stamp.story.includes('khmer-empire'));
});

test('verifyOutput fails loudly on wrong resolution or long silence', () => {
  const bad = verifyOutput({
    root: '.', cfg, story, voiceData: { scenes: [] }, fps: 30, fpsTimeline: { durationInFrames: 300, scenes: [] },
    outFile: 'x', loudnessI: '-16.0', silences: 'silence_start: 1\nsilence_end: 9 | silence_duration: 8',
    probe: () => ({ ok: true, width: 1280, height: 720, codec: 'h264', frames: 300, duration: 10 }),
  });
  assert.equal(bad.ok, false);
  assert.ok(bad.checks.some((c) => !c.ok && c.name.includes('resolution')));
  assert.ok(bad.checks.some((c) => !c.ok && c.name.includes('silence')));
});

test('real film final refuses (no 1080p render started)', () => {
  const r = spawnSync(process.execPath, ['scripts/film.mjs', 'final'], { encoding: 'utf8' });
  const out = `${r.stdout || ''}${r.stderr || ''}`;
  assert.equal(r.status, 1, out.slice(-600));
  assert.match(out, /FILM FINAL: REFUSED/);
  assert.match(out, /FINAL blocker/);
  assert.match(out, /FIX \(one action\):/);
  assert.ok(!/rendering 1080p/.test(out), 'must not start a render');
});

test('probeOutput uses the bundled ffprobe on a real draft MP4', () => {
  const p = probeOutput('out/drafts/2026-11-18T03-58-14-790Z/khmer-empire-DRAFT-NOT-RELEASABLE.mp4');
  assert.equal(p.ok, true);
  assert.equal(p.codec, 'h264');
  assert.ok(p.duration > 0);
});
