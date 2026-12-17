<template>
  <article
    :class="{
      sound: true,
      [state.settings.layout]: true,
      [status ?? 'idle']: true,
    }"
    :data-sound-id="sound.id"
  >
    <span class="grip" title="Drag to reorder" aria-hidden="true">
      <img :src="gripIcon" alt="" />
    </span>

    <button
      type="button"
      class="main"
      :aria-pressed="isActive"
      :aria-label="`${isActive ? 'Stop' : 'Play'} ${sound.title}`"
      data-sound-toggle
      @click="mixer.toggle(sound.id)"
      @keydown.alt.up.prevent="emit('move', -1)"
      @keydown.alt.down.prevent="emit('move', 1)"
    >
      <span class="art">
        <img :src="thumbnailUrl" alt="" class="thumbnail" loading="lazy" />
        <span class="state">
          <img :src="isActive ? stopIcon : playIcon" alt="" />
        </span>
      </span>
      <span class="info">
        <span class="title">{{ sound.title }}</span>
        <span class="meta">
          <span :class="['badge', sound.channel]">{{ channelLabel }}</span>
          <span v-if="sound.loop" class="badge" title="Loops">
            <img :src="repeatIcon" alt="Loops" />
          </span>
          <span v-if="range" class="badge">{{ range }}</span>
        </span>
      </span>
      <kbd v-if="hotkey" class="hotkey" :title="`Press ${hotkey.toUpperCase()}`">
        {{ hotkey.toUpperCase() }}
      </kbd>
    </button>

    <div class="controls">
      <input
        :value="sound.volume"
        type="range"
        min="0"
        max="100"
        class="volume"
        :title="`Volume ${sound.volume}`"
        :aria-label="`${sound.title} volume`"
        @input="updateSound(sound.id, { volume: Number($event.target.value) })"
      />
      <button
        type="button"
        class="muted"
        title="Edit"
        :aria-label="`Edit ${sound.title}`"
        data-sound-edit
        @click="openEditSound(sound.id)"
      >
        <img :src="editIcon" alt="" />
      </button>
      <button
        type="button"
        class="muted danger"
        title="Delete"
        :aria-label="`Delete ${sound.title}`"
        data-sound-delete
        @click="remove"
      >
        <img :src="trashIcon" alt="" />
      </button>
    </div>
  </article>
</template>

<style scoped>
.sound {
  align-items: center;
  background: var(--gradient-background-control);
  border: 2px solid var(--color-border);
  border-radius: var(--radius-xl);
  display: flex;
  gap: var(--spacing-md);
  min-width: 0;
  padding: var(--spacing-xs);
  position: relative;
  transition: border var(--transition-normal);

  &:hover {
    border-color: var(--color-border-strong);
  }

  &.loading {
    border-color: var(--color-accent-strong);
  }

  &.playing {
    border-color: var(--color-positive);
  }

  &.stopping {
    border-color: var(--color-positive);
    border-style: dashed;
  }
}

.grip {
  cursor: grab;
  display: flex;
  opacity: 0.4;
  padding-left: var(--spacing-sm);

  .sound:hover & {
    opacity: 0.9;
  }
}

.main {
  aspect-ratio: auto;
  background: transparent;
  border: 2px solid transparent;
  border-radius: var(--radius-lg);
  flex: 1;
  gap: var(--spacing-lg);
  height: auto;
  justify-content: flex-start;
  min-width: 0;
  padding: 0;
  text-align: left;

  &:hover {
    background: transparent;
    border-color: transparent;
  }
}

.art {
  border-radius: calc(var(--radius-xl) - 4px);
  flex-shrink: 0;
  height: 56px;
  overflow: hidden;
  position: relative;
  width: 100px;

  .thumbnail {
    height: 100%;
    object-fit: cover;
    width: 100%;
  }

  .state {
    align-items: center;
    background: #0006;
    display: flex;
    inset: 0;
    justify-content: center;
    opacity: 0;
    position: absolute;
    transition: opacity var(--transition-fast);

    img {
      height: 24px;
      width: 24px;
    }
  }

  .main:hover &,
  .main:focus-visible &,
  .playing &,
  .loading & {
    .state {
      opacity: 1;
    }
  }
}

