import { CHANNEL_DEFAULTS } from "./model.js";

const TICK_MS = 50;

/**
 * Public, UI-facing status of one playing sound.
 * @typedef {object} VoiceStatus
 * @property {string} soundId
 * @property {"cued" | "loading" | "playing" | "stopping"} status
 *   "cued": a paused player is ready (preloaded) but the sound is not playing.
 * @property {string} [error]
 * @property {{ direction: "in" | "out", start: number, duration: number }} [fade]
 *   The fade in progress, timed in milliseconds on the mixer's clock.
 */

/**
 * @typedef {object} MixerOptions
 * @property {import("./model.js").JukeboxState} state Read for sounds, channels and volumes.
 * @property {Record<string, import("../providers/provider.js").Provider>} providers
 * @property {Record<string, VoiceStatus>} [voices] Object to publish voice status into
 *   (pass a Vue reactive object to render it).
 * @property {(soundId: string) => HTMLElement | Promise<HTMLElement>} [createContainer]
 *   Where a player is mounted. Called after the voice is published, so a UI can render it.
 * @property {(soundId: string, container: HTMLElement) => void} [removeContainer]
 * @property {() => number} [now] Milliseconds clock.
 * @property {(soundId: string, error: unknown) => void} [onFailed] A sound could not start.
 */

/**
 * Plays several sounds at once, grouped into channels, with fades.
 * The mixer owns one live player per playing sound.
 * @param {MixerOptions} options
 */
