<template>
  <aside class="dock" aria-label="Playing">
    <TransitionGroup name="pop" tag="div" class="players">
      <!-- YouTube requires a visible player of at least 200x200 px. Preloaded
           ("cued") players stay in this list but hidden, so starting one never
           moves its iframe (a moved iframe reloads). -->
      <div
        v-for="voice in voices"
        :key="voice.soundId"
        :class="['player', voice.status, channelOf(voice.soundId)]"
        :title="titleOf(voice.soundId)"
      >
        <div class="frame" :data-player-slot="voice.soundId"></div>
        <div v-if="voice.status === 'loading'" class="skeleton" aria-hidden="true">
          <span class="thumb"></span>
          <span class="line"></span>
          <span class="line short"></span>
        </div>
      </div>
    </TransitionGroup>

    <div
      v-if="draggedPad"
      :class="{ trash: true, over: overTrash, cover: shown.length > 0 }"
      data-delete-zone
      @dragover="onTrashOver"
      @dragleave="overTrash = false"
      @drop.prevent="onTrashDrop"
    >
      <span class="trash-icon" :style="TRASH_ICON" aria-hidden="true"></span>
      Drop here to delete
    </div>
  </aside>
</template>

<style scoped>
.dock {
  bottom: calc(
    var(--spacing-lg) + max(var(--edit-panel-height, 0px), env(safe-area-inset-bottom, 0px))
  );
  left: var(--spacing-lg);
  pointer-events: none;
  position: fixed;
  right: var(--spacing-lg);
  z-index: 40;
}

.players {
  display: flex;
  flex-flow: row-reverse wrap-reverse;
  gap: var(--spacing-md);
}

.player {
  background: var(--color-background-control);
  border: 2px solid var(--channel);
  border-radius: var(--radius-lg);
  box-shadow: 0 12px 32px #0009;
  flex: 0 0 auto;
  height: 204px;
  overflow: hidden;
  pointer-events: auto;
  position: relative;
  transition: opacity var(--transition-normal);
  width: 204px;

  &.music {
    --channel: var(--color-music);
  }

  &.ambience {
    --channel: var(--color-ambience);
  }

  &.stopping {
    opacity: 0.5;
  }

  /* Preloaded and paused: rendered at full size, but off screen. */
  &.cued {
    left: -10000px;
    pointer-events: none;
    position: fixed;
    top: 0;
    visibility: hidden;
  }
}

.frame {
  height: 200px;
  width: 200px;

  :deep(iframe) {
    border: 0;
    display: block;
    height: 100%;
    width: 100%;
  }
}

.skeleton {
  background: var(--color-background-control);
  display: flex;
  flex-direction: column;
  gap: var(--spacing-sm);
  inset: 0;
  padding: var(--spacing-md);
  pointer-events: none;
  position: absolute;

  span {
    animation: shimmer 1.4s ease-in-out infinite;
    background: linear-gradient(
        90deg,
        transparent 0%,
        color-mix(in srgb, var(--color-text) 10%, transparent) 50%,
        transparent 100%
      )
      var(--color-background-control-strong);
    background-size: 200% 100%;
    border-radius: var(--radius-sm);
    display: block;
  }

  .thumb {
    flex: 1;
  }

  .line {
    height: 0.75rem;
  }

  .short {
    width: 60%;
  }
}

@keyframes shimmer {
  from {
    background-position: 100% 0;
  }

  to {
    background-position: -100% 0;
  }
}

@media (prefers-reduced-motion: reduce) {
  .skeleton span {
    animation: none;
  }
}

.pop-enter-from,
.pop-leave-to {
  opacity: 0;
  transform: translateY(1rem) scale(0.95);
}

.pop-enter-active,
.pop-leave-active {
  transition:
    opacity var(--transition-normal),
    transform var(--transition-normal);
}

.trash {
  align-items: center;
  background: color-mix(in srgb, var(--color-negative-strong) 20%, var(--color-background));
  border: 2px dashed var(--color-negative-strong);
  border-radius: var(--radius-lg);
  bottom: 0;
  box-shadow: 0 12px 32px #0009;
  color: var(--color-text);
  display: flex;
  font-size: 1.1rem;
  font-weight: 600;
  gap: var(--spacing-md);
  justify-content: center;
  left: 0;
  min-height: 4.5rem;
  pointer-events: auto;
  position: absolute;
  right: 0;
  transition: background var(--transition-fast);
  z-index: 1;

  /* Cover the floating players too: iframes would swallow the drop. */
  &.cover {
    top: 0;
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

/* Phones: one row of players at the right, swiped sideways, never stacked. */
@media (max-width: 640px) {
  .dock {
    left: var(--spacing-md);
    right: var(--spacing-md);
  }

  .players {
    flex-wrap: nowrap;
    margin-left: auto;
    max-width: 100%;
    overflow-x: auto;
    pointer-events: auto;
    scrollbar-width: none;
    width: max-content;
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
const shown = computed(() => voices.value.filter((voice) => voice.status !== "cued"));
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
