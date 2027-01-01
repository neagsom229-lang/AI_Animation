#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import crypto from 'node:crypto';
import { encodePng } from './lib/png.mjs';
import { bundledBinary } from './lib/media-bin.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const story = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/stories/khmer-empire.json'), 'utf8'));

function writeJson(relative, value) {
  const file = path.join(ROOT, relative);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, `${JSON.stringify(value, null, 2)}\n`, 'utf8');
}

const inbox = path.join(ROOT, 'assets-src/inbox');
const illustrations = path.join(ROOT, 'assets-src/illustrations');
fs.mkdirSync(inbox, { recursive: true });
fs.mkdirSync(illustrations, { recursive: true });

const width = 1024;
const height = 559;
const manifestScenes = [];
const duplicateColors = new Map([
  [9, 209], [10, 209],
  [11, 211], [12, 211], [13, 211], [14, 211],
  [15, 213], [16, 213], [17, 213],
]);

for (let scene = 1; scene <= story.scenes.length; scene += 1) {
  const data = Buffer.alloc(width * height * 4);
  const seed = duplicateColors.get(scene) ?? (scene * 37);
  let state = (seed * 2654435761) >>> 0;
  for (let i = 0; i < width * height; i += 1) {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    const j = i * 4;
    data[j] = state & 255;
    data[j + 1] = (state >>> 8) & 255;
    data[j + 2] = (state >>> 16) & 255;
    data[j + 3] = 255;
  }
  const inboxName = `scene-${scene}.png`;
  fs.writeFileSync(path.join(inbox, inboxName), encodePng({ width, height, data }));
  const illustrationName = `scene-${String(scene).padStart(2, '0')}.png`;
  fs.writeFileSync(path.join(illustrations, illustrationName), encodePng({ width, height, data }));

  manifestScenes.push({
    scene,
    file: `assets-src/illustrations/${illustrationName}`,
    sourceWidth: width,
    sourceHeight: height,
    sourceAspect: width / height,
    aspectCropAxis: 'horizontal',
    aspectCropPercent: 2.95,
    upscaled: width < 1920,
    reviewed: false,
    matchesNarration: false,
    watermarkCheck: false,
    qualityWarnings: ['source crops horizontally by 2.95%', 'WARNING: source is below 1920px wide'],
  });
}

writeJson('assets-src/illustrations/manifest.json', {
  scenes: manifestScenes,
  duplicates: [
    { scenes: [9, 10] },
    { scenes: [11, 12, 13, 14] },
    { scenes: [15, 16, 17] },
  ],
});

const voiceScenes = story.scenes.map((scene, index) => ({
  id: scene.id,
  name: scene.narration?.en?.slice(0, 80) || `Scene ${index + 1}`,
  lines: [{
    file: `fixtures/tiny-silence.mp3`,
    dur: [1, 7, 13, 18].includes(index + 1)
      ? 205 / 30
      : ([2, 3, 4, 5, 6, 8, 9, 10, 15].includes(index + 1) ? 188 / 30 : 189 / 30),
    text: scene.narration?.km || '',
    subtitle: scene.narration?.en || '',
    env: [0, 0.5, 1, 0.5, 0],
  }],
}));
writeJson('public/voice-khmer-empire.json', {
  story: 'src/stories/khmer-empire.json',
  title: story.title,
  language: 'km',
  voice: 'km-KH-PisethNeural',
  provider: 'fixture',
  scenes: voiceScenes,
});

writeJson('out/review/parallax-metrics.json', {
  scenes: story.scenes.map((scene, index) => {
    const sceneNo = index + 1;
    const tied = sceneNo >= 15 && sceneNo <= 17;
    const hash = tied
      ? crypto.createHash('sha256').update('fixture-tie-15-17').digest('hex')
      : crypto.createHash('sha256').update(`fixture-scene-${sceneNo}`).digest('hex');
    return {
      scene: scene.id,
      id: scene.id,
      imageSha256: hash,
      camera: scene.camera,
      sobelP95: tied ? 0.73 : 0.52 + (sceneNo % 9) * 0.031,
      sharpFraction: tied ? 0.68 : 0.58 + (sceneNo % 7) * 0.041,
      limitFactor: tied ? 0.6 : (sceneNo === 1 ? 0.7 : 0.9),
      depthSource: 'model',
    };
  }),
});

