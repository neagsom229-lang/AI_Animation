/**
 * @fileoverview Round 16 item 4: motion-plan schema and validation.
 * Painted scenes are 2.5D parallax; only hybrid3d scenes animate limbs.
 */
import fs from 'node:fs';
import path from 'node:path';

export const MOTION_PLAN_REL = 'src/stories/khmer-empire.motion.json';

export function loadMotionPlan(root = process.cwd()) {
  const p = path.resolve(root, MOTION_PLAN_REL);
  return JSON.parse(fs.readFileSync(p, 'utf8'));
}

/**
 * Validate against the story, timeline and the plan's own cost guard.
 * Pure given inputs. Never mutates the story or the plan.
 */
export function validateMotionPlan({ plan, story, timeline, fps }) {
  const errors = [];
  const scenes = story.scenes || [];
  const rows = plan.scenes || [];
  if (rows.length !== scenes.length) errors.push(`plan has ${rows.length} scenes; story has ${scenes.length}`);
  const actionSet = new Set(plan.actionVocabulary || []);
  const cameraSet = new Set(plan.cameraVocabulary || []);
  const ambientSet = new Set(plan.ambientVocabulary || []);
  const hybrid = [];
  rows.forEach((r, i) => {
    const n = Number(r.scene);
    if (n !== i + 1) errors.push(`scene out of order at index ${i}: ${n}`);
    if (!['illustration', 'hybrid3d'].includes(r.type)) errors.push(`scene ${n}: unknown type ${r.type}`);
    if (r.type === 'hybrid3d') {
      hybrid.push(n);
      if (!actionSet.has(r.action)) errors.push(`scene ${n}: unknown action ${r.action} (valid: ${[...actionSet].join(',')})`);
      if (!cameraSet.has(r.camera)) errors.push(`scene ${n}: unknown camera ${r.camera}`);
    } else if (!Array.isArray(r.ambient) || r.ambient.length === 0) {
      errors.push(`scene ${n}: illustration has no ambient effect`);
    }
    for (const a of r.ambient || []) if (!ambientSet.has(a)) errors.push(`scene ${n}: unknown ambient ${a}`);
  });

  let totalFrames = 0; let hybridFrames = 0;
  timeline.scenes.forEach((t, i) => {
    totalFrames += t.durationInFrames;
    if (rows[i]?.type === 'hybrid3d') hybridFrames += t.durationInFrames;
  });
  const fraction = totalFrames ? Number((hybridFrames / totalFrames).toFixed(3)) : 0;
  const limit = typeof plan.world3dMaxFraction === 'number' ? plan.world3dMaxFraction : 0.25;
  if (hybrid.length > (plan.hybrid3dLimit || 4)) errors.push(`hybrid3d scenes ${hybrid.length} > limit ${plan.hybrid3dLimit || 4}`);
  if (fraction > limit) errors.push(`hybrid3d share ${(fraction * 100).toFixed(1)}% > ${(limit * 100).toFixed(1)}% guard`);
  if (plan.depthLayers?.edgeAwareSeparation !== true || plan.depthLayers?.limiterBlur !== true) {
    errors.push('edge-aware depth-layer separation / limiter blur must be enabled');
  }
  void fps;
  return {
    ok: errors.length === 0, errors, hybridScenes: hybrid,
    hybridDurationFraction: fraction, limit,
    hybridSeconds: Number((hybridFrames / (fps || 30)).toFixed(2)),
    totalSeconds: Number((totalFrames / (fps || 30)).toFixed(2)),
  };
}

/** Human one-line summary of the cost guard. */
export function formatMotionValidation(v) {
  return `MOTION PLAN: hybrid3d ${v.hybridScenes.length} scene(s) ${v.hybridScenes.join(',')} = ${(v.hybridDurationFraction * 100).toFixed(1)}% of ${v.totalSeconds}s (limit ${(v.limit * 100).toFixed(0)}%) — ${v.ok ? 'PASS' : `FAIL: ${v.errors.join('; ')}`}`;
}
