<template>
  <header class="top-bar">
    <strong class="brand">Jukebox</strong>
    <SceneTabs class="scenes" />
    <div class="actions">
      <button
        type="button"
        :class="{ 'edit-toggle': true, selected: editing }"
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
        class="text fade-all"
        title="Fade out everything (Esc)"
        data-fade-all
        @click="mixer.stopAll()"
      >
        Fade all <kbd>Esc</kbd>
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

.scenes {
  flex: 1 1 16rem;
  min-width: 0;
}

.actions {
  align-items: center;
  display: flex;
  flex-wrap: wrap;
  gap: var(--spacing-md);
}

button {
  height: var(--touch);
}

kbd {
  background: #0003;
  border-radius: var(--radius-sm);
  font: 600 0.7rem inherit;
  font-family: inherit;
  margin-left: var(--spacing-sm);
  padding: 2px 6px;
}

.edit-toggle {
  height: var(--touch);
  width: var(--touch);

  .icon {
    background: currentColor;
    height: 1.25rem;
    mask: var(--icon) center / contain no-repeat;
    width: 1.25rem;
  }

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

  .brand,
  .fade-all kbd {
    display: none;
  }
}
</style>

<script setup>
import { computed } from "vue";

import { mixer, setMode, state } from "../core/store.js";
import SceneMenu from "./SceneMenu.vue";
import SceneTabs from "./SceneTabs.vue";

import editIcon from "../../assets/icons/edit.svg";

const editing = computed(() => state.settings.mode === "edit");
// A mask, so the icon follows the button's text color.
const EDIT_ICON = { "--icon": `url("${editIcon}")` };
</script>
