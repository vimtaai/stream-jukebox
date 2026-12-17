import { CHANNEL_DEFAULTS } from "./model.js";

const TICK_MS = 50;

/**
 * Public, UI-facing status of one playing sound.
 * @typedef {object} VoiceStatus
 * @property {string} soundId
 * @property {"loading" | "playing" | "stopping"} status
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
   *   container: HTMLElement | null, gain: number, fade: null | { from: number, to: number,
   *   start: number, duration: number, done?: () => void } }>}
   */
  const internals = new Map();
  let timer = null;

  const findSound = (soundId) => state.sounds.find((s) => s.id === soundId);

  function effectiveVolume(sound, gain) {
    const channel = state.channels[sound.channel];
    if (!channel || channel.muted) return 0;
    const value =
      (sound.volume / 100) * (channel.volume / 100) * (state.masterVolume / 100) * gain * 100;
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

  function handleEnded(soundId) {
    const sound = findSound(soundId);
    const internal = internals.get(soundId);
    if (!sound || !internal?.player) return;
    if (sound.loop && voices[soundId]?.status === "playing") {
      internal.player.seek(sound.source.start ?? 0);
      internal.player.play();
    } else {
      destroyVoice(soundId);
    }
  }

  /** Starts a sound, fading out others on an exclusive channel. */
  async function play(soundId) {
    const sound = findSound(soundId);
    if (!sound) return;
    const provider = providers[sound.source.provider];
    if (!provider) throw new Error(`No provider for "${sound.source.provider}"`);

    const existing = internals.get(soundId);
    if (existing) {
      const voice = voices[soundId];
      if (voice.status === "stopping") {
        voice.status = "playing";
        fadeTo(soundId, 1, sound.fadeIn);
      }
      return;
    }

    if (CHANNEL_DEFAULTS[sound.channel]?.exclusive) {
      for (const other of Object.keys(voices)) {
        if (other !== soundId && findSound(other)?.channel === sound.channel) stop(other);
      }
    }

    internals.set(soundId, {
      player: null,
      container: null,
      gain: sound.fadeIn > 0 ? 0 : 1,
      fade: null,
    });
    voices[soundId] = { soundId, status: "loading" };

    let player;
    try {
      const container = await createContainer(soundId);
      const pending = internals.get(soundId);
      if (!pending || voices[soundId]?.status === "stopping") {
        removeContainer(soundId, container);
        if (pending) destroyVoice(soundId);
        return;
      }
      pending.container = container;
      player = await provider.createPlayer(sound.source, container, {
        onEnded: () => handleEnded(soundId),
        onError: (error) => {
          if (voices[soundId]) voices[soundId].error = String(error);
        },
      });
    } catch (error) {
      console.error("Failed to start sound:", error);
      destroyVoice(soundId);
      options.onFailed?.(soundId, error);
      return;
    }

    const internal = internals.get(soundId);
    if (!internal || voices[soundId]?.status === "stopping") {
      // Stopped while loading.
      player.destroy();
      if (internal) destroyVoice(soundId);
      return;
    }

    internal.player = player;
    applyVolume(soundId);
    player.play();
    voices[soundId].status = "playing";
    fadeTo(soundId, 1, sound.fadeIn);
  }

  /** Fades a sound out and releases its player. */
  function stop(soundId) {
    const internal = internals.get(soundId);
    const voice = voices[soundId];
    if (!internal || !voice) return;
    voice.status = "stopping";
    if (!internal.player) return; // play() cleans up once loading finishes.
    const sound = findSound(soundId);
    fadeTo(soundId, 0, sound?.fadeOut ?? 0, () => destroyVoice(soundId));
  }

  function toggle(soundId) {
    const voice = voices[soundId];
    if (voice && voice.status !== "stopping") stop(soundId);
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

  /** Re-applies volumes after a channel, master or sound volume change. */
  function refreshVolumes() {
    for (const soundId of internals.keys()) applyVolume(soundId);
  }

  /** Drops voices whose sound no longer exists (deleted sounds or boards). */
  function prune() {
    for (const soundId of [...internals.keys()]) {
      if (!findSound(soundId)) destroyVoice(soundId);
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
    isActive,
  };
}
