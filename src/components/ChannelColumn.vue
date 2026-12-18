<template>
  <section
    :class="{ column: true, [channel]: true, dropping }"
    :aria-label="`${label} channel`"
    :data-channel="channel"
    @dragover="onDragOver"
    @dragleave="onDragLeave"
    @drop.prevent="onDrop"
  >
    <header class="header">
      <div class="title-row">
        <span class="dot" aria-hidden="true"></span>
        <h2 class="name">{{ label }}</h2>
        <span class="rule">{{ rule }}</span>
        <span class="spacer"></span>
        <button
          type="button"
          :class="{ text: true, small: true, on: settings.muted }"
          :aria-pressed="settings.muted"
          :title="settings.muted ? `Unmute ${label}` : `Mute ${label}`"
          data-channel-mute
          @click="settings.muted = !settings.muted"
        >
          {{ settings.muted ? "Muted" : "Mute" }}
        </button>
        <button
          type="button"
          class="text small"
          :title="`Fade out everything on ${label}`"
          :disabled="!anyPlaying"
          data-channel-stop
          @click="mixer.stopChannel(channel)"
        >
          Stop
        </button>
      </div>
      <label class="fader">
        <span class="fader-label">Volume</span>
        <input
          v-model.number="settings.volume"
          type="range"
          min="0"
          max="100"
          :aria-label="`${label} volume`"
        />
        <span class="value">{{ settings.volume }}</span>
      </label>
    </header>

    <div class="pads">
      <SoundPad
        v-for="sound in sounds"
        :key="sound.id"
        :sound="sound"
        :hotkey="keys.get(sound.id) ?? ''"
        :drop-side="dropAt?.id === sound.id ? dropAt.side : ''"
      />
      <p v-if="sounds.length === 0" class="empty">
        Drop a YouTube link here, or add sounds in Edit mode.
      </p>
    </div>
  </section>
</template>

<style scoped>
.column {
  background: var(--color-panel);
  border: 1px solid var(--color-background-control);
  border-radius: var(--radius-xl);
  display: flex;
  flex-direction: column;
  min-width: 0;
  transition: border-color var(--transition-fast);

  &.music {
    --channel: var(--color-music);
  }

  &.ambience {
    --channel: var(--color-ambience);
  }

  &.dropping {
    border-color: var(--channel);
    border-style: dashed;
  }
}

.header {
  border-bottom: 1px solid var(--color-background-control);
  display: flex;
  flex-direction: column;
  gap: var(--spacing-md);
  padding: var(--spacing-lg) var(--spacing-xl);
}

.title-row {
  align-items: center;
  display: flex;
  gap: var(--spacing-md);
}

.dot {
  background: var(--channel);
  border-radius: 50%;
  height: 10px;
  width: 10px;
}

.name {
  font-size: 1.1rem;
}

.rule {
  color: var(--color-text-light);
  font-size: 0.85rem;
}

.spacer {
  flex: 1;
}

.small {
  border-width: 1px;
  font-size: 0.85rem;
  height: 2.25rem;

  &.on {
    background: var(--color-negative-strong);
    border-color: var(--color-negative-strong);
  }
}

.fader {
  align-items: center;
  display: flex;
  gap: var(--spacing-lg);

  .fader-label {
    color: var(--color-text-light);
  }

  input {
    accent-color: var(--channel);
    border: none;
    flex: 1;
    height: var(--touch);
    outline: none;
    padding: 0;
  }

  .value {
    font-variant-numeric: tabular-nums;
    text-align: right;
    width: 2rem;
  }
}

.pads {
  display: grid;
  gap: var(--spacing-md);
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 280px), 1fr));
  padding: var(--spacing-lg);
}

.empty {
  color: var(--color-text-light);
  padding: var(--spacing-xl);
  text-align: center;
}
</style>

<script setup>
import { computed, ref } from "vue";

import { addSoundFromLink, mixer, placeSound, state } from "../core/store.js";
import { CHANNEL_DEFAULTS } from "../core/model.js";
import { linksFrom, notify } from "../ui.js";
import { PAD_TYPE, draggedPad, isPadDrag } from "../pad-drag.js";
import SoundPad from "./SoundPad.vue";

const props = defineProps({
  channel: { type: String, required: true },
  sounds: { type: Array, required: true },
  keys: { type: Map, required: true },
});

const label = computed(() => CHANNEL_DEFAULTS[props.channel].label);
const rule = computed(() =>
  CHANNEL_DEFAULTS[props.channel].exclusive ? "one at a time, crossfades" : "layers",
);
const settings = computed(() => state.channels[props.channel]);
const anyPlaying = computed(() =>
  props.sounds.some((s) => mixer.voices[s.id] && mixer.voices[s.id].status !== "stopping"),
);

const dropping = ref(false);
/** Pad a dragged pad will land next to: { id, side: "before" | "after" }. */
const dropAt = ref(null);

function onDragOver(event) {
  if (isPadDrag(event)) {
    event.preventDefault();
    event.dataTransfer.dropEffect = "move";
    dropping.value = true;
    dropAt.value = padUnder(event);
    return;
  }
  const types = [...(event.dataTransfer?.types ?? [])];
  if (!types.includes("text/uri-list") && !types.includes("text/plain")) return;
  event.preventDefault();
  event.dataTransfer.dropEffect = "copy";
  dropping.value = true;
}

/** The pad under the pointer and which half of it, or null for the column's end. */
function padUnder(event) {
  const pad = event.target.closest?.("[data-sound-id]");
  const id = pad?.dataset.soundId;
  if (!id || id === draggedPad.value) return null;
  const rect = pad.getBoundingClientRect();
  return { id, side: event.clientX < rect.left + rect.width / 2 ? "before" : "after" };
}

function onDragLeave(event) {
  if (event.currentTarget.contains(event.relatedTarget)) return;
  dropping.value = false;
  dropAt.value = null;
}

async function onDrop(event) {
  dropping.value = false;
  if (isPadDrag(event)) {
    const soundId = event.dataTransfer.getData(PAD_TYPE) || draggedPad.value;
    const at = padUnder(event);
    dropAt.value = null;
    draggedPad.value = null;
    let beforeId = at?.id ?? null;
    if (at?.side === "after") {
      const index = props.sounds.findIndex((s) => s.id === at.id);
      beforeId = props.sounds.slice(index + 1).find((s) => s.id !== soundId)?.id ?? null;
    }
    if (soundId) placeSound(soundId, props.channel, beforeId);
    return;
  }
  const links = linksFrom(event.dataTransfer);
  let added = 0;
  for (const link of links) {
    if (await addSoundFromLink(link, { channel: props.channel })) added += 1;
  }
  if (added === 0) notify("That doesn't look like a YouTube link.", { tone: "error" });
  else notify(`Added ${added} sound${added === 1 ? "" : "s"} to ${label.value}`);
}
</script>
