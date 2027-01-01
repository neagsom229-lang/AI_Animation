/**
 * @fileoverview Data-driven story format, validation, and generation engine with offline fallback.
 * @module src/core/story
 */

'use strict';

import { MoodLightingPresets } from '../render/moods.js';
import { indexCharacters } from '../characters/library-core.js';

/**
 * @typedef {Object} Character
 * @property {string} id
 * @property {string} name
 * @property {string} role
 * @property {string} [color]
 */

/**
 * @typedef {Object} DialogueLine
 * @property {string} speaker
 * @property {string} text
 * @property {string} [subtitle]
 */
/**
 * @typedef {Object} Scene
 * @property {string} id
 * @property {string} name
 * @property {string} mood
 * @property {number} dur - duration in seconds
 * @property {string} [camera] - camera rig type (e.g. 'dolly', 'orbit', 'crane')
 * @property {string} [renderer] - '2d' or '3d'
 * @property {DialogueLine[]} [dialogue]
 * @property {Object[]} [actions]
 */

/**
 * @typedef {Object} Story
 * @property {string} title
 * @property {string} genre
 * @property {string} theme
 * @property {string} tone
 * @property {string} language
 * @property {Character[]} characters
 * @property {Scene[]} scenes
 */

/** Known story vocabulary — unknown values are hard errors (see validateStory). */
export const KNOWN_ACTIONS = ['idle', 'walk', 'talk', 'turn', 'gesture', 'react'];
export const KNOWN_CAMERAS = ['dolly', 'dolly-drift', 'orbit', 'crane', 'handheld', 'static'];
/** Framing per scene — must match Object.keys(SHOT_SPECS) in remotion/lib/camera.ts
 *  (tests/camera.test.js asserts the two vocabularies stay in sync). */
export const KNOWN_SHOTS = ['close-up', 'medium', 'wide', 'over-shoulder'];
export const KNOWN_LANGUAGES = ['km', 'en'];

/** Moods come from the shared lighting presets (single source of truth). */
export function knownMoods() {
  return Object.keys(MoodLightingPresets);
}

/**
 * Validates a story object against the required schema.
 * Throws an Error with an exact, actionable message on the first violation.
 *
 * Round 5: a story references characters by ID only (the character library
 * in `src/characters/characters.json` owns the models, faces, heights and
 * clips). The legacy inline form (`{id, name, role}`) is still accepted for
 * stories that need a character the library does not know.
 *
 * @param {Story} story
 * @param {object} [opts] `{library}` — a pre-loaded character library
 * @returns {boolean} true if valid
 */
