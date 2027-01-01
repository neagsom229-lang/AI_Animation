#!/usr/bin/env node
/**
 * @fileoverview Round 19 step 4: single-scene fast preview.
 * Still frames + a 5 s 480p clip for ONE scene, reusing film-draft's per-scene
 * content-hash cache. Never releasable. No render while another runs.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { bundle } from '@remotion/bundler';
import { renderMedia, renderStill, selectComposition } from '@remotion/renderer';
import { loadConfig } from './lib/film-config.mjs';
import { buildIllustratedTimeline } from '../remotion/lib/illustrated-timing.ts';
import { publicAssetPath } from '../remotion/lib/illustrated-assets.ts';
import {
  sceneCacheKey, sceneCachePath, stillCachePath, sha256File, sceneType,
  probeVideo, FAST_SCALE,
} from './film-draft.mjs';
import { tileContactSheet } from './lib/contact-sheet.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
export const PREVIEW_LABEL = 'PREVIEW-NOT-RELEASABLE';
export const PREVIEW_FRAMES = 150; // 5 s at 30 fps

/** Parse `--scene N` (accepts scene=N too). */
export function parseArgs(argv) {
  let scene = null;
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === '--scene' && argv[i + 1]) {
      const m = String(argv[++i]).match(/(\d+)/);
      if (!m) throw new Error('--scene needs a number');
      scene = Number(m[1]);
    } else if (argv[i] === '--help') return { scene: null, help: true };
    else throw new Error(`Unknown: ${argv[i]}. Usage: node scripts/film.mjs preview --scene N`);
  }
  if (!scene) throw new Error('preview --scene N is required for the fast single-scene preview');
  return { scene, help: false };
}

/** Cache key = draft key + preview/5s marker; one image change affects one scene. */
export function previewKey({ sceneNo, spec, t, voiceId, fast = true, limitFactor, metric }) {
  const base = sceneCacheKey({
    sceneNo,
    imageSha: spec.image ? sha256File(path.resolve(ROOT, spec.image)) : null,
    depthSha: spec.image
      ? sha256File(path.resolve(ROOT, `${spec.image.replace(/\.[^.]+$/, '')}-depth${path.extname(spec.image)}`))
      : null,
    voiceId, voiceSceneId: t.id, frames: PREVIEW_FRAMES,
    type: sceneType(spec), fast, limitFactor, metric,
  });
  return `${base}-preview5s`;
}

/** Report p50-friendly one-line timing. */
export function formatTiming({ ms, frames, cached, outFile, hitRate }) {
  return `preview: ${cached ? 'CACHED (0 rendered)' : `${frames}f in ${(ms / 1000).toFixed(1)}s = ${(ms / Math.max(1, frames)).toFixed(1)} ms/frame`}; cache ${hitRate}; ${outFile}`;
}

