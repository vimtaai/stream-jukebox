<template>
  <header class="top-bar">
    <strong class="brand">Jukebox</strong>
    <SceneTabs class="scenes" />
    <div class="actions">
      <button
        type="button"
        class="text search"
        title="Find and play a sound (Ctrl+K)"
        data-quick-play
        @click="ui.quickPlayOpen = true"
      >
        Search <kbd>Ctrl K</kbd>
      </button>
      <div class="mode" role="group" aria-label="Mode">
        <button
          v-for="option in MODES"
          :key="option.id"
          type="button"
          :class="{ text: true, selected: state.settings.mode === option.id }"
          :aria-pressed="state.settings.mode === option.id"
          :data-mode="option.id"
          @click="setMode(option.id)"
        >
          {{ option.label }}
        </button>
      </div>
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

.search {
  color: var(--color-text-dim);
}

.mode {
  background: var(--color-background-control);
  border-radius: var(--radius-lg);
  display: flex;
  padding: 3px;

  button {
    background: transparent;
    border: none;
    border-radius: var(--radius-md);
    color: var(--color-text-dim);
    height: calc(var(--touch) - 6px);

    &.selected {
      background: var(--color-text);
      color: var(--color-background);
      font-weight: 700;
    }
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
  .search,
  .fade-all kbd {
    display: none;
  }
}
</style>

<script setup>
import { mixer, setMode, state } from "../core/store.js";
import { ui } from "../ui.js";
import SceneMenu from "./SceneMenu.vue";
import SceneTabs from "./SceneTabs.vue";

const MODES = [
  { id: "play", label: "Play" },
  { id: "edit", label: "Edit" },
];
</script>
