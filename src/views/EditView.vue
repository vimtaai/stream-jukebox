<template>
  <div
    :class="{ 'edit-view': true, dropping }"
    @dragover="onDragOver"
    @dragleave.self="dropping = false"
    @drop="onDrop"
  >
    <section class="list">
      <form class="add-bar" @submit.prevent="addFromInput">
        <input
          v-model="link"
          type="url"
          class="link"
          placeholder="Paste YouTube links, or drop them anywhere on this page  ( / )"
          aria-label="YouTube link"
          data-add-field
          :disabled="busy"
          @paste="onPaste"
          @keydown.esc="($event.target.blur(), (link = ''))"
        />
        <span class="add-to">Add to</span>
        <div class="channels" role="radiogroup" aria-label="Channel for new sounds">
          <label
            v-for="id in CHANNEL_IDS"
            :key="id"
            :class="{ pill: true, [id]: true, active: ui.addChannel === id }"
          >
            <input v-model="ui.addChannel" type="radio" name="add-channel" :value="id" />
            <span class="channel-icon" :style="ICON_STYLES[id]"></span>
            {{ CHANNEL_DEFAULTS[id].label }}
          </label>
        </div>
        <button type="submit" class="text accent" :disabled="busy || !link.trim()">Add</button>
      </form>

      <div class="table-box">
        <table v-if="sounds.length" class="sounds">
          <thead>
            <tr>
              <th class="grip-cell"><span class="visually-hidden">Reorder</span></th>
              <th>Sound</th>
              <th class="center">Channel</th>
              <th class="center">Loop</th>
              <th>Fade in</th>
              <th>Fade out</th>
              <th>Trim</th>
              <th class="center">Key</th>
              <th><span class="visually-hidden">Delete</span></th>
            </tr>
          </thead>
          <tbody @dragover="onBodyDragOver" @drop.stop.prevent="finishDrag(true)">
            <tr
              v-for="(sound, index) in sounds"
              :key="sound.id"
              :class="{
                row: true,
                [sound.channel]: true,
                selected: sound.id === ui.selectedSoundId,
                dragging: dragId === sound.id,
              }"
              :data-sound-id="sound.id"
              @dragover="onRowDragOver($event, index)"
            >
              <td
                class="grip-cell"
                draggable="true"
                title="Drag to reorder"
                @dragstart="onRowDragStart($event, sound.id, index)"
                @dragend="onDragEnd"
              >
                <img :src="gripIcon" alt="" class="grip" />
              </td>
              <td>
                <div class="title-cell">
                  <img :src="thumbnailUrl(sound)" alt="" class="thumb" loading="lazy" />
                  <input
                    :value="sound.title"
                    type="text"
                    class="name"
                    :aria-label="`Name of ${sound.title}`"
                    data-sound-name
                    @change="rename(sound, $event)"
                    @keydown.enter="$event.target.blur()"
                    @keydown.esc="(($event.target.value = sound.title), $event.target.blur())"
                    @keydown.alt.up.prevent="move(sound.id, index - 1)"
                    @keydown.alt.down.prevent="move(sound.id, index + 1)"
                  />
                </div>
              </td>
              <td class="center">
                <button
                  type="button"
                  class="channel-toggle"
                  :aria-label="`${channelLabel(sound.channel)}. Switch to ${channelLabel(otherChannel(sound.channel))}`"
                  :title="`${channelLabel(sound.channel)} (click to switch to ${channelLabel(otherChannel(sound.channel))})`"
                  data-sound-channel
                  @click="switchChannel(sound)"
                >
                  <span class="channel-icon" :style="ICON_STYLES[sound.channel]"></span>
                </button>
              </td>
              <td class="center">
                <input
                  :checked="sound.loop"
                  type="checkbox"
                  class="loop"
                  :aria-label="`Loop ${sound.title}`"
                  data-sound-loop
                  @change="updateSound(sound.id, { loop: $event.target.checked })"
                />
              </td>
              <td v-for="key in ['fadeIn', 'fadeOut']" :key="key">
                <label class="seconds">
                  <input
                    :value="sound[key]"
                    type="number"
                    min="0"
                    max="60"
                    step="0.5"
                    :aria-label="`${key === 'fadeIn' ? 'Fade in' : 'Fade out'} of ${sound.title}, in seconds`"
                    :data-sound-fade="key"
                    @change="setFade(sound, key, $event)"
                  />
                  <span aria-hidden="true">s</span>
                </label>
              </td>
              <td>
                <button
                  type="button"
                  class="trim"
                  :aria-label="`Trim ${sound.title}: ${trimText(sound)}`"
                  data-sound-trim
                  @click="selectSound(ui.selectedSoundId === sound.id ? null : sound.id)"
                >
                  <img :src="scissorsIcon" alt="" />
                  <span>{{ trimText(sound) }}</span>
                </button>
              </td>
              <td class="center">
                <kbd v-if="keyFor.get(sound.id)" class="key">{{
                  keyFor.get(sound.id).toUpperCase()
                }}</kbd>
              </td>
              <td class="actions-cell">
                <button
                  type="button"
                  class="muted delete"
                  :aria-label="`Delete ${sound.title}`"
                  title="Delete"
                  data-sound-delete
                  @click="remove(sound)"
                >
                  <img :src="trashIcon" alt="" />
                </button>
              </td>
            </tr>
          </tbody>
        </table>
        <p v-else class="empty">
          This board has no sounds yet. Paste a YouTube link above, or import a board from the Board
          menu.
        </p>
      </div>
      <p class="hint">
        Edit names, channels, loops and fades right in the table. Drag rows by the handle, or press
        Alt+↑/↓ in a name, to reorder; keys follow the order. Deleting can be undone from the
        message that appears, or with Ctrl+Z.
      </p>
    </section>

    <SoundDrawer v-if="selected" :key="selected.id" :sound="selected" class="drawer" />
  </div>