export function validateStory(story, opts = {}) {
  if (!story || typeof story !== 'object') {
    throw new Error('Story must be a non-null object.');
  }
  if (typeof story.title !== 'string' || !story.title.trim()) {
    throw new Error('Story missing valid string property: title');
  }
  if (typeof story.genre !== 'string') {
    throw new Error('Story missing valid string property: genre');
  }
  if (typeof story.theme !== 'string') {
    throw new Error('Story missing valid string property: theme');
  }
  if (story.language !== undefined && !KNOWN_LANGUAGES.includes(story.language)) {
    throw new Error(`Story language "${story.language}" is unknown. Valid languages: ${KNOWN_LANGUAGES.join(', ')}.`);
  }
  // Optional professional metadata (backward-compatible). When present, types must be valid.
  const optionalStringFields = ['logline', 'synopsis', 'targetAudience', 'perspective', 'classification', 'emotionalArc'];
  for (const field of optionalStringFields) {
    if (story[field] !== undefined && (typeof story[field] !== 'string' || !story[field].trim())) {
      throw new Error(`Story field "${field}" must be a non-empty string when provided.`);
    }
  }
  if (story.durationSec !== undefined && (typeof story.durationSec !== 'number' || !Number.isFinite(story.durationSec) || story.durationSec <= 0)) {
    throw new Error('Story field "durationSec" must be a positive number when provided.');
  }
  if (story.tags !== undefined) {
    if (!Array.isArray(story.tags) || story.tags.some((t) => typeof t !== 'string' || !t.trim())) {
      throw new Error('Story field "tags" must be an array of non-empty strings when provided.');
    }
  }
  if (story.acts !== undefined) {
    if (!Array.isArray(story.acts)) {
      throw new Error('Story field "acts" must be an array when provided.');
    }
    for (const [i, act] of story.acts.entries()) {
      if (!act || typeof act !== 'object') throw new Error(`Story act at index ${i} must be an object.`);
      if (act.name !== undefined && (typeof act.name !== 'string' || !act.name.trim())) {
        throw new Error(`Story act at index ${i} has invalid "name".`);
      }
      if (act.summary !== undefined && (typeof act.summary !== 'string' || !act.summary.trim())) {
        throw new Error(`Story act at index ${i} has invalid "summary".`);
      }
    }
  }
  if (story.storyBeats !== undefined) {
    if (!Array.isArray(story.storyBeats) || story.storyBeats.some((b) => typeof b !== 'string' || !b.trim())) {
      throw new Error('Story field "storyBeats" must be an array of non-empty strings when provided.');
    }
  }
  if (!Array.isArray(story.characters) || story.characters.length === 0) {
    throw new Error('Story must have at least one character in characters array.');
  }
  // The library is part of the repo, so it is loaded by default; a caller
  // may pass a pre-loaded one. If it cannot be read at all, the id checks
  // are skipped (the offline fallback templates are validated without it).
  let libraryIndex = null;
  if (opts.library) {
    libraryIndex = indexCharacters(opts.library);
  } else if (typeof process !== 'undefined' && process.versions?.node) {
    try {
      // Node-only: read library JSON without statically importing library.js,
      // so browser bundlers don't pull node:fs/path/url into the client graph.
      const fs = process.getBuiltinModule('node:fs');
      const pathMod = process.getBuiltinModule('node:path');
      const urlMod = process.getBuiltinModule('node:url');
      const here = pathMod.dirname(urlMod.fileURLToPath(import.meta.url));
      const file = pathMod.join(here, '..', 'characters', 'characters.json');
      const parsed = JSON.parse(fs.readFileSync(file, 'utf8'));
      libraryIndex = indexCharacters(parsed);
    } catch {
      libraryIndex = null;
    }
  }
  for (const [idx, char] of story.characters.entries()) {
    if (typeof char === 'string') {
      // Round 5 form: a character ID, resolved against the library.
      if (!char.trim()) {
        throw new Error(`Character at index ${idx} is an empty id.`);
      }
      if (libraryIndex && !libraryIndex.has(char)) {
        throw new Error(
          `Character id "${char}" is not in the character library. ` +
            `Known characters: ${[...libraryIndex.keys()].join(', ')}.`
        );
      }
      continue;
    }
    if (!char || !char.id || !char.name) {
      throw new Error(`Character at index ${idx} missing id or name.`);
    }
    if (libraryIndex && !libraryIndex.has(char.id)) {
      throw new Error(
        `Character id "${char.id}" is not in the character library. ` +
          `Known characters: ${[...libraryIndex.keys()].join(', ')}.`
      );
    }
  }
  if (!Array.isArray(story.scenes) || story.scenes.length === 0) {
    throw new Error('Story must have at least one scene in scenes array.');
  }
  const characterIds = new Set(
    story.characters.map((c) => (typeof c === 'string' ? c : c.id))
  );
  for (const [idx, scene] of story.scenes.entries()) {
    if (!scene.id || !scene.name || typeof scene.dur !== 'number' || scene.dur <= 0) {
      throw new Error(`Scene at index ${idx} missing id, name, or valid positive dur.`);
    }
    if (scene.mood !== undefined && !knownMoods().includes(scene.mood)) {
      throw new Error(
        `Scene "${scene.id}" has unknown mood "${scene.mood}". Valid moods: ${knownMoods().join(', ')}.`
      );
    }
    if (scene.camera !== undefined && !KNOWN_CAMERAS.includes(scene.camera)) {
      throw new Error(
        `Scene "${scene.id}" has unknown camera "${scene.camera}". Valid cameras: ${KNOWN_CAMERAS.join(', ')}.`
      );
    }
    if (scene.shot !== undefined && !KNOWN_SHOTS.includes(scene.shot)) {
      throw new Error(
        `Scene "${scene.id}" has unknown shot "${scene.shot}". Valid shots: ${KNOWN_SHOTS.join(', ')}.`
      );
    }
    if (scene.shot === 'over-shoulder') {
      // The shot frames the speaker past a second standing character, so a
      // solo cast (or characters without a 3D model) cannot stage it.
      // A character is 3D-capable with EITHER a GLB (`modelUrl`, the
      // primary Mixamo/GLB path) or a VRM (`vrmUrl`, the fallback) —
      // Round 4 made the GLB primary but the VRM still renders in 3D.
      // Round 5: the models live in the character library, so the cast is
      // resolved through it.
      const modelled = story.characters.filter((c) => {
        if (typeof c === 'string') {
          const entry = libraryIndex ? libraryIndex.get(c) : null;
          return Boolean(entry && entry.modelType !== 'none');
        }
        return (
          (typeof c.modelUrl === 'string' && c.modelUrl.trim().length > 0) ||
          (typeof c.vrmUrl === 'string' && c.vrmUrl.trim().length > 0)
        );
      });
      if (modelled.length < 2) {
        throw new Error(
          `Scene "${scene.id}" uses shot "over-shoulder", which needs a second 3D character ` +
          `to look over — only ${modelled.length} character(s) have a 3D model.`
        );
      }
    }
    for (const [aIdx, actionSpec] of (scene.actions || []).entries()) {
      if (!actionSpec || !KNOWN_ACTIONS.includes(actionSpec.action)) {
        throw new Error(
          `Scene "${scene.id}" has unknown action "${actionSpec && actionSpec.action}". ` +
          `Valid actions: ${KNOWN_ACTIONS.join(', ')}.`
        );
      }
      if (!actionSpec.character || !characterIds.has(actionSpec.character)) {
        throw new Error(
          `Scene "${scene.id}" action at index ${aIdx} references unknown character ` +
          `"${actionSpec && actionSpec.character}". Known characters: ${[...characterIds].join(', ')}.`
        );
      }
    }
    for (const [dIdx, dlg] of (scene.dialogue || []).entries()) {
      if (!dlg || typeof dlg.text !== 'string' || !dlg.text.trim()) {
        throw new Error(
          `Scene "${scene.id}" dialogue line at index ${dIdx} has empty or missing text.`
        );
      }
      if (dlg.speaker !== undefined && !characterIds.has(dlg.speaker)) {
        throw new Error(
          `Scene "${scene.id}" dialogue line at index ${dIdx} references unknown speaker ` +
          `"${dlg.speaker}". Known characters: ${[...characterIds].join(', ')}.`
        );
      }
    }
  }
  return true;
}

