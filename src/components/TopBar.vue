<template>
  <header class="top-bar">
    <strong class="brand">Jukebox</strong>
    <div class="actions">
      <ScenePicker class="picker" />
      <button
        type="button"
        class="icon-button"
        title="Add the YouTube link you copied (or paste one anywhere)"
        aria-label="Add a YouTube link"
        data-add-link
        @click="addFromClipboard"
      >
        <span class="icon" :style="PLUS_ICON" aria-hidden="true"></span>
      </button>
      <button
        type="button"
        :class="{ 'icon-button': true, 'edit-toggle': true, selected: editing }"
        :aria-pressed="editing"
        aria-label="Edit"
        :title="editing ? 'Done editing' : 'Edit sounds'"
        data-edit-toggle
        @click="setMode(editing ? 'play' : 'edit')"
      >
        <span class="icon" :style="EDIT_ICON" aria-hidden="true"></span>
      </button>
      <SceneMenu />
      <button
        type="button"
        class="icon-button fade-all"
        title="Fade out everything (Esc)"
        aria-label="Fade all"
        data-fade-all
        @click="mixer.stopAll()"
      >
        <span class="icon" :style="STOP_ICON" aria-hidden="true"></span>
      </button>
    </div>
  </header>
</template>

<style scoped>
.top-bar {
  align-items: center;
  border-bottom: 1px solid var(--color-background-control);
  display: flex;
  flex-wrap: wrap;
  gap: var(--spacing-lg) var(--spacing-xl);
  padding: var(--spacing-lg) var(--spacing-2xl);
  padding-top: calc(var(--spacing-lg) + env(safe-area-inset-top, 0px));
}

.brand {
  font-size: 1.15rem;
}

.actions {
  align-items: center;
  margin-left: auto;
  display: flex;
  flex-wrap: wrap;
  gap: var(--spacing-md);
}

button {
  height: var(--touch);
}

.icon-button {
  height: var(--touch);
  width: var(--touch);
}

.edit-toggle {
  &.selected {
    background: var(--color-text);
    border-color: var(--color-text);
    color: var(--color-background);
  }
}

.fade-all {
  background: var(--color-danger);
  border-color: var(--color-danger);
  font-weight: 700;

  &:hover,
  &:focus {
    background: var(--color-danger-strong);
    border-color: var(--color-danger-strong);
  }
}

@media (max-width: 640px) {
  .top-bar {
    padding-inline: var(--spacing-lg);
  }

  .brand {
    display: none;
  }

  .actions {
    flex: 1;
    flex-wrap: nowrap;
    gap: var(--spacing-sm);
    margin-left: 0;
  }

  .picker {
    flex: 1;
    min-width: 0;
  }
}
</style>

<script setup>
import { computed } from "vue";

import { mixer, setMode, state } from "../core/store.js";
import { addFromClipboard } from "../add-links.js";
import SceneMenu from "./SceneMenu.vue";
import ScenePicker from "./ScenePicker.vue";

import editIcon from "../../assets/icons/edit.svg";
import stopIcon from "../../assets/icons/stop.svg";
import plusIcon from "../../assets/icons/plus.svg";

const editing = computed(() => state.settings.mode === "edit");
// A mask, so the icon follows the button's text color.
const EDIT_ICON = { "--icon": `url("${editIcon}")` };
const STOP_ICON = { "--icon": `url("${stopIcon}")` };
const PLUS_ICON = { "--icon": `url("${plusIcon}")` };
</script>
