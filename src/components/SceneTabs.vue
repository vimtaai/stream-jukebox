<template>
  <nav class="scene-tabs" aria-label="Scenes">
    <div class="tabs" role="tablist">
      <template v-for="(scene, index) in state.scenes" :key="scene.id">
        <input
          v-if="scene.id === ui.renamingSceneId"
          ref="renameInput"
          v-model="renameText"
          class="rename"
          aria-label="Scene name"
          data-scene-rename
          @keydown.enter.prevent="commitRename"
          @keydown.esc.prevent="ui.renamingSceneId = null"
          @blur="commitRename"
        />
        <button
          v-else
          type="button"
          role="tab"
          :aria-selected="scene.id === state.activeSceneId"
          :class="{
            tab: true,
            text: true,
            active: scene.id === state.activeSceneId,
            'drop-target': dropIndex === index && dragId !== scene.id,
          }"
          draggable="true"
          :title="`${scene.name} (double-click to rename, drag to reorder)`"
          @click="setActiveScene(scene.id)"
          @dblclick="ui.renamingSceneId = scene.id"
          @dragstart="onDragStart($event, scene.id)"
          @dragover="onDragOver($event, index)"
          @drop="onDrop(index)"
          @dragend="resetDrag"
        >
          {{ scene.name }}
        </button>
      </template>
      <button
        type="button"
        class="tab add"
        title="New scene"
        aria-label="New scene"
        data-new-scene
        @click="createScene"
      >
        +
      </button>
    </div>
  </nav>
</template>

<style scoped>
.tabs {
  background: var(--color-background-control);
  border-radius: var(--radius-lg);
  display: inline-flex;
  gap: 2px;
  max-width: 100%;
  overflow-x: auto;
  padding: 3px;
  scrollbar-width: none;
  vertical-align: middle;

  &::-webkit-scrollbar {
    display: none;
  }
}

.tab,
.rename {
  border-radius: var(--radius-md);
  flex-shrink: 0;
  height: calc(var(--touch) - 6px);
}

.tab {
  background: transparent;
  border: 2px solid transparent;
  color: var(--color-text-dim);
  white-space: nowrap;

  &:hover {
    background: var(--color-background-control-strong);
    color: var(--color-text);
  }

  &.active {
    background: var(--color-background-control-strong);
    color: var(--color-text);
    font-weight: 700;
  }

  &.drop-target {
    border-left-color: var(--color-accent-strong);
  }

  &.add {
    font-size: 1.2rem;
    width: calc(var(--touch) - 6px);
  }
}

.rename {
  border-radius: var(--radius-md);
  width: 12rem;
}
</style>

<script setup>
import { nextTick, ref, useTemplateRef, watch } from "vue";

import { state, addScene, moveScene, renameScene, setActiveScene } from "../core/store.js";
import { ui } from "../ui.js";

const renameText = ref("");
const renameInput = useTemplateRef("renameInput");

const dragId = ref(null);
const dropIndex = ref(null);

watch(
  () => ui.renamingSceneId,
  async (sceneId) => {
    if (!sceneId) return;
    renameText.value = state.scenes.find((b) => b.id === sceneId)?.name ?? "";
    await nextTick();
    const input = Array.isArray(renameInput.value) ? renameInput.value[0] : renameInput.value;
    input?.focus();
    input?.select();
  },
);

function commitRename() {
  if (!ui.renamingSceneId) return;
  renameScene(ui.renamingSceneId, renameText.value.trim());
  ui.renamingSceneId = null;
}

function createScene() {
  const scene = addScene();
  ui.renamingSceneId = scene.id;
}

function onDragStart(event, sceneId) {
  dragId.value = sceneId;
  event.dataTransfer.effectAllowed = "move";
  event.dataTransfer.setData("text/x-jukebox-scene", sceneId);
}

function onDragOver(event, index) {
  if (!dragId.value) return;
  event.preventDefault();
  dropIndex.value = index;
}

function onDrop(index) {
  if (dragId.value) moveScene(dragId.value, index);
  resetDrag();
}

function resetDrag() {
  dragId.value = null;
  dropIndex.value = null;
}
</script>
