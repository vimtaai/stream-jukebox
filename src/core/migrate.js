import {
  CHANNEL_IDS,
  SCHEMA_VERSION,
  createDefaultState,
  createSound,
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
 * current state. The old keys are left untouched as a backup.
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
    state.boards = collections.map((c) => ({ id: c.id, name: String(c.name || "Untitled") }));
  } else {
    state.boards = [{ id: LEGACY_DEFAULT_COLLECTION, name: "Default" }];
  }

  const boardIds = new Set(state.boards.map((b) => b.id));
  const fallbackBoard = boardIds.has(LEGACY_DEFAULT_COLLECTION)
    ? LEGACY_DEFAULT_COLLECTION
    : state.boards[0].id;

  state.activeBoardId = boardIds.has(legacyCollections?.activeId)
    ? legacyCollections.activeId
    : fallbackBoard;

  for (const track of Object.values(legacyTracks ?? {})) {
    if (!track || typeof track.videoId !== "string") continue;
    const sound = createSound({
      boardId: boardIds.has(track.collectionId) ? track.collectionId : fallbackBoard,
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
 * Fills in anything missing from a saved state so older or partial saves load.
 * @param {any} saved
 * @returns {import("./model.js").JukeboxState}
 */
export function normalizeState(saved) {
  const state = createDefaultState();
  if (Array.isArray(saved.boards) && saved.boards.length > 0) state.boards = saved.boards;
  if (Array.isArray(saved.sounds)) {
    state.sounds = saved.sounds.map((sound) => ({
      ...sound,
      channel: normalizeChannel(sound.channel),
    }));
  }
  if (Array.isArray(saved.scenes)) {
    state.scenes = saved.scenes.filter(
      (scene) => scene && typeof scene.id === "string" && Array.isArray(scene.sounds),
    );
  }
  for (const id of CHANNEL_IDS) {
    state.channels[id] = { ...state.channels[id], ...saved.channels?.[id] };
  }
  if (typeof saved.masterVolume === "number") state.masterVolume = saved.masterVolume;
  if (saved.settings?.mode === "edit") state.settings.mode = "edit";
  state.activeBoardId = state.boards.some((b) => b.id === saved.activeBoardId)
    ? saved.activeBoardId
    : state.boards[0].id;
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
    return { state: normalizeState(saved), migrated: false };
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
