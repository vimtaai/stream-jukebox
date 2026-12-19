<template>
  <section
    ref="column"
    :class="{ column: true, [channel]: true, dropping, muted: settings.muted, stuck }"
    :aria-label="`${label} channel`"
    :data-channel="channel"
    @dragover="onDragOver"
    @dragleave="onDragLeave"
    @drop.prevent="onDrop"
  >
    <header class="header">
      <span class="dot" aria-hidden="true"></span>
      <h2 class="name">{{ label }}</h2>
      <span
        class="fader-wrap"
        :style="{ '--fill': `${settings.volume}%`, '--level': settings.volume }"
      >
        <input
          v-model.number="settings.volume"
          type="range"
          class="fader"
          min="0"
          max="100"
          :aria-label="`${label} volume`"
          :title="`${label} volume: ${settings.volume}`"
          @pointerdown="startAdjusting"
          @blur="adjusting = false"
        />
        <span v-if="adjusting" class="fader-value" aria-hidden="true">{{ settings.volume }}%</span>
      </span>
      <button
        type="button"
        :class="{ 'icon-button': true, on: settings.muted }"
        :aria-pressed="settings.muted"
        :aria-label="settings.muted ? `Unmute ${label}` : `Mute ${label}`"
        :title="settings.muted ? `Unmute ${label}` : `Mute ${label}`"
        data-channel-mute
        @click="settings.muted = !settings.muted"
      >
        <span
          class="icon"
          :style="settings.muted ? MUTED_ICON : VOLUME_ICON"
          aria-hidden="true"
        ></span>
      </button>
      <button
        type="button"
        class="icon-button"
        :aria-label="`Stop ${label}`"
        :title="`Fade out everything on ${label}`"
        :disabled="!anyPlaying"
        data-channel-stop
        @click="mixer.stopChannel(channel)"
      >
        <span class="icon" :style="STOP_ICON" aria-hidden="true"></span>
      </button>
    </header>

    <div class="pads">
      <SoundPad
        v-for="sound in sounds"
        :key="sound.id"
        :sound="sound"
        :hotkey="keys.get(sound.id) ?? ''"
        :drop-side="dropAt?.id === sound.id ? dropAt.side : ''"
      />
      <p v-if="sounds.length === 0" class="empty">Paste or drop a YouTube link to add it.</p>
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

/* Stays at the top of the scrolling content while the pads scroll under it. */
/* It draws the column's top border and rounded corners itself (::after), so
   they stay while stuck; the page color behind (::before) fills the corners
   over the pads scrolling underneath. */
.header {
  align-items: center;
  display: flex;
  gap: var(--spacing-md);
  /* As tall as the top bar. */
  height: calc(var(--touch) + 2 * var(--spacing-lg));
  margin: -1px -1px 0;
  padding: 0 var(--spacing-lg) 0 var(--spacing-xl);
  position: sticky;
  top: 0;
  z-index: 2;

  &::before,
  &::after {
    content: "";
    inset: 0;
    position: absolute;
    z-index: -1;
  }

  /* Only while stuck: otherwise the page's own gradient shows in the corners. */
  .stuck &::before {
    background: var(--color-background);
  }

  &::after {
    background: var(--color-panel);
    border: 1px solid var(--color-background-control);
    border-radius: var(--radius-xl) var(--radius-xl) 0 0;
  }

  .dropping &::after {
    border-color: var(--channel);
    border-style: dashed;
    border-bottom-style: solid;
  }
}

.dot {
  background: var(--channel);
  border-radius: 50%;
  flex-shrink: 0;
  height: 10px;
  width: 10px;
}

.name {
  font-size: 1.1rem;
  margin-right: var(--spacing-md);
}

.icon-button {
  border-width: 1px;
  flex-shrink: 0;
  height: var(--touch);
  width: var(--touch);

  &.on {
    background: var(--color-negative-strong);
    border-color: var(--color-negative-strong);
  }
}

.fader-wrap {
  display: flex;
  flex: 1;
  min-width: 4rem;
  position: relative;
}

/* Floats under the thumb while the fader is dragged. */
.fader-value {
  background: var(--channel);
  border-radius: var(--radius-md);
  box-shadow: 0 6px 16px #0008;
  color: var(--color-background);
  font-size: 0.85rem;
  font-variant-numeric: tabular-nums;
  font-weight: 700;
  /* Follows the thumb: 24px wide, so its center moves 24px less than the bar. */
  left: calc(12px + (100% - 24px) * var(--level) / 100);
  padding: 2px 8px;
  pointer-events: none;
  position: absolute;
  top: calc(100% + 14px);
  transform: translateX(-50%);
  white-space: nowrap;
  z-index: 3;
}

