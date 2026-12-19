<template>
  <div class="scene-picker">
    <input
      v-if="ui.renamingSceneId"
      ref="renameInput"
      v-model="renameText"
      class="rename"
      aria-label="Scene name"
      data-scene-rename
      @keydown.enter.prevent="commitRename"
      @keydown.esc.prevent="ui.renamingSceneId = null"
      @blur="commitRename"
    />
    <select
      v-else
      :value="state.activeSceneId"
      aria-label="Scene"
      title="Scene (double-click to rename)"
      data-scene-select
      @change="setActiveScene($event.target.value)"
      @dblclick="ui.renamingSceneId = state.activeSceneId"
    >
      <option v-for="scene in state.scenes" :key="scene.id" :value="scene.id">
        {{ scene.name }}
      </option>
    </select>
  </div>
</template>

<style scoped>
select,
.rename {
  border-radius: var(--radius-full);
  font-weight: 600;
  height: var(--touch);
  max-width: 16rem;
  min-width: 10rem;
}

select {
  appearance: none;
  background: var(--color-background-control)
    url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 24 24' fill='none' stroke='%23cbd5e1' stroke-width='3' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M6 9l6 6l6 -6'/%3E%3C/svg%3E")
    right 1rem center / 0.75rem no-repeat;
  border: 2px solid var(--color-border);
  color: var(--color-text);
  cursor: pointer;
  font-family: inherit;
  font-size: inherit;
  padding: 0 2.5rem 0 var(--spacing-xl);
  text-overflow: ellipsis;

  option {
    background: var(--color-background-control);
    color: var(--color-text);
  }
}

.rename {
  padding: 0 var(--spacing-xl);
}

@media (max-width: 640px) {
  select,
  .rename {
    max-width: none;
    min-width: 0;
    width: 100%;
  }
}
</style>

<script setup>
import { nextTick, ref, useTemplateRef, watch } from "vue";

import { state, renameScene, setActiveScene } from "../core/store.js";
import { ui } from "../ui.js";

const renameText = ref("");
const renameInput = useTemplateRef("renameInput");

watch(
  () => ui.renamingSceneId,
  async (sceneId) => {
    if (!sceneId) return;
    renameText.value = state.scenes.find((s) => s.id === sceneId)?.name ?? "";
    await nextTick();
    renameInput.value?.focus();
    renameInput.value?.select();
  },
);

function commitRename() {
  if (!ui.renamingSceneId) return;
  renameScene(ui.renamingSceneId, renameText.value.trim());
  ui.renamingSceneId = null;
}
</script>
