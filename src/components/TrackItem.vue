<template>
  <div
    :class="{ track: true, playing: isPlaying, loading: isLoading, [state.settings.layout]: true }"
    @click="togglePlay"
  >
    <img :src="thumbnailUrl" alt="Thumbnail" class="thumbnail" />
    <img :src="youtubeIcon" :alt="sound.source.provider" class="source" />

    <div
      ref="description"
      class="description"
      :contenteditable="isEditing"
      @keydown.enter.prevent="updateTitle"
      @blur="updateTitle"
      @click.prevent
    >
      {{ sound.title }}
    </div>

    <button
      type="button"
      class="channel"
      :title="`Channel: ${channelLabel} (click to change)`"
      @click.stop="cycleChannel"
    >
      {{ channelLabel }}
    </button>

    <menu class="controls">
      <div :class="{ menu: true, hidden: !isControlsOpen }">
        <button class="negative" title="Delete" @click.stop="removeSound">
          <img :src="trashIcon" alt="Delete" class="icon large" />
        </button>
        <button title="Edit" @click.stop="setEditing">
          <img :src="editIcon" alt="Edit" class="icon large" />
        </button>
        <button v-if="!isPlaying" class="accent" title="Play">
          <img :src="playIcon" alt="Play" class="icon large" />
        </button>
        <button v-if="isPlaying" class="accent" title="Stop">
          <img :src="pauseIcon" alt="Stop" class="icon large" />
        </button>
        <button title="Close" @click.stop="toggleButtons">
          <img :src="closeIcon" alt="Close" />
        </button>
      </div>

      <div :class="{ toggle: true, hidden: isControlsOpen }">
        <button title="More" @click.stop="toggleButtons">
          <img :src="moreIcon" alt="Actions" />
        </button>
      </div>
    </menu>
  </div>
</template>

<style scoped>
.track {
  align-items: center;
  background: var(--gradient-background-control);
  border-radius: var(--radius-xl);
  border: 2px solid var(--color-border);
  cursor: pointer;
  display: flex;
  overflow: hidden;
  padding: var(--spacing-xs);
  position: relative;
  transition:
    transform var(--transition-normal),
    border var(--transition-normal);

  &:hover {
    border-color: var(--color-border-strong);
  }

  &.loading {
    border-color: var(--color-accent-strong);
  }

  &.playing {
    border-color: var(--color-positive);

    &:hover {
      border-color: var(--color-positive-strong);
    }
  }

  .thumbnail {
    object-fit: cover;
    border-radius: calc(var(--radius-xl) - 2px);
    height: 100%;
  }

  .source {
    position: absolute;
    width: 24px;
    height: 24px;
  }

  .channel {
    aspect-ratio: auto;
    flex-shrink: 0;
    font-size: 0.75rem;
    height: 1.75rem;
    padding: 0 var(--spacing-md);
    text-transform: uppercase;
  }

  .description {
    border: 1px solid transparent;
    border-radius: var(--radius-md);
    flex-grow: 1;
    font-weight: bold;
    outline: 2px solid transparent;
    text-overflow: ellipsis;
    overflow: hidden;

    &:focus {
      background: none;
      border-color: var(--color-accent-strong);
      outline-color: var(--color-accent);
    }

    &:disabled {
      pointer-events: none;
    }
  }

  .controls {
    .toggle,
    .menu {
      opacity: 1;
      transition: opacity var(--transition-normal);

      &.hidden {
        opacity: 0;
        pointer-events: none;
      }
    }

    .menu {
      align-items: center;
      background: var(--color-background-overlay);
      display: flex;
      gap: var(--spacing-md);
      inset: 0 0 0 0;
      justify-content: flex-end;
      opacity: 1;
      position: absolute;
    }
  }

  &.list {
    gap: var(--spacing-lg);
    height: 64px;
    padding-right: var(--spacing-lg);
    width: 100%;

    .description {
      margin: var(--spacing-md) 0;
    }

    .source {
      inset: auto auto var(--spacing-sm) var(--spacing-sm);
    }

    .controls {
      .menu {
        padding-right: var(--spacing-lg);
      }
    }
  }

  &.grid {
    align-items: stretch;
    aspect-ratio: 1 / 1;
    flex-direction: column;
    max-width: 200px;
    height: 100%;

    .thumbnail {
      display: none;
    }

    .source {
      inset: auto auto var(--spacing-md) var(--spacing-md);
    }

    .description {
      justify-content: flex-start;
      margin: var(--spacing-md);
      text-align: center;
    }

    .controls {
      text-align: right;
      padding: var(--spacing-sm);

      .menu {
        display: grid;
        grid-template: repeat(2, 1fr) / repeat(2, 1fr);
        padding: var(--spacing-md);
        place-items: center;
      }
    }
  }
}
</style>

<script setup>
import { computed, nextTick, ref, useTemplateRef } from "vue";

import { state, mixer, updateSound, deleteSound } from "../core/store.js";
import { CHANNEL_DEFAULTS, CHANNEL_IDS } from "../core/model.js";

import moreIcon from "../../assets/icons/more.svg";
import closeIcon from "../../assets/icons/close.svg";
import playIcon from "../../assets/icons/play.svg";
import pauseIcon from "../../assets/icons/pause.svg";
import editIcon from "../../assets/icons/edit.svg";
import trashIcon from "../../assets/icons/trash.svg";
import youtubeIcon from "../../assets/icons/youtube.svg";

const props = defineProps({
  sound: { type: Object, required: true },
});

const description = useTemplateRef("description");
const isEditing = ref(false);
const isControlsOpen = ref(false);

const voiceStatus = computed(() => mixer.voices[props.sound.id]?.status);
const isPlaying = computed(() => voiceStatus.value === "playing");
const isLoading = computed(() => voiceStatus.value === "loading");
const channelLabel = computed(() => CHANNEL_DEFAULTS[props.sound.channel].label);

const thumbnailUrl = computed(
  () => props.sound.thumbnail ?? `https://i.ytimg.com/vi/${props.sound.source.id}/hqdefault.jpg`,
);

function toggleButtons() {
  isControlsOpen.value = !isControlsOpen.value;
}

function cycleChannel() {
  const next = CHANNEL_IDS[(CHANNEL_IDS.indexOf(props.sound.channel) + 1) % CHANNEL_IDS.length];
  const { loop, fadeIn, fadeOut } = CHANNEL_DEFAULTS[next];
  mixer.stop(props.sound.id);
  updateSound(props.sound.id, { channel: next, loop, fadeIn, fadeOut });
}

async function setEditing() {
  isControlsOpen.value = false;
  isEditing.value = true;
  await nextTick();
  description.value.focus();
}

function updateTitle() {
  if (!isEditing.value) return;
  const newTitle = description.value.innerText.trim();
  isEditing.value = false;
  if (newTitle) updateSound(props.sound.id, { title: newTitle });
}

function removeSound() {
  if (!window.confirm(`Delete "${props.sound.title}"?`)) return;
  deleteSound(props.sound.id);
}

function togglePlay() {
  if (isEditing.value) return;
  mixer.toggle(props.sound.id);
}
</script>