/* A thick volume bar, filled up to the value in the channel color. */
.fader {
  appearance: none;
  background: linear-gradient(
    to right,
    var(--channel) var(--fill),
    var(--color-background-control-strong) var(--fill)
  );
  border: none;
  border-radius: var(--radius-full);
  cursor: pointer;
  flex: 1;
  height: 12px;
  min-width: 0;
  outline: none;
  padding: 0;

  &::-webkit-slider-thumb {
    appearance: none;
    background: var(--color-text);
    border: 3px solid var(--channel);
    border-radius: 50%;
    height: 24px;
    width: 24px;
  }

  &::-moz-range-thumb {
    background: var(--color-text);
    border: 3px solid var(--channel);
    border-radius: 50%;
    height: 18px;
    width: 18px;
  }

  &:focus-visible::-webkit-slider-thumb {
    outline: 3px solid var(--color-accent-strong);
  }

  .muted & {
    opacity: 0.4;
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

@media (max-width: 640px) {
  .header {
    gap: var(--spacing-sm);
    padding: 0 var(--spacing-md) 0 var(--spacing-lg);
  }

  .pads {
    gap: var(--spacing-sm);
    padding: var(--spacing-md);
  }
}
</style>

<script setup>
import { computed, onBeforeUnmount, onMounted, ref, useTemplateRef } from "vue";

import { addSoundFromLink, mixer, placeSound, state } from "../core/store.js";
import { CHANNEL_DEFAULTS } from "../core/model.js";
import { linksFrom, notify } from "../ui.js";
import { PAD_TYPE, draggedPad, isPadDrag } from "../pad-drag.js";
import SoundPad from "./SoundPad.vue";

import volumeIcon from "../../assets/icons/volume.svg";
import mutedIcon from "../../assets/icons/volume-off.svg";
import stopIcon from "../../assets/icons/player-stop.svg";

const VOLUME_ICON = { "--icon": `url("${volumeIcon}")` };
const MUTED_ICON = { "--icon": `url("${mutedIcon}")` };
const STOP_ICON = { "--icon": `url("${stopIcon}")` };

const props = defineProps({
  channel: { type: String, required: true },
  sounds: { type: Array, required: true },
  keys: { type: Map, required: true },
});

const label = computed(() => CHANNEL_DEFAULTS[props.channel].label);
const settings = computed(() => state.channels[props.channel]);
const anyPlaying = computed(() =>
  props.sounds.some((s) => ["loading", "playing"].includes(mixer.voices[s.id]?.status)),
);

// Whether the header is stuck to the top, with pads scrolling under it.
const column = useTemplateRef("column");
const stuck = ref(false);
let scroller = null;
function checkStuck() {
  if (!scroller || !column.value) return;
  stuck.value = column.value.getBoundingClientRect().top < scroller.getBoundingClientRect().top;
}
onMounted(() => {
  scroller = column.value?.closest(".content");
  scroller?.addEventListener("scroll", checkStuck, { passive: true });
  checkStuck();
});
onBeforeUnmount(() => scroller?.removeEventListener("scroll", checkStuck));

/** True while the volume fader is being dragged (shows the floating value). */
const adjusting = ref(false);
function startAdjusting() {
  adjusting.value = true;
  const stop = () => {
    adjusting.value = false;
    window.removeEventListener("pointerup", stop);
    window.removeEventListener("pointercancel", stop);
  };
  window.addEventListener("pointerup", stop);
  window.addEventListener("pointercancel", stop);
}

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

/**
 * The pad nearest the pointer and which side of it, or null for the column's
 * end. Measured by position, not by the element under the pointer, so drops in
 * the gaps between pads (where the drop marker is drawn) still land there.
 * In a single-column grid the pads stack, so the halves are top and bottom.
 */
function padUnder(event) {
  const grid = event.currentTarget.querySelector(".pads");
  const pads = [...(grid?.querySelectorAll("[data-sound-id]") ?? [])].filter(
    (pad) => pad.dataset.soundId !== draggedPad.value,
  );
  const x = event.clientX;
  const y = event.clientY;
  let best = null;
  let bestDistance = Infinity;
  for (const pad of pads) {
    const rect = pad.getBoundingClientRect();
    const dx = Math.max(rect.left - x, 0, x - rect.right);
    const dy = Math.max(rect.top - y, 0, y - rect.bottom);
    const distance = Math.hypot(dx, dy);
    if (distance < bestDistance) {
      best = { pad, rect };
      bestDistance = distance;
    }
  }
  // Far below or beside every pad: the end of the column.
  if (!best || bestDistance > 48) return null;
  const { pad, rect } = best;
  const stacked = rect.width > grid.getBoundingClientRect().width / 2;
  const before = stacked ? y < rect.top + rect.height / 2 : x < rect.left + rect.width / 2;
  return {
    id: pad.dataset.soundId,
    side: stacked ? (before ? "above" : "below") : before ? "before" : "after",
  };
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
    if (at?.side === "after" || at?.side === "below") {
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
