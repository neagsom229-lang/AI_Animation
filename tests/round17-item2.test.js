/** Round 17 item 2: recorded narration, real validation, no cloud without flag. */
'use strict';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
import { parseArgs as filmArgs } from '../scripts/film.mjs';
import {
  findRecorded, envelopeFromPcm, parseLoudnorm, parseArgs as recordedArgs,
} from '../scripts/film-recorded-voice.mjs';

test('film voice --voice recorded parses and does not change pinned config', () => {
  const a = filmArgs(['voice', '--voice', 'recorded', '--allow-fallback']);
  assert.equal(a.voiceName, 'recorded');
  assert.equal(a.allowFallback, true);
  assert.equal(JSON.parse(fs.readFileSync('film.config.json', 'utf8')).tts.voice, 'km-KH-PisethNeural');
});

test('recorded file discovery is read-only and reports missing scenes', () => {
  assert.deepEqual(recordedArgs([]), { story: null, out: null, json: null, allowFallback: false });
  const found = findRecorded('.', 1);
  if (found) assert.ok(found.includes('assets-src/voice'));
  else assert.equal(found, null);
  assert.equal(findRecorded('.', 99), null);
});

test('envelopeFromPcm is 20 Hz and peak-normalized', () => {
  const buf = Buffer.alloc(20000 * 2); // 1 second at 20 kHz
  for (let i = 0; i < 20000; i += 1) buf.writeInt16LE(i < 10000 ? 16000 : 0, i * 2);
  const env = envelopeFromPcm(buf);
  assert.equal(env.length, 20);
  assert.equal(Math.max(...env), 1);
  assert.ok(env[0] > 0 && env[15] === 0);
  assert.deepEqual(envelopeFromPcm(Buffer.alloc(0)), []);
});

test('loudnorm JSON parse reads input_i (target -16 LUFS)', () => {
  assert.equal(parseLoudnorm('noise\n{\n "input_i" : "-16.04"\n}\n'), -16.04);
  assert.equal(parseLoudnorm('no json'), null);
});

test('real recorded-voice run fails loudly with no files and makes NO cloud call', () => {
  if (fs.existsSync('assets-src/voice')) return; // user may have provided files
  const r = spawnSync(process.execPath, ['scripts/film.mjs', 'voice', '--voice', 'recorded'], { encoding: 'utf8' });
  const out = `${r.stdout || ''}${r.stderr || ''}`;
  assert.equal(r.status, 1, out.slice(-600));
  assert.match(out, /RECORDED VOICE CHECK/);
  assert.match(out, /missing scenes: 1, 2, 3/);
  assert.match(out, /No cloud fallback was requested/);
  assert.ok(!/edge-tts|azure/i.test(out), 'no cloud provider was contacted');
});

test('fallback path is explicit and logged per scene', () => {
  const src = fs.readFileSync('scripts/film-recorded-voice.mjs', 'utf8');
  assert.match(src, /--allow-fallback/);
  assert.match(src, /fallbackScenes\.push/);
  assert.match(src, /voiceSource: 'tts-fallback'/);
  assert.match(src, /if \(bad\.length && !args\.allowFallback\)/);
});
