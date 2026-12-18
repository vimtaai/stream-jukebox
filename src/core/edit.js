/**
 * Pure editing operations on the jukebox state. Each removal returns a function
 * that puts things back, which the store keeps for undo.
 */

/**
 * Keys a channel's sounds get by position, following the keyboard's rows:
 * Music on the digits, Ambience on the letter rows.
 * @type {Record<import("./model.js").ChannelId, string[]>}
 */
export const ROW_KEYS = {
  music: [..."1234567890"],
  ambience: [..."qwertyuiopasdfghjklzxcvbnm"],
};

/**
 * Works out which key plays which sound on a scene: each channel's sounds take
 * its keyboard row (see ROW_KEYS) in scene order. Sounds past the end of the
 * row get no key.
 * @param {import("./model.js").Sound[]} sounds The scene's sounds, in order.
 * @returns {Map<string, string>} key -> sound id
 */
export function resolveHotkeys(sounds) {
  const keys = new Map();
  for (const [channel, row] of Object.entries(ROW_KEYS)) {
    const channelSounds = sounds.filter((sound) => sound.channel === channel);
    row.forEach((key, i) => {
      if (channelSounds[i]) keys.set(key, channelSounds[i].id);
    });
  }
  return keys;
}

/**
 * Moves an element of an array to a new index, in place.
 * @template T
 * @param {T[]} list
 * @param {number} from
 * @param {number} to
 */
function moveItem(list, from, to) {
  const [item] = list.splice(from, 1);
  list.splice(Math.max(0, Math.min(list.length, to)), 0, item);
}

/**
 * Moves a sound to a position among its own scene's sounds. Other scenes'
 * sounds keep their places in the shared list.
 * @param {import("./model.js").JukeboxState} state
 * @param {string} soundId
 * @param {number} toIndex Position within the scene.
 * @returns {boolean} Whether anything moved.
 */
export function moveSound(state, soundId, toIndex) {
  const sound = state.sounds.find((s) => s.id === soundId);
  if (!sound) return false;
  const slots = [];
  const sceneSounds = [];
  state.sounds.forEach((s, index) => {
    if (s.sceneId === sound.sceneId) {
      slots.push(index);
      sceneSounds.push(s);
    }
  });
  const from = sceneSounds.indexOf(sound);
  const to = Math.max(0, Math.min(sceneSounds.length - 1, toIndex));
  if (from === to) return false;
  moveItem(sceneSounds, from, to);
  const sounds = [...state.sounds];
  slots.forEach((slot, i) => (sounds[slot] = sceneSounds[i]));
  state.sounds = sounds;
  return true;
}

/**
 * @param {import("./model.js").JukeboxState} state
 * @param {string} sceneId
 * @param {number} toIndex
 * @returns {boolean} Whether anything moved.
 */
export function moveScene(state, sceneId, toIndex) {
  const from = state.scenes.findIndex((b) => b.id === sceneId);
  const to = Math.max(0, Math.min(state.scenes.length - 1, toIndex));
  if (from < 0 || from === to) return false;
  const scenes = [...state.scenes];
  moveItem(scenes, from, to);
  state.scenes = scenes;
  return true;
}

/**
 * @param {import("./model.js").JukeboxState} state
 * @param {string} soundId
 * @returns {(() => void) | null} Restores the sound where it was.
 */
export function removeSound(state, soundId) {
  const index = state.sounds.findIndex((s) => s.id === soundId);
  if (index < 0) return null;
  const sound = state.sounds[index];
  state.sounds = state.sounds.filter((s) => s.id !== soundId);
  return () => {
    if (!state.scenes.some((b) => b.id === sound.sceneId)) return;
    if (state.sounds.some((s) => s.id === sound.id)) return;
    const sounds = [...state.sounds];
    sounds.splice(Math.min(index, sounds.length), 0, sound);
    state.sounds = sounds;
  };
}

/**
 * Removes a scene and its sounds. The last scene cannot be removed.
 * @param {import("./model.js").JukeboxState} state
 * @param {string} sceneId
 * @returns {(() => void) | null} Restores the scene, its sounds and their order.
 */
export function removeScene(state, sceneId) {
  if (state.scenes.length <= 1) return null;
  const sceneIndex = state.scenes.findIndex((b) => b.id === sceneId);
  if (sceneIndex < 0) return null;
  const scene = state.scenes[sceneIndex];
  const wasActive = state.activeSceneId === sceneId;
  /** @type {[number, import("./model.js").Sound][]} */
  const removed = [];
  state.sounds.forEach((s, index) => {
    if (s.sceneId === sceneId) removed.push([index, s]);
  });

  state.sounds = state.sounds.filter((s) => s.sceneId !== sceneId);
  state.scenes = state.scenes.filter((b) => b.id !== sceneId);
  if (wasActive) state.activeSceneId = state.scenes[Math.max(0, sceneIndex - 1)].id;

  return () => {
    if (state.scenes.some((b) => b.id === scene.id)) return;
    const scenes = [...state.scenes];
    scenes.splice(Math.min(sceneIndex, scenes.length), 0, scene);
    state.scenes = scenes;
    const sounds = [...state.sounds];
    for (const [index, sound] of removed) {
      sounds.splice(Math.min(index, sounds.length), 0, sound);
    }
    state.sounds = sounds;
    if (wasActive) state.activeSceneId = scene.id;
  };
}

/**
 * Puts a sound on a channel, before another sound or at the end of that
 * channel's sounds on its scene. Used by dragging pads between channels.
 * @param {import("./model.js").JukeboxState} state
 * @param {string} soundId
 * @param {import("./model.js").ChannelId} channel
 * @param {string | null} [beforeId] Sound to land in front of; null for the end.
 * @returns {boolean} Whether anything changed.
 */
export function placeSound(state, soundId, channel, beforeId = null) {
  const sound = state.sounds.find((s) => s.id === soundId);
  if (!sound || soundId === beforeId) return false;
  const changedChannel = sound.channel !== channel;
  sound.channel = channel;

  const scene = state.sounds.filter((s) => s.sceneId === sound.sceneId);
  const from = scene.indexOf(sound);
  const target = beforeId ? scene.find((s) => s.id === beforeId) : null;
  let to;
  if (target) {
    to = scene.indexOf(target);
  } else {
    const last = scene.findLastIndex((s) => s !== sound && s.channel === channel);
    to = last < 0 ? from : last + 1;
  }
  // Removing the sound first shifts later positions down by one.
  if (to > from) to -= 1;
  const moved = moveSound(state, soundId, to);
  return changedChannel || moved;
}
