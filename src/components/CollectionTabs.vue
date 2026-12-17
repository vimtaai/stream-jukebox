<template>
  <nav class="collection-tabs">
    <template v-if="state.boards.length > 1">
      <button
        v-for="collection in state.boards"
        :key="collection.id"
        type="button"
        :class="{ tab: true, active: collection.id === state.activeBoardId }"
        @click="selectCollection(collection.id)"
      >
        <span
          v-if="collection.id === editingId"
          :ref="(el) => (editEl = el)"
          class="name"
          contenteditable
          @keydown.enter.prevent="commitRename"
          @blur="commitRename"
          @click.stop
          >{{ collection.name }}</span
        >
        <span v-else class="name">{{ collection.name }}</span>
      </button>
    </template>

    <div class="tools">
      <button
        v-if="state.boards.length > 1"
        type="button"
        title="Rename Board"
        @click="startRename(state.activeBoardId)"
      >
        <img :src="editIcon" alt="Rename" />
      </button>
      <button
        v-if="state.boards.length > 1"
        type="button"
        class="negative"
        title="Delete Board"
        @click="deleteCollection(state.activeBoardId)"
      >
        <img :src="trashIcon" alt="Delete" />
      </button>
      <button type="button" class="accent" title="New Board" @click="createCollection">
        <img :src="plusIcon" alt="New Board" />
      </button>
    </div>
  </nav>
</template>

<style scoped>
.collection-tabs {
  align-items: flex-end;
  border-bottom: 3px solid var(--color-border);
  display: flex;
  gap: var(--spacing-xs);
  overflow-x: auto;
  padding: var(--spacing-lg) var(--spacing-lg) 0;
  padding-top: calc(var(--spacing-lg) + env(safe-area-inset-top, 0px));
  scrollbar-width: none;

  &::-webkit-scrollbar {
    display: none;
  }
}

.tab {
  aspect-ratio: auto;
  background: transparent;
  border: 3px solid transparent;
  border-radius: var(--radius-md) var(--radius-md) 0 0;
  color: var(--color-text-light);
  flex-shrink: 0;
  margin-bottom: -3px;
  padding: var(--spacing-sm) var(--spacing-xl);

  &:hover {
    background: var(--color-background-control);
    color: var(--color-text);
  }

  &.active {
    background: var(--color-background-control-strong);
    border-color: var(--color-border);
    border-bottom-color: var(--color-accent);
    color: var(--color-text);
  }

  .name {
    outline: none;
  }
}

.tools {
  display: flex;
  flex-shrink: 0;
  gap: var(--spacing-md);
  margin-bottom: var(--spacing-md);
  margin-left: auto;
}
</style>

<script setup>
import { ref, nextTick } from "vue";

import { state, addBoard, deleteBoard, renameBoard, setActiveBoard } from "../core/store.js";

import plusIcon from "../../assets/icons/plus.svg";
import editIcon from "../../assets/icons/edit.svg";
import trashIcon from "../../assets/icons/trash.svg";

const editingId = ref(null);
const editEl = ref(null);

function selectCollection(id) {
  setActiveBoard(id);
}

async function startRename(id) {
  editingId.value = id;
  await nextTick();
  editEl.value?.focus();
}

function commitRename() {
  if (!editingId.value) return;
  renameBoard(editingId.value, editEl.value?.innerText.trim());
  editingId.value = null;
}

function deleteCollection(id) {
  const board = state.boards.find((b) => b.id === id);
  const count = state.sounds.filter((s) => s.boardId === id).length;
  if (!window.confirm(`Delete "${board?.name}" and its ${count} sound(s)?`)) return;
  deleteBoard(id);
}

async function createCollection() {
  const board = addBoard();
  await startRename(board.id);
}
</script>
