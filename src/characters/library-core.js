/**
 * @fileoverview Browser-safe character library helpers (no node:* imports).
 *
 * Pure functions/constants shared by Node and browser bundles. The Node-only
 * file I/O lives in ./library.js.
 * @module src/characters/library-core
 */

'use strict';

/** The library file (repo-root relative). */
export const CHARACTER_LIBRARY_PATH = 'src/characters/characters.json';

/** Model types the renderer knows how to load. */
export const MODEL_TYPES = ['vrm', 'glb', 'none'];
/** Face rig kinds the renderer knows how to drive. */
export const FACE_RIGS = ['visemes', 'jaw', 'none'];
/** Rendering styles. `relief` overrides the model's own materials with the
 *  carved-sandstone material of the Angkor Wat bas-reliefs. */
export const CHARACTER_STYLES = ['default', 'relief'];
/** The four actions a character can be asked to perform. */
export const CLIP_ACTIONS = ['idle', 'talk', 'gesture', 'walk'];

/** Human heights a film character may have (metres). */
export const MIN_CHARACTER_HEIGHT_M = 1.5;
export const MAX_CHARACTER_HEIGHT_M = 1.8;

/**
 * Index the library by id.
 *
 * @returns {Map<string, object>}
 * @throws {Error} on a duplicate id (a silent overwrite would make the
 *   wrong character appear in the film)
 */
export function indexCharacters(library) {
  const index = new Map();
  for (const entry of library.characters) {
    if (!entry || typeof entry.id !== 'string' || !entry.id.trim()) {
      throw new Error('Every library character needs a non-empty id.');
    }
    if (index.has(entry.id)) {
      throw new Error(`Duplicate character id in the library: "${entry.id}".`);
    }
    index.set(entry.id, entry);
  }
  return index;
}

/**
 * Resolve a character id to its library entry.
 *
 * @param {string} id
 * @param {object} [opts] `{library, index}` - pass a library/index to avoid re-reading the file
 * @returns {object} the library entry
 * @throws {Error} when the id is unknown (never a silent substitute)
 */
export function resolveCharacter(id, opts = {}) {
  const library = opts.library;
  const index = opts.index || (library ? indexCharacters(library) : null);
  if (!index) {
    throw new Error('resolveCharacter needs opts.library or opts.index.');
  }
  const entry = index.get(id);
  if (!entry) {
    throw new Error(
      `Unknown character id "${id}". Known characters: ${[...index.keys()].join(', ')}.`
    );
  }
  return entry;
}

/**
 * Resolve the costume variant for a character.
 *
 * @param {object} entry library entry
 * @param {string} [variantId] requested variant (defaults to the first)
 * @returns {object} the variant
 * @throws {Error} when the variant does not exist
 */
export function resolveCostume(entry, variantId) {
  const variants = (entry.costume && entry.costume.variants) || [];
  if (!variantId) {
    if (variants.length === 0) {
      throw new Error(`Character "${entry.id}" has no costume variants.`);
    }
    return variants[0];
  }
  const hit = variants.find((v) => v.id === variantId);
  if (!hit) {
    throw new Error(
      `Unknown costume "${variantId}" for character "${entry.id}". ` +
        `Known: ${variants.map((v) => v.id).join(', ')}.`
    );
  }
  return hit;
}
