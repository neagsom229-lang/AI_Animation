#!/usr/bin/env node
/**
 * @fileoverview Round 16 item 1: image pack (prompts for the user/artist) and
 * read-only inbox check. No image-generation API calls are made.
 *
 *   node scripts/film.mjs images pack
 *   node scripts/film.mjs images check [--scene N]
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadConfig } from './lib/film-config.mjs';
import { cachedProbe, cachedPhash, loadCache, newStats } from './lib/probe-cache.mjs';
import { groupDuplicates, hamming } from './lib/film-duplicates.mjs';
import { parsePrompts } from './lib/film-duplicates.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
export const PACK_DIR = 'out/images-pack';

/** Parse the images subcommand. */
export function parseArgs(argv) {
  const a = { mode: null, scene: null, outDir: PACK_DIR };
  for (let i = 0; i < argv.length; i += 1) {
    const x = argv[i];
    if (x === 'pack' || x === 'check') a.mode = x;
    else if (x === '--scene' && argv[i + 1]) {
      const n = Number(String(argv[++i]).match(/\d+/)?.[0]);
      if (!Number.isInteger(n) || n < 1) throw new Error('--scene needs a positive scene number');
      a.scene = n;
    } else if (x === '--out-dir' && argv[i + 1]) a.outDir = argv[++i];
    else throw new Error(`Unknown: ${x}. Usage: node scripts/film.mjs images <pack|check> [--scene N]`);
  }
  if (!a.mode) throw new Error('Usage: node scripts/film.mjs images <pack|check> [--scene N]');
  return a;
}

/** First prompt line gives the era; 12th century only where it actually fits. */
export function eraFor(prompt) {
  const line = String(prompt || '').split('\n').find((l) => /century|present-day Angkor|Angkorian Khmer Empire/.test(l)) || '';
  const m = line.match(/(9th-century[^,()]*|12th-century[^,()]*|late 13th-century[^,()]*|14th–15th-century[^,()]*|15th-century[^,()]*|present-day Angkor[^,()]*|Angkorian Khmer Empire[^,()]*)/i);
  return (m ? m[1] : 'Angkorian Khmer Empire (undated)').trim();
}

/** Build the whole pack in memory: 18 prompt files + style header + guide. */
export function buildPack({ story, promptsDoc, promptsPath = 'docs/ILLUSTRATION_PROMPTS.md' }) {
  const prompts = parsePrompts(promptsDoc, ROOT);
  const files = [];
  const eras = [];
  (story.scenes || []).forEach((s, i) => {
    const n = Number(String(s.id).match(/(\d+)/)?.[0] || i + 1);
    const key = String(n).padStart(2, '0');
    const prompt = prompts[key] || '(MISSING prompt — add a scene section)';
    const era = eraFor(prompt);
    eras.push({ scene: n, era });
    const narration = s.narration || {};
    files.push({
      rel: `scene-${n}.txt`,
      text: [
        `# scene-${n} — each image saved as scene-${n}.png`,
        '',
        `ERA: ${era}`,
        `FILENAME: scene-${n}.png`,
        'TARGET: >= 1920x1080 px, 16:9 (minimum 1600 px wide for final)',
        '',
        `NARRATION (en): ${narration.en || ''}`,
        `NARRATION (km): ${narration.km || ''}`,
        '',
        'PROMPT:',
        prompt,
        '',
      ].join('\n'),
    });
  });
  files.push({
    rel: 'STYLE.md',
    text: [
      '# Shared style header — The Khmer Empire',
      '',
      'Use ONE consistent painterly historical style across all 18 images. The era',
      'varies by scene: 12th century ONLY where the narration places it there.',
      '',
      '| scene | era |',
      '|--:|---|',
      ...eras.map((e) => `| ${e.scene} | ${e.era} |`),
      '',
      'Every prompt ends with: consistent art style, wide 16:9, no text, no modern objects.',
      '',
    ].join('\n'),
  });
  files.push({
    rel: 'CONSISTENCY.md',
    text: [
      '# Image consistency guide',
      '',
      '- Generate all 18 with the SAME tool and SAME session/seed where possible.',
      '- Reuse `scene-4.png` as the style reference for palette, brushwork and lighting.',
      '- Keep the era in STYLE.md for each scene; do not paint 12th-century Angkor',
      '  into the 802/889, 1296, 1431 or present-day scenes.',
      '- No text, logos, watermarks, modern objects, vehicles or electronics.',
      '- Save each image as `scene-N.png` (N = 1..18) into `assets-src/inbox/`.',
      '- Source images must be at least 1920x1080 (16:9); 1600 px is the hard minimum.',
      '',
    ].join('\n'),
  });
  return { files, eras };
}

/** Write the pack; returns written paths. */
export function writePack({ root = ROOT, outDir = PACK_DIR, story, promptsDoc }) {
  const { files, eras } = buildPack({ story, promptsDoc });
  const base = path.resolve(root, outDir);
  fs.mkdirSync(base, { recursive: true });
  for (const f of files) fs.writeFileSync(path.join(base, f.rel), f.text, 'utf8');
  return { paths: files.map((f) => `${outDir}/${f.rel}`), eras };
}

