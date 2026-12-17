<template>
  <article :class="['pad', view.kind]" :data-sound-id="sound.id" :data-state="view.kind">
    <button
      type="button"
      class="main"
      :aria-pressed="isActive"
      :aria-label="`${isActive ? 'Stop' : 'Play'} ${sound.title}`"
      data-sound-toggle
      @click="mixer.toggle(sound.id)"
    >
      <span class="top">
        <kbd v-if="hotkey" class="key" :title="`Press ${hotkey.toUpperCase()}`">
          {{ hotkey.toUpperCase() }}
        </kbd>
        <span class="title">{{ sound.title }}</span>
        <svg v-if="view.fade" class="ring" viewBox="0 0 22 22" aria-hidden="true">
          <circle cx="11" cy="11" r="9" class="track" />
          <circle
            cx="11"
            cy="11"
            r="9"
            class="fill"
            :stroke-dasharray="`${(view.kind === 'fading-out' ? 1 - view.fade : view.fade) * RING} ${RING}`"
          />
        </svg>
        <span v-if="view.label" class="label">{{ view.label }}</span>
      </span>
      <span v-if="view.kind !== 'idle'" class="bar" aria-hidden="true">
        <span class="bar-fill" :style="{ width: `${view.progress * 100}%` }"></span>
      </span>
      <span class="detail">{{ view.kind === "idle" ? playsText(sound) : view.time }}</span>
    </button>
    <label v-if="isActive" class="volume">
      <span class="volume-label">Vol</span>
      <input
        :value="sound.volume"
        type="range"
        min="0"
        max="100"
        :aria-label="`${sound.title} volume`"
        @input="updateSound(sound.id, { volume: Number($event.target.value) })"
      />
      <span class="value">{{ sound.volume }}</span>
    </label>
  </article>
</template>

<style scoped>
.pad {
  background: var(--color-pad);
  border: 2px solid var(--color-pad-border);
  border-radius: var(--radius-lg);
  display: flex;
  flex-direction: column;
  min-width: 0;
  transition:
    border-color var(--transition-fast),
    background var(--transition-fast),
    box-shadow var(--transition-fast),
    opacity var(--transition-normal);

  &:hover {
    border-color: var(--color-border);
  }

  &.loading {
    border-color: var(--channel);
    border-style: dashed;
  }

  &.playing,
  &.fading-in {
    background: var(--color-background-control);
    border-color: var(--channel);
    box-shadow: 0 0 0 4px color-mix(in srgb, var(--channel) 15%, transparent);
  }

  &.fading-out {
    border-color: var(--channel);
    opacity: 0.75;
  }

  &.error {
    background: #2a1220;
    border-color: #fb7185;
  }
}

.main {
  align-items: stretch;
  aspect-ratio: auto;
  background: transparent;
  border: none;
  border-radius: var(--radius-lg);
  display: flex;
  flex-direction: column;
  gap: var(--spacing-md);
  height: auto;
  min-height: 72px;
  padding: var(--spacing-lg);
  text-align: left;

  &:hover {
    background: transparent;
  }
}

.top {
  align-items: center;
  display: flex;
  gap: var(--spacing-md);
  min-width: 0;
}

.key {
  background: var(--color-background-control-strong);
  border-radius: var(--radius-sm);
  flex-shrink: 0;
  font: 700 0.8rem inherit;
  font-family: inherit;
  min-width: 1.6rem;
  padding: 2px 6px;
  text-align: center;

  .playing &,
  .fading-in & {
    background: var(--channel);
    color: var(--color-background);
  }
}

.title {
  flex: 1;
  font-size: 1rem;
  font-weight: 600;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.label {
  color: var(--channel);
  flex-shrink: 0;
  font-size: 0.7rem;
  font-weight: 700;
  letter-spacing: 0.06em;
  text-transform: uppercase;

  .fading-out &,
  .loading & {
    color: var(--color-text-dim);
  }

  .error & {
    color: #fda4af;
  }
}

.ring {
  flex-shrink: 0;
  height: 20px;
  width: 20px;

  circle {
    fill: none;
    stroke-width: 3;
  }

  .track {
    stroke: var(--color-background-control-strong);
  }

  .fill {
    stroke: var(--channel);
    stroke-linecap: round;
    transform: rotate(-90deg);
    transform-origin: center;
  }
}

.bar {
  background: var(--color-background-control-strong);
  border-radius: 2px;
  display: block;
  height: 4px;
  overflow: hidden;

  .bar-fill {
    background: var(--channel);
    display: block;
    height: 100%;
    transition: width 250ms linear;

    .fading-out & {
      background: var(--color-border);
    }
  }
}

.detail {
  color: var(--color-text-light);
  font-size: 0.8rem;
  font-variant-numeric: tabular-nums;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;

  .playing &,
  .fading-in &,
  .fading-out & {
    color: var(--color-text-dim);
  }
}

.volume {
  align-items: center;
  display: flex;
  gap: var(--spacing-md);
  padding: 0 var(--spacing-lg) var(--spacing-sm);

  .volume-label,
  .value {
    color: var(--color-text-light);
    font-size: 0.8rem;
  }

  .value {
    font-variant-numeric: tabular-nums;
    text-align: right;
    width: 1.75rem;
  }

  input {
    accent-color: var(--channel);
    border: none;
    flex: 1;
    height: 2rem;
    outline: none;
    padding: 0;
  }
}
</style>

<script setup>
import { computed } from "vue";

import { mixer, updateSound } from "../core/store.js";
import { padState, playsText, useClock } from "../sound-view.js";

const RING = 2 * Math.PI * 9;

const props = defineProps({
  sound: { type: Object, required: true },
  hotkey: { type: String, default: "" },
});

const now = useClock();
const voice = computed(() => mixer.voices[props.sound.id]);
const isActive = computed(() => mixer.isActive(props.sound.id));
const view = computed(() => {
  // Read the clock so times and fade rings update while the sound plays.
  const t = now.value;
  return padState(voice.value, voice.value ? mixer.position(props.sound.id) : null, props.sound, t);
});
</script>