</template>

<style scoped>
.edit-view {
  align-items: stretch;
  display: flex;
  flex-wrap: wrap;
  min-height: 100%;

  &.dropping {
    outline: 3px dashed var(--color-accent-strong);
    outline-offset: -6px;
  }
}

.list {
  display: flex;
  flex: 999 1 560px;
  flex-direction: column;
  gap: var(--spacing-lg);
  min-width: 0;
  padding: var(--spacing-xl) var(--spacing-2xl);
}

.drawer {
  flex: 1 1 360px;
  max-width: 480px;
}

.add-bar {
  align-items: center;
  background: var(--color-background);
  border: 2px dashed var(--color-border);
  border-radius: var(--radius-xl);
  display: flex;
  flex-wrap: wrap;
  gap: var(--spacing-md) var(--spacing-lg);
  padding: var(--spacing-lg);

  .link {
    border-radius: var(--radius-md);
    flex: 1 1 320px;
    height: var(--touch);
  }

  .add-to {
    color: var(--color-text-light);
  }

  button {
    height: var(--touch);
  }
}

.channels {
  display: flex;
  gap: var(--spacing-sm);
}

.pill {
  align-items: center;
  border: 1px solid var(--color-background-control-strong);
  border-radius: var(--radius-full);
  color: var(--color-text-dim);
  cursor: pointer;
  display: inline-flex;
  height: var(--touch);
  padding: 0 var(--spacing-xl);

  &.music {
    --channel: var(--color-music);
  }

  &.ambience {
    --channel: var(--color-ambience);
  }

  .channel-icon {
    margin-right: var(--spacing-sm);
  }

  &.active {
    background: color-mix(in srgb, var(--channel) 18%, transparent);
    border-color: var(--channel);
    color: var(--color-text);
    font-weight: 600;
  }

  &:focus-within {
    outline: 3px solid var(--color-accent);
  }

  input {
    opacity: 0;
    pointer-events: none;
    position: absolute;
  }
}

.table-box {
  background: var(--color-panel);
  border: 1px solid var(--color-background-control);
  border-radius: var(--radius-xl);
  overflow-x: auto;
}

.sounds {
  border-collapse: collapse;
  min-width: 760px;
  width: 100%;

  th {
    color: var(--color-text-light);
    font-size: 0.75rem;
    letter-spacing: 0.06em;
    padding: var(--spacing-lg) var(--spacing-md);
    text-align: left;
    text-transform: uppercase;
  }

  td {
    border-top: 1px solid var(--color-background-control);
    padding: var(--spacing-sm) var(--spacing-md);
    vertical-align: middle;
  }
}

.row {
  &.music {
    --channel: var(--color-music);
  }

  &.ambience {
    --channel: var(--color-ambience);
  }

  &:hover {
    background: #ffffff08;
  }

  &.selected {
    background: var(--color-background-control);
    box-shadow: inset 3px 0 0 var(--channel);
  }

  &.dragging {
    opacity: 0.4;
  }
}

