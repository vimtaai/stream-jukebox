import { CHANNEL_IDS, createSound, newId } from "./model.js";
import { normalizeHotkey } from "./edit.js";

/** Marks a JSON file as a jukebox board. */
export const BOARD_FILE_FORMAT = "stream-jukebox/board";
export const BOARD_FILE_VERSION = 1;

/**
 * A board as saved to a file: no ids, so it can be imported any number of times.
 * @typedef {object} BoardFile
 * @property {string} format Always BOARD_FILE_FORMAT.
 * @property {number} version
 * @property {string} name
 * @property {BoardFileSound[]} sounds
 */

/**
 * @typedef {Omit<import("./model.js").Sound, "id" | "boardId">} BoardFileSound
 */

/**
 * @param {import("./model.js").JukeboxState} state
 * @param {string} boardId
 * @returns {BoardFile}
 */
export function exportBoard(state, boardId) {
  const board = state.boards.find((b) => b.id === boardId);
  if (!board) throw new Error("No such board");
  return {
    format: BOARD_FILE_FORMAT,
    version: BOARD_FILE_VERSION,
    name: board.name,
    sounds: state.sounds
      .filter((s) => s.boardId === boardId)
      .map(({ id: _id, boardId: _boardId, ...rest }) => JSON.parse(JSON.stringify(rest))),
  };
}

/** A safe file name for a board export. */
export function boardFileName(name) {
  const base = String(name || "board")
    .normalize("NFKD")
    .replace(/[^\w\- ]+/g, "")
    .trim()
    .replace(/\s+/g, "-")
    .toLowerCase();
  return `${base || "board"}.jukebox.json`;
}

const clamp = (value, min, max, fallback) =>
  typeof value === "number" && Number.isFinite(value)
    ? Math.max(min, Math.min(max, value))
    : fallback;

/**
 * Checks a parsed JSON file and keeps only well-formed sounds.
 * @param {unknown} data
 * @returns {{ name: string, sounds: BoardFileSound[], skipped: number }}
 * @throws {Error} With a message for people when the file is not a board.
 */
export function parseBoardFile(data) {
  if (!data || typeof data !== "object" || /** @type {any} */ (data).format !== BOARD_FILE_FORMAT) {
    throw new Error("This file is not a jukebox board.");
  }
  const file = /** @type {any} */ (data);
  if (typeof file.version !== "number" || file.version > BOARD_FILE_VERSION) {
    throw new Error("This board was saved by a newer version of the jukebox.");
  }
  const list = Array.isArray(file.sounds) ? file.sounds : [];
  const sounds = [];
  for (const raw of list) {
    const source = raw?.source;
    if (!source || typeof source.provider !== "string" || typeof source.id !== "string") continue;
    const channel = CHANNEL_IDS.includes(raw.channel) ? raw.channel : "music";
    const defaults = createSound({ boardId: "", source, channel });
    /** @type {import("../providers/provider.js").SourceRef} */
    const cleanSource = { provider: source.provider, id: source.id };
    const start = clamp(source.start, 0, Infinity, undefined);
    const end = clamp(source.end, 0, Infinity, undefined);
    if (start !== undefined) cleanSource.start = start;
    if (end !== undefined && end > (start ?? 0)) cleanSource.end = end;
    /** @type {BoardFileSound} */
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
    const hotkey = normalizeHotkey(raw.hotkey);
    if (hotkey) sound.hotkey = hotkey;
    sounds.push(sound);
  }
  const name = typeof file.name === "string" && file.name.trim() ? file.name.trim() : "Imported";
  return { name, sounds, skipped: list.length - sounds.length };
}

/**
 * Adds an imported board as a new board and makes it active.
 * @param {import("./model.js").JukeboxState} state
 * @param {{ name: string, sounds: BoardFileSound[] }} parsed
 * @returns {import("./model.js").Board}
 */
export function importBoard(state, parsed) {
  const taken = new Set(state.boards.map((b) => b.name));
  let name = parsed.name;
  for (let n = 2; taken.has(name); n++) name = `${parsed.name} (${n})`;
  const board = { id: newId(), name };
  state.boards.push(board);
  for (const sound of parsed.sounds) {
    state.sounds.push({ ...sound, id: newId(), boardId: board.id });
  }
  state.activeBoardId = board.id;
  return board;
}
