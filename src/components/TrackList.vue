<template>
  <section :class="{ tracks: true, [state.settings.layout]: true }">
    <TrackItem v-for="sound in sounds" :key="sound.id" :sound="sound" />
    <p v-if="sounds.length === 0" class="empty">Paste a YouTube link below to add a sound.</p>
  </section>
</template>
<style scoped>
.tracks {
  align-items: start;
  display: grid;
  gap: var(--spacing-lg);
  padding: var(--spacing-lg);

  &.list {
    grid-template-columns: 1fr;
  }

  .empty {
    color: var(--color-text-light);
    padding: var(--spacing-xl);
    text-align: center;
  }

  &.grid {
    grid-template-columns: repeat(auto-fit, minmax(100px, max-content));
  }
}
</style>

<script setup>
import { computed } from "vue";
import TrackItem from "./TrackItem.vue";
import { state, activeSounds } from "../core/store.js";

const sounds = computed(() => activeSounds());
</script>
