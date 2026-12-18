<template>
  <footer :class="{ dock: true, empty: voices.length === 0 }" aria-label="Playing">
    <div class="summary">
      <strong class="heading">Playing</strong>
      <span class="count">{{
        voices.length === 0
          ? "Nothing is playing"
          : `${voices.length} sound${voices.length === 1 ? "" : "s"}`
      }}</span>
    </div>

    <div class="players">
      <article
        v-for="voice in voices"
        :key="voice.soundId"
        :class="['player', voice.status, channelOf(voice.soundId)]"
      >
        <!-- YouTube requires a visible player of at least 200x200 px. -->
        <div class="frame" :data-player-slot="voice.soundId"></div>
        <footer class="caption">
          <span class="dot" aria-hidden="true"></span>
          <span class="title" :title="titleOf(voice.soundId)">{{ titleOf(voice.soundId) }}</span>
          <button
            type="button"
            class="text fade"
            :disabled="voice.status === 'stopping'"
            :aria-label="`Fade out ${titleOf(voice.soundId)}`"
            @click="mixer.stop(voice.soundId)"
          >
            {{ voice.status === "stopping" ? "Fading" : "Fade" }}
          </button>
        </footer>
      </article>
    </div>

    <div
      v-if="draggedPad"
      :class="{ trash: true, over: overTrash }"
      data-delete-zone
      @dragover="onTrashOver"
      @dragleave="overTrash = false"
      @drop.prevent="onTrashDrop"
    >
      <span class="trash-icon" :style="TRASH_ICON" aria-hidden="true"></span>
      Drop here to delete
    </div>
  </footer>
</template>

<style scoped>
.dock {
  align-items: center;
  position: relative;
  background: var(--color-background);
  border-top: 1px solid var(--color-background-control);
  display: flex;
  gap: var(--spacing-xl);
  padding: var(--spacing-md) var(--spacing-2xl);
  padding-bottom: calc(var(--spacing-md) + env(safe-area-inset-bottom, 0px));
}

.summary {
  display: flex;
  flex-direction: column;
  flex-shrink: 0;
  min-width: 7rem;

  .heading {
    color: var(--color-text-light);
    font-size: 0.75rem;
    letter-spacing: 0.08em;
    text-transform: uppercase;
  }

  .count {
    color: var(--color-text-dim);
  }
}

.players {
  display: flex;
  flex: 1;
  gap: var(--spacing-lg);
  min-width: 0;
  overflow-x: auto;

  .empty & {
    display: none;
  }
}

.player {
  display: flex;
  flex: 0 0 auto;
  flex-direction: column;
  gap: var(--spacing-xs);
  transition: opacity var(--transition-normal);
  width: 200px;

  &.music {
    --channel: var(--color-music);
  }

  &.ambience {
    --channel: var(--color-ambience);
  }

  &.stopping {
    opacity: 0.5;
  }
}

.frame {
  background: var(--color-background-control);
  border: 2px solid var(--channel);
  border-radius: var(--radius-md);
  height: 200px;
  overflow: hidden;
  width: 200px;

  :deep(iframe) {
    border: 0;
    display: block;
    height: 100%;
    width: 100%;
  }
}

.caption {
  align-items: center;
  display: flex;
  gap: var(--spacing-sm);

  .dot {
    background: var(--channel);
    border-radius: 50%;
    flex-shrink: 0;
    height: 8px;
    width: 8px;
  }

  .title {
    flex: 1;
    font-weight: 600;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .fade {
    border-width: 1px;
    font-size: 0.8rem;
    height: 2rem;
  }
}

.trash {
  align-items: center;
  background: color-mix(in srgb, var(--color-negative-strong) 20%, var(--color-background));
  border: 2px dashed var(--color-negative-strong);
  border-radius: var(--radius-lg);
  color: var(--color-text);
  display: flex;
  font-size: 1.1rem;
  font-weight: 600;
  gap: var(--spacing-md);
  inset: var(--spacing-sm) var(--spacing-2xl);
  justify-content: center;
  min-height: 4.5rem;
  position: absolute;
  transition: background var(--transition-fast);
  z-index: 1;

  /* With nothing playing the bar is short; grow the zone upwards. */
  .empty & {
    top: auto;
  }

  &.over {
    background: var(--color-negative-strong);
  }
}

.trash-icon {
  background: currentColor;
  pointer-events: none;
  height: 24px;
  mask: var(--icon) center / contain no-repeat;
  width: 24px;
}

@media (max-width: 640px) {
  .dock {
    flex-wrap: wrap;
  }

  .players {
    flex-basis: 100%;
    order: 3;
  }
}
</style>

<script setup>
import { computed, ref } from "vue";

import { deleteSound, findSound, mixer } from "../core/store.js";
import trashIcon from "../../assets/icons/trash.svg";
import { PAD_TYPE, draggedPad, isPadDrag } from "../pad-drag.js";
import { notify } from "../ui.js";

const TRASH_ICON = { "--icon": `url("${trashIcon}")` };

const voices = computed(() => Object.values(mixer.voices));
const titleOf = (soundId) => findSound(soundId)?.title ?? "";
const channelOf = (soundId) => findSound(soundId)?.channel ?? "music";

const overTrash = ref(false);

function onTrashOver(event) {
  if (!isPadDrag(event)) return;
  event.preventDefault();
  event.dataTransfer.dropEffect = "move";
  overTrash.value = true;
}

function onTrashDrop(event) {
  overTrash.value = false;
  const soundId = event.dataTransfer.getData(PAD_TYPE) || draggedPad.value;
  draggedPad.value = null;
  const entry = soundId && deleteSound(soundId);
  if (entry) notify(entry.label, { undoId: entry.id });
}
</script>
