<template>
  <div class="play-view">
    <ChannelColumn
      v-for="id in CHANNEL_IDS"
      :key="id"
      :channel="id"
      :sounds="byChannel[id]"
      :keys="keyFor"
    />
  </div>
</template>

<style scoped>
.play-view {
  align-items: start;
  display: grid;
  gap: var(--spacing-xl);
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 360px), 1fr));
  padding: 0 var(--spacing-2xl) var(--spacing-xl);
}

@media (max-width: 640px) {
  .play-view {
    gap: var(--spacing-lg);
    padding: 0 var(--spacing-md) var(--spacing-lg);
  }
}
</style>

<script setup>
import { computed } from "vue";

import { activeSounds } from "../core/store.js";
import { CHANNEL_IDS } from "../core/model.js";
import { resolveHotkeys } from "../core/edit.js";
import ChannelColumn from "../components/ChannelColumn.vue";

const sounds = computed(() => activeSounds());
const byChannel = computed(() =>
  Object.fromEntries(CHANNEL_IDS.map((id) => [id, sounds.value.filter((s) => s.channel === id)])),
);
const keyFor = computed(() => {
  const byId = new Map();
  for (const [key, soundId] of resolveHotkeys(sounds.value)) byId.set(soundId, key);
  return byId;
});
</script>
