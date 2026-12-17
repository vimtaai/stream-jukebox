<template>
  <nav class="board-tabs" aria-label="Boards">
    <div class="tabs" role="tablist">
      <template v-for="(board, index) in state.boards" :key="board.id">
        <input
          v-if="board.id === ui.renamingBoardId"
          ref="renameInput"
          v-model="renameText"
          class="rename"
          aria-label="Board name"
          data-board-rename
          @keydown.enter.prevent="commitRename"
          @keydown.esc.prevent="ui.renamingBoardId = null"
          @blur="commitRename"
        />
        <button
          v-else
          type="button"
          role="tab"
          :aria-selected="board.id === state.activeBoardId"
          :class="{
            tab: true,
            text: true,
            active: board.id === state.activeBoardId,
            'drop-target': dropIndex === index && dragId !== board.id,
          }"
          draggable="true"
          :title="`${board.name} (double-click to rename, drag to reorder)`"
          @click="setActiveBoard(board.id)"
          @dblclick="ui.renamingBoardId = board.id"
          @dragstart="onDragStart($event, board.id)"
          @dragover="onDragOver($event, index)"
          @drop="onDrop(index)"
          @dragend="resetDrag"
        >
          {{ board.name }}
        </button>
      </template>
      <button
        type="button"
        class="tab add"
        title="New board"
        aria-label="New board"
        data-new-board
        @click="createBoard"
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

import { state, addBoard, moveBoard, renameBoard, setActiveBoard } from "../core/store.js";
import { ui } from "../ui.js";

const renameText = ref("");
const renameInput = useTemplateRef("renameInput");

const dragId = ref(null);
const dropIndex = ref(null);

watch(
  () => ui.renamingBoardId,
  async (boardId) => {
    if (!boardId) return;
    renameText.value = state.boards.find((b) => b.id === boardId)?.name ?? "";
    await nextTick();
    const input = Array.isArray(renameInput.value) ? renameInput.value[0] : renameInput.value;
    input?.focus();
    input?.select();
  },
);

function commitRename() {
  if (!ui.renamingBoardId) return;
  renameBoard(ui.renamingBoardId, renameText.value.trim());
  ui.renamingBoardId = null;
}

function createBoard() {
  const board = addBoard();
  ui.renamingBoardId = board.id;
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
