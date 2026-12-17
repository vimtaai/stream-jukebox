<template>
  <nav class="board-tabs" aria-label="Boards">
    <div class="tabs" role="tablist">
      <template v-for="(board, index) in state.boards" :key="board.id">
        <input
          v-if="board.id === renamingId"
          ref="renameInput"
          v-model="renameText"
          class="rename"
          aria-label="Board name"
          data-board-rename
          @keydown.enter.prevent="commitRename"
          @keydown.esc.prevent="renamingId = null"
          @blur="commitRename"
        />
        <button
          v-else
          type="button"
          role="tab"
          :aria-selected="board.id === state.activeBoardId"
          :class="{
            tab: true,
            active: board.id === state.activeBoardId,
            'drop-target': dropIndex === index && dragId !== board.id,
          }"
          draggable="true"
          :title="`${board.name} (double-click to rename, drag to reorder)`"
          @click="setActiveBoard(board.id)"
          @dblclick="startRename(board.id)"
          @dragstart="onDragStart($event, board.id)"
          @dragover="onDragOver($event, index)"
          @drop="onDrop(index)"
          @dragend="resetDrag"
        >
          {{ board.name }}
        </button>
      </template>
    </div>

    <div class="tools">
      <button
        type="button"
        title="Rename board"
        aria-label="Rename board"
        @click="startRename(state.activeBoardId)"
      >
        <img :src="editIcon" alt="" />
      </button>
      <button
        type="button"
        class="negative"
        title="Delete board"
        aria-label="Delete board"
        :disabled="state.boards.length <= 1"
        data-delete-board
        @click="removeActiveBoard"
      >
        <img :src="trashIcon" alt="" />
      </button>
      <button
        type="button"
        class="accent"
        title="New board"
        aria-label="New board"
        @click="createBoard"
      >
        <img :src="plusIcon" alt="" />
      </button>
    </div>
  </nav>
</template>

<style scoped>
.board-tabs {
  align-items: flex-end;
  border-bottom: 3px solid var(--color-border);
  display: flex;
  gap: var(--spacing-lg);
  padding: var(--spacing-lg) var(--spacing-lg) 0;
  padding-top: calc(var(--spacing-lg) + env(safe-area-inset-top, 0px));
}

.tabs {
  display: flex;
  flex-grow: 1;
  gap: var(--spacing-xs);
  overflow-x: auto;
  scrollbar-width: none;

  &::-webkit-scrollbar {
    display: none;
  }
}

.tab,
.rename {
  aspect-ratio: auto;
  border-radius: var(--radius-md) var(--radius-md) 0 0;
  flex-shrink: 0;
  margin-bottom: -3px;
  padding: var(--spacing-sm) var(--spacing-xl);
}

.tab {
  background: transparent;
  border: 3px solid transparent;
  color: var(--color-text-light);
  white-space: nowrap;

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

  &.drop-target {
    border-left-color: var(--color-accent-strong);
  }
}

.rename {
  border-bottom-color: var(--color-accent);
  width: 12rem;
}

.tools {
  display: flex;
  flex-shrink: 0;
  gap: var(--spacing-md);
  margin-bottom: var(--spacing-md);
}
</style>

<script setup>
import { nextTick, ref, useTemplateRef } from "vue";

import {
  state,
  addBoard,
  deleteBoard,
  moveBoard,
  renameBoard,
  setActiveBoard,
} from "../core/store.js";
import { notify } from "../ui.js";

import plusIcon from "../../assets/icons/plus.svg";
import editIcon from "../../assets/icons/edit.svg";
import trashIcon from "../../assets/icons/trash.svg";

const renamingId = ref(null);
const renameText = ref("");
const renameInput = useTemplateRef("renameInput");

const dragId = ref(null);
const dropIndex = ref(null);

async function startRename(boardId) {
  renamingId.value = boardId;
  renameText.value = state.boards.find((b) => b.id === boardId)?.name ?? "";
  await nextTick();
  const input = Array.isArray(renameInput.value) ? renameInput.value[0] : renameInput.value;
  input?.focus();
  input?.select();
}

function commitRename() {
  if (!renamingId.value) return;
  renameBoard(renamingId.value, renameText.value.trim());
  renamingId.value = null;
}

async function createBoard() {
  const board = addBoard();
  await startRename(board.id);
}

function removeActiveBoard() {
  const board = state.boards.find((b) => b.id === state.activeBoardId);
  const count = state.sounds.filter((s) => s.boardId === board.id).length;
  const message =
    count === 0
      ? `Delete the empty board "${board.name}"?`
      : `Delete "${board.name}" and its ${count} sound${count === 1 ? "" : "s"}? You can undo this.`;
  if (!window.confirm(message)) return;
  const entry = deleteBoard(board.id);
  if (entry) notify(entry.label, { undoId: entry.id });
}

function onDragStart(event, boardId) {
  dragId.value = boardId;
  event.dataTransfer.effectAllowed = "move";
  event.dataTransfer.setData("text/x-jukebox-board", boardId);
}

function onDragOver(event, index) {
  if (!dragId.value) return;
  event.preventDefault();
  dropIndex.value = index;
}

function onDrop(index) {
  if (dragId.value) moveBoard(dragId.value, index);
  resetDrag();
}

function resetDrag() {
  dragId.value = null;
  dropIndex.value = null;
}
</script>