.grip-cell {
  padding-left: var(--spacing-lg) !important;
  width: 1.5rem;

  cursor: grab;

  .grip {
    opacity: 0.5;
    pointer-events: none;
  }

  &:hover .grip {
    opacity: 1;
  }
}

.center {
  text-align: center !important;
}

.title-cell {
  align-items: center;
  display: flex;
  gap: var(--spacing-md);

  .thumb {
    aspect-ratio: 16 / 9;
    border-radius: var(--radius-sm);
    flex-shrink: 0;
    object-fit: cover;
    width: 64px;
  }
}

/* Inputs that look like plain text until hovered or focused. */
.name,
.seconds input {
  background: transparent;
  border: 1px solid transparent;
  border-radius: var(--radius-md);
  height: var(--touch);

  &:hover {
    border-color: var(--color-background-control-strong);
  }

  &:focus {
    background: var(--color-background);
    border-color: var(--color-accent);
  }
}

.name {
  flex: 1;
  font-weight: 600;
  min-width: 12rem;
  text-overflow: ellipsis;
}

.seconds {
  align-items: center;
  color: var(--color-text-dim);
  display: inline-flex;
  gap: var(--spacing-xs);

  input {
    font-variant-numeric: tabular-nums;
    padding-right: var(--spacing-xs);
    text-align: right;
    width: 4rem;
  }
}

.channel-icon {
  background: var(--channel, currentColor);
  display: inline-block;
  height: 1.25rem;
  mask: var(--icon) center / contain no-repeat;
  width: 1.25rem;
}

.channel-toggle {
  background: color-mix(in srgb, var(--channel) 14%, transparent);
  border: 1px solid color-mix(in srgb, var(--channel) 50%, transparent);
  border-radius: var(--radius-full);
  height: var(--touch);
  width: var(--touch);

  &:hover {
    background: color-mix(in srgb, var(--channel) 28%, transparent);
  }
}

.loop {
  accent-color: var(--channel);
  cursor: pointer;
  height: 1.25rem;
  width: 1.25rem;
}

.trim {
  aspect-ratio: auto;
  background: transparent;
  border: 1px solid transparent;
  color: var(--color-text-dim);
  font-variant-numeric: tabular-nums;
  gap: var(--spacing-sm);
  height: var(--touch);
  padding: 0 var(--spacing-md);
  white-space: nowrap;

  img {
    opacity: 0.7;
  }

  &:hover {
    background: transparent;
    border-color: var(--color-background-control-strong);
    color: var(--color-text);
  }
}

.key {
  background: var(--color-background-control-strong);
  border-radius: var(--radius-sm);
  font: 700 0.8rem inherit;
  font-family: inherit;
  padding: 2px 7px;
}

.actions-cell {
  text-align: right;

  .delete {
    height: var(--touch);
    width: var(--touch);

    &:hover {
      background: var(--color-negative-strong);
    }
  }
}

.empty,
.hint {
  color: var(--color-text-light);
}

.empty {
  padding: var(--spacing-2xl);
  text-align: center;
}

.visually-hidden {
  clip: rect(0 0 0 0);
  height: 1px;
  overflow: hidden;
  position: absolute;
  width: 1px;
}
</style>

<script setup>
import { computed, nextTick, ref } from "vue";

import {
  activeSounds,
  addSoundFromLink,
  deleteSound,
  findSound,
  mixer,
  moveSound,
  updateSound,
} from "../core/store.js";
import { CHANNEL_DEFAULTS, CHANNEL_IDS } from "../core/model.js";
import { resolveHotkeys } from "../core/edit.js";
import { formatTime } from "../core/time.js";
import { linksFrom, notify, selectSound, ui } from "../ui.js";
import { channelLabel, thumbnailUrl } from "../sound-view.js";
import SoundDrawer from "../components/SoundDrawer.vue";

import gripIcon from "../../assets/icons/grip-vertical.svg";
import trashIcon from "../../assets/icons/trash.svg";
import scissorsIcon from "../../assets/icons/scissors.svg";
import musicIcon from "../../assets/icons/music.svg";
import ambienceIcon from "../../assets/icons/trees.svg";

// The icons are masks, so they take the channel's colour.
const ICON_STYLES = {
  music: { "--icon": `url("${musicIcon}")` },
  ambience: { "--icon": `url("${ambienceIcon}")` },
};

