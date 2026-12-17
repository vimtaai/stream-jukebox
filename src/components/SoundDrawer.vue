<template>
  <aside class="sound-drawer" :aria-label="`Edit ${sound.title}`" data-sound-drawer>
    <header class="header">
      <h2 class="heading">Edit sound</h2>
      <button type="button" class="muted close" aria-label="Close" @click="selectSound(null)">
        <img :src="closeIcon" alt="" />
      </button>
    </header>

    <label class="field">
      <span class="label">Title</span>
      <input v-model.lazy="title" type="text" data-sound-title />
    </label>

    <div class="preview">
      <img :src="thumbnailUrl(sound)" alt="" class="thumb" />
      <div class="preview-actions">
        <button
          type="button"
          :class="{ text: true, accent: !isActive }"
          data-sound-preview
          @click="mixer.toggle(sound.id)"
        >
          {{ isActive ? "Stop" : "Play" }}
        </button>
        <button
          type="button"
          class="text"
          :disabled="!isPlaying || !loopEnd"
          title="Jumps to 4 seconds before the end, so you can hear where the loop joins"
          @click="hearSeam"
        >
          Hear the loop seam
        </button>
        <a :href="watchUrl(sound)" target="_blank" rel="noopener" class="youtube">
          Open on YouTube
        </a>
      </div>
    </div>

    <section class="field">
      <div class="label-row">
        <span class="label">Trim</span>
        <span class="trim-text">
          {{ formatTime(start) }} → {{ sound.source.end === undefined ? "end" : formatTime(end) }}
          <template v-if="duration"> of {{ formatTime(duration) }}</template>
        </span>
      </div>
      <div v-if="duration" class="timeline" data-timeline>
        <div class="selection" :style="selectionStyle"></div>
        <div
          v-if="playhead !== null"
          class="playhead"
          :style="{ left: `${playhead * 100}%` }"
        ></div>
        <input
          type="range"
          class="handle"
          min="0"
          :max="duration"
          step="1"
          :value="start"
          aria-label="Start"
          @input="setStart(Number($event.target.value))"
        />
        <input
          type="range"
          class="handle"
          min="0"
          :max="duration"
          step="1"
          :value="end"
          aria-label="End"
          @input="setEnd(Number($event.target.value))"
        />
      </div>
      <p v-else class="hint">Play the sound once to see its timeline.</p>
      <div class="row">
        <label class="field">
          <span class="label">Start</span>
          <input
            :value="formatTime(sound.source.start)"
            type="text"
            inputmode="numeric"
            placeholder="0:00"
            data-sound-start
            @change="typeTime('start', $event)"
          />
        </label>
        <label class="field">
          <span class="label">End</span>
          <input
            :value="formatTime(sound.source.end)"
            type="text"
            inputmode="numeric"
            placeholder="end of video"
            data-sound-end
            @change="typeTime('end', $event)"
          />
        </label>
      </div>
      <div class="row">
        <button type="button" class="text" :disabled="!isPlaying" @click="setStart(now())">
          Set start here
        </button>
        <button type="button" class="text" :disabled="!isPlaying" @click="setEnd(now())">
          Set end here
        </button>
      </div>
      <label class="check">
        <input
          :checked="sound.loop"
          type="checkbox"
          data-sound-loop
          @change="updateSound(sound.id, { loop: $event.target.checked })"
        />
        Loop
      </label>
    </section>

    <fieldset class="field">
      <legend class="label">Channel</legend>
      <div class="segments" role="radiogroup">
        <label
          v-for="id in CHANNEL_IDS"
          :key="id"
          :class="{ segment: true, [id]: true, active: sound.channel === id }"
        >
          <input
            type="radio"
            :name="`channel-${sound.id}`"
            :value="id"
            :checked="sound.channel === id"
            @change="selectChannel(id)"
          />
          {{ CHANNEL_DEFAULTS[id].label }}
        </label>
      </div>
      <small class="hint">{{ channelHint }}</small>
    </fieldset>

    <label class="field">
      <span class="label-row">
        <span class="label">Volume</span>
        <span>{{ sound.volume }}</span>
      </span>
      <input
        :value="sound.volume"
        type="range"
        min="0"
        max="100"
        class="range"
        @input="updateSound(sound.id, { volume: Number($event.target.value) })"
      />
    </label>

    <div class="row">
      <label class="field">
        <span class="label">Fade in (s)</span>
        <input
          :value="sound.fadeIn"
          type="number"
          min="0"
          max="60"
          step="0.5"
          @change="updateSound(sound.id, { fadeIn: seconds($event.target.value) })"
        />
      </label>
      <label class="field">
        <span class="label">Fade out (s)</span>
        <input
          :value="sound.fadeOut"
          type="number"
          min="0"
          max="60"
          step="0.5"
          @change="updateSound(sound.id, { fadeOut: seconds($event.target.value) })"
        />
      </label>
      <label class="field">
        <span class="label">Key</span>
        <input
          :value="(sound.hotkey ?? '').toUpperCase()"
          type="text"
          maxlength="1"
          :placeholder="autoKey ? `${autoKey.toUpperCase()} (auto)` : 'none'"
          class="hotkey"
          data-sound-hotkey
          @keydown="captureHotkey"
          @input="$event.target.value = (sound.hotkey ?? '').toUpperCase()"
        />
      </label>
    </div>
    <small class="hint">
      Press a letter or digit in Key to give this sound its own key; Backspace goes back to the
      automatic one. Changes save as you go.
    </small>

    <footer class="footer">
      <button type="button" class="text" @click="duplicate">Duplicate</button>
      <button type="button" class="text danger" data-drawer-delete @click="remove">
        Delete sound
      </button>
    </footer>
  </aside>
