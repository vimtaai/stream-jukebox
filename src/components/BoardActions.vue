<template>
  <div class="board-actions">
    <button
      type="button"
      :title="state.settings.layout === 'list' ? 'Grid view' : 'List view'"
      :aria-label="state.settings.layout === 'list' ? 'Grid view' : 'List view'"
      @click="toggleLayout"
    >
      <img :src="state.settings.layout === 'list' ? LayoutGridIcon : LayoutListIcon" alt="" />
    </button>
    <button
      type="button"
      title="Import a board file"
      aria-label="Import a board file"
      @click="fileInput.click()"
    >
      <img :src="UploadIcon" alt="" />
    </button>
    <button
      type="button"
      title="Export this board to a file"
      aria-label="Export this board to a file"
      data-export-board
      @click="exportActive"
    >
      <img :src="DownloadIcon" alt="" />
    </button>
    <button type="button" title="Share link" aria-label="Share link" @click="shareDialog.open()">
      <img :src="ShareIcon" alt="" />
    </button>
    <button
      type="button"
      title="Keyboard shortcuts (?)"
      aria-label="Keyboard shortcuts"
      @click="ui.shortcutsOpen = true"
    >
      <img :src="KeyboardIcon" alt="" />
    </button>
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
.board-actions {
  display: flex;
  gap: var(--spacing-md);

  .file {
    display: none;
  }
}
</style>

<script setup>
import { useTemplateRef } from "vue";

import { state, exportBoard, importBoard } from "../core/store.js";
import { boardFileName, parseBoardFile } from "../core/board-file.js";
import { notify, ui } from "../ui.js";
import ShareDialog from "./ShareDialog.vue";

import ShareIcon from "../../assets/icons/share.svg";
import UploadIcon from "../../assets/icons/upload.svg";
import DownloadIcon from "../../assets/icons/download.svg";
import KeyboardIcon from "../../assets/icons/keyboard.svg";
import LayoutGridIcon from "../../assets/icons/layout-grid.svg";
import LayoutListIcon from "../../assets/icons/layout-list.svg";

const fileInput = useTemplateRef("fileInput");
const shareDialog = useTemplateRef("shareDialog");

function toggleLayout() {
  state.settings.layout = state.settings.layout === "list" ? "grid" : "list";
}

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
</script>
