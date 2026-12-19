<template>
  <article
    :class="[
      'pad',
      view.kind,
      { dragging: draggedPad === sound.id, selected: editing && isSelected },
      dropSide && `drop-${dropSide}`,
    ]"
    :data-sound-id="sound.id"
    :data-state="view.kind"
    draggable="true"
    :title="
      editing
        ? 'Click to edit. Drag to reorder or move to another channel, or onto the player bar to delete'
        : 'Drag to another channel, or onto the player bar to delete'
    "
    @dragstart="onDragStart"
    @dragend="draggedPad = null"
  >
    <!-- Playback progress runs clockwise around the whole border. -->
    <svg v-if="view.kind !== 'idle' && view.kind !== 'error'" class="progress" aria-hidden="true">
      <rect pathLength="100" :stroke-dasharray="`${view.progress * 100} 100`" />
    </svg>
    <button
      type="button"
      class="main"
      :aria-pressed="editing ? isSelected : isActive"
      :aria-label="editing ? `Edit ${sound.title}` : `${isActive ? 'Stop' : 'Play'} ${sound.title}`"
      data-sound-toggle
      @click="onClick"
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
      <span v-if="view.detail" class="detail">{{ view.detail }}</span>
    </button>
  </article>
</template>

<style scoped>
.pad {
  /* The pad's own color: its channel, orange while playing, red on error. */
  --pad-color: var(--channel);
  --progress: 0;
  background: var(--color-pad);
  border: 2px solid var(--color-pad-border);
  border-radius: var(--radius-lg);
  display: flex;
  flex-direction: column;
  min-width: 0;
  position: relative;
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

  /* Playing is orange on every channel; the border is the progress track. */
  &.playing,
  &.fading-in,
  &.fading-out {
    --pad-color: var(--color-playing);
    background: var(--color-background-control);
    border-color: color-mix(in srgb, var(--color-playing) 25%, var(--color-pad-border));
    box-shadow: 0 0 0 4px color-mix(in srgb, var(--color-playing) 15%, transparent);
  }

  &.fading-out {
    opacity: 0.75;
  }

  &.error {
    --pad-color: #fb7185;
    background: #2a1220;
    border-color: #fb7185;
  }

  /* The sound open in the editor (Edit mode). */
  &.selected {
    border-color: var(--channel);
    box-shadow: 0 0 0 4px color-mix(in srgb, var(--channel) 30%, transparent);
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

  &.drop-above {
    box-shadow: 0 -6px 0 -2px var(--channel);
  }

  &.drop-below {
    box-shadow: 0 6px 0 -2px var(--channel);
  }
}

.progress {
  height: calc(100% + 4px);
  left: -2px;
  overflow: visible;
  pointer-events: none;
  position: absolute;
  top: -2px;
  width: calc(100% + 4px);

  rect {
    fill: none;
    height: calc(100% - 2px);
    rx: calc(var(--radius-lg) - 1px);
    stroke: var(--color-playing);
    stroke-width: 2px;
    transition: stroke-dasharray 250ms linear;
    width: calc(100% - 2px);
    x: 1px;
    y: 1px;
  }

  .loading & rect {
    stroke: none;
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

  /* Pressed and focused pads keep their own color instead of the global blue. */
  &:focus,
  &:active {
    outline-color: color-mix(in srgb, var(--pad-color) 60%, transparent);
    /* Outside the pad's border, so the progress track stays visible. */
    outline-offset: 2px;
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
    background: var(--color-playing);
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
  color: var(--color-playing);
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
    background: var(--color-playing);
  }
}

.detail {
  color: var(--color-text-light);
  font-size: 0.8rem;
  font-variant-numeric: tabular-nums;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

@media (max-width: 640px) {
  .main {
    min-height: 56px;
    padding: var(--spacing-md) var(--spacing-lg);
  }
}
</style>

<script setup>
import { computed } from "vue";

import { mixer, state } from "../core/store.js";
import { selectSound, ui } from "../ui.js";
import repeatIcon from "../../assets/icons/repeat.svg";
import { padState, useClock } from "../sound-view.js";
import { PAD_TYPE, draggedPad } from "../pad-drag.js";

// A mask, so the icon turns orange while playing.
const LOOP_ICON = { "--icon": `url("${repeatIcon}")` };

const props = defineProps({
  sound: { type: Object, required: true },
  hotkey: { type: String, default: "" },
  /** "before" or "after" while another pad is dragged over this one. */
  dropSide: { type: String, default: "" },
});

const editing = computed(() => state.settings.mode === "edit");
const isSelected = computed(() => ui.selectedSoundId === props.sound.id);

/** Plays or stops the sound; in Edit mode, opens it in the editor instead. */
function onClick() {
  if (editing.value) selectSound(isSelected.value ? null : props.sound.id);
  else mixer.toggle(props.sound.id);
}

function onDragStart(event) {
  event.dataTransfer.setData(PAD_TYPE, props.sound.id);
  event.dataTransfer.effectAllowed = "move";
  draggedPad.value = props.sound.id;
}

const now = useClock();
const voice = computed(() => mixer.voices[props.sound.id]);
const isActive = computed(() => mixer.isActive(props.sound.id));
const view = computed(() => {
  // Read the clock so progress updates while the sound plays.
  void now.value;
  return padState(voice.value, voice.value ? mixer.position(props.sound.id) : null, props.sound);
});
</script>
