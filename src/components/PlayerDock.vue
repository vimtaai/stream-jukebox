<template>
  <footer :class="{ dock: true, empty: voices.length === 0 }" aria-label="Playing">
    <div class="summary">
      <strong class="heading">Playing</strong>
      <span class="count">{{
        voices.length === 0
          ? "Nothing is playing"
          : `${voices.length} sound${voices.length === 1 ? "" : "s"}`
      }}</span>
    </div>

    <div class="players">
      <article
        v-for="voice in voices"
        :key="voice.soundId"
        :class="['player', voice.status, channelOf(voice.soundId)]"
      >
        <!-- YouTube requires a visible player of at least 200x200 px. -->
        <div class="frame" :data-player-slot="voice.soundId"></div>
        <footer class="caption">
          <span class="dot" aria-hidden="true"></span>
          <span class="title" :title="titleOf(voice.soundId)">{{ titleOf(voice.soundId) }}</span>
          <button
            type="button"
            class="text fade"
            :disabled="voice.status === 'stopping'"
            :aria-label="`Fade out ${titleOf(voice.soundId)}`"
            @click="mixer.stop(voice.soundId)"
          >
            {{ voice.status === "stopping" ? "Fading" : "Fade" }}
          </button>
        </footer>
      </article>
    </div>

    <label class="master">
      <span>Master</span>
      <input
        v-model.number="state.masterVolume"
        type="range"
        min="0"
        max="100"
        aria-label="Master volume"
      />
      <span class="value">{{ state.masterVolume }}</span>
    </label>
  </footer>
</template>

<style scoped>
.dock {
  align-items: center;
  background: var(--color-background);
  border-top: 1px solid var(--color-background-control);
  display: flex;
  gap: var(--spacing-xl);
  padding: var(--spacing-md) var(--spacing-2xl);
  padding-bottom: calc(var(--spacing-md) + env(safe-area-inset-bottom, 0px));
}

.summary {
  display: flex;
  flex-direction: column;
  flex-shrink: 0;
  min-width: 7rem;

  .heading {
    color: var(--color-text-light);
    font-size: 0.75rem;
    letter-spacing: 0.08em;
    text-transform: uppercase;
  }

  .count {
    color: var(--color-text-dim);
  }
}

.players {
  display: flex;
  flex: 1;
  gap: var(--spacing-lg);
  min-width: 0;
  overflow-x: auto;

  .empty & {
    display: none;
  }
}

.player {
  display: flex;
  flex: 0 0 auto;
  flex-direction: column;
  gap: var(--spacing-xs);
  transition: opacity var(--transition-normal);
  width: 200px;

  &.music {
    --channel: var(--color-music);
  }

  &.ambience {
    --channel: var(--color-ambience);
  }

  &.stopping {
    opacity: 0.5;
  }
}

.frame {
  background: var(--color-background-control);
  border: 2px solid var(--channel);
  border-radius: var(--radius-md);
  height: 200px;
  overflow: hidden;
  width: 200px;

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
  gap: var(--spacing-sm);

  .dot {
    background: var(--channel);
    border-radius: 50%;
    flex-shrink: 0;
    height: 8px;
    width: 8px;
  }

  .title {
    flex: 1;
    font-weight: 600;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .fade {
    border-width: 1px;
    font-size: 0.8rem;
    height: 2rem;
  }
}

.master {
  align-items: center;
  color: var(--color-text-light);
  display: flex;
  flex-shrink: 0;
  gap: var(--spacing-md);
  margin-left: auto;

  input {
    accent-color: var(--color-text-dim);
    border: none;
    height: var(--touch);
    outline: none;
    padding: 0;
    width: 10rem;
  }

  .value {
    color: var(--color-text);
    font-variant-numeric: tabular-nums;
    width: 2rem;
  }
}

@media (max-width: 640px) {
  .dock {
    flex-wrap: wrap;
  }

  .players {
    flex-basis: 100%;
    order: 3;
  }

  .master input {
    width: 7rem;
  }
}
</style>

<script setup>
import { computed } from "vue";

import { findSound, mixer, state } from "../core/store.js";

const voices = computed(() => Object.values(mixer.voices));
const titleOf = (soundId) => findSound(soundId)?.title ?? "";
const channelOf = (soundId) => findSound(soundId)?.channel ?? "music";
</script>