</template>

<style scoped>
.sound-drawer {
  background: var(--color-background);
  border-left: 1px solid var(--color-background-control);
  display: flex;
  flex-direction: column;
  gap: var(--spacing-xl);
  padding: var(--spacing-xl) var(--spacing-2xl);

  &:has(.segment.music.active) {
    --channel: var(--color-music);
  }

  &:has(.segment.ambience.active) {
    --channel: var(--color-ambience);
  }
}

.header {
  align-items: center;
  display: flex;
  justify-content: space-between;

  .heading {
    font-size: 1.1rem;
  }

  .close {
    height: var(--touch);
    width: var(--touch);
  }
}

input[type="text"],
input[type="number"] {
  border-radius: var(--radius-md);
  height: var(--touch);
}

button {
  height: var(--touch);
}

.field {
  border: none;
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: var(--spacing-sm);
  min-width: 0;
}

.label {
  color: var(--color-text-light);
  font-weight: 700;
}

.label-row {
  align-items: baseline;
  display: flex;
  justify-content: space-between;
}

.trim-text {
  color: var(--color-text-dim);
  font-variant-numeric: tabular-nums;
}

.row {
  display: flex;
  gap: var(--spacing-md);

  > button {
    flex: 1;
  }
}

.preview {
  align-items: flex-start;
  display: flex;
  gap: var(--spacing-lg);

  .thumb {
    aspect-ratio: 16 / 9;
    border-radius: var(--radius-md);
    object-fit: cover;
    width: 45%;
  }

  .preview-actions {
    display: flex;
    flex: 1;
    flex-direction: column;
    gap: var(--spacing-sm);
  }

  .youtube {
    color: #a5b4fc;
  }
}

