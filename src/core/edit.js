/**
 * Pure editing operations on the jukebox state. Each removal returns a function
 * that puts things back, which the store keeps for undo.
 */

/** Global shortcuts; they cannot be used as a sound's hotkey. */
export const RESERVED_KEYS = new Set(["[", "]", "/", "?", " "]);

const POSITION_KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "0"];

/**
 * Cleans up a hotkey: one letter or digit, lower case.
 * @param {unknown} key
 * @returns {string | undefined}
 */
export function normalizeHotkey(key) {
  if (typeof key !== "string") return undefined;
  const value = key.trim().toLowerCase();
  return /^[a-z0-9]$/.test(value) ? value : undefined;
}

/**
 * Works out which key plays which sound on a board. A sound's own hotkey wins;
 * otherwise the first ten sounds get 1-9 and 0 by position, unless another
 * sound already claimed that digit.
 * @param {import("./model.js").Sound[]} sounds The board's sounds, in order.
 * @returns {Map<string, string>} key -> sound id
 */
export function resolveHotkeys(sounds) {
  const keys = new Map();
  for (const sound of sounds) {
    const key = normalizeHotkey(sound.hotkey);
    if (key && !keys.has(key)) keys.set(key, sound.id);
  }
  sounds.slice(0, POSITION_KEYS.length).forEach((sound, index) => {
    const key = POSITION_KEYS[index];
    if (!normalizeHotkey(sound.hotkey) && !keys.has(key)) keys.set(key, sound.id);
  });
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

  state.sounds = state.sounds.filter((s) => s.boardId !== boardId);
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
    if (wasActive) state.activeBoardId = board.id;
  };
}