const draftDir = path.join(ROOT, 'out/drafts/2026-11-18T03-58-14-790Z');
fs.mkdirSync(draftDir, { recursive: true });
writeJson('out/drafts/2026-11-18T03-58-14-790Z/report.json', {
  timing: story.scenes.map((scene, index) => {
    const sceneNo = index + 1;
    const msPerFrame = sceneNo === 13 ? 572
      : sceneNo === 11 ? 61.9
      : sceneNo === 12 ? 57.4
      : sceneNo === 14 ? 69.2
      : sceneNo === 1 ? 1369.2
      : sceneNo === 7 ? 439.8
      : sceneNo === 18 ? 486.4
      : 65;
    return { scene: sceneNo, msPerFrame };
  }),
});

const ffmpeg = bundledBinary('ffmpeg');
if (ffmpeg) {
  function makeMp4(relative, widthOut, heightOut) {
    const file = path.join(draftDir, relative);
    if (fs.existsSync(file) && fs.statSync(file).size > 0) return;
    fs.rmSync(file, { force: true });
      const frameFile = path.join(draftDir, `.${relative}.frame.png`);
      const frameData = Buffer.alloc(widthOut * heightOut * 4);
      for (let i = 0; i < widthOut * heightOut; i += 1) {
        const j = i * 4;
        frameData[j] = 20;
        frameData[j + 1] = 40;
        frameData[j + 2] = 80;
        frameData[j + 3] = 255;
      }
      fs.writeFileSync(frameFile, encodePng({ width: widthOut, height: heightOut, data: frameData }));
    const r = spawnSync(ffmpeg, [
      '-hide_banner', '-loglevel', 'error', '-y',
        '-loop', '1', '-i', frameFile,
        '-t', '1', '-r', '30', '-frames:v', '30',
        '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-an', '-movflags', '+faststart', file,
    ], { cwd: ROOT, encoding: 'utf8' });
      fs.rmSync(frameFile, { force: true });
    if (r.status !== 0) throw new Error(`Could not create test MP4: ${r.stderr || r.stdout || 'ffmpeg failed'}`);
  }
  makeMp4('khmer-empire-DRAFT-NOT-RELEASABLE.mp4', 1920, 1080);
  makeMp4('scene-1.mp4', 1280, 720);
}

const frameDir = path.join(ROOT, 'out/review/draft-frames');
fs.mkdirSync(frameDir, { recursive: true });
const frameData = Buffer.alloc(320 * 180 * 4);
for (let i = 0; i < 320 * 180; i += 1) {
  const j = i * 4;
  frameData[j] = 24;
  frameData[j + 1] = 48;
  frameData[j + 2] = 72;
  frameData[j + 3] = 255;
}
const smallPng = encodePng({ width: 320, height: 180, data: frameData });
for (const scene of [1, 4, 7]) {
  for (const label of ['before', 'after']) {
    for (let frame = 0; frame < 3; frame += 1) {
      fs.writeFileSync(path.join(frameDir, `s${scene}-${label}-${frame}.png`), smallPng);
    }
  }
}
if (ffmpeg) {
  fs.copyFileSync(path.join(draftDir, 'scene-1.mp4'), path.join(frameDir, 'draft-scenes.mp4'));
}
fs.writeFileSync(path.join(frameDir, 'before-after-contact.png'), smallPng);
writeJson('out/review/draft-frames/timing.json', {
  output: { width: 1280, height: 720, codec: 'h264', duration: 1 },
  timing: [
    { scene: 1, msPerFrame: 60 },
    { scene: 4, msPerFrame: 60 },
    { scene: 7, msPerFrame: 60 },
  ],
});