.timeline {
  background: var(--color-background-control);
  border-radius: var(--radius-md);
  height: var(--touch);
  position: relative;

  .selection {
    background: color-mix(in srgb, var(--channel) 25%, transparent);
    border: 2px solid var(--channel);
    border-radius: var(--radius-md);
    bottom: 0;
    position: absolute;
    top: 0;
  }

  .playhead {
    background: #fbbf24;
    bottom: -4px;
    position: absolute;
    top: -4px;
    width: 2px;
  }

  /* Two range inputs share the track; only their thumbs take the pointer. */
  .handle {
    appearance: none;
    background: transparent;
    border: none;
    height: 100%;
    inset: 0;
    outline: none;
    padding: 0;
    pointer-events: none;
    position: absolute;
    width: 100%;

    &::-webkit-slider-thumb {
      appearance: none;
      background: var(--color-text);
      border-radius: 4px;
      cursor: ew-resize;
      height: calc(var(--touch) + 8px);
      pointer-events: auto;
      width: 10px;
    }

    &::-moz-range-thumb {
      background: var(--color-text);
      border: none;
      border-radius: 4px;
      cursor: ew-resize;
      height: calc(var(--touch) + 8px);
      pointer-events: auto;
      width: 10px;
    }

    &:focus-visible::-webkit-slider-thumb {
      outline: 3px solid var(--color-accent-strong);
    }
  }
}

.check {
  align-items: center;
  display: flex;
  gap: var(--spacing-md);
  min-height: var(--touch);

  input {
    accent-color: var(--channel);
    height: 1.25rem;
    width: 1.25rem;
  }
}

.segments {
  display: flex;
  gap: var(--spacing-sm);
}

.segment {
  align-items: center;
  border: 1px solid var(--color-background-control-strong);
  border-radius: var(--radius-md);
  color: var(--color-text-dim);
  cursor: pointer;
  display: flex;
  flex: 1;
  height: var(--touch);
  justify-content: center;

  &.music {
    --seg: var(--color-music);
  }

  &.ambience {
    --seg: var(--color-ambience);
  }

  &.active {
    background: color-mix(in srgb, var(--seg) 18%, transparent);
    border-color: var(--seg);
    color: var(--color-text);
    font-weight: 600;
  }

  &:focus-within {
    outline: 3px solid var(--color-accent);
  }

  input {
    opacity: 0;
    pointer-events: none;
    position: absolute;
  }
}

.range {
  accent-color: var(--channel);
  border: none;
  outline: none;
  padding: 0;
}

.hotkey {
  text-align: center;
  text-transform: uppercase;
}

.hint {
  color: var(--color-text-light);
}

.footer {
  display: flex;
  gap: var(--spacing-md);
  margin-top: auto;

  .danger {
    border-color: #9f1239;
    color: #fda4af;

    &:hover {
      background: var(--color-negative-strong);
      color: var(--color-text);
    }
  }
}

@media (max-width: 900px) {
  .sound-drawer {
    border-left: none;
    border-radius: var(--radius-xl) var(--radius-xl) 0 0;
    border-top: 2px solid var(--color-border);
    bottom: 0;
    box-shadow: 0 -12px 32px #0008;
    left: 0;
    max-height: 85dvh;
    max-width: none !important;
    overflow-y: auto;
    position: fixed;
    right: 0;
    z-index: 40;
  }
}
</style>

<script setup>
import { computed, watch } from "vue";

import { activeSounds, deleteSound, duplicateSound, mixer, updateSound } from "../core/store.js";
import { CHANNEL_DEFAULTS, CHANNEL_IDS } from "../core/model.js";
import { normalizeHotkey, RESERVED_KEYS, resolveHotkeys } from "../core/edit.js";
import { formatTime, parseTime } from "../core/time.js";
import { notify, selectSound } from "../ui.js";
import { thumbnailUrl, useClock, watchUrl } from "../sound-view.js";

import closeIcon from "../../assets/icons/close.svg";

const props = defineProps({ sound: { type: Object, required: true } });

const clock = useClock();
const isActive = computed(() => mixer.isActive(props.sound.id));
const isPlaying = computed(() => mixer.voices[props.sound.id]?.status === "playing");

const position = computed(() => {
  void clock.value; // Re-read the player's time on every tick.
  return isActive.value ? mixer.position(props.sound.id) : null;
});

// Remember the video's length once a player reports it, so the timeline
// works without playing next time.
watch(
  () => position.value?.duration,
  (length) => {
    if (length && Math.round(length) !== props.sound.duration) {
      updateSound(props.sound.id, { duration: Math.round(length) });
    }
  },
);

