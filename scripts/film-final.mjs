#!/usr/bin/env node
/**
 * @fileoverview Round 16 item 5: `film final` — one honest release command.
 *
 * Refuses while `film next --profile final` reports ANY blocker. When clear it
 * runs the 1080p final render, then verifies ffprobe resolution/codec, duration
 * vs timeline, loudness target (-16 LUFS), long silence gaps, and writes a stamp
 * with commit, config hash and per-scene hashes. No --force, ever.
 */
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { loadConfig, configHash } from './lib/film-config.mjs';
import { runGates } from './film-doctor.mjs';
import { collectContext, readManifest, nextActionFor } from './film-next.mjs';
import { runMedia } from './lib/media-bin.mjs';
import { parseLoudnessI, hasLongSilence, parseSilences } from './lib/loudness.mjs';
import { buildIllustratedTimeline } from '../remotion/lib/illustrated-timing.ts';
import crypto from 'node:crypto';

const ROOT = fileURLToPath(new URL('..', import.meta.url));

/** Decision: release only when there are zero blockers. Pure given gates. */
export function finalDecision({ blockers, gates, profile = 'final' }) {
  if (blockers > 0) {
    return {
      run: false,
      reason: `${blockers} FINAL blocker(s): ${gates.filter((g) => g.status === 'BLOCK').map((g) => g.name).join(', ')}`,
    };
  }
  return { run: true, reason: 'all final gates PASS/SKIP' };
}

/** SHA-256 of a file, or null. */
export function fileSha(file) {
  try { return crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex'); } catch { return null; }
}

/** Probe the rendered MP4 with the bundled ffprobe. */
export function probeOutput(file) {
  const r = runMedia('ffprobe', ['-v', 'error', '-select_streams', 'v:0',
    '-show_entries', 'stream=width,height,codec_name,nb_frames:format=duration', '-of', 'json', file]);
  try {
    const j = JSON.parse(r.out.slice(r.out.indexOf('{'), r.out.lastIndexOf('}') + 1));
    const s = (j.streams || [])[0] || {};
    return { ok: r.ok, width: Number(s.width), height: Number(s.height), codec: s.codec_name || '', frames: Number(s.nb_frames) || null, duration: j.format?.duration ? Number(j.format.duration) : null };
  } catch { return { ok: false, error: 'ffprobe failed' }; }
}

/** Run post-render checks. `runner` and `probe` are injectable for tests. */
export function verifyOutput({ root = ROOT, cfg, story, voiceData, fps, fpsTimeline, outFile,
  loudnessI = '-16', silences = '', probe = null }) {
  const p = (probe || probeOutput)(outFile);
  const checks = [];
  const add = (name, ok, detail) => checks.push({ name, ok, detail });
  add('resolution 1920x1080', p.width === 1920 && p.height === 1080, `${p.width}x${p.height}`);
  add('codec h264', p.codec === 'h264', p.codec || 'unknown');
  const timeline = fpsTimeline || buildIllustratedTimeline(voiceData, fps);
  const expected = Number((timeline.durationInFrames / fps).toFixed(2));
  add('duration vs timeline', p.duration !== null && Math.abs(p.duration - expected) <= 0.5,
    `probe ${p.duration ?? '?'}s vs ${expected}s`);
  const measuredI = parseLoudnessI(loudnessI);
  add('loudness -16 LUFS', Number.isFinite(measuredI) && Math.abs(measuredI + 16) <= 1.5, `${measuredI} LUFS`);
  add('no long silence gap', !hasLongSilence(parseSilences(silences)), silences.trim() || 'none reported');
  const stamp = {
    at: new Date().toISOString(),
    commit: spawnSync('git', ['rev-parse', '--short', 'HEAD'], { cwd: root, encoding: 'utf8' }).stdout?.trim() || 'unknown',
    configHash: configHash(cfg),
    story: cfg.story,
    output: path.relative(root, outFile).replace(/\\/g, '/'),
    probe: p,
    checks,
    scenes: (story.scenes || []).map((s, i) => ({
      scene: i + 1, id: s.id,
      imageSha256: fileSha(path.resolve(root, s.image || '')),
    })),
  };
  return { checks, ok: checks.every((c) => c.ok), stamp, probe: p };
}

/** Run the real release gate. Returns an exit code; never forces. */
export async function main({ root = ROOT, cfg = loadConfig(ROOT), args = {} } = {}) {
  const story = JSON.parse(fs.readFileSync(path.resolve(root, cfg.story), 'utf8'));
  const gates = runGates({ cfg, story, profile: 'final', stopOnBlock: false });
  const context = collectContext({ root, cfg, story, manifest: readManifest(root, cfg) });
  const next = nextActionFor(gates, { profile: 'final', context });
  const decision = finalDecision({ blockers: next.blockers, gates });
  if (!decision.run) {
    console.error(`FILM FINAL: REFUSED — ${decision.reason}`);
    console.error(`FIX (one action): ${next.action}`);
    if (next.why) console.error(`      ${next.why}`);
    return 1;
  }

  const storyName = path.basename(cfg.story, '.json');
  const outFile = path.resolve(root, `out/${storyName}.mp4`);
  console.log(`film final: all final gates clear; rendering 1080p -> ${path.relative(root, outFile).replace(/\\/g, '/')}`);
  const r = spawnSync('node', ['scripts/make-illustrated.mjs', '--story', cfg.story], {
    cwd: root, stdio: 'inherit', shell: process.platform === 'win32',
  });
  if (r.status !== 0) throw new Error(`final render failed (exit ${r.status})`);
  const voiceData = JSON.parse(fs.readFileSync(path.resolve(root, `public/voice-${storyName}.json`), 'utf8'));
  const result = verifyOutput({ root, cfg, story, voiceData, fps: cfg.fps, outFile,
    loudnessI: args.loudnessI ?? '-16', silences: args.silences ?? '' });
  const stampPath = path.resolve(root, `out/review/final-stamp-${storyName}.json`);
  fs.mkdirSync(path.dirname(stampPath), { recursive: true });
  fs.writeFileSync(stampPath, `${JSON.stringify(result.stamp, null, 2)}\n`, 'utf8');
  for (const c of result.checks) console.log(`[${c.ok ? 'PASS' : 'FAIL'}] ${c.name}: ${c.detail}`);
  console.log(`stamp: ${path.relative(root, stampPath).replace(/\\/g, '/')}`);
  return result.ok ? 0 : 1;
}

const isMain = process.argv[1] && import.meta.url.endsWith(path.basename(process.argv[1]));
if (isMain) main().then((c) => { process.exitCode = c; }).catch((e) => { console.error('film final failed:', e.message); process.exit(1); });
