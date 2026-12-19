import { onBeforeUnmount, onMounted, ref } from "vue";
import { CHANNEL_DEFAULTS } from "./core/model.js";

/** Display helpers shared by the play and edit views. */

/** @param {import("./core/model.js").Sound} sound */
export function thumbnailUrl(sound) {
  return sound.thumbnail ?? `https://i.ytimg.com/vi/${sound.source.id}/mqdefault.jpg`;
}

/** @param {import("./core/model.js").Sound} sound */
export function watchUrl(sound) {
  const start = sound.source.start ? `&t=${Math.floor(sound.source.start)}s` : "";
  return `https://www.youtube.com/watch?v=${sound.source.id}${start}`;
}

/** @param {string} channel */
export function channelLabel(channel) {
  return CHANNEL_DEFAULTS[channel]?.label ?? channel;
}

/**
 * What a pad shows for a sound right now.
 * @param {import("./core/mixer.js").VoiceStatus | undefined} voice
 * @param {{ current: number, duration: number } | null} position
 * @param {import("./core/model.js").Sound} sound
 */
export function padState(voice, position, sound) {
  if (!voice || voice.status === "cued")
    return { kind: "idle", label: "", progress: 0, detail: "" };
  if (voice.error) {
    return { kind: "error", label: "Can't play", progress: 0, detail: voice.error };
  }
  if (voice.status === "loading") {
    return { kind: "loading", label: "Loading", progress: 0, detail: "" };
  }

  const start = sound.source.start ?? 0;
  const end = sound.source.end ?? (position?.duration || sound.duration || 0);
  const current = position?.current ?? start;
  // Progress counts within the trimmed part, so the trim itself stays out of sight.
  const progress = end > start ? Math.max(0, Math.min(1, (current - start) / (end - start))) : 0;

  const fade = voice.fade;
  if (fade) {
    const fadingOut = fade.direction === "out" || voice.status === "stopping";
    return {
      kind: fadingOut ? "fading-out" : "fading-in",
      label: fadingOut ? "Fading out" : "Fading in",
      icon: fadingOut ? "fade-out" : "fade-in",
      progress,
      detail: "",
    };
  }
  if (voice.status === "stopping") {
    return { kind: "fading-out", label: "Stopping", icon: "fade-out", progress, detail: "" };
  }
  return { kind: "playing", label: "Playing", icon: "playing", progress, detail: "" };
}

const clock = ref(Date.now());
let clockUsers = 0;
let clockTimer = null;

/**
 * A shared ticking clock for live displays (play times). Runs while
 * any component that uses it is mounted.
 */
export function useClock() {
  onMounted(() => {
    clockUsers += 1;
    clockTimer ??= setInterval(() => (clock.value = Date.now()), 250);
  });
  onBeforeUnmount(() => {
    clockUsers -= 1;
    if (clockUsers === 0) {
      clearInterval(clockTimer);
      clockTimer = null;
    }
  });
  return clock;
}