/** Exact 16:9 deviation percentage (never a hard block by itself). */
export function aspectDeviation(width, height) {
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) return NaN;
  return Number((Math.abs(width / height - 16 / 9) / (16 / 9) * 100).toFixed(3));
}

/**
 * Read-only inbox inspection. Never writes to assets-src/inbox.
 * `probe` and `phash` are injectable for tests; real mode uses bundled ffprobe.
 */
export function checkImages({ root = ROOT, cfg, story, scene = null, probe = null, phash = null }) {
  const cache = loadCache(root);
  const stats = newStats();
  const probeFn = probe || ((file) => cachedProbe(file, { root, cache, stats }));
  const phashFn = phash || ((file) => cachedPhash(file, { root, cache, stats }));
  const inbox = path.resolve(root, cfg.paths.inbox);
  const files = fs.existsSync(inbox)
    ? fs.readdirSync(inbox).filter((f) => /^(scene[-_ ]?\d+|\d+)\.(png|jpe?g)$/i.test(f))
    : [];
  const records = [];
  for (const f of files) {
    const n = Number(f.match(/\d+/)?.[0]);
    if (!Number.isInteger(n) || n < 1 || n > (story.scenes || []).length) continue;
    if (scene !== null && n !== scene) continue;
    const file = path.join(inbox, f);
    const q = probeFn(file);
    const h = phashFn(file);
    records.push({
      scene: n, file: f, width: q.width, height: q.height,
      sha256: h.sha256, phash: h.phash,
      exactHash: h.sha256,
      deviation: aspectDeviation(q.width, q.height),
    });
  }
  const groups = groupDuplicates(records);
  const byScene = new Map();
  groups.forEach((g, i) => g.forEach((r) => byScene.set(r.scene, {
    group: i + 1,
    others: g.filter((x) => x.scene !== r.scene).map((x) => x.scene),
  })));
  const rows = records.sort((a, b) => a.scene - b.scene).map((r) => {
    const dupe = byScene.get(r.scene);
    const reasons = [];
    if (!(r.width >= 1600 && r.height >= 900)) reasons.push(`source ${r.width}x${r.height} < 1600x900`);
    if (!(r.deviation <= 2)) reasons.push(`aspect ${r.deviation}% off 16:9 (>2%)`);
    if (dupe) reasons.push(`duplicate/near-duplicate with scene ${dupe.others.join(',')}`);
    return { ...r, duplicate: dupe || null, status: reasons.length ? 'FAIL' : 'PASS', reasons };
  });
  return { rows, passes: rows.filter((r) => r.status === 'PASS').length, groups };
}

export function formatCheck(result) {
  const lines = [
    'film images check — READ-ONLY (inbox untouched)',
    '',
    'scene  file             size       16:9 deviation  duplicate / near-duplicate  status  reason',
    '-'.repeat(112),
  ];
  for (const r of result.rows) {
    const dup = r.duplicate ? `group ${r.duplicate.group} (${r.duplicate.others.join(',')})` : '-';
    lines.push(`${String(r.scene).padEnd(6)} ${r.file.padEnd(16)} ${`${r.width}x${r.height}`.padEnd(11)} ${`${r.deviation}%`.padEnd(15)} ${dup.padEnd(28)} ${r.status.padEnd(7)} ${r.reasons.join('; ')}`);
  }
  lines.push('-'.repeat(112));
  lines.push(`FINAL image readiness: ${result.passes}/${result.rows.length} PASS (duplicate groups: ${result.groups.length})`);
  lines.push('PASS means size/aspect/duplicate only; review flags and licence are still checked by film next --profile final.');
  return lines.join('\n');
}

export async function main(argv = process.argv.slice(2)) {
  const args = parseArgs(argv);
  const cfg = loadConfig(ROOT);
  const story = JSON.parse(fs.readFileSync(path.resolve(ROOT, cfg.story), 'utf8'));
  if (args.mode === 'pack') {
    const promptsDoc = fs.existsSync(path.resolve(ROOT, cfg.intake.promptFile))
      ? fs.readFileSync(path.resolve(ROOT, cfg.intake.promptFile), 'utf8') : '';
    const r = writePack({ root: ROOT, outDir: args.outDir, story, promptsDoc });
    console.log(`wrote ${r.paths.length} file(s) to ${args.outDir}/ (18 prompts + STYLE.md + CONSISTENCY.md)`);
    console.log(`12th-century era used only where it fits; scene-4 is the style reference.`);
    return 0;
  }
  const result = checkImages({ root: ROOT, cfg, story, scene: args.scene });
  console.log(formatCheck(result));
  return 0;
}

const isMain = process.argv[1] && import.meta.url.endsWith(path.basename(process.argv[1]));
if (isMain) main().then((c) => { process.exitCode = c; }).catch((e) => { console.error('film images failed:', e.message); process.exit(1); });