/**
 * Offline fallback story templates categorized by genre/theme.
 */
const FALLBACK_TEMPLATES = {
  historical: {
    title: 'Echoes of Angkor',
    genre: 'historical',
    theme: 'Rise and water management of a great empire',
    tone: 'epic',
    language: 'en',
    characters: [
      { id: 'jaya', name: 'King Jayavarman VII', role: 'Builder King' },
      { id: 'zhou', name: 'Zhou Daguan', role: 'Diplomatic Chronicler' }
    ],
    scenes: [
      {
        id: 'intro',
        name: 'Forest Dawn',
        mood: 'warm dawn',
        dur: 6,
        camera: 'dolly',
        renderer: '2d',
        dialogue: [{ speaker: 'zhou', text: 'In the heart of the great forest, stone temples rise to touch the clouds.', subtitle: 'Stone temples rise in the forest.' }]
      },
      {
        id: 'build',
        name: 'Reservoir Construction',
        mood: 'gold dust',
        dur: 8,
        camera: 'orbit',
        renderer: '3d',
        dialogue: [{ speaker: 'jaya', name: 'jaya', text: 'We carve the baray so living waters sustain our people through every season.', subtitle: 'Carving the baray for living waters.' }]
      }
    ]
  },
  science: {
    title: 'The Living Sunflower',
    genre: 'science',
    theme: 'Botanical growth and heliotropism',
    tone: 'educational',
    language: 'en',
    characters: [
      { id: 'seed', name: 'Little Seed', role: 'Protagonist' },
      { id: 'sun', name: 'Golden Sun', role: 'Guide' }
    ],
    scenes: [
      {
        id: 'germination',
        name: 'Underground Awakening',
        mood: 'paper',
        dur: 5,
        camera: 'crane',
        renderer: '2d',
        dialogue: [{ speaker: 'seed', text: 'Beneath the dark soil, a tiny root stretches downward while a shoot reaches up.', subtitle: 'Roots and shoots emerge.' }]
      },
      {
        id: 'bloom',
        name: 'Facing the Sun',
        mood: 'warm dawn',
        dur: 7,
        camera: 'orbit',
        renderer: '3d',
        dialogue: [{ speaker: 'sun', text: 'I guide the golden petals to track my journey across the sky.', subtitle: 'Tracking the sun across the sky.' }]
      }
    ]
  }
};

/**
 * Generates a valid story object based on parameters, with an offline fallback generator.
 * @param {Object} options
 * @param {string} [options.genre='historical']
 * @param {string} [options.theme='Exploration and discovery']
 * @param {Array} [options.characters]
 * @param {number} [options.length=2] - number of scenes
 * @param {string} [options.tone='epic']
 * @param {string} [options.language='en']
 * @param {Function} [options.aiProvider] - optional async (prompt) => JSON string
 * @returns {Promise<Story>}
 */
