<template>
  <section :class="{ sounds: true, [state.settings.layout]: true }">
    <SoundCard
      v-for="(sound, index) in sounds"
      :key="sound.id"
      :sound="sound"
      :hotkey="keyFor.get(sound.id) ?? ''"
      :class="{
        dragging: dragId === sound.id,
        'drop-before': dropIndex === index && dragFrom > index,
        'drop-after': dropIndex === index && dragFrom < index,
      }"
      draggable="true"
      @dragstart="onDragStart($event, sound.id, index)"
      @dragover="onDragOver($event, index)"
      @drop.prevent="onDrop(index)"
      @dragend="resetDrag"
      @move="(delta) => move(sound.id, index + delta)"
    />
    <div v-if="sounds.length === 0" class="empty">
      <p>This board has no sounds yet.</p>
      <p>Paste a YouTube link above, or import a board file.</p>
    </div>
  </section>
</template>

<style scoped>
.sounds {
  align-content: start;
  display: grid;
  gap: var(--spacing-md);
  padding: var(--spacing-lg);

  &.list {
    grid-template-columns: 1fr;
  }

  &.grid {
    grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
  }

  .empty {
    color: var(--color-text-light);
    padding: var(--spacing-2xl);
    text-align: center;
  }

  .dragging {
    opacity: 0.4;
  }

  &.list .drop-before {
    box-shadow: 0 -4px 0 var(--color-accent-strong);
  }

  &.list .drop-after {
    box-shadow: 0 4px 0 var(--color-accent-strong);
  }

  &.grid .drop-before {
    box-shadow: -4px 0 0 var(--color-accent-strong);
  }

  &.grid .drop-after {
    box-shadow: 4px 0 0 var(--color-accent-strong);
  }
}
</style>

<script setup>
import { computed, nextTick, ref } from "vue";

import SoundCard from "./SoundCard.vue";
import { state, activeSounds, moveSound } from "../core/store.js";
import { resolveHotkeys } from "../core/edit.js";

const sounds = computed(() => activeSounds());
const keyFor = computed(() => {
  const byId = new Map();
  for (const [key, soundId] of resolveHotkeys(sounds.value)) byId.set(soundId, key);
  return byId;
});

const dragId = ref(null);
const dragFrom = ref(-1);
const dropIndex = ref(null);

function onDragStart(event, soundId, index) {
  dragId.value = soundId;
  dragFrom.value = index;
  event.dataTransfer.effectAllowed = "move";
  event.dataTransfer.setData("text/x-jukebox-sound", soundId);
}

function onDragOver(event, index) {
  if (!dragId.value) return;
  event.preventDefault();
  event.dataTransfer.dropEffect = "move";
  dropIndex.value = index;
}

function onDrop(index) {
  if (dragId.value) moveSound(dragId.value, index);
  resetDrag();
}

function resetDrag() {
  dragId.value = null;
  dragFrom.value = -1;
  dropIndex.value = null;
}

/** Keyboard reorder: keeps focus on the moved card. */
async function move(soundId, toIndex) {
  if (!moveSound(soundId, toIndex)) return;
  await nextTick();
  document.querySelector(`[data-sound-id="${CSS.escape(soundId)}"] [data-sound-toggle]`)?.focus();
}
</script>