.info {
  display: flex;
  flex-direction: column;
  gap: var(--spacing-xs);
  min-width: 0;

  .title {
    font-weight: bold;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .meta {
    display: flex;
    flex-wrap: wrap;
    gap: var(--spacing-sm);
  }
}

.badge {
  align-items: center;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-full);
  color: var(--color-text-light);
  display: inline-flex;
  font-size: 0.7rem;
  gap: var(--spacing-xs);
  padding: 0 var(--spacing-md);
  text-transform: uppercase;

  img {
    height: 12px;
    width: 12px;
  }

  &.music {
    border-color: var(--color-accent-strong);
  }

  &.ambience {
    border-color: #2a9d8f;
  }

  &.effects {
    border-color: #e9a23b;
  }
}

.hotkey {
  background: var(--color-background-control-strong);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-sm);
  flex-shrink: 0;
  font-family: inherit;
  font-weight: bold;
  margin-left: auto;
  min-width: 1.75rem;
  padding: 0 var(--spacing-md);
  text-align: center;
}

.controls {
  align-items: center;
  display: flex;
  flex-shrink: 0;
  gap: var(--spacing-xs);
  padding-right: var(--spacing-sm);

  .volume {
    accent-color: var(--color-accent-strong);
    border: none;
    outline: none;
    padding: 0;
    width: 90px;
  }

  .danger:hover {
    background: var(--color-negative-strong);
  }
}

.grid {
  align-items: stretch;
  flex-direction: column;

  .grip {
    position: absolute;
    right: var(--spacing-sm);
    top: var(--spacing-sm);
    z-index: 1;
  }

  .main {
    align-items: stretch;
    flex-direction: column;
  }

  .art {
    aspect-ratio: 16 / 9;
    height: auto;
    width: 100%;
  }

  .info {
    padding: 0 var(--spacing-md);
  }

  .hotkey {
    left: var(--spacing-md);
    margin: 0;
    position: absolute;
    top: var(--spacing-md);
  }

  .controls {
    padding: 0 var(--spacing-sm) var(--spacing-sm);

    .volume {
      flex: 1;
      width: auto;
    }
  }
}
</style>

<script setup>
import { computed } from "vue";

import { state, mixer, deleteSound, updateSound } from "../core/store.js";
import { CHANNEL_DEFAULTS } from "../core/model.js";
import { formatTime } from "../core/time.js";
import { notify, openEditSound } from "../ui.js";

import editIcon from "../../assets/icons/edit.svg";
import trashIcon from "../../assets/icons/trash.svg";
import playIcon from "../../assets/icons/play.svg";
import stopIcon from "../../assets/icons/stop.svg";
import repeatIcon from "../../assets/icons/repeat.svg";
import gripIcon from "../../assets/icons/grip-vertical.svg";

const props = defineProps({
  sound: { type: Object, required: true },
  hotkey: { type: String, default: "" },
});
const emit = defineEmits(["move"]);

const status = computed(() => mixer.voices[props.sound.id]?.status);
const isActive = computed(() => status.value === "playing" || status.value === "loading");
const channelLabel = computed(() => CHANNEL_DEFAULTS[props.sound.channel].label);

const thumbnailUrl = computed(
  () => props.sound.thumbnail ?? `https://i.ytimg.com/vi/${props.sound.source.id}/mqdefault.jpg`,
);

const range = computed(() => {
  const { start, end } = props.sound.source;
  if (!start && end === undefined) return "";
  return `${formatTime(start ?? 0)}–${end === undefined ? "end" : formatTime(end)}`;
});

function remove() {
  const entry = deleteSound(props.sound.id);
  if (entry) notify(entry.label, { undoId: entry.id });
}
</script>