export async function generateStory({
  genre = 'historical',
  theme = 'Exploration and discovery',
  characters = [],
  length = 2,
  tone = 'epic',
  language = 'en',
  aiProvider = null
} = {}) {
  let story = null;

  if (aiProvider && typeof aiProvider === 'function') {
    try {
      const prompt = `Generate a JSON story with genre "${genre}", theme "${theme}", tone "${tone}", language "${language}", having ${length} scenes and characters ${JSON.stringify(characters)}. Schema: {title, genre, theme, tone, language, characters: [{id, name, role}], scenes: [{id, name, mood, dur, camera, renderer, dialogue: [{speaker, text, subtitle}]}]}`;
      const raw = await aiProvider(prompt);
      story = typeof raw === 'string' ? JSON.parse(raw) : raw;
    } catch (err) {
      console.warn('AI provider failed, falling back to template generator:', err);
    }
  }

  if (!story) {
    const template = FALLBACK_TEMPLATES[genre.toLowerCase()] || FALLBACK_TEMPLATES.historical;
    story = JSON.parse(JSON.stringify(template));
    story.theme = theme;
    story.tone = tone;
    story.language = language;
    if (characters.length > 0) {
      story.characters = characters;
    }
  }

  validateStory(story);
  return story;
}

/**
 * Non-mutating story quality lint. Returns actionable warnings/info without
 * changing the story. Intended for editorial review, not hard validation.
 * @param {Story} story
 * @returns {{warnings: string[], info: string[]}}
 */
export function lintStory(story) {
  const warnings = [];
  const info = [];
  if (!story || typeof story !== 'object') {
    return { warnings: ['Story is not an object; cannot lint.'], info };
  }

  const scenes = Array.isArray(story.scenes) ? story.scenes : [];
  const characters = Array.isArray(story.characters) ? story.characters : [];
  const characterIds = new Set(characters.map((c) => (typeof c === 'string' ? c : c && c.id)).filter(Boolean));
  const totalDur = scenes.reduce((s, sc) => s + (typeof sc?.dur === 'number' ? sc.dur : 0), 0);

  if (!story.logline) info.push('Story has no "logline" (recommended for production planning).');
  if (!story.synopsis) info.push('Story has no "synopsis" (recommended for production planning).');
  if (!story.targetAudience) info.push('Story has no "targetAudience" (recommended for creative direction).');

  if (scenes.length < 2) warnings.push('Story has fewer than 2 scenes; narrative pacing may feel abrupt.');
  if (totalDur > 0 && totalDur < 30) warnings.push(`Total scene duration is ${totalDur}s (< 30s); film may feel too short.`);
  if (story.durationSec !== undefined && totalDur > 0 && Math.abs(totalDur - story.durationSec) > Math.max(5, story.durationSec * 0.2)) {
    warnings.push(`Scene durations sum to ${totalDur}s but durationSec is ${story.durationSec}s (mismatch > 20%).`);
  }

  const seenIds = new Set();
  for (const [idx, scene] of scenes.entries()) {
    const label = scene?.id || `index ${idx}`;
    if (scene?.id) {
      if (seenIds.has(scene.id)) warnings.push(`Duplicate scene id "${scene.id}".`);
      seenIds.add(scene.id);
    }
    if (typeof scene?.dur === 'number' && scene.dur > 30) {
      warnings.push(`Scene "${label}" is long (${scene.dur}s); consider splitting for pacing.`);
    }
    const dialogue = Array.isArray(scene?.dialogue) ? scene.dialogue : [];
    const actions = Array.isArray(scene?.actions) ? scene.actions : [];
    if (dialogue.length === 0 && actions.length === 0 && !scene?.silent) {
      info.push(`Scene "${label}" has no dialogue/actions (mark silent or add direction).`);
    }
    for (const [dIdx, dlg] of dialogue.entries()) {
      if (dlg && typeof dlg.subtitle !== 'string' && typeof dlg.text === 'string') {
        info.push(`Scene "${label}" dialogue ${dIdx + 1} has no subtitle field; captions may fall back to text.`);
      }
      if (dlg && typeof dlg.text === 'string' && dlg.text.length > 180) {
        warnings.push(`Scene "${label}" dialogue ${dIdx + 1} is very long (${dlg.text.length} chars); consider splitting.`);
      }
    }
    for (const action of actions) {
      if (action?.character && !characterIds.has(action.character)) {
        warnings.push(`Scene "${label}" action references unknown character "${action.character}".`);
      }
    }
  }

  const last = scenes[scenes.length - 1];
  if (last && Array.isArray(last.dialogue) && last.dialogue.length === 0 && Array.isArray(last.actions) && last.actions.length === 0 && !last.silent) {
    info.push('Final scene has no dialogue/actions; confirm the ending is intentional.');
  }

  return { warnings, info };
}
