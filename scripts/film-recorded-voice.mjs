#!/usr/bin/env node
/**
 * @fileoverview Round 17 item 2: recorded narration. NO cloud calls unless the
 * operator explicitly passes --allow-fallback, and then every fallback scene is
 * logged. Reads assets-src/voice/scene-N.wav|mp3 only (never the inbox images).
 */
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { loadConfig } from './lib/film-config.mjs';
import { runMedia, runMediaRaw } from './lib/media-bin.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
export const VOICE_DIR = 'assets-src/voice';
export const TARGET_LUFS = -16;

/** Find the recorded file for a scene. Never renames or converts in place. */
export function findRecorded(root, sceneNo, dir = VOICE_DIR) {
  const base = path.resolve(root, dir);
  if (!fs.existsSync(base)) return null;
  for (const name of [`scene-${sceneNo}`, `scene-${String(sceneNo).padStart(2, '0')}`]) {
    for (const ext of ['wav', 'mp3']) {
      const p = path.join(base, `${name}.${ext}`);
      if (fs.existsSync(p) && fs.statSync(p).size > 0) return p;
    }
  }
  return null;
}

/** 20 Hz peak-normalized RMS envelope from 20 kHz mono s16le PCM. Pure. */
export function envelopeFromPcm(buf, sampleRate = 20000, hz = 20) {
  const frames = Math.floor(buf.length / 2);
  const win = Math.max(1, Math.round(sampleRate / hz));
  const out = [];
  for (let start = 0; start < frames; start += win) {
    let sum = 0; let n = 0;
    for (let i = start; i < Math.min(start + win, frames); i += 1) {
      const v = buf.readInt16LE(i * 2) / 32768;
      sum += v * v; n += 1;
    }
    out.push(n ? Math.sqrt(sum / n) : 0);
  }
  const peak = Math.max(...out, 0);
  return peak > 0 ? out.map((v) => Number((v / peak).toFixed(4))) : out.map(() => 0);
}

/** Parse loudnorm print_format=json output (stderr) -> integrated loudness. */
export function parseLoudnorm(text) {
  const s = String(text || '');
  const a = s.indexOf('{'); const b = s.lastIndexOf('}');
  if (a < 0 || b <= a) return null;
  try {
    const j = JSON.parse(s.slice(a, b + 1));
    const v = Number(j.input_i);
    return Number.isFinite(v) ? v : null;
  } catch { return null; }
}

/** Probe and validate one recorded file; never invents a number. */
export function probeRecorded(file) {
  const q = runMedia('ffprobe', ['-v', 'error', '-select_streams', 'a:0',
    '-show_entries', 'stream=sample_rate:format=duration', '-of', 'json', file]);
  let sampleRate = null; let duration = null;
  try {
    const j = JSON.parse(q.out.slice(q.out.indexOf('{'), q.out.lastIndexOf('}') + 1));
    sampleRate = Number((j.streams || [])[0]?.sample_rate) || null;
    duration = j.format?.duration ? Number(j.format.duration) : null;
  } catch { /* reported as invalid below */ }
  const ln = runMediaRaw('ffmpeg', ['-hide_banner', '-nostats', '-i', file,
    '-af', `loudnorm=I=${TARGET_LUFS}:print_format=json`, '-f', 'null', '-']);
  const loudnessI = parseLoudnorm(`${ln.stdout.toString('utf8')}\n${ln.stderr.toString('utf8')}`);
  const pcm = runMediaRaw('ffmpeg', ['-v', 'error', '-i', file, '-ac', '1', '-ar', '20000', '-f', 's16le', '-']);
  const env = pcm.ok ? envelopeFromPcm(pcm.stdout) : [];
  const reasons = [];
  if (!Number.isFinite(duration) || duration < 0.5) reasons.push(`duration ${duration ?? 'unknown'} < 0.5s`);
  if (!sampleRate || sampleRate < 16000) reasons.push(`sample rate ${sampleRate ?? 'unknown'} < 16000 Hz`);
  if (!Number.isFinite(loudnessI) || Math.abs(loudnessI - TARGET_LUFS) > 1.5) {
    reasons.push(`loudness ${loudnessI ?? 'unknown'} LUFS not within 1.5 of ${TARGET_LUFS}`);
  }
  if (env.length === 0) reasons.push('no PCM envelope decoded');
  return { file, duration, sampleRate, loudnessI, env, ok: reasons.length === 0, reasons };
}

/** Parse CLI args for the recorded-voice command. */
export function parseArgs(argv) {
  const a = { story: null, out: null, json: null, allowFallback: false };
  for (let i = 0; i < argv.length; i += 1) {
    const x = argv[i];
    if (x === '--story' && argv[i + 1]) a.story = argv[++i];
    else if (x === '--out' && argv[i + 1]) a.out = argv[++i];
    else if (x === '--json' && argv[i + 1]) a.json = argv[++i];
    else if (x === '--allow-fallback') a.allowFallback = true;
    else throw new Error(`Unknown: ${x}`);
  }
  return a;
}

