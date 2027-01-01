#!/usr/bin/env node
/**
 * @fileoverview Round 17 item 3: narration readability REPORT ONLY.
 * No story text is rewritten and no review flag is touched.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadConfig } from './lib/film-config.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
export const HARD_TO_SPEAK_WORDS = 25;

/** Split into sentences on western + Khmer sentence enders. */
export function sentences(text) {
  return String(text || '').split(/(?<=[.!?។៕])\s+|\n+/).map((s) => s.trim()).filter(Boolean);
}

/** Words by whitespace; Khmer has no word spaces, so also count script runs. */
export function wordMetrics(text) {
  const s = String(text || '').trim();
  const words = s ? s.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length : 0;
  const khmerRuns = (s.match(/[\u1780-\u17FF]+/gu) || []).length;
  return { words, khmerRuns, effectiveWords: Math.max(words, khmerRuns) };
}

/** Pure per-scene report row. Estimate is explicitly labelled, never a measurement. */
export function narrationRow(scene, index) {
  const n = index + 1;
  const narration = scene.narration || {};
  const text = narration.en || narration.km || '';
  const chars = [...text].length;
  const w = wordMetrics(text);
  const parts = sentences(text);
  const longest = parts.reduce((best, s) => (s.length > best.length ? s : best), '');
  const estimatedSeconds = Number(Math.max(chars / 15, w.effectiveWords / 2.5).toFixed(1));
  return {
    scene: n, id: scene.id, chars, words: w.words, khmerRuns: w.khmerRuns,
    effectiveWords: w.effectiveWords, estimatedSeconds, longestSentence: longest,
    hardToSpeak: w.effectiveWords > HARD_TO_SPEAK_WORDS,
  };
}

export function formatReport(rows) {
  const lines = [
    'NARRATION READABILITY — REPORT ONLY (story text untouched)',
    '',
    'scene  id      chars  words(km runs)  est.s  longest sentence                           flag',
    '-'.repeat(112),
  ];
  for (const r of rows) {
    const longest = r.longestSentence.length > 42 ? `${r.longestSentence.slice(0, 39)}…` : r.longestSentence;
    lines.push(`${String(r.scene).padEnd(6)} ${String(r.id).padEnd(8)} ${String(r.chars).padEnd(6)} ${`${r.words}(${r.khmerRuns})`.padEnd(16)} ${String(r.estimatedSeconds).padEnd(6)} ${longest.padEnd(44)} ${r.hardToSpeak ? 'HARD TO SPEAK' : '-'}`);
  }
  lines.push('-'.repeat(112));
  lines.push(`hard-to-speak (>${HARD_TO_SPEAK_WORDS} words): ${rows.filter((r) => r.hardToSpeak).map((r) => r.scene).join(', ') || 'none'}`);
  lines.push('ESTIMATE only (chars/15, words/2.5). Nothing was rewritten or reviewed.');
  return lines.join('\n');
}

export async function main(argv = process.argv.slice(2)) {
  if (argv[0] !== 'check') throw new Error('Usage: node scripts/film.mjs narration check');
  const cfg = loadConfig(ROOT);
  const story = JSON.parse(fs.readFileSync(path.resolve(ROOT, cfg.story), 'utf8'));
  const raw = fs.readFileSync(path.resolve(ROOT, cfg.story), 'utf8');
  const rows = (story.scenes || []).map(narrationRow);
  console.log(formatReport(rows));
  const after = fs.readFileSync(path.resolve(ROOT, cfg.story), 'utf8');
  if (raw !== after) throw new Error('story changed during a report-only command');
  return 0;
}

const isMain = process.argv[1] && import.meta.url.endsWith(path.basename(process.argv[1]));
if (isMain) main().then((c) => { process.exitCode = c; }).catch((e) => { console.error('narration check failed:', e.message); process.exit(1); });