const duration = computed(() => props.sound.duration || position.value?.duration || 0);
const start = computed(() => props.sound.source.start ?? 0);
const end = computed(() => props.sound.source.end ?? duration.value);
const loopEnd = computed(() => end.value > 0);

const selectionStyle = computed(() => {
  const d = duration.value || 1;
  return {
    left: `${(start.value / d) * 100}%`,
    width: `${(Math.max(0, end.value - start.value) / d) * 100}%`,
  };
});
const playhead = computed(() =>
  position.value && duration.value ? Math.min(1, position.value.current / duration.value) : null,
);

const title = computed({
  get: () => props.sound.title,
  set: (value) => updateSound(props.sound.id, { title: value.trim() || "Untitled" }),
});

const channelHint = computed(
  () =>
    ({
      music: "Only one music track plays at a time; starting another crossfades.",
      ambience: "Ambience layers play together.",
    })[props.sound.channel],
);

const autoKey = computed(() => {
  for (const [key, id] of resolveHotkeys(activeSounds())) if (id === props.sound.id) return key;
  return "";
});

const now = () => Math.floor(position.value?.current ?? 0);
const seconds = (value) => Math.max(0, Math.min(60, Number(value) || 0));

/** Sets start or end on the source in place: a playing player reads it live. */
function setSource(key, value) {
  const source = props.sound.source;
  if (value === undefined || (key === "start" && value === 0)) delete source[key];
  else source[key] = value;
  updateSound(props.sound.id, { source });
}

function setStart(value) {
  const limit = (props.sound.source.end ?? Infinity) - 1;
  setSource("start", Math.max(0, Math.min(value, limit)));
}

function setEnd(value) {
  const atEnd = duration.value && value >= duration.value;
  setSource("end", atEnd ? undefined : Math.max(start.value + 1, value));
}

function typeTime(key, event) {
  const value = parseTime(event.target.value);
  if (value === null) {
    notify(`${key === "start" ? "Start" : "End"} time is not readable. Use 1:30 or 90.`, {
      tone: "error",
    });
    event.target.value = formatTime(props.sound.source[key]);
    return;
  }
  if (value === undefined) return setSource(key, undefined);
  if (key === "start") setStart(value);
  else setEnd(value);
  event.target.value = formatTime(props.sound.source[key]);
}

function hearSeam() {
  mixer.seek(props.sound.id, Math.max(start.value, end.value - 4));
}

function selectChannel(id) {
  if (props.sound.channel === id) return;
  // Moving to another channel changes the mixing rules, so stop it first.
  if (mixer.isActive(props.sound.id)) mixer.stop(props.sound.id);
  const { loop, fadeIn, fadeOut } = CHANNEL_DEFAULTS[id];
  updateSound(props.sound.id, { channel: id, loop, fadeIn, fadeOut });
}

/** @param {KeyboardEvent} event */
function captureHotkey(event) {
  if (event.key === "Tab" || event.key === "Escape" || event.key === "Enter") return;
  event.preventDefault();
  if (event.key === "Backspace" || event.key === "Delete") {
    updateSound(props.sound.id, { hotkey: undefined });
    return;
  }
  const key = normalizeHotkey(event.key);
  if (!key || RESERVED_KEYS.has(key)) return;
  const owner = activeSounds().find((s) => s.id !== props.sound.id && s.hotkey === key);
  if (owner) {
    updateSound(owner.id, { hotkey: undefined });
    notify(`${key.toUpperCase()} moved here from "${owner.title}"`);
  }
  updateSound(props.sound.id, { hotkey: key });
}

function duplicate() {
  const copy = duplicateSound(props.sound.id);
  if (copy) {
    selectSound(copy.id);
    notify(`Duplicated "${props.sound.title}"`);
  }
}

function remove() {
  const entry = deleteSound(props.sound.id);
  selectSound(null);
  if (entry) notify(entry.label, { undoId: entry.id });
}
</script>