export async function main(argv = process.argv.slice(2)) {
  const args = parseArgs(argv);
  const cfg = loadConfig(ROOT);
  const storyRel = args.story || cfg.story;
  const story = JSON.parse(fs.readFileSync(path.resolve(ROOT, storyRel), 'utf8'));
  const storyName = path.basename(storyRel, '.json');
  const voiceDir = path.resolve(ROOT, args.out || `public/voice/${storyName}`);
  const jsonRel = args.json || `public/voice-${storyName}.json`;
  const jsonPath = path.resolve(ROOT, jsonRel);
  fs.mkdirSync(voiceDir, { recursive: true });

  const probeResults = [];
  const manifestScenes = [];
  const missing = [];
  story.scenes.forEach((s, i) => {
    const n = i + 1;
    const src = findRecorded(ROOT, n);
    const narration = s.narration || {};
    const text = narration.km || narration.en || '';
    if (!src) {
      missing.push(n);
      probeResults.push({ scene: n, file: null, ok: false, reasons: [`missing ${VOICE_DIR}/scene-${n}.wav|mp3`] });
      return;
    }
    const p = probeRecorded(src);
    probeResults.push({ scene: n, ...p });
    const ext = path.extname(src);
    const staged = path.join(voiceDir, `scene-${n}-recorded${ext}`);
    fs.copyFileSync(src, staged);
    const relFile = path.relative(path.dirname(jsonPath), staged).replace(/\\/g, '/');
    manifestScenes.push({
      id: s.id, name: s.name || '', dur: Number((p.duration || 0).toFixed(3)),
      duration: Number((p.duration || 0).toFixed(3)),
      voiceSource: 'recorded', voiceFile: path.relative(ROOT, src).replace(/\\/g, '/'),
      sampleRate: p.sampleRate, loudnessI: p.loudnessI, validation: p.ok ? 'PASS' : 'FAIL',
      validationReasons: p.reasons,
      lines: [{ file: relFile, dur: Number((p.duration || 0).toFixed(3)), text, subtitle: narration.en || text, env: p.env, voiceSource: 'recorded' }],
    });
  });

  console.log('RECORDED VOICE CHECK — assets-src/voice/scene-N.wav|mp3 (no cloud calls)');
  for (const p of probeResults) {
    console.log(`scene ${String(p.scene).padStart(2, '0')}: ${p.file ? path.relative(ROOT, p.file).replace(/\\/g, '/') : 'MISSING'} | ${p.ok ? 'PASS' : `FAIL: ${p.reasons.join('; ')}`}`);
  }
  console.log(`missing scenes: ${missing.length ? missing.join(', ') : 'none'}`);

  const bad = probeResults.filter((p) => !p.ok);
  const fallbackScenes = [];
  if (bad.length && !args.allowFallback) {
    throw new Error(`${bad.length} recorded scene(s) failed validation; STOPPING. No cloud fallback was requested. Add --allow-fallback explicitly to permit labelled TTS fallback.`);
  }
  if (bad.length && args.allowFallback) {
    // Explicit, logged fallback. Uses the pinned TTS voice only for bad scenes.
    const fallbackStory = { ...story, scenes: bad.map((p) => story.scenes[p.scene - 1]) };
    const tmpDir = path.resolve(ROOT, 'build/cache/recorded-voice-fallback');
    fs.mkdirSync(tmpDir, { recursive: true });
    const tmpStory = path.join(tmpDir, 'fallback-story.json');
    const tmpJson = path.join(tmpDir, 'fallback-voice.json');
    fs.writeFileSync(tmpStory, `${JSON.stringify(fallbackStory, null, 2)}\n`, 'utf8');
    const r = spawnSync(path.join(ROOT, '.venv-depth/Scripts/python.exe'), [
      'scripts/generate-voice.py', '--story', path.relative(ROOT, tmpStory),
      '--out', voiceDir, '--json', path.relative(ROOT, tmpJson),
      '--voice', cfg.tts.voice || 'km-KH-PisethNeural', '--rate', String(cfg.tts.rate || 0),
    ], { cwd: ROOT, encoding: 'utf8', shell: process.platform === 'win32' });
    if (r.status !== 0) throw new Error(`explicit TTS fallback failed (exit ${r.status}); see output above`);
    const fb = JSON.parse(fs.readFileSync(tmpJson, 'utf8'));
    for (const s of fb.scenes) {
      fallbackScenes.push({ scene: s.id, requested: 'recorded', used: cfg.tts.voice });
      manifestScenes.push({ ...s, voiceSource: 'tts-fallback', validation: 'FALLBACK' });
    }
  }

  const manifest = {
    story: storyRel, title: story.title || '', language: 'km',
    voice: 'recorded', voiceId: 'recorded', provider: 'recorded',
    rate: cfg.tts.rate || 0, allowFallback: Boolean(args.allowFallback),
    missingScenes: missing, fallbackScenes,
    scenes: manifestScenes.sort((a, b) => String(a.id).localeCompare(String(b.id))),
  };
  fs.mkdirSync(path.dirname(jsonPath), { recursive: true });
  fs.writeFileSync(jsonPath, `${JSON.stringify(manifest, null, 2)}\n`, 'utf8');
  console.log(`wrote ${jsonRel} (${manifest.scenes.length} scene(s); fallback ${fallbackScenes.length})`);
  return 0;
}

const isMain = process.argv[1] && import.meta.url.endsWith(path.basename(process.argv[1]));
if (isMain) main().then((c) => { process.exitCode = c; }).catch((e) => { console.error('recorded voice failed:', e.message); process.exit(1); });
