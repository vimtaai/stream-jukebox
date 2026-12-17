<template>
  <div ref="root" class="board-menu" @keydown.esc.stop.prevent="close(true)">
    <button
      ref="trigger"
      type="button"
      class="text trigger"
      aria-haspopup="menu"
      :aria-expanded="open"
      data-board-menu
      @click="open ? close() : show()"
    >
      Board ▾
    </button>
    <div v-if="open" class="menu" role="menu" @click="close()">
      <button type="button" role="menuitem" @click="ui.renamingBoardId = state.activeBoardId">
        Rename board
      </button>
      <button type="button" role="menuitem" @click="shareDialog.open()">Share link…</button>
      <button type="button" role="menuitem" data-export-board @click="exportActive">
        Export to file
      </button>
      <button type="button" role="menuitem" @click="fileInput.click()">Import from file…</button>
      <button type="button" role="menuitem" @click="ui.shortcutsOpen = true">
        Keyboard shortcuts
      </button>
      <hr />
      <button
        type="button"
        role="menuitem"
        class="danger"
        :disabled="state.boards.length <= 1"
        data-delete-board
        @click="removeActiveBoard"
      >
        Delete board
      </button>
    </div>
    <input
      ref="fileInput"
      type="file"
      accept=".json,application/json"
      class="file"
      data-import-board
      @change="importFile"
    />
    <ShareDialog ref="shareDialog" />
  </div>
</template>

<style scoped>
.board-menu {
  position: relative;
}

.trigger {
  height: var(--touch);
}

.menu {
  background: var(--color-background-control);
  border: 1px solid var(--color-background-control-strong);
  border-radius: var(--radius-lg);
  box-shadow: 0 12px 32px #0008;
  display: flex;
  flex-direction: column;
  min-width: 14rem;
  padding: var(--spacing-sm);
  position: absolute;
  right: 0;
  top: calc(100% + var(--spacing-sm));
  z-index: 50;

  button {
    aspect-ratio: auto;
    background: transparent;
    border: none;
    border-radius: var(--radius-md);
    height: var(--touch);
    justify-content: flex-start;
    padding: 0 var(--spacing-lg);

    &:hover,
    &:focus {
      background: var(--color-background-control-strong);
    }

    &.danger {
      color: #fda4af;
    }
  }

  hr {
    border: none;
    border-top: 1px solid var(--color-background-control-strong);
    margin: var(--spacing-sm) 0;
  }
}

.file {
  display: none;
}
</style>

<script setup>
import { nextTick, onBeforeUnmount, ref, useTemplateRef } from "vue";

import { state, deleteBoard, exportBoard, importBoard } from "../core/store.js";
import { boardFileName, parseBoardFile } from "../core/board-file.js";
import { notify, ui } from "../ui.js";
import ShareDialog from "./ShareDialog.vue";

const open = ref(false);
const root = useTemplateRef("root");
const trigger = useTemplateRef("trigger");
const fileInput = useTemplateRef("fileInput");
const shareDialog = useTemplateRef("shareDialog");

function onOutside(event) {
  if (!root.value?.contains(event.target)) close();
}

async function show() {
  open.value = true;
  document.addEventListener("pointerdown", onOutside);
  await nextTick();
  root.value?.querySelector("[role=menuitem]")?.focus();
}

function close(refocus = false) {
  open.value = false;
  document.removeEventListener("pointerdown", onOutside);
  if (refocus) trigger.value?.focus();
}

onBeforeUnmount(() => document.removeEventListener("pointerdown", onOutside));

function exportActive() {
  const file = exportBoard();
  const blob = new Blob([JSON.stringify(file, null, 2)], { type: "application/json" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = boardFileName(file.name);
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

async function importFile(event) {
  const [file] = event.target.files ?? [];
  event.target.value = "";
  if (!file) return;
  try {
    const parsed = parseBoardFile(JSON.parse(await file.text()));
    const board = importBoard(parsed);
    const skipped = parsed.skipped ? ` (${parsed.skipped} broken entries skipped)` : "";
    notify(`Imported "${board.name}" with ${parsed.sounds.length} sounds${skipped}`);
  } catch (error) {
    const message = error instanceof SyntaxError ? "This file is not valid JSON." : error.message;
    notify(message, { tone: "error" });
  }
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
</script>
