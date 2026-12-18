<template>
  <article
    :class="[
      'pad',
      view.kind,
      { dragging: draggedPad === sound.id },
      dropSide && `drop-${dropSide}`,
    ]"
    :data-sound-id="sound.id"
    :data-state="view.kind"
    draggable="true"
    title="Drag to another channel, or onto the player bar to delete"
    @dragstart="onDragStart"
    @dragend="draggedPad = null"
  >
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
        <span
          v-if="sound.loop"
          class="loop"
          :style="LOOP_ICON"
          title="Loops"
          role="img"
          aria-label="Loops"
        ></span>
        <span v-if="view.label" class="label">{{ view.label }}</span>
      </span>
      <span v-if="view.kind !== 'idle'" class="bar" aria-hidden="true">
        <span class="bar-fill" :style="{ width: `${view.progress * 100}%` }"></span>
      </span>
      <span v-if="view.kind !== 'idle'" class="detail">{{ view.time }}</span>
    </button>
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

  &.dragging {
    opacity: 0.4;
  }

  /* Where a dragged pad will land. */
  &.drop-before {
    box-shadow: -6px 0 0 -2px var(--channel);
  }

  &.drop-after {
    box-shadow: 6px 0 0 -2px var(--channel);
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

.loop {
  background: var(--color-text-dim);
  flex-shrink: 0;
  height: 16px;
  mask: var(--icon) center / contain no-repeat;
  width: 16px;

  .playing &,
  .fading-in & {
    background: var(--channel);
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
</style>

<script setup>
import { computed } from "vue";

import { mixer } from "../core/store.js";
import repeatIcon from "../../assets/icons/repeat.svg";
import { padState, useClock } from "../sound-view.js";
import { PAD_TYPE, draggedPad } from "../pad-drag.js";

// A mask, so the icon takes the channel colour while playing.
const LOOP_ICON = { "--icon": `url("${repeatIcon}")` };

const props = defineProps({
  sound: { type: Object, required: true },
  hotkey: { type: String, default: "" },
  /** "before" or "after" while another pad is dragged over this one. */
  dropSide: { type: String, default: "" },
});

function onDragStart(event) {
  event.dataTransfer.setData(PAD_TYPE, props.sound.id);
  event.dataTransfer.effectAllowed = "move";
  draggedPad.value = props.sound.id;
}

const now = useClock();
const voice = computed(() => mixer.voices[props.sound.id]);
const isActive = computed(() => mixer.isActive(props.sound.id));
const view = computed(() => {
  // Read the clock so times update while the sound plays.
  void now.value;
  return padState(voice.value, voice.value ? mixer.position(props.sound.id) : null, props.sound);
});
</script>
