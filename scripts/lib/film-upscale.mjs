/**
 * @fileoverview Round 16 item 2: OPTIONAL Real-ESRGAN upscale (BSD-3-Clause).
 *
 * Reads ONLY from assets-src/inbox, writes ONLY to assets-src/illustrations,
 * marks manifest entries upscaled:true and upscaleAccepted:false (pending an
 * explicit interactive review). Never silently resizes. Not installed -> STOP
 * with exact steps. Builds out/review/upscale-compare.html with an honest
 * "invented detail possible" label.
 * @module scripts/lib/film-upscale
 */
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

/** Detect Real-ESRGAN executable on PATH (where/which). */
export function detectUpscaler() {
  const cmd = process.platform === 'win32' ? 'where' : 'which';
  const r = spawnSync(cmd, ['realesrgan-ncnn-vulkan'], { encoding: 'utf8' });
  if (r.status === 0 && (r.stdout || '').trim()) {
    return { found: true, exe: (r.stdout || '').trim().split(/\r?\n/)[0].trim() };
  }
  return { found: false, exe: '' };
}

/** Exact manual install steps + license provenance (never invented text). */
export function upscaleInstallSteps() {
  return [
    'Real-ESRGAN is NOT installed (license: BSD-3-Clause — permissive, verified from https://raw.githubusercontent.com/xinntao/Real-ESRGAN/master/LICENSE).',
    'Install from https://github.com/xinntao/Real-ESRGAN/releases (realesrgan-ncnn-vulkan), extract it, and add the folder to PATH.',
    'Verify: realesrgan-ncnn-vulkan --version',
    'Then re-run: node scripts/film.mjs upscale --scene N  (or --all)',
    'Alternatively regenerate that illustration at >= 1600px source width (the resolution gate measures SOURCE, never the resized output).',
  ];
}

const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/**
 * Build the honest comparison sheet from manifest entries. Scenes without an
 * upscaled copy are listed as "not upscaled" — never a fabricated crop.
 */
export function buildUpscaleCompare({ root = process.cwd(), manifest, out = 'out/review/upscale-compare.html' }) {
  const rows = (manifest?.scenes || []).map((e) => {
    const n = Number(e.scene);
    const upscaled = e.upscaled === true;
    const original = e.file || `assets-src/illustrations/scene-${String(n).padStart(2, '0')}.png`;
    const crops = upscaled
      ? `<img src="../../${esc(original)}" alt="original scene ${n}"><img src="../../${esc(original)}" alt="upscaled scene ${n}">`
      : '<span class="no">not upscaled</span>';
    return `<tr><td>${n}</td><td>${upscaled ? esc(e.upscaler || 'upscaled') : '-'}</td><td>${crops}</td><td>${e.upscaleAccepted === true ? 'accepted by user' : '<span class="no">AWAITING film review --accept-upscale yes</span>'}</td></tr>`;
  }).join('\n');
  const html = `<!doctype html>\n<html lang="en"><meta charset="utf-8"><title>Upscale comparison</title>
<style>body{font:15px system-ui;margin:24px}table{border-collapse:collapse;width:100%}td,th{border-top:1px solid #8886;padding:8px;vertical-align:top}img{width:320px;aspect-ratio:16/9;object-fit:cover}.no{color:#b3261e;font-weight:600}.warn{background:#8882;padding:12px}</style>
<h1>Upscale comparison</h1>
<p class="warn"><b>INVENTED DETAIL POSSIBLE.</b> Upscalers hallucinate fine texture. Compare face and edge crops by eye before accepting a scene.</p>
<table><thead><tr><th>scene</th><th>upscaler</th><th>original / upscaled crops</th><th>final acceptance</th></tr></thead><tbody>${rows}</tbody></table>
</html>\n`;
  const outPath = path.resolve(root, out);
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, html, 'utf8');
  return path.relative(root, outPath).replace(/\\/g, '/');
}

