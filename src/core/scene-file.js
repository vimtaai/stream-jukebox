import { createSound, newId, normalizeChannel } from "./model.js";

/** Marks a JSON file as a jukebox scene. */
export const SCENE_FILE_FORMAT = "stream-jukebox/scene";
export const SCENE_FILE_VERSION = 1;
/** Files exported before boards became scenes; same shape, still importable. */
const LEGACY_BOARD_FILE_FORMAT = "stream-jukebox/board";

/**
 * A scene as saved to a file: no ids, so it can be imported any number of times.
 * @typedef {object} SceneFile
 * @property {string} format Always SCENE_FILE_FORMAT.
 * @property {number} version
 * @property {string} name
 * @property {SceneFileSound[]} sounds
 */

/**
 * @typedef {Omit<import("./model.js").Sound, "id" | "sceneId">} SceneFileSound
 */

/**
 * @param {import("./model.js").JukeboxState} state
 * @param {string} sceneId
 * @returns {SceneFile}
 */
export function exportScene(state, sceneId) {
  const scene = state.scenes.find((b) => b.id === sceneId);
  if (!scene) throw new Error("No such scene");
  return {
    format: SCENE_FILE_FORMAT,
    version: SCENE_FILE_VERSION,
    name: scene.name,
    sounds: state.sounds
      .filter((s) => s.sceneId === sceneId)
      .map(({ id: _id, sceneId: _sceneId, ...rest }) => JSON.parse(JSON.stringify(rest))),
  };
}

/** A safe file name for a scene export. */
export function sceneFileName(name) {
  const base = String(name || "scene")
    .normalize("NFKD")
    .replace(/[^\w\- ]+/g, "")
    .trim()
    .replace(/\s+/g, "-")
    .toLowerCase();
  return `${base || "scene"}.jukebox.json`;
}

const clamp = (value, min, max, fallback) =>
  typeof value === "number" && Number.isFinite(value)
    ? Math.max(min, Math.min(max, value))
    : fallback;

/**
 * Checks a parsed JSON file and keeps only well-formed sounds.
 * @param {unknown} data
 * @returns {{ name: string, sounds: SceneFileSound[], skipped: number }}
 * @throws {Error} With a message for people when the file is not a scene.
 */
export function parseSceneFile(data) {
  const format = data && typeof data === "object" ? /** @type {any} */ (data).format : null;
  if (format !== SCENE_FILE_FORMAT && format !== LEGACY_BOARD_FILE_FORMAT) {
    throw new Error("This file is not a jukebox scene.");
  }
  const file = /** @type {any} */ (data);
  if (typeof file.version !== "number" || file.version > SCENE_FILE_VERSION) {
    throw new Error("This scene was saved by a newer version of the jukebox.");
  }
  const list = Array.isArray(file.sounds) ? file.sounds : [];
  const sounds = [];
  for (const raw of list) {
    const source = raw?.source;
    if (!source || typeof source.provider !== "string" || typeof source.id !== "string") continue;
    const channel = normalizeChannel(raw.channel);
    const defaults = createSound({ sceneId: "", source, channel });
    /** @type {import("../providers/provider.js").SourceRef} */
    const cleanSource = { provider: source.provider, id: source.id };
    const start = clamp(source.start, 0, Infinity, undefined);
    const end = clamp(source.end, 0, Infinity, undefined);
    if (start !== undefined) cleanSource.start = start;
    if (end !== undefined && end > (start ?? 0)) cleanSource.end = end;
    /** @type {SceneFileSound} */
    const sound = {
      source: cleanSource,
      title: typeof raw.title === "string" && raw.title.trim() ? raw.title.trim() : "Untitled",
      channel,
      volume: clamp(raw.volume, 0, 100, defaults.volume),
      loop: typeof raw.loop === "boolean" ? raw.loop : defaults.loop,
      fadeIn: clamp(raw.fadeIn, 0, 60, defaults.fadeIn),
      fadeOut: clamp(raw.fadeOut, 0, 60, defaults.fadeOut),
    };
    if (typeof raw.thumbnail === "string") sound.thumbnail = raw.thumbnail;
    sounds.push(sound);
  }
  const name = typeof file.name === "string" && file.name.trim() ? file.name.trim() : "Imported";
  return { name, sounds, skipped: list.length - sounds.length };
}

/**
 * Adds an imported scene as a new scene and makes it active.
 * @param {import("./model.js").JukeboxState} state
 * @param {{ name: string, sounds: SceneFileSound[] }} parsed
 * @returns {import("./model.js").Scene}
 */
export function importScene(state, parsed) {
  const taken = new Set(state.scenes.map((b) => b.name));
  let name = parsed.name;
  for (let n = 2; taken.has(name); n++) name = `${parsed.name} (${n})`;
  const scene = { id: newId(), name };
  state.scenes.push(scene);
  for (const sound of parsed.sounds) {
    state.sounds.push({ ...sound, id: newId(), sceneId: scene.id });
  }
  state.activeSceneId = scene.id;
  return scene;
}
