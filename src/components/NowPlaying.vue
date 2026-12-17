<template>
  <section class="now-playing">
    <header class="heading">
      <strong>Now playing</strong>
      <button
        v-if="voices.length > 0"
        type="button"
        class="muted stop-all"
        title="Stop everything"
        @click="mixer.stopAll()"
      >
        Stop all
      </button>
    </header>

    <p v-if="voices.length === 0" class="empty">Nothing is playing.</p>

    <div class="players">
      <article
        v-for="voice in voices"
        :key="voice.soundId"
        :class="{ player: true, [voice.status]: true }"
      >
        <div class="frame" :data-player-slot="voice.soundId"></div>
        <footer class="caption">
          <span class="channel">{{ channelLabel(voice.soundId) }}</span>
          <span class="title">{{ findSound(voice.soundId)?.title }}</span>
          <button
            type="button"
            class="muted"
            :title="voice.status === 'stopping' ? 'Fading out' : 'Stop'"
            :disabled="voice.status === 'stopping'"
            @click="mixer.stop(voice.soundId)"
          >
            <img :src="closeIcon" alt="Stop" />
          </button>
        </footer>
        <p v-if="voice.error" class="error">{{ voice.error }}</p>
      </article>
    </div>
  </section>
</template>

<style scoped>
.now-playing {
  display: flex;
  flex-direction: column;
  gap: var(--spacing-md);

  .heading {
    align-items: center;
    display: flex;
    justify-content: space-between;
    min-height: 2.5rem;
  }

  .stop-all {
    aspect-ratio: auto;
  }

  .empty {
    color: var(--color-text-light);
  }

  .players {
    display: grid;
    gap: var(--spacing-lg);
    grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
  }

  .player {
    background: var(--color-background-control);
    border: 2px solid var(--color-border);
    border-radius: var(--radius-lg);
    overflow: hidden;
    transition: opacity var(--transition-normal);

    &.playing {
      border-color: var(--color-positive);
    }

    &.stopping {
      opacity: 0.5;
    }
  }

  /* YouTube requires a visible player of at least 200x200 px. */
  .frame {
    aspect-ratio: 16 / 9;
    min-height: 200px;
    width: 100%;

    :deep(iframe) {
      border: 0;
      display: block;
      height: 100%;
      width: 100%;
    }
  }

  .caption {
    align-items: center;
    display: flex;
    gap: var(--spacing-md);
    padding: var(--spacing-sm) var(--spacing-md);

    .channel {
      color: var(--color-text-light);
      font-size: 0.75rem;
      text-transform: uppercase;
    }

    .title {
      flex-grow: 1;
      font-weight: bold;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
  }

  .error {
    background: var(--color-negative);
    padding: var(--spacing-sm) var(--spacing-md);
  }
}
</style>

<script setup>
import { computed } from "vue";

import { mixer, findSound } from "../core/store.js";
import { CHANNEL_DEFAULTS } from "../core/model.js";

import closeIcon from "../../assets/icons/close.svg";

const voices = computed(() => Object.values(mixer.voices));

function channelLabel(soundId) {
  const channel = findSound(soundId)?.channel;
  return channel ? CHANNEL_DEFAULTS[channel].label : "";
}
</script>
