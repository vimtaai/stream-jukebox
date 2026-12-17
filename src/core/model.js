/**
 * Data model of the jukebox. Everything here is plain JSON so it can be saved,
 * exported and (later) sent to the phone remote.
 */

export const SCHEMA_VERSION = 1;

/** @typedef {"music" | "ambience" | "effects"} ChannelId */

/** @type {ChannelId[]} */
export const CHANNEL_IDS = ["music", "ambience", "effects"];

/**
 * How each channel behaves.
 * - exclusive: starting a sound fades out the others on the channel.
 * - loop / fade: defaults for new sounds on the channel (fades in seconds).
 */
export const CHANNEL_DEFAULTS = {
  music: { label: "Music", exclusive: true, loop: true, fadeIn: 2, fadeOut: 2 },
  ambience: { label: "Ambience", exclusive: false, loop: true, fadeIn: 3, fadeOut: 3 },
  effects: { label: "Effects", exclusive: false, loop: false, fadeIn: 0, fadeOut: 0.5 },
};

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
 * @property {number} masterVolume 0-100
 * @property {{ layout: "list" | "grid" }} settings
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
      effects: { volume: 100, muted: false },
    },
    masterVolume: 100,
    settings: { layout: "list" },
  };
}

/**
 * @param {Omit<Partial<Sound>, "source"> & { boardId: string, source: Sound["source"] }} fields
 * @returns {Sound}
 */
export function createSound(fields) {
  const channel = fields.channel ?? "music";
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
