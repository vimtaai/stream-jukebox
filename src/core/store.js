import { nextTick, reactive, watch } from "vue";
import { loadState, saveState } from "./migrate.js";
import { createMixer } from "./mixer.js";
import { createSound, newId } from "./model.js";
import {
  moveBoard as moveBoardIn,
  moveSound as moveSoundIn,
  placeSound as placeSoundIn,
  removeBoard,
  removeSound,
} from "./edit.js";
import { exportBoard as exportBoardFrom, importBoard as importBoardInto } from "./board-file.js";
import { captureSounds, planScene } from "./scenes.js";
import { providers, parseSource } from "../providers/index.js";
import { notify } from "../ui.js";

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
  // The PlayerDock component renders a visible slot for each voice; wait for it.
  createContainer: async (soundId) => {
    await nextTick();
    const slot = document.querySelector(`[data-player-slot="${CSS.escape(soundId)}"]`);
    if (!slot) throw new Error("No player slot rendered for sound");
    return slot;
  },
  removeContainer: () => {},
  onFailed: (soundId) => {
    const title = findSound(soundId)?.title ?? "that sound";
    notify(`Couldn't play "${title}". The video may be private or blocked from embedding.`, {
      tone: "error",
    });
  },
});

watch(
  () => [
    state.masterVolume,
    ...Object.values(state.channels).flatMap((c) => [c.volume, c.muted]),
    ...state.sounds.flatMap((s) => [s.volume, s.channel]),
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

/** Ids of the sounds playing or loading now. */
export function activeIds() {
  return Object.keys(mixer.voices).filter((id) => mixer.isActive(id));
}

/** @param {"play" | "edit"} mode */
export function setMode(mode) {
  state.settings.mode = mode;
}

export function findSound(soundId) {
  return state.sounds.find((s) => s.id === soundId);
}

/**
 * Looks up a pasted link without adding anything.
 * @param {string} input
 * @returns {Promise<{ source: import("../providers/provider.js").SourceRef,
 *   title?: string, thumbnail?: string } | null>} null if the link is not understood.
 */
export async function lookUpLink(input) {
  const source = parseSource(input);
  if (!source) return null;
  const metadata = await providers[source.provider].fetchMetadata(source);
  return { source, ...metadata };
}

/**
 * Adds a sound to the active board (or the board named in the fields).
 * @param {Omit<Partial<import("./model.js").Sound>, "source"> &
 *   { source: import("../providers/provider.js").SourceRef }} fields
 */
export function addSound(fields) {
  const sound = createSound({ boardId: state.activeBoardId, ...fields });
  state.sounds.push(sound);
  return sound;
}

/**
 * Adds a sound from a pasted link to the active board.
 * @param {string} input
 * @param {{ title?: string, channel?: import("./model.js").ChannelId }} [overrides]
 * @returns {Promise<import("./model.js").Sound | null>} null if the link is not understood.
 */
export async function addSoundFromLink(input, overrides = {}) {
  const found = await lookUpLink(input);
  if (!found) return null;
  return addSound({
    source: found.source,
    thumbnail: found.thumbnail,
    ...overrides,
    title: overrides.title || found.title || "Untitled",
  });
}

/** Adds a copy of a sound right after it. */
export function duplicateSound(soundId) {
  const index = state.sounds.findIndex((s) => s.id === soundId);
  if (index < 0) return null;
  const copy = JSON.parse(JSON.stringify(state.sounds[index]));
  Object.assign(copy, { id: newId(), title: `${copy.title} (copy)` });
  state.sounds.splice(index + 1, 0, copy);
  return copy;
}

export function updateSound(soundId, changes) {
  const sound = findSound(soundId);
  if (sound) Object.assign(sound, changes);
}

/**
 * Things that can be undone, newest last.
 * @type {{ entries: { id: string, label: string, restore: () => void }[] }}
 */
export const history = reactive({ entries: [] });
const HISTORY_LIMIT = 30;

function remember(label, restore) {
  const entry = { id: newId(), label, restore };
  history.entries.push(entry);
  if (history.entries.length > HISTORY_LIMIT) history.entries.shift();
  return entry;
}

/** Undoes the newest change, or the one with the given id. */
export function undo(entryId) {
  const index = entryId
    ? history.entries.findIndex((e) => e.id === entryId)
    : history.entries.length - 1;
  if (index < 0) return null;
  const [entry] = history.entries.splice(index, 1);
  entry.restore();
  return entry;
}

export function deleteSound(soundId) {
  const title = findSound(soundId)?.title;
  const restore = removeSound(state, soundId);
  return restore ? remember(`Deleted "${title}"`, restore) : null;
}

export function moveSound(soundId, toIndex) {
  return moveSoundIn(state, soundId, toIndex);
}

/** Moves a sound onto a channel, before another sound or at the channel's end. */
export function placeSound(soundId, channel, beforeId = null) {
  return placeSoundIn(state, soundId, channel, beforeId);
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
  const name = state.boards.find((b) => b.id === boardId)?.name;
  const restore = removeBoard(state, boardId);
  return restore ? remember(`Deleted board "${name}"`, restore) : null;
}

export function moveBoard(boardId, toIndex) {
  return moveBoardIn(state, boardId, toIndex);
}

export function setActiveBoard(boardId) {
  if (state.boards.some((b) => b.id === boardId)) state.activeBoardId = boardId;
}

/** Switches to the board before (-1) or after (+1) the active one. */
export function stepBoard(delta) {
  const index = state.boards.findIndex((b) => b.id === state.activeBoardId);
  const next = state.boards[(index + delta + state.boards.length) % state.boards.length];
  if (next) state.activeBoardId = next.id;
}

/** The active board's scenes, in order. */
export function boardScenes() {
  return state.scenes.filter((s) => s.boardId === state.activeBoardId);
}

/**
 * Saves what is playing on the active board as a new scene.
 * @returns {import("./model.js").Scene | null} null when nothing plays.
 */
export function saveScene(name) {
  const sounds = captureSounds(activeSounds(), (id) => mixer.isActive(id));
  if (sounds.length === 0) return null;
  const scene = { id: newId(), boardId: state.activeBoardId, name: name || "New scene", sounds };
  state.scenes.push(scene);
  return scene;
}

/** Starts a scene's sounds at its volumes and fades out everything else. */
export function recallScene(sceneId) {
  const scene = state.scenes.find((s) => s.id === sceneId);
  if (!scene) return;
  const plan = planScene(scene, state.sounds, activeIds());
  for (const [soundId, volume] of plan.volumes) updateSound(soundId, { volume });
  for (const soundId of plan.stop) mixer.stop(soundId);
  for (const soundId of plan.start) mixer.play(soundId);
}

export function renameScene(sceneId, name) {
  const scene = state.scenes.find((s) => s.id === sceneId);
  if (scene && name) scene.name = name;
}

export function deleteScene(sceneId) {
  const index = state.scenes.findIndex((s) => s.id === sceneId);
  if (index < 0) return null;
  const [scene] = state.scenes.splice(index, 1);
  return remember(`Deleted scene "${scene.name}"`, () => {
    if (state.scenes.includes(scene)) return;
    state.scenes.splice(Math.min(index, state.scenes.length), 0, scene);
  });
}

export function exportBoard(boardId = state.activeBoardId) {
  return exportBoardFrom(state, boardId);
}

/** @param {{ name: string, sounds: import("./board-file.js").BoardFileSound[] }} parsed */
export function importBoard(parsed) {
  const board = importBoardInto(state, parsed);
  const restore = () => {
    removeBoard(state, board.id);
  };
  remember(`Imported board "${board.name}"`, restore);
  return board;
}
