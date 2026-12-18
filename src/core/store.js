import { nextTick, reactive, watch } from "vue";
import { loadState, saveState } from "./migrate.js";
import { createMixer } from "./mixer.js";
import { createSound, newId } from "./model.js";
import {
  moveScene as moveSceneIn,
  moveSound as moveSoundIn,
  placeSound as placeSoundIn,
  removeScene,
  removeSound,
} from "./edit.js";
import { exportScene as exportSceneFrom, importScene as importSceneInto } from "./scene-file.js";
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

/**
 * How many sounds of the active scene get a paused player ahead of time.
 * Each YouTube player is a full page in an iframe, so keep this modest.
 */
const PRELOAD_LIMIT = 8;
let preloadTimer = null;
watch(
  () =>
    activeSounds()
      .slice(0, PRELOAD_LIMIT)
      .map((s) => s.id)
      .join(" "),
  (ids) => {
    // Wait a moment, so flicking through scene tabs doesn't load every scene.
    clearTimeout(preloadTimer);
    preloadTimer = setTimeout(() => mixer.preload(ids ? ids.split(" ") : []), 600);
  },
  { immediate: true },
);

export function activeSounds() {
  return state.sounds.filter((s) => s.sceneId === state.activeSceneId);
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
 * Adds a sound to the active scene (or the scene named in the fields).
 * @param {Omit<Partial<import("./model.js").Sound>, "source"> &
 *   { source: import("../providers/provider.js").SourceRef }} fields
 */
export function addSound(fields) {
  const sound = createSound({ sceneId: state.activeSceneId, ...fields });
  state.sounds.push(sound);
  return sound;
}

/**
 * Adds a sound from a pasted link to the active scene.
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

export function addScene(name = "New scene") {
  const scene = { id: newId(), name };
  state.scenes.push(scene);
  state.activeSceneId = scene.id;
  return scene;
}

export function renameScene(sceneId, name) {
  const scene = state.scenes.find((b) => b.id === sceneId);
  if (scene && name) scene.name = name;
}

export function deleteScene(sceneId) {
  const name = state.scenes.find((b) => b.id === sceneId)?.name;
  const restore = removeScene(state, sceneId);
  return restore ? remember(`Deleted scene "${name}"`, restore) : null;
}

export function moveScene(sceneId, toIndex) {
  return moveSceneIn(state, sceneId, toIndex);
}

export function setActiveScene(sceneId) {
  if (state.scenes.some((b) => b.id === sceneId)) state.activeSceneId = sceneId;
}

/** Switches to the scene before (-1) or after (+1) the active one. */
export function stepScene(delta) {
  const index = state.scenes.findIndex((b) => b.id === state.activeSceneId);
  const next = state.scenes[(index + delta + state.scenes.length) % state.scenes.length];
  if (next) state.activeSceneId = next.id;
}

export function exportScene(sceneId = state.activeSceneId) {
  return exportSceneFrom(state, sceneId);
}

/** @param {{ name: string, sounds: import("./scene-file.js").SceneFileSound[] }} parsed */
export function importScene(parsed) {
  const scene = importSceneInto(state, parsed);
  const restore = () => {
    removeScene(state, scene.id);
  };
  remember(`Imported scene "${scene.name}"`, restore);
  return scene;
}
