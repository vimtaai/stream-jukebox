<template>
  <section class="scene-bar" aria-label="Scenes">
    <span class="heading">Scenes</span>
    <template v-for="scene in scenes" :key="scene.id">
      <input
        v-if="scene.id === renamingId"
        ref="renameInput"
        v-model="nameText"
        class="name-input"
        aria-label="Scene name"
        @keydown.enter.prevent="commitRename"
        @keydown.esc.prevent="renamingId = null"
        @blur="commitRename"
      />
      <span v-else class="chip-group">
        <button
          type="button"
          :class="{ chip: true, text: true, active: activeSceneId === scene.id }"
          :aria-pressed="activeSceneId === scene.id"
          :title="sceneTitle(scene)"
          data-scene
          @click="recallScene(scene.id)"
          @dblclick="editing && startRename(scene)"
        >
          {{ scene.name }}
        </button>
        <template v-if="editing">
          <button
            type="button"
            class="mini muted"
            :aria-label="`Rename scene ${scene.name}`"
            title="Rename"
            @click="startRename(scene)"
          >
            <img :src="editIcon" alt="" />
          </button>
          <button
            type="button"
            class="mini muted"
            :aria-label="`Delete scene ${scene.name}`"
            title="Delete"
            @click="remove(scene)"
          >
            <img :src="trashIcon" alt="" />
          </button>
        </template>
      </span>
    </template>

    <form v-if="naming" class="new-scene" @submit.prevent="commitNew">
      <input
        ref="newInput"
        v-model="nameText"
        class="name-input"
        aria-label="New scene name"
        placeholder="Scene name"
        @keydown.esc.prevent="naming = false"
      />
      <button type="submit" class="text accent">Save</button>
      <button type="button" class="text muted" @click="naming = false">Cancel</button>
    </form>
    <button
      v-else
      type="button"
      class="text save"
      :disabled="!canSave"
      :title="canSave ? 'Save what is playing now' : 'Start some sounds first'"
      data-save-scene
      @click="startNew"
    >
      + Save current mix as scene
    </button>
    <span v-if="scenes.length === 0" class="hint">
      A scene brings back a whole mix with one click.
    </span>
  </section>
</template>

<style scoped>
.scene-bar {
  align-items: center;
  border-bottom: 1px solid var(--color-background-control);
  display: flex;
  flex-wrap: wrap;
  gap: var(--spacing-md);
  padding: var(--spacing-md) var(--spacing-2xl);
}

.heading {
  color: var(--color-text-light);
  font-size: 0.75rem;
  font-weight: 700;
  letter-spacing: 0.08em;
  margin-right: var(--spacing-sm);
  text-transform: uppercase;
}

.chip-group {
  align-items: center;
  display: inline-flex;
  gap: 2px;
}

.chip {
  background: var(--color-background-control);
  border: 1px solid var(--color-background-control-strong);
  font-weight: 600;
  height: var(--touch);

  &.active {
    background: var(--color-text);
    border-color: var(--color-text);
    color: var(--color-background);
  }
}

.mini {
  height: 2rem;
  padding: 0;
  width: 2rem;

  img {
    height: 14px;
    width: 14px;
  }
}

.save {
  background: transparent;
  border: 1px dashed var(--color-border);
  color: var(--color-text-light);
  height: var(--touch);
}

.new-scene {
  align-items: center;
  display: flex;
  gap: var(--spacing-sm);

  button {
    height: var(--touch);
  }
}

.name-input {
  height: var(--touch);
  width: 12rem;
}

.hint {
  color: var(--color-text-light);
  font-size: 0.85rem;
}
</style>

<script setup>
import { computed, nextTick, ref, useTemplateRef } from "vue";

import {
  activeIds,
  boardScenes,
  deleteScene,
  findSound,
  mixer,
  recallScene,
  renameScene,
  saveScene,
  state,
} from "../core/store.js";
import { isSceneActive } from "../core/scenes.js";
import { notify } from "../ui.js";

import editIcon from "../../assets/icons/edit.svg";
import trashIcon from "../../assets/icons/trash.svg";

const scenes = computed(() => boardScenes());
const editing = computed(() => state.settings.mode === "edit");
const playing = computed(() => Object.keys(mixer.voices).filter((id) => mixer.isActive(id)));
const canSave = computed(() =>
  playing.value.some((id) => findSound(id)?.boardId === state.activeBoardId),
);
const activeSceneId = computed(
  () => scenes.value.find((scene) => isSceneActive(scene, activeIds()))?.id ?? null,
);

const naming = ref(false);
const renamingId = ref(null);
const nameText = ref("");
const newInput = useTemplateRef("newInput");
const renameInput = useTemplateRef("renameInput");

function sceneTitle(scene) {
  const names = scene.sounds.map((entry) => findSound(entry.soundId)?.title).filter(Boolean);
  return names.length ? `Plays: ${names.join(", ")}` : "No sounds left in this scene";
}

async function startNew() {
  nameText.value = `Scene ${scenes.value.length + 1}`;
  naming.value = true;
  await nextTick();
  newInput.value?.focus();
  newInput.value?.select();
}

function commitNew() {
  const scene = saveScene(nameText.value.trim());
  naming.value = false;
  if (scene) notify(`Saved scene "${scene.name}"`);
  else notify("Start some sounds first, then save them as a scene.", { tone: "error" });
}

async function startRename(scene) {
  renamingId.value = scene.id;
  nameText.value = scene.name;
  await nextTick();
  const input = Array.isArray(renameInput.value) ? renameInput.value[0] : renameInput.value;
  input?.focus();
  input?.select();
}

function commitRename() {
  if (!renamingId.value) return;
  renameScene(renamingId.value, nameText.value.trim());
  renamingId.value = null;
}

function remove(scene) {
  const entry = deleteScene(scene.id);
  if (entry) notify(entry.label, { undoId: entry.id });
}
</script>
