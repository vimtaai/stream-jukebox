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
              <th>Channel</th>
              <th>Volume</th>
              <th>Plays</th>
              <th>Fades</th>
              <th>Key</th>
              <th><span class="visually-hidden">Delete</span></th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="(sound, index) in sounds"
              :key="sound.id"
              :class="{
                row: true,
                [sound.channel]: true,
                selected: sound.id === ui.selectedSoundId,
                dragging: dragId === sound.id,
                'drop-before': dropIndex === index && dragFrom > index,
                'drop-after': dropIndex === index && dragFrom < index,
              }"
              :data-sound-id="sound.id"
              draggable="true"
              @click="selectSound(sound.id)"
              @dragstart="onRowDragStart($event, sound.id, index)"
              @dragover="onRowDragOver($event, index)"
              @drop.stop.prevent="onRowDrop(index)"
              @dragend="resetDrag"
            >
              <td class="grip-cell" aria-hidden="true">
                <img :src="gripIcon" alt="" class="grip" />
              </td>
              <td class="title-cell">
                <button
                  type="button"
                  class="title-button"
                  :aria-label="`Edit ${sound.title}`"
                  data-sound-edit
                  @click.stop="selectSound(sound.id)"
                  @keydown.alt.up.prevent="move(sound.id, index - 1)"
                  @keydown.alt.down.prevent="move(sound.id, index + 1)"
                >
                  <img :src="thumbnailUrl(sound)" alt="" class="thumb" loading="lazy" />
                  <span class="title">{{ sound.title }}</span>
                </button>
              </td>
              <td>
                <span :class="['channel-pill', sound.channel]">{{
                  channelLabel(sound.channel)
                }}</span>
              </td>
              <td class="volume-cell" @click.stop>
                <input
                  :value="sound.volume"
                  type="range"
                  min="0"
                  max="100"
                  :aria-label="`${sound.title} volume`"
                  @input="updateSound(sound.id, { volume: Number($event.target.value) })"
                />
              </td>
              <td class="muted-text">{{ playsText(sound) }}</td>
              <td class="muted-text">{{ fadesText(sound) }}</td>
              <td>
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
                  @click.stop="remove(sound)"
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
        Click a sound to edit it. Drag rows, or press Alt+↑/↓, to reorder. Deleting can be undone
        from the message that appears, or with Ctrl+Z.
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
  cursor: pointer;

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

  &.drop-before td {
    box-shadow: inset 0 3px 0 var(--color-accent-strong);
  }

  &.drop-after td {
    box-shadow: inset 0 -3px 0 var(--color-accent-strong);
  }
}

.grip-cell {
  padding-left: var(--spacing-lg) !important;
  width: 1.5rem;

  .grip {
    cursor: grab;
    opacity: 0.5;
  }
}

.title-button {
  aspect-ratio: auto;
  background: transparent;
  border: none;
  border-radius: var(--radius-md);
  gap: var(--spacing-md);
  height: auto;
  justify-content: flex-start;
  max-width: 22rem;
  min-height: var(--touch);
  padding: var(--spacing-xs);
  text-align: left;

  &:hover {
    background: transparent;
  }

  .thumb {
    aspect-ratio: 16 / 9;
    border-radius: var(--radius-sm);
    flex-shrink: 0;
    object-fit: cover;
    width: 64px;
  }

  .title {
    font-weight: 600;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
}

.channel-pill {
  border: 1px solid var(--channel);
  border-radius: var(--radius-full);
  color: var(--channel);
  font-size: 0.75rem;
  font-weight: 600;
  padding: 2px var(--spacing-md);
  white-space: nowrap;
}

.volume-cell input {
  accent-color: var(--channel);
  border: none;
  height: var(--touch);
  outline: none;
  padding: 0;
  width: 120px;
}

.muted-text {
  color: var(--color-text-dim);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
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
  moveSound,
  updateSound,
} from "../core/store.js";
import { CHANNEL_DEFAULTS, CHANNEL_IDS } from "../core/model.js";
import { resolveHotkeys } from "../core/edit.js";
import { linksFrom, notify, selectSound, ui } from "../ui.js";
import { channelLabel, playsText, thumbnailUrl } from "../sound-view.js";
import SoundDrawer from "../components/SoundDrawer.vue";

import gripIcon from "../../assets/icons/grip-vertical.svg";
import trashIcon from "../../assets/icons/trash.svg";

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

const fadesText = (sound) =>
  `${sound.fadeIn ? `${sound.fadeIn} s` : "—"} / ${sound.fadeOut ? `${sound.fadeOut} s` : "—"}`;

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
    selectSound(last.id);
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

// Reordering

const dragId = ref(null);
const dragFrom = ref(-1);
const dropIndex = ref(null);

function onRowDragStart(event, soundId, index) {
  dragId.value = soundId;
  dragFrom.value = index;
  event.dataTransfer.effectAllowed = "move";
  event.dataTransfer.setData("text/x-jukebox-sound", soundId);
}

function onRowDragOver(event, index) {
  if (!dragId.value) return;
  event.preventDefault();
  event.dataTransfer.dropEffect = "move";
  dropIndex.value = index;
}

function onRowDrop(index) {
  if (dragId.value) moveSound(dragId.value, index);
  resetDrag();
}

function resetDrag() {
  dragId.value = null;
  dragFrom.value = -1;
  dropIndex.value = null;
}

async function move(soundId, toIndex) {
  if (!moveSound(soundId, toIndex)) return;
  await nextTick();
  document.querySelector(`[data-sound-id="${CSS.escape(soundId)}"] [data-sound-edit]`)?.focus();
}

function remove(sound) {
  if (ui.selectedSoundId === sound.id) selectSound(null);
  const entry = deleteSound(sound.id);
  if (entry) notify(entry.label, { undoId: entry.id });
}
</script>
