/**
 * Data model of the jukebox. Everything here is plain JSON so it can be saved,
 * exported and (later) sent to the phone remote.
 */

export const SCHEMA_VERSION = 1;

/** @typedef {"music" | "ambience"} ChannelId */

/** @type {ChannelId[]} */
export const CHANNEL_IDS = ["music", "ambience"];

/**
 * How each channel behaves.
 * - exclusive: starting a sound fades out the others on the channel.
 * - loop / fade: defaults for new sounds on the channel (fades in seconds).
 */
export const CHANNEL_DEFAULTS = {
  music: { label: "Music", exclusive: true, loop: true, fadeIn: 2, fadeOut: 2 },
  ambience: { label: "Ambience", exclusive: false, loop: true, fadeIn: 3, fadeOut: 3 },
};

/**
 * Turns a stored channel id into a current one. The Effects channel was
 * removed; its sounds join Ambience, which also lets several play at once.
 * @param {unknown} channel
 * @returns {ChannelId}
 */
export function normalizeChannel(channel) {
  return CHANNEL_IDS.includes(/** @type {any} */ (channel))
    ? /** @type {ChannelId} */ (channel)
    : channel === "effects"
      ? "ambience"
      : "music";
}

/**
 * @typedef {object} Board
 * @property {string} id
 * @property {string} name
 */

/**
 * @typedef {object} Sound
 * @property {string} id
 * @property {string} boardId
 * @property {import("../providers/provider.js").SourceRef} source
 * @property {string} title
 * @property {string} [thumbnail]
 * @property {ChannelId} channel
 * @property {number} volume 0-100
 * @property {boolean} loop
 * @property {number} fadeIn Seconds.
 * @property {number} fadeOut Seconds.
 * @property {string} [hotkey] One letter or digit that toggles the sound.
 * @property {number} [duration] Length of the whole video in seconds, once a player has reported it.
 */

/**
 * A saved mix: which sounds play, and how loud, on one board.
 * @typedef {object} Scene
 * @property {string} id
 * @property {string} boardId
 * @property {string} name
 * @property {{ soundId: string, volume: number }[]} sounds
 */

/**
 * @typedef {object} ChannelSettings
 * @property {number} volume 0-100
 * @property {boolean} muted
 */

/**
 * @typedef {object} JukeboxState
 * @property {number} version
 * @property {Board[]} boards In display order.
 * @property {string} activeBoardId
 * @property {Sound[]} sounds In display order.
 * @property {Record<ChannelId, ChannelSettings>} channels
 * @property {Scene[]} scenes In display order.
 * @property {number} masterVolume 0-100
 * @property {{ mode: "play" | "edit" }} settings
 */

export function newId() {
  return crypto.randomUUID();
}

/** @returns {JukeboxState} */
export function createDefaultState() {
  const board = { id: newId(), name: "Default" };
  return {
    version: SCHEMA_VERSION,
    boards: [board],
    activeBoardId: board.id,
    sounds: [],
    channels: {
      music: { volume: 80, muted: false },
      ambience: { volume: 60, muted: false },
    },
    scenes: [],
    masterVolume: 100,
    settings: { mode: "play" },
  };
}

/**
 * @param {Omit<Partial<Sound>, "source"> & { boardId: string, source: Sound["source"] }} fields
 * @returns {Sound}
 */
export function createSound(fields) {
  const channel = normalizeChannel(fields.channel ?? "music");
  const defaults = CHANNEL_DEFAULTS[channel];
  return {
    id: newId(),
    title: "Untitled",
    volume: 100,
    loop: defaults.loop,
    fadeIn: defaults.fadeIn,
    fadeOut: defaults.fadeOut,
    ...fields,
    channel,
  };
}
