import { nextTick, reactive, watch } from "vue";
import { loadState, saveState } from "./migrate.js";
import { createMixer } from "./mixer.js";
import { createSound, newId } from "./model.js";
import { providers, parseSource } from "../providers/index.js";

const { state: initialState, migrated } = loadState(window.localStorage);

/** The single source of truth, auto-saved to localStorage. */
export const state = reactive(initialState);

if (migrated) saveState(window.localStorage, state);

let saveTimer = null;
watch(
  state,
  () => {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => saveState(window.localStorage, state), 200);
  },
  { deep: true },
);
window.addEventListener("pagehide", () => saveState(window.localStorage, state));

export const mixer = createMixer({
  state,
  providers,
  voices: reactive({}),
  // The NowPlaying component renders a visible slot for each voice; wait for it.
  createContainer: async (soundId) => {
    await nextTick();
    const slot = document.querySelector(`[data-player-slot="${CSS.escape(soundId)}"]`);
    if (!slot) throw new Error("No player slot rendered for sound");
    return slot;
  },
  removeContainer: () => {},
});

watch(
  () => [
    state.masterVolume,
    ...Object.values(state.channels).flatMap((c) => [c.volume, c.muted]),
    ...state.sounds.map((s) => s.volume),
  ],
  () => mixer.refreshVolumes(),
);
watch(
  () => state.sounds.length,
  () => mixer.prune(),
);

export function activeSounds() {
  return state.sounds.filter((s) => s.boardId === state.activeBoardId);
}

export function findSound(soundId) {
  return state.sounds.find((s) => s.id === soundId);
}

/**
 * Adds a sound from a pasted link to the active board.
 * @param {string} input
 * @param {{ title?: string }} [overrides]
 * @returns {Promise<import("./model.js").Sound | null>} null if the link is not understood.
 */
export async function addSoundFromLink(input, overrides = {}) {
  const source = parseSource(input);
  if (!source) return null;
  const metadata = await providers[source.provider].fetchMetadata(source);
  const sound = createSound({
    boardId: state.activeBoardId,
    source,
    title: overrides.title || metadata.title || "Untitled",
    thumbnail: metadata.thumbnail,
  });
  state.sounds.push(sound);
  return sound;
}

export function updateSound(soundId, changes) {
  const sound = findSound(soundId);
  if (sound) Object.assign(sound, changes);
}

export function deleteSound(soundId) {
  state.sounds = state.sounds.filter((s) => s.id !== soundId);
}

export function addBoard(name = "New board") {
  const board = { id: newId(), name };
  state.boards.push(board);
  state.activeBoardId = board.id;
  return board;
}

export function renameBoard(boardId, name) {
  const board = state.boards.find((b) => b.id === boardId);
  if (board && name) board.name = name;
}

export function deleteBoard(boardId) {
  if (state.boards.length <= 1) return;
  state.sounds = state.sounds.filter((s) => s.boardId !== boardId);
  state.boards = state.boards.filter((b) => b.id !== boardId);
  if (state.activeBoardId === boardId) state.activeBoardId = state.boards[0].id;
}

export function setActiveBoard(boardId) {
  if (state.boards.some((b) => b.id === boardId)) state.activeBoardId = boardId;
}
