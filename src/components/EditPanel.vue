<template>
  <section ref="panel" class="edit-panel" aria-label="Edit sounds" data-edit-panel>
    <SoundEditor v-if="selected" :key="selected.id" class="card" :sound="selected" />
  </section>
</template>

<style scoped>
/* A floating card over the bottom of the layout, like the players. */
.edit-panel {
  bottom: 0;
  left: 50%;
  max-width: calc(100% - 2 * var(--spacing-lg));
  pointer-events: none;
  position: fixed;
  transform: translateX(-50%);
  width: 1100px;
  z-index: 20;
}

.card {
  background: var(--color-panel);
  border: 1px solid var(--color-background-control);
  border-radius: var(--radius-xl);
  box-shadow: 0 12px 32px #0008;
  margin-bottom: calc(var(--spacing-lg) + env(safe-area-inset-bottom, 0px));
  padding: var(--spacing-md) var(--spacing-lg);
  pointer-events: auto;
}

@media (max-width: 640px) {
  .edit-panel {
    max-width: calc(100% - 2 * var(--spacing-md));
  }

  .card {
    margin-bottom: calc(var(--spacing-md) + env(safe-area-inset-bottom, 0px));
    padding: var(--spacing-md);
  }
}
</style>

<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from "vue";

import { activeSounds, findSound } from "../core/store.js";
import { selectSound, ui } from "../ui.js";
import SoundEditor from "./SoundEditor.vue";

const selected = computed(() => {
  const sound = ui.selectedSoundId ? findSound(ui.selectedSoundId) : null;
  return sound && activeSounds().includes(sound) ? sound : null;
});

// Lift the floating players above the panel while it is open.
const panel = ref(null);
let observer = null;
// Pressing anywhere outside the editor closes it. Right-clicks and the open
// sound's own pad are left to the pad, which toggles the editor itself.
function onOutside(event) {
  if (!ui.selectedSoundId || event.button === 2) return;
  if (panel.value?.contains(event.target)) return;
  if (event.target.closest?.(`[data-sound-id="${ui.selectedSoundId}"]`)) return;
  selectSound(null);
}

onMounted(() => {
  document.addEventListener("pointerdown", onOutside);
  observer = new ResizeObserver(([entry]) => {
    const height = entry.target.getBoundingClientRect().height;
    document.documentElement.style.setProperty("--edit-panel-height", `${height}px`);
  });
  observer.observe(panel.value);
});
onBeforeUnmount(() => {
  document.removeEventListener("pointerdown", onOutside);
  observer?.disconnect();
  document.documentElement.style.removeProperty("--edit-panel-height");
  selectSound(null);
});
</script>
