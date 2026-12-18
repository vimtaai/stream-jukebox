/**
 * Contract every audio source (YouTube now, local files later) implements.
 * The mixer only talks to providers through these shapes.
 */

/**
 * Where a sound comes from. `id` is provider-specific (a YouTube video id).
 * @typedef {object} SourceRef
 * @property {string} provider Provider id, e.g. "youtube".
 * @property {string} id Provider-specific media id.
 * @property {number} [start] Where playback starts, in seconds.
 * @property {number} [end] Where playback ends (or loops), in seconds.
 */

/**
 * Display data looked up for a source.
 * @typedef {object} SourceMetadata
 * @property {string} [title]
 * @property {string} [thumbnail] Image URL.
 */

/**
 * A live player for one sound. Volume is 0-100.
 * @typedef {object} SourcePlayer
 * @property {() => void} play
 * @property {() => void} pause
 * @property {(seconds: number) => void} seek
 * @property {(volume: number) => void} setVolume
 * @property {() => void} destroy
 * @property {() => void} [cue] Stops and rewinds to the start, ready to play again
 *   without reloading. Without it the mixer pauses and seeks.
 * @property {() => number} [getCurrentTime] Seconds into the media.
 * @property {() => number} [getDuration] Length of the media in seconds (0 until known).
 */

/**
 * Events a player reports back to the mixer.
 * @typedef {object} SourcePlayerEvents
 * @property {() => void} [onReady]
 * @property {() => void} [onEnded]
 * @property {(error: unknown) => void} [onError]
 */

/**
 * @typedef {object} Provider
 * @property {string} id
 * @property {(input: string) => SourceRef | null} parse
 *   Turns user input (a pasted URL) into a source, or null if it is not this provider's.
 * @property {(source: SourceRef) => Promise<SourceMetadata>} fetchMetadata
 * @property {(source: SourceRef, container: HTMLElement, events: SourcePlayerEvents) => Promise<SourcePlayer>} createPlayer
 */

export {};