export function createMixer(options) {
  const { state, providers } = options;
  const voices = options.voices ?? {};
  const now = options.now ?? (() => Date.now());
  const createContainer = options.createContainer ?? (() => document.createElement("div"));
  const removeContainer = options.removeContainer ?? ((_, el) => el?.remove());

  /**
   * Internal data per voice, kept out of the published (possibly reactive) object.
   * @type {Map<string, { player: import("../providers/provider.js").SourcePlayer | null,
   *   container: HTMLElement | null, gain: number, loading: Promise<void> | null,
   *   cuedAt?: number,
   *   fade: null | { from: number, to: number, start: number, duration: number,
   *   done?: () => void } }>}
   */
  const internals = new Map();
  let timer = null;

  const findSound = (soundId) => state.sounds.find((s) => s.id === soundId);

  // Loudness is set per channel only: there is no per-sound or master volume.
  function effectiveVolume(sound, gain) {
    const channel = state.channels[sound.channel];
    if (!channel || channel.muted) return 0;
    const value = channel.volume * gain;
    return Math.max(0, Math.min(100, Math.round(value)));
  }

  function applyVolume(soundId) {
    const internal = internals.get(soundId);
    const sound = findSound(soundId);
    if (!internal?.player || !sound) return;
    internal.player.setVolume(effectiveVolume(sound, internal.gain));
  }

  function tick() {
    const t = now();
    let active = false;
    for (const [soundId, internal] of internals) {
      const fade = internal.fade;
      if (!fade) continue;
      const progress = fade.duration <= 0 ? 1 : Math.min(1, (t - fade.start) / fade.duration);
      internal.gain = fade.from + (fade.to - fade.from) * progress;
      applyVolume(soundId);
      if (progress >= 1) {
        internal.fade = null;
        if (voices[soundId]) delete voices[soundId].fade;
        fade.done?.();
      } else {
        active = true;
      }
    }
    if (!active && timer !== null) {
      clearInterval(timer);
      timer = null;
    }
  }

  function fadeTo(soundId, target, seconds, done) {
    const internal = internals.get(soundId);
    if (!internal) return;
    internal.fade = {
      from: internal.gain,
      to: target,
      start: now(),
      duration: seconds * 1000,
      done,
    };
    if (voices[soundId] && seconds > 0) {
      voices[soundId].fade = {
        direction: target >= internal.gain ? "in" : "out",
        start: internal.fade.start,
        duration: seconds * 1000,
      };
    }
    if (seconds <= 0) {
      tick();
      return;
    }
    if (timer === null) timer = setInterval(tick, TICK_MS);
  }

  function destroyVoice(soundId) {
    const internal = internals.get(soundId);
    if (!internal) return;
    internals.delete(soundId);
    delete voices[soundId];
    try {
      internal.player?.destroy();
    } finally {
      removeContainer(soundId, internal.container);
    }
  }

  /**
   * A sound finished or faded out: keep its player paused at the start if it
   * is still wanted warm, so the next play starts at once; else release it.
   */
  function release(soundId) {
    const internal = internals.get(soundId);
    const sound = findSound(soundId);
    if (!internal?.player || !sound || !warm.has(soundId)) {
      destroyVoice(soundId);
      return;
    }
    internal.fade = null;
    internal.gain = 0;
    try {
      if (internal.player.cue) internal.player.cue();
      else {
        internal.player.pause();
        internal.player.seek(sound.source.start ?? 0);
      }
    } catch (error) {
      console.warn("Could not rewind a sound for reuse:", error);
      destroyVoice(soundId);
      return;
    }
    internal.cuedAt = sound.source.start ?? 0;
    voices[soundId] = { soundId, status: "cued" };
  }

  function handleEnded(soundId) {
    const sound = findSound(soundId);
    const internal = internals.get(soundId);
    if (!sound || !internal?.player) return;
    const status = voices[soundId]?.status;
    if (status === "cued") return;
    if (sound.loop && status === "playing") {
      internal.player.seek(sound.source.start ?? 0);
      internal.player.play();
    } else {
      release(soundId);
    }
  }

  /** Starts a voice whose player is ready. */
  function start(soundId) {
    const internal = internals.get(soundId);
    const sound = findSound(soundId);
    if (!internal?.player || !sound) return;
    internal.gain = sound.fadeIn > 0 ? 0 : 1;
    applyVolume(soundId);
    // The trim may have changed since the player was prepared.
    const from = sound.source.start ?? 0;
    if (internal.cuedAt !== undefined && internal.cuedAt !== from) internal.player.seek(from);
    internal.cuedAt = undefined;
    internal.player.play();
    voices[soundId] = { soundId, status: "playing" };
    fadeTo(soundId, 1, sound.fadeIn);
  }

  /**
   * Creates the voice and its player. With status "cued" the player is only
   * prepared (paused, hidden); with "loading" it starts once ready.
   * @param {string} soundId
   * @param {"loading" | "cued"} status
   */
  function load(soundId, status) {
    const sound = findSound(soundId);
    const provider = providers[sound.source.provider];
    if (!provider) throw new Error(`No provider for "${sound.source.provider}"`);

    const internal = { player: null, container: null, gain: 0, fade: null, loading: null };
    internals.set(soundId, internal);
    voices[soundId] = { soundId, status };

    internal.loading = (async () => {
      let player;
      try {
        const container = await createContainer(soundId);
        if (internals.get(soundId) !== internal || voices[soundId]?.status === "stopping") {
          removeContainer(soundId, container);
          if (internals.get(soundId) === internal) destroyVoice(soundId);
          return;
        }
        internal.container = container;
        player = await provider.createPlayer(sound.source, container, {
          onEnded: () => handleEnded(soundId),
          onError: (error) => {
            if (voices[soundId]) voices[soundId].error = String(error);
          },
        });
      } catch (error) {
        const wanted = voices[soundId]?.status === "loading";
        if (internals.get(soundId) === internal) destroyVoice(soundId);
        if (wanted) {
          console.error("Failed to start sound:", error);
          options.onFailed?.(soundId, error);
        } else {
          console.warn("Could not preload sound:", error);
        }
        return;
      }

      if (internals.get(soundId) !== internal) {
        player.destroy(); // Dropped while loading.
        return;
      }
      internal.player = player;
      internal.loading = null;
      const now = voices[soundId]?.status;
      if (now === "stopping") {
        // Stopped while loading.
        release(soundId);
      } else if (now === "loading") {
        start(soundId);
      } else {
        internal.cuedAt = sound.source.start ?? 0;
        player.setVolume(0);
      }
    })();
    return internal.loading;
  }

  /** Starts a sound, fading out others on an exclusive channel. */
  async function play(soundId) {
    const sound = findSound(soundId);
    if (!sound) return;
    if (!providers[sound.source.provider]) {
      throw new Error(`No provider for "${sound.source.provider}"`);
    }

    const voice = voices[soundId];
    if (voice && voice.status !== "cued") {
      if (voice.status === "stopping") {
        const internal = internals.get(soundId);
        if (internal.player) {
          voice.status = "playing";
          fadeTo(soundId, 1, sound.fadeIn);
        } else {
          voice.status = "loading";
          return internal.loading;
        }
      }
      return internals.get(soundId)?.loading ?? undefined;
    }

    if (CHANNEL_DEFAULTS[sound.channel]?.exclusive) {
      for (const other of Object.keys(voices)) {
        if (other !== soundId && findSound(other)?.channel === sound.channel) stop(other);
      }
    }

    if (voice) {
      // Preloaded: start now, or as soon as its player is ready.
      const internal = internals.get(soundId);
      if (internal.player) start(soundId);
      else {
        voice.status = "loading";
        return internal.loading;
      }
      return;
    }
    return load(soundId, "loading");
  }

  /** Fades a sound out, then rewinds it for reuse or releases its player. */
  function stop(soundId) {
    const internal = internals.get(soundId);
    const voice = voices[soundId];
    if (!internal || !voice || voice.status === "cued") return;
    voice.status = "stopping";
    if (!internal.player) return; // Handled once loading finishes.
    const sound = findSound(soundId);
    fadeTo(soundId, 0, sound?.fadeOut ?? 0, () => release(soundId));
  }

  function toggle(soundId) {
    const voice = voices[soundId];
    if (voice && voice.status !== "stopping" && voice.status !== "cued") stop(soundId);
    else return play(soundId);
  }

  function stopAll() {
    for (const soundId of Object.keys(voices)) stop(soundId);
  }

  /** @param {string} channel */
  function stopChannel(channel) {
    for (const soundId of Object.keys(voices)) {
      if (findSound(soundId)?.channel === channel) stop(soundId);
    }
  }

  /**
   * Where a playing sound is, if its player can tell.
   * @returns {{ current: number, duration: number } | null} Seconds.
   */
  function position(soundId) {
    const player = internals.get(soundId)?.player;
    if (!player?.getCurrentTime) return null;
    return { current: player.getCurrentTime() || 0, duration: player.getDuration?.() || 0 };
  }

  /** Jumps a playing sound to a time, in seconds. */
  function seek(soundId, seconds) {
    internals.get(soundId)?.player?.seek(seconds);
  }

  /** Re-applies volumes after a channel volume or mute change. */
  function refreshVolumes() {
    for (const soundId of internals.keys()) applyVolume(soundId);
  }

  /** Drops voices whose sound no longer exists (deleted sounds or scenes). */
  function prune() {
    for (const soundId of [...internals.keys()]) {
      if (!findSound(soundId)) destroyVoice(soundId);
    }
  }

  /** Ids of sounds to keep a paused player ready for. */
  let warm = new Set();
  let warmQueue = [];
  /** @type {Promise<void> | null} */
  let warming = null;

  /**
   * Keeps paused players ready for these sounds, so they start without
   * waiting for the player to load. Loads one at a time, in order, and
   * releases ready players of sounds no longer listed (playing ones finish first).
   * @param {string[]} soundIds
   * @returns {Promise<void>} Settles once every listed sound has been tried.
   */
  function preload(soundIds) {
    warm = new Set(soundIds.filter((id) => findSound(id)));
    for (const [soundId] of internals) {
      if (!warm.has(soundId) && voices[soundId]?.status === "cued") destroyVoice(soundId);
    }
    warmQueue = [...warm].filter((id) => !internals.has(id));
    warming ??= warmNext().finally(() => (warming = null));
    return warming;
  }

  async function warmNext() {
    while (warmQueue.length > 0) {
      const soundId = warmQueue.shift();
      if (!warm.has(soundId) || internals.has(soundId) || !findSound(soundId)) continue;
      const provider = providers[findSound(soundId).source.provider];
      if (!provider) continue;
      await load(soundId, "cued");
    }
  }

  function isActive(soundId) {
    const status = voices[soundId]?.status;
    return status === "loading" || status === "playing";
  }

  return {
    voices,
    play,
    stop,
    toggle,
    stopAll,
    stopChannel,
    position,
    seek,
    refreshVolumes,
    prune,
    preload,
    isActive,
  };
}