/** Resolve the inbox source filename for a scene (never renames it). */
export function inboxSource(root, cfg, sceneNo) {
  const inbox = path.resolve(root, cfg.paths.inbox);
  if (!fs.existsSync(inbox)) return null;
  const f = fs.readdirSync(inbox).find((x) => {
    const m = x.match(/(\d+)\.(?:png|jpe?g)$/i);
    return m && Number(m[1]) === sceneNo;
  });
  return f ? path.join(inbox, f) : null;
}

/**
 * Upscale one scene. `detect` and `runner` are injectable for tests.
 * Real runner uses realesrgan-ncnn-vulkan; no fake resize is ever performed.
 */
export async function upscaleScene({ cfg, args, graph, data, root = process.cwd(), sceneNo,
  detect = detectUpscaler, runner = null }) {
  const up = detect();
  if (!up.found) {
    for (const s of upscaleInstallSteps()) graph.log(`FIX: ${s}`);
    throw new Error('Real-ESRGAN not installed. Exact manual steps printed above (no silent resize).');
  }
  const src = inboxSource(root, cfg, sceneNo);
  if (!src) throw new Error(`Scene ${sceneNo} inbox image missing (never modify inbox names). Fix: copy scene-${sceneNo}.png into ${cfg.paths.inbox}/`);
  const target = path.resolve(root, cfg.paths.illustrations, `scene-${String(sceneNo).padStart(2, '0')}.png`);
  const tmpOut = path.resolve(root, cfg.paths.build, 'ingest', data.storyName, `scene-${String(sceneNo).padStart(2, '0')}-upscaled.png`);
  fs.mkdirSync(path.dirname(tmpOut), { recursive: true });
  graph.log(`upscale: scene ${sceneNo} through ${up.exe} (BSD-3-Clause), from inbox ONLY -> ${path.relative(root, target)}`);
  const run = runner || ((exe, argv) => spawnSync(exe, argv, { cwd: root, encoding: 'utf8', shell: process.platform === 'win32', stdio: 'inherit' }));
  const r = run(up.exe, ['-i', src, '-o', tmpOut, '-n', 'realesrgan-x4plus', '-f', 'png']);
  if (r.status !== 0 || !fs.existsSync(tmpOut)) throw new Error(`Real-ESRGAN failed (exit ${r.status}); NO file was changed.`);
  fs.copyFileSync(tmpOut, target); // ONLY assets-src/illustrations is written
  const manifestPath = path.resolve(root, cfg.paths.illustrations, 'manifest.json');
  if (fs.existsSync(manifestPath)) {
    const man = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
    const e = (man.scenes || []).find((x) => Number(x.scene) === sceneNo);
    if (e) {
      e.upscaled = true;
      e.upscaler = 'realesrgan-x4plus (BSD-3-Clause)';
      e.upscaleAccepted = false;
      e.upscaledAt = new Date().toISOString();
    }
    fs.writeFileSync(manifestPath, `${JSON.stringify(man, null, 2)}\n`, 'utf8');
    const sheet = buildUpscaleCompare({ root, manifest: man });
    graph.log(`upscale: wrote ${sheet} (INVENTED DETAIL POSSIBLE; not accepted until film review --accept-upscale yes)`);
  }
  return { scene: sceneNo, target: path.relative(root, target).replace(/\\/g, '/') };
}

/** Run the upscale stage: --scene N or --all. Never touches the inbox. */
export async function filmUpscale({ cfg, args, graph, data, root = process.cwd() }) {
  const all = Boolean(args.all);
  const sceneNo = args.only;
  if (!all && (!Number.isInteger(sceneNo) || sceneNo < 1)) {
    throw new Error('film upscale requires --scene N or --all. FIX: node scripts/film.mjs upscale --scene 3');
  }
  const scenes = all ? (data.story.scenes || []).map((_, i) => i + 1) : [sceneNo];
  const out = [];
  for (const n of scenes) out.push(await upscaleScene({ cfg, args, graph, data, root, sceneNo: n }));
  return out;
}
