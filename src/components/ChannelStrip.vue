<template>
  <section class="channel-strip">
    <div v-for="id in CHANNEL_IDS" :key="id" class="fader">
      <button
        type="button"
        :class="{
          muted: !state.channels[id].muted,
          negative: state.channels[id].muted,
          mute: true,
        }"
        :title="state.channels[id].muted ? 'Unmute' : 'Mute'"
        @click="state.channels[id].muted = !state.channels[id].muted"
      >
        {{ CHANNEL_DEFAULTS[id].label }}
      </button>
      <input
        v-model.number="state.channels[id].volume"
        type="range"
        min="0"
        max="100"
        :aria-label="`${CHANNEL_DEFAULTS[id].label} volume`"
      />
      <span class="value">{{ state.channels[id].volume }}</span>
    </div>

    <div class="fader master">
      <span class="label">Master</span>
      <input
        v-model.number="state.masterVolume"
        type="range"
        min="0"
        max="100"
        aria-label="Master volume"
      />
      <span class="value">{{ state.masterVolume }}</span>
    </div>
  </section>
</template>

<style scoped>
.channel-strip {
  display: flex;
  flex-direction: column;
  gap: var(--spacing-sm);

  .fader {
    align-items: center;
    display: grid;
    gap: var(--spacing-md);
    grid-template-columns: 6.5rem 1fr 2.5rem;
  }

  .mute,
  .label {
    aspect-ratio: auto;
    font-weight: bold;
    height: 2rem;
    justify-content: flex-start;
    padding: 0 var(--spacing-md);
  }

  .label {
    align-items: center;
    display: flex;
  }

  input[type="range"] {
    accent-color: var(--color-accent-strong);
    border: none;
    height: 2rem;
    outline: none;
    padding: 0;
  }

  .value {
    color: var(--color-text-light);
    text-align: right;
  }

  .master {
    border-top: 1px solid var(--color-border);
    padding-top: var(--spacing-sm);
  }
}
</style>

<script setup>
import { state } from "../core/store.js";
import { CHANNEL_DEFAULTS, CHANNEL_IDS } from "../core/model.js";
</script>
