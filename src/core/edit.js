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
 * Works out which key plays which sound on a board: each channel's sounds take
 * its keyboard row (see ROW_KEYS) in board order. Sounds past the end of the
 * row get no key.
 * @param {import("./model.js").Sound[]} sounds The board's sounds, in order.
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
 * Moves a sound to a position among its own board's sounds. Other boards'
 * sounds keep their places in the shared list.
 * @param {import("./model.js").JukeboxState} state
 * @param {string} soundId
 * @param {number} toIndex Position within the board.
 * @returns {boolean} Whether anything moved.
 */
export function moveSound(state, soundId, toIndex) {
  const sound = state.sounds.find((s) => s.id === soundId);
  if (!sound) return false;
  const slots = [];
  const boardSounds = [];
  state.sounds.forEach((s, index) => {
    if (s.boardId === sound.boardId) {
      slots.push(index);
      boardSounds.push(s);
    }
  });
  const from = boardSounds.indexOf(sound);
  const to = Math.max(0, Math.min(boardSounds.length - 1, toIndex));
  if (from === to) return false;
  moveItem(boardSounds, from, to);
  const sounds = [...state.sounds];
  slots.forEach((slot, i) => (sounds[slot] = boardSounds[i]));
  state.sounds = sounds;
  return true;
}

/**
 * @param {import("./model.js").JukeboxState} state
 * @param {string} boardId
 * @param {number} toIndex
 * @returns {boolean} Whether anything moved.
 */
export function moveBoard(state, boardId, toIndex) {
  const from = state.boards.findIndex((b) => b.id === boardId);
  const to = Math.max(0, Math.min(state.boards.length - 1, toIndex));
  if (from < 0 || from === to) return false;
  const boards = [...state.boards];
  moveItem(boards, from, to);
  state.boards = boards;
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
    if (!state.boards.some((b) => b.id === sound.boardId)) return;
    if (state.sounds.some((s) => s.id === sound.id)) return;
    const sounds = [...state.sounds];
    sounds.splice(Math.min(index, sounds.length), 0, sound);
    state.sounds = sounds;
  };
}

/**
 * Removes a board and its sounds. The last board cannot be removed.
 * @param {import("./model.js").JukeboxState} state
 * @param {string} boardId
 * @returns {(() => void) | null} Restores the board, its sounds and their order.
 */
export function removeBoard(state, boardId) {
  if (state.boards.length <= 1) return null;
  const boardIndex = state.boards.findIndex((b) => b.id === boardId);
  if (boardIndex < 0) return null;
  const board = state.boards[boardIndex];
  const wasActive = state.activeBoardId === boardId;
  /** @type {[number, import("./model.js").Sound][]} */
  const removed = [];
  state.sounds.forEach((s, index) => {
    if (s.boardId === boardId) removed.push([index, s]);
  });

  /** @type {[number, import("./model.js").Scene][]} */
  const removedScenes = [];
  state.scenes.forEach((s, index) => {
    if (s.boardId === boardId) removedScenes.push([index, s]);
  });

  state.sounds = state.sounds.filter((s) => s.boardId !== boardId);
  state.scenes = state.scenes.filter((s) => s.boardId !== boardId);
  state.boards = state.boards.filter((b) => b.id !== boardId);
  if (wasActive) state.activeBoardId = state.boards[Math.max(0, boardIndex - 1)].id;

  return () => {
    if (state.boards.some((b) => b.id === board.id)) return;
    const boards = [...state.boards];
    boards.splice(Math.min(boardIndex, boards.length), 0, board);
    state.boards = boards;
    const sounds = [...state.sounds];
    for (const [index, sound] of removed) {
      sounds.splice(Math.min(index, sounds.length), 0, sound);
    }
    state.sounds = sounds;
    const scenes = [...state.scenes];
    for (const [index, scene] of removedScenes) {
      scenes.splice(Math.min(index, scenes.length), 0, scene);
    }
    state.scenes = scenes;
    if (wasActive) state.activeBoardId = board.id;
  };
}

/**
 * Puts a sound on a channel, before another sound or at the end of that
 * channel's sounds on its board. Used by dragging pads between channels.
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

  const board = state.sounds.filter((s) => s.boardId === sound.boardId);
  const from = board.indexOf(sound);
  const target = beforeId ? board.find((s) => s.id === beforeId) : null;
  let to;
  if (target) {
    to = board.indexOf(target);
  } else {
    const last = board.findLastIndex((s) => s !== sound && s.channel === channel);
    to = last < 0 ? from : last + 1;
  }
  // Removing the sound first shifts later positions down by one.
  if (to > from) to -= 1;
  const moved = moveSound(state, soundId, to);
  return changedChannel || moved;
}
