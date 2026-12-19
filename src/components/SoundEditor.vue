<template>
  <section
    :class="['sound-editor', sound.channel]"
    :aria-label="`Edit ${sound.title}`"
    data-sound-editor
  >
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
    <span class="trim" title="Trim: start and end time">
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
    </span>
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
    <button type="button" class="text danger" data-editor-delete @click="remove">Delete</button>
    <button type="button" class="muted close" aria-label="Close" @click="selectSound(null)">
      <img :src="closeIcon" alt="" />
    </button>
  </section>
</template>

<style scoped>
.sound-editor {
  align-items: center;
  display: flex;
  flex-wrap: wrap;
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

.trim {
  align-items: center;
  display: inline-flex;
  gap: var(--spacing-sm);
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

.time input {
  font-variant-numeric: tabular-nums;
  text-align: center;
  width: 5.5rem;
}

.arrow {
  color: var(--color-text-dim);
}

.visually-hidden {
  clip: rect(0 0 0 0);
  height: 1px;
  overflow: hidden;
  position: absolute;
  width: 1px;
}

@media (max-width: 640px) {
  .thumb {
    display: none;
  }
}
</style>

<script setup>
import { computed, watch } from "vue";

import { deleteSound, mixer, updateSound } from "../core/store.js";
import { formatTime, parseTime } from "../core/time.js";
import { notify, selectSound } from "../ui.js";
import { thumbnailUrl, useClock, watchUrl } from "../sound-view.js";

import closeIcon from "../../assets/icons/close.svg";

const props = defineProps({ sound: { type: Object, required: true } });

const clock = useClock();
const isActive = computed(() => mixer.isActive(props.sound.id));

// Remember the video's length once a player reports it, so an end time past
// the video's end can be cleared back to "end".
watch(
  () => {
    void clock.value; // Re-read the player's time on every tick.
    return isActive.value ? mixer.position(props.sound.id)?.duration : null;
  },
  (length) => {
    if (length && Math.round(length) !== props.sound.duration) {
      updateSound(props.sound.id, { duration: Math.round(length) });
    }
  },
);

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
  const duration = props.sound.duration;
  const atEnd = duration && value >= duration;
  const start = props.sound.source.start ?? 0;
  setSource("end", atEnd ? undefined : Math.max(start + 1, value));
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
  if (value === undefined) setSource(key, undefined);
  else if (key === "start") setStart(value);
  else setEnd(value);
  event.target.value = formatTime(props.sound.source[key]);
}

function remove() {
  const entry = deleteSound(props.sound.id);
  selectSound(null);
  if (entry) notify(entry.label, { undoId: entry.id });
}
</script>
