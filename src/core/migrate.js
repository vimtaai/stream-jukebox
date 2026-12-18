import {
  CHANNEL_IDS,
  SCHEMA_VERSION,
  createDefaultState,
  createSound,
  newId,
  normalizeChannel,
} from "./model.js";

export const STATE_KEY = "jukebox_state";
const LEGACY_TRACKS_KEY = "jukebox_tracks";
const LEGACY_COLLECTIONS_KEY = "jukebox_collections";
const LEGACY_DEFAULT_COLLECTION = "default";

/**
 * @param {Storage} storage
 * @param {string} key
 */
function readJson(storage, key) {
  try {
    const raw = storage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

/**
 * Converts the experiment's localStorage data (tracks + collections) into the
 * current state: each collection becomes a scene. The old keys are left untouched as a backup.
 * @param {any} legacyTracks
 * @param {any} legacyCollections
 * @returns {import("./model.js").JukeboxState}
 */
export function migrateLegacy(legacyTracks, legacyCollections) {
  const state = createDefaultState();
  const collections = Object.values(legacyCollections?.collections ?? {}).filter(
    (c) => c && typeof c.id === "string",
  );

  if (collections.length > 0) {
    state.scenes = collections.map((c) => ({ id: c.id, name: String(c.name || "Untitled") }));
  } else {
    state.scenes = [{ id: LEGACY_DEFAULT_COLLECTION, name: "Default" }];
  }

  const sceneIds = new Set(state.scenes.map((b) => b.id));
  const fallbackScene = sceneIds.has(LEGACY_DEFAULT_COLLECTION)
    ? LEGACY_DEFAULT_COLLECTION
    : state.scenes[0].id;

  state.activeSceneId = sceneIds.has(legacyCollections?.activeId)
    ? legacyCollections.activeId
    : fallbackScene;

  for (const track of Object.values(legacyTracks ?? {})) {
    if (!track || typeof track.videoId !== "string") continue;
    const sound = createSound({
      sceneId: sceneIds.has(track.collectionId) ? track.collectionId : fallbackScene,
      source: { provider: "youtube", id: track.videoId },
      title: String(track.title || "Untitled"),
    });
    if (typeof track.id === "string") sound.id = track.id;
    if (typeof track.thumbnail === "string") sound.thumbnail = track.thumbnail;
    state.sounds.push(sound);
  }

  return state;
}

/**
 * Turns a version 1 save (boards of sounds, plus saved mixes called scenes)
 * into version 2, where scenes are the only grouping. Each board becomes a
 * scene with the same id, name and sounds. Each saved mix becomes its own
 * scene right after its board's, holding copies of the sounds it played, so
 * nothing named is lost.
 * @param {any} saved
 * @returns {any}
 */
export function migrateBoardsToScenes(saved) {
  const boards = Array.isArray(saved.boards) ? saved.boards : [];
  const sounds = Array.isArray(saved.sounds) ? saved.sounds : [];
  const mixes = Array.isArray(saved.scenes)
    ? saved.scenes.filter((mix) => mix && Array.isArray(mix.sounds))
    : [];
  const byId = new Map(sounds.map((sound) => [sound.id, sound]));

  const scenes = [];
  const nextSounds = sounds.map(({ boardId, ...sound }) => ({ ...sound, sceneId: boardId }));
  for (const board of boards) {
    scenes.push({ id: board.id, name: board.name });
    for (const mix of mixes.filter((m) => m.boardId === board.id)) {
      const copies = mix.sounds
        .map((entry) => byId.get(entry?.soundId))
        .filter(Boolean)
        .map(({ boardId: _boardId, ...sound }) => ({
          ...JSON.parse(JSON.stringify(sound)),
          id: newId(),
        }));
      if (copies.length === 0) continue;
      const scene = { id: newId(), name: `${board.name}: ${mix.name || "Scene"}` };
      scenes.push(scene);
      for (const copy of copies) nextSounds.push({ ...copy, sceneId: scene.id });
    }
  }

  const { boards: _unused, activeBoardId, ...rest } = saved; // eslint-disable-line no-unused-vars
  return { ...rest, version: 2, scenes, activeSceneId: activeBoardId, sounds: nextSounds };
}

/**
 * Fills in anything missing from a saved state so older or partial saves load.
 * @param {any} saved
 * @returns {import("./model.js").JukeboxState}
 */
export function normalizeState(saved) {
  if (saved.version < 2) saved = migrateBoardsToScenes(saved);
  const state = createDefaultState();
  if (Array.isArray(saved.scenes) && saved.scenes.length > 0) {
    state.scenes = saved.scenes
      .filter((scene) => scene && typeof scene.id === "string")
      .map((scene) => ({ id: scene.id, name: String(scene.name || "Untitled") }));
  }
  if (Array.isArray(saved.sounds)) {
    state.sounds = saved.sounds.map((sound) => ({
      ...sound,
      channel: normalizeChannel(sound.channel),
    }));
  }
  for (const id of CHANNEL_IDS) {
    state.channels[id] = { ...state.channels[id], ...saved.channels?.[id] };
  }
  if (typeof saved.masterVolume === "number") state.masterVolume = saved.masterVolume;
  if (saved.settings?.mode === "edit") state.settings.mode = "edit";
  state.activeSceneId = state.scenes.some((s) => s.id === saved.activeSceneId)
    ? saved.activeSceneId
    : state.scenes[0].id;
  return state;
}

/**
 * Loads the saved state, migrating from the experiment's format when needed.
 * @param {Storage} storage
 * @returns {{ state: import("./model.js").JukeboxState, migrated: boolean }}
 */
export function loadState(storage) {
  const saved = readJson(storage, STATE_KEY);
  if (saved && typeof saved.version === "number") {
    if (saved.version > SCHEMA_VERSION) {
      console.warn(`Saved data is from a newer version (${saved.version}); loading what we can.`);
    }
    return { state: normalizeState(saved), migrated: saved.version < SCHEMA_VERSION };
  }

  const legacyTracks = readJson(storage, LEGACY_TRACKS_KEY);
  const legacyCollections = readJson(storage, LEGACY_COLLECTIONS_KEY);
  if (legacyTracks || legacyCollections) {
    return { state: migrateLegacy(legacyTracks, legacyCollections), migrated: true };
  }

  return { state: createDefaultState(), migrated: false };
}

/**
 * @param {Storage} storage
 * @param {import("./model.js").JukeboxState} state
 */
export function saveState(storage, state) {
  try {
    storage.setItem(STATE_KEY, JSON.stringify(state));
  } catch (error) {
    console.error("Failed to save jukebox state:", error);
  }
}