export async function main(argv = process.argv.slice(2)) {
  const args = parseArgs(argv);
  if (args.help) { console.log('node scripts/film.mjs preview --scene N'); return 0; }
  const startedAt = Date.now();
  const cfg = loadConfig(ROOT);
  const story = JSON.parse(fs.readFileSync(path.resolve(ROOT, cfg.story), 'utf8'));
  if (!Number.isInteger(args.scene) || args.scene < 1 || args.scene > (story.scenes || []).length) {
    throw new Error(`Scene ${args.scene} not in timeline (1-${(story.scenes || []).length})`);
  }
  const storyName = path.basename(cfg.story, '.json');
  const voicePath = path.resolve(ROOT, `public/voice-${storyName}.json`);
  if (!fs.existsSync(voicePath)) throw new Error(`voice missing: ${voicePath}. Run film voice first.`);
  const voiceData = JSON.parse(fs.readFileSync(voicePath, 'utf8'));
  const timeline = buildIllustratedTimeline(voiceData, cfg.fps);
  const t = timeline.scenes[args.scene - 1];
  if (!t) throw new Error(`Scene ${args.scene} not in timeline (1-${timeline.scenes.length})`);
  const spec = story.scenes[args.scene - 1] || {};

  for (const rel of [spec.image, spec.image ? `${spec.image.replace(/\.[^.]+$/, '')}-depth${path.extname(spec.image)}` : null]) {
    if (!rel || !fs.existsSync(path.resolve(ROOT, rel))) continue;
    const dest = path.resolve(ROOT, 'public', publicAssetPath(rel));
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.copyFileSync(path.resolve(ROOT, rel), dest);
  }
  const metricsPath = path.resolve(ROOT, 'out/review/parallax-metrics.json');
  const metrics = fs.existsSync(metricsPath) ? JSON.parse(fs.readFileSync(metricsPath, 'utf8')) : { scenes: [] };
  const parallaxMetrics = {};
  const limitFactors = {};
  for (const m of metrics.scenes || []) {
    parallaxMetrics[m.scene] = m.depthEdgeMetric;
    if (m.limitFactor !== undefined) limitFactors[m.scene] = m.limitFactor;
  }
  const voiceId = voiceData.voice || voiceData.provider || 'unknown';
  const key = previewKey({ sceneNo: args.scene, spec, t, voiceId,
    limitFactor: limitFactors[t.id], metric: parallaxMetrics[t.id] });
  const cacheFile = sceneCachePath(ROOT, key, args.scene);
  const cacheName = path.join(path.dirname(cacheFile), `scene-${String(args.scene).padStart(2, '0')}-preview.mp4`);
  const outDir = path.resolve(ROOT, 'out/preview', `scene-${String(args.scene).padStart(2, '0')}`);
  fs.mkdirSync(outDir, { recursive: true });
  const outFile = path.join(outDir, `scene-${String(args.scene).padStart(2, '0')}-${PREVIEW_LABEL}.mp4`);

  const tBundle0 = Date.now();
  const serveUrl = await bundle({ entryPoint: path.join(ROOT, 'remotion/index.ts'), publicDir: path.join(ROOT, 'public'), onProgress: () => {} });
  const bundleMs = Date.now() - tBundle0;
  const inputProps = {
    story, voiceData, assetStatus: {
      [t.id]: { image: Boolean(spec.image), depth: true, clip: false },
    }, allowMissing: false, isDraft: true,
    parallaxMetrics, limitFactors, musicPresent: false,
  };
  const composition = await selectComposition({ serveUrl, id: 'IllustratedFilm', inputProps });
  const start = t.startFrame;
  const frames = Math.min(PREVIEW_FRAMES, t.durationInFrames);
  const cached = fs.existsSync(cacheName) && fs.statSync(cacheName).size > 0;
  const t0 = Date.now();
  if (cached) {
    fs.copyFileSync(cacheName, outFile);
  } else {
    await renderMedia({ composition, serveUrl, codec: 'h264', outputLocation: outFile,
      frameRange: [start, start + frames - 1], inputProps, concurrency: 1,
      scale: FAST_SCALE, timeoutInMilliseconds: 60000, onProgress: () => {} });
    fs.mkdirSync(path.dirname(cacheName), { recursive: true });
    fs.copyFileSync(outFile, cacheName);
  }
  const ms = Date.now() - t0;
  const picks = [start, start + Math.floor(frames / 2), start + frames - 1];
  const stills = [];
  for (let k = 0; k < picks.length; k += 1) {
    const cf = stillCachePath(ROOT, key, args.scene, k);
    const f = path.join(outDir, `scene-${String(args.scene).padStart(2, '0')}-${['early', 'mid', 'late'][k]}.png`);
    if (fs.existsSync(cf)) fs.copyFileSync(cf, f);
    else {
      await renderStill({ composition, serveUrl, output: f, frame: picks[k], inputProps,
        scale: FAST_SCALE, timeoutInMilliseconds: 60000 });
      fs.mkdirSync(path.dirname(cf), { recursive: true });
      fs.copyFileSync(f, cf);
    }
    stills.push(f);
  }
  const sheet = path.join(outDir, 'contact.png');
  tileContactSheet({ inputs: stills, output: sheet, cols: 3, cellWidth: 320 });
  const p = probeVideo(outFile);
  console.log(`[preview] scene ${args.scene} [${sceneType(spec)}] voice=${voiceId}/${t.id} key=${key.slice(0, 8)}`);
  console.log(`[preview] bundle ${bundleMs} ms (one-off)`);
  console.log(formatTiming({ ms, frames, cached, outFile: path.relative(ROOT, outFile).replace(/\\/g, '/'), hitRate: cached ? '1/1 hit' : '0/1 miss' }));
  console.log(`[preview] ffprobe ${JSON.stringify(p)}; total ${Date.now() - startedAt} ms; sheet ${path.relative(ROOT, sheet).replace(/\\/g, '/')}`);
  console.log(`PREVIEW-NOT-RELEASABLE — 2.5D parallax for painted scenes; only world3d scenes have limb animation.`);
  return 0;
}

const isMain = process.argv[1] && import.meta.url.endsWith(path.basename(process.argv[1]));
if (isMain) main().then((c) => { process.exitCode = c; }).catch((e) => { console.error('preview failed:', e.message); process.exit(1); });
