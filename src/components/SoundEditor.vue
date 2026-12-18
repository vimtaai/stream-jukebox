<template>
  <section
    :class="['sound-editor', sound.channel]"
    :aria-label="`Edit ${sound.title}`"
    data-sound-editor
  >
    <div class="identity">
      <img :src="thumbnailUrl(sound)" alt="" class="thumb" />
      <input
        :value="sound.title"
        type="text"
        class="name"
        aria-label="Name"
        data-sound-name
        @change="rename"
        @keydown.enter="$event.target.blur()"
        @keydown.esc="(($event.target.value = sound.title), $event.target.blur())"
      />
      <label class="loop" title="Start again from the trim start when it ends">
        <input
          :checked="sound.loop"
          type="checkbox"
          data-sound-loop
          @change="updateSound(sound.id, { loop: $event.target.checked })"
        />
        Loop
      </label>
      <button
        type="button"
        :class="{ text: true, accent: !isActive }"
        data-sound-preview
        @click="mixer.toggle(sound.id)"
      >
        {{ isActive ? "Stop" : "Play" }}
      </button>
      <a :href="watchUrl(sound)" target="_blank" rel="noopener" class="youtube">YouTube</a>
      <span class="spacer"></span>
      <button type="button" class="text" @click="duplicate">Duplicate</button>
      <button type="button" class="text danger" data-editor-delete @click="remove">Delete</button>
      <button type="button" class="muted close" aria-label="Close" @click="selectSound(null)">
        <img :src="closeIcon" alt="" />
      </button>
    </div>

    <div class="trim">
      <span class="label">Trim</span>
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
      <p v-else class="timeline hint">Play the sound once to see its timeline.</p>
      <label class="time">
        <span class="visually-hidden">Start</span>
        <input
          :value="formatTime(sound.source.start)"
          type="text"
          inputmode="numeric"
          placeholder="0:00"
          title="Start"
          data-sound-start
          @change="typeTime('start', $event)"
        />
      </label>
      <span class="arrow" aria-hidden="true">→</span>
      <label class="time">
        <span class="visually-hidden">End</span>
        <input
          :value="formatTime(sound.source.end)"
          type="text"
          inputmode="numeric"
          placeholder="end"
          title="End"
          data-sound-end
          @change="typeTime('end', $event)"
        />
      </label>
      <div class="trim-actions">
        <button type="button" class="text" :disabled="!isPlaying" @click="setStart(now())">
          Start here
        </button>
        <button type="button" class="text" :disabled="!isPlaying" @click="setEnd(now())">
          End here
        </button>
        <button
          type="button"
          class="text"
          :disabled="!isPlaying || !loopEnd"
          title="Jumps to 4 seconds before the end, so you can hear where the loop joins"
          @click="hearSeam"
        >
          Hear the seam
        </button>
      </div>
    </div>
  </section>
</template>

<style scoped>
.sound-editor {
  display: flex;
  flex-direction: column;
  gap: var(--spacing-md);

  &.music {
    --channel: var(--color-music);
  }

  &.ambience {
    --channel: var(--color-ambience);
  }
}

input[type="text"] {
  border-radius: var(--radius-md);
  height: var(--touch);
}

button {
  height: var(--touch);
}

.identity,
.trim {
  align-items: center;
  display: flex;
  flex-wrap: wrap;
  gap: var(--spacing-md);
}

.thumb {
  aspect-ratio: 16 / 9;
  border: 2px solid var(--channel);
  border-radius: var(--radius-sm);
  object-fit: cover;
  width: 72px;
}

.name {
  flex: 1 1 16rem;
  font-weight: 600;
  min-width: 10rem;
}

.loop {
  align-items: center;
  cursor: pointer;
  display: inline-flex;
  gap: var(--spacing-sm);

  input {
    accent-color: var(--channel);
    height: 1.25rem;
    width: 1.25rem;
  }
}

.youtube {
  color: #a5b4fc;
}

.spacer {
  flex: 1;
}

.close {
  height: var(--touch);
  width: var(--touch);
}

.danger {
  border-color: #9f1239;
  color: #fda4af;

  &:hover {
    background: var(--color-negative-strong);
    color: var(--color-text);
  }
}

.label {
  color: var(--color-text-light);
  font-weight: 700;
  width: 72px;
}

.timeline {
  background: var(--color-background-control);
  border-radius: var(--radius-md);
  flex: 1 1 16rem;
  height: var(--touch);
  position: relative;

  &.hint {
    align-items: center;
    color: var(--color-text-light);
    display: flex;
    padding: 0 var(--spacing-lg);
  }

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

.time input {
  font-variant-numeric: tabular-nums;
  text-align: center;
  width: 5.5rem;
}

.arrow {
  color: var(--color-text-dim);
}

.trim-actions {
  display: flex;
  gap: var(--spacing-sm);
}

.visually-hidden {
  clip: rect(0 0 0 0);
  height: 1px;
  overflow: hidden;
  position: absolute;
  width: 1px;
}

@media (max-width: 640px) {
  .label,
  .thumb {
    display: none;
  }
}
</style>

<script setup>
import { computed, watch } from "vue";

import { deleteSound, duplicateSound, mixer, updateSound } from "../core/store.js";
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

const now = () => Math.floor(position.value?.current ?? 0);

function rename(event) {
  const title = event.target.value.trim() || "Untitled";
  updateSound(props.sound.id, { title });
  event.target.value = title;
}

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