const sounds = computed(() => activeSounds());
const selected = computed(() => {
  const sound = ui.selectedSoundId ? findSound(ui.selectedSoundId) : null;
  return sound && sounds.value.includes(sound) ? sound : null;
});
const keyFor = computed(() => {
  const byId = new Map();
  for (const [key, soundId] of resolveHotkeys(sounds.value)) byId.set(soundId, key);
  return byId;
});

/** "Whole video", "0:10–0:20", "0:10–end". */
function trimText(sound) {
  const { start, end } = sound.source;
  if (!start && end === undefined) return "Whole video";
  return `${formatTime(start ?? 0)}–${end === undefined ? "end" : formatTime(end)}`;
}

// Editing in the table

function rename(sound, event) {
  const title = event.target.value.trim() || "Untitled";
  updateSound(sound.id, { title });
  event.target.value = title;
}

function setFade(sound, key, event) {
  const value = Math.max(0, Math.min(60, Number(event.target.value) || 0));
  updateSound(sound.id, { [key]: value });
  event.target.value = value;
}

const otherChannel = (channel) => CHANNEL_IDS.find((id) => id !== channel);

function switchChannel(sound) {
  // Moving to another channel changes the mixing rules, so stop it first.
  if (mixer.isActive(sound.id)) mixer.stop(sound.id);
  updateSound(sound.id, { channel: otherChannel(sound.channel) });
}

// Adding

const link = ref("");
const busy = ref(false);

async function addLinks(links) {
  if (busy.value || links.length === 0) return;
  busy.value = true;
  try {
    let last = null;
    for (const item of links) {
      const sound = await addSoundFromLink(item, { channel: ui.addChannel });
      if (sound) last = sound;
    }
    if (!last) {
      notify("That doesn't look like a YouTube link.", { tone: "error" });
      return;
    }
    link.value = "";
    notify(`Added "${last.title}"`);
  } finally {
    busy.value = false;
  }
}

function addFromInput() {
  addLinks(link.value.split(/\s+/).filter(Boolean));
}

function onPaste(event) {
  const text = event.clipboardData?.getData("text") ?? "";
  if (!text.trim() || link.value.trim()) return;
  event.preventDefault();
  link.value = text.trim();
  addFromInput();
}

// Dropping links anywhere

const dropping = ref(false);

function onDragOver(event) {
  if (dragId.value) return;
  const types = [...(event.dataTransfer?.types ?? [])];
  if (!types.includes("text/uri-list") && !types.includes("text/plain")) return;
  event.preventDefault();
  dropping.value = true;
}

function onDrop(event) {
  if (dragId.value) return;
  event.preventDefault();
  dropping.value = false;
  addLinks(linksFrom(event.dataTransfer));
}

// Reordering: the dragged row moves as soon as the pointer passes the middle
// of another row. Dropping outside the table, or pressing Esc, puts it back.

const dragId = ref(null);
let dragOrigin = -1;
let dropped = false;

function onRowDragStart(event, soundId, index) {
  dragId.value = soundId;
  dragOrigin = index;
  dropped = false;
  event.dataTransfer.effectAllowed = "move";
  event.dataTransfer.setData("text/x-jukebox-sound", soundId);
  const row = event.target.closest("tr");
  if (row) event.dataTransfer.setDragImage(row, 16, row.offsetHeight / 2);
}

function onBodyDragOver(event) {
  if (!dragId.value) return;
  event.preventDefault();
  event.dataTransfer.dropEffect = "move";
}

function onRowDragOver(event, index) {
  if (!dragId.value) return;
  const from = sounds.value.findIndex((s) => s.id === dragId.value);
  if (from < 0 || from === index) return;
  const rect = event.currentTarget.getBoundingClientRect();
  const pastMiddle = event.clientY - rect.top > rect.height / 2;
  if (index > from ? pastMiddle : !pastMiddle) moveSound(dragId.value, index);
}

function finishDrag(isDrop) {
  if (isDrop) dropped = true;
}

function onDragEnd() {
  if (!dropped && dragId.value) moveSound(dragId.value, dragOrigin);
  dragId.value = null;
  dragOrigin = -1;
}

async function move(soundId, toIndex) {
  if (!moveSound(soundId, toIndex)) return;
  await nextTick();
  document.querySelector(`[data-sound-id="${CSS.escape(soundId)}"] [data-sound-name]`)?.focus();
}

function remove(sound) {
  if (ui.selectedSoundId === sound.id) selectSound(null);
  const entry = deleteSound(sound.id);
  if (entry) notify(entry.label, { undoId: entry.id });
}
</script>
