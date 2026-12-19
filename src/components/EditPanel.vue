<template>
  <section ref="panel" class="edit-panel" aria-label="Edit sounds" data-edit-panel>
    <SoundEditor v-if="selected" :key="selected.id" class="card" :sound="selected" />

    <form
      class="card add-bar"
      title="Click a sound to edit it. Drag sounds to reorder them or move them to the other channel; drop one on the player bar to delete it."
      @submit.prevent="addFromInput"
    >
      <input
        v-model="link"
        type="url"
        class="link"
        placeholder="Paste YouTube links to add them  ( / )"
        aria-label="YouTube link"
        data-add-field
        :disabled="busy"
        @paste="onPaste"
        @keydown.esc="($event.target.blur(), (link = ''))"
      />
      <button type="submit" class="text accent" :disabled="busy || !link.trim()">Add</button>
    </form>
  </section>
</template>

<style scoped>
/* Floating cards over the bottom of the layout, like the players. */
.edit-panel {
  bottom: 0;
  display: flex;
  flex-direction: column;
  gap: var(--spacing-md);
  left: 50%;
  max-width: calc(100% - 2 * var(--spacing-lg));
  padding-bottom: calc(var(--spacing-lg) + env(safe-area-inset-bottom, 0px));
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
  padding: var(--spacing-md) var(--spacing-lg);
  pointer-events: auto;
}

.add-bar {
  align-items: center;
  display: flex;
  gap: var(--spacing-md);

  .link {
    border-radius: var(--radius-md);
    flex: 1;
    height: var(--touch);
    min-width: 0;
  }

  button {
    height: var(--touch);
  }
}

@media (max-width: 640px) {
  .edit-panel {
    gap: var(--spacing-sm);
    max-width: calc(100% - 2 * var(--spacing-md));
    padding-bottom: calc(var(--spacing-md) + env(safe-area-inset-bottom, 0px));
  }

  .card {
    padding: var(--spacing-md);
  }
}
</style>

<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from "vue";

import { activeSounds, addSoundFromLink, findSound } from "../core/store.js";
import { notify, selectSound, ui } from "../ui.js";
import SoundEditor from "./SoundEditor.vue";

const selected = computed(() => {
  const sound = ui.selectedSoundId ? findSound(ui.selectedSoundId) : null;
  return sound && activeSounds().includes(sound) ? sound : null;
});

// Lift the floating players above the panel while it is open.
const panel = ref(null);
let observer = null;
onMounted(() => {
  observer = new ResizeObserver(([entry]) => {
    const height = entry.target.getBoundingClientRect().height;
    document.documentElement.style.setProperty("--edit-panel-height", `${height}px`);
  });
  observer.observe(panel.value);
});
onBeforeUnmount(() => {
  observer?.disconnect();
  document.documentElement.style.removeProperty("--edit-panel-height");
  selectSound(null);
});

const link = ref("");
const busy = ref(false);

async function addLinks(links) {
  if (busy.value || links.length === 0) return;
  busy.value = true;
  try {
    let last = null;
    for (const item of links) {
      const sound = await addSoundFromLink(item, { channel: "music" });
      if (sound) last = sound;
    }
    if (!last) {
      notify("That doesn't look like a YouTube link.", { tone: "error" });
      return;
    }
    link.value = "";
    selectSound(last.id);
    notify(`Added "${last.title}"`);
  } finally {
    busy.value = false;
  }
}

function addFromInput() {
  addLinks(link.value.split(/\s+/).filter(Boolean));
}

function onPaste(event) {
  const text = event.clipboardData?.getData("text") ?? "";
  if (!text.trim() || link.value.trim()) return;
  event.preventDefault();
  link.value = text.trim();
  addFromInput();
}
</script>
